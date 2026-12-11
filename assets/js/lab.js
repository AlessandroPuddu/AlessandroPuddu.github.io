import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { buildRovScene } from './lab-rov.js?v=20261211-17';
import { buildRaceScene } from './lab-race.js?v=20261211-17';
import { buildVoiceScene, SPATIAL_CONTRACTS, routeNaturalCommand } from './lab-voice.js?v=20261211-17';

const KEYCAP_LEGENDS = {
  rov: '<kbd>Drag</kbd> Orbit · <kbd>Scroll</kbd> Zoom · <kbd>Click Pipe/Valve</kbd> Set 3D IK · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Pilot · <kbd>Q</kbd><kbd>E</kbd> Depth',
  multiplayer: '<kbd>W</kbd>/<kbd>S</kbd> Gas/Brake · <kbd>A</kbd><kbd>D</kbd> Steer · <kbd>Space</kbd> Boost · <kbd>C</kbd> Camera · <kbd>Drag</kbd> Orbit',
  voice: '<kbd>Move Mouse</kbd> 3D Gaze IK · <kbd>Drag</kbd> Orbit · <kbd>Mic / Text</kbd> Live STT + Neural TTS'
};

const roots = document.querySelectorAll('[data-engineering-lab]');
roots.forEach(initWebGLLab);

function initWebGLLab(root) {
  const canvas = root.querySelector('[data-lab-canvas]');
  const statusPill = root.querySelector('[data-lab-status]');
  const controlsHost = root.querySelector('[data-lab-controls]');
  const tabs = root.querySelectorAll('[data-lab-tab]');
  if (!canvas || !controlsHost) return;

  // Inject crisp bottom viewport Control Legend HUD Strip (shows exact keyboard/mouse bindings!)
  let legendBar = root.querySelector('[data-lab-legend]');
  if (!legendBar && canvas.parentElement) {
    legendBar = document.createElement('div');
    legendBar.className = 'lab-hud-bottom';
    legendBar.setAttribute('data-lab-legend', '');
    canvas.parentElement.appendChild(legendBar);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (_) {
    controlsHost.innerHTML = '<p>WebGL is unavailable in this browser environment.</p>';
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const rovDemo = buildRovScene(envMap);
  const raceDemo = buildRaceScene(envMap);
  const voiceDemo = buildVoiceScene(envMap);

  const camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.1, 180);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.49;

  const keys = new Set();
  const pointer = { x: 0, y: 0, active: false };
  let downX = 0;
  let downY = 0;

  canvas.setAttribute('tabindex', '0');
  canvas.addEventListener('pointerdown', (ev) => {
    downX = ev.clientX;
    downY = ev.clientY;
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (state.tab !== 'rov') return;
    if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
    if (rovDemo.handlePointerPick(ndcX, ndcY, camera, state)) {
      renderControls();
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    pointer.active = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    pointer.x *= 0.15;
    pointer.y *= 0.15;
  });

  window.addEventListener('keydown', (ev) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (state.tab === 'rov') {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(ev.code)) {
        keys.add(ev.code);
      } else if (document.activeElement === canvas && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
        ev.preventDefault();
        keys.add(ev.code);
      }
    } else if (state.tab === 'multiplayer') {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(ev.code)) {
        keys.add(ev.code);
      } else if (ev.code === 'KeyC' && !ev.repeat) {
        const order = ['overview', 'chase', 'cockpit', 'broadcast'];
        state.mpCamera = order[(order.indexOf(state.mpCamera) + 1) % order.length];
        applyCameraPreset('multiplayer');
        renderControls();
      } else if (ev.code === 'Space' && document.activeElement === canvas) {
        ev.preventDefault();
        keys.add('Space');
      } else if (document.activeElement === canvas && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
        ev.preventDefault();
        keys.add(ev.code);
      }
    }
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.code));
  window.addEventListener('blur', () => keys.clear());

  const initFrame = raceDemo.sampleTrackFrame(0.08);

  const state = {
    tab: root.dataset.defaultTab || 'rov',
    t: 0,
    // ROV state
    rovDllMounted: true,
    rovMountAnim: 1,
    rovFault: 'none',
    rovPidTrim: false,
    rovSiltMix: 0,
    rovCamera: 'orbit',
    rovIkMode: 'valve',
    rovIkTarget: new THREE.Vector3(0.35, -0.87, -1.65),
    rovValveAngle: 0,
    rovLaserRange: 2.55,
    rovIkOutOfReach: false,
    rovPos: new THREE.Vector3(-0.18, -0.1, 0.32),
    rovVel: new THREE.Vector3(),
    rovYaw: 0,
    rovLog: '2-BONE IK ACTIVE · click anywhere on pipe/valve to aim arm, or W/A/S/D + Q/E to pilot ROV',
    // Multiplayer GP racing state
    mpAutoDrive: true,
    mpSpeedU: 0.064,
    mpSteerAngle: 0,
    mpLatencyMs: 140,
    mpPacketLoss: 0,
    mpPrediction: true,
    mpCamera: 'overview', // overview | chase | cockpit | broadcast
    mpDisconnected: false,
    mpDisconnectTimer: 0,
    mpServerU: 0.08,
    mpPeerU: 0.94,
    mpLaneOffset: 0,
    mpBoostTimer: 0,
    mpHistory: [],
    mpLastValidSnap: null,
    mpClientPos: initFrame.pos.clone(),
    mpClientLeft: initFrame.xLeft.clone(),
    mpClientUp: initFrame.yUp.clone(),
    mpClientFwd: initFrame.zFwd.clone(),
    mpClientBraking: 0,
    mpErrorMeters: 0.12,
    mpErrorGraph: new Array(60).fill(0.12),
    mpLastTickSnap: 0,
    mpLog: 'AUTO-DRIVE ACTIVE · press W/S/A/D for Manual Drive, or press C for F1 Halo Cockpit View!',
    // Spatial MR Voice-AI state
    voiceEnv: 'mr',
    voiceEnvBlend: 0,
    voiceStreaming: true,
    voiceTtsOn: true,
    voiceSttListening: false,
    voiceRealtimeStatus: 'idle', // idle | loading | ready | error
    voiceActive: false,
    voiceElapsed: 0,
    voicePhase: 'idle',
    voicePendingAction: null,
    voiceAudioUrl: SPATIAL_CONTRACTS.scan.audio,
    voiceScanTimer: 0,
    voiceAnchorsLocked: false,
    voiceCadSpawned: false,
    voiceCadScale: 0,
    voiceSttMs: 140,
    voiceLlmMs: 280,
    voiceTtfaMs: 420,
    voiceSchemaText: SPATIAL_CONTRACTS.scan.schema,
    voiceUserText: SPATIAL_CONTRACTS.scan.user,
    voiceFullText: SPATIAL_CONTRACTS.scan.reply,
    voiceVisibleText: SPATIAL_CONTRACTS.scan.reply,
    voiceInputDraft: '',
    voiceLog: 'STUDIO NEURAL TTS READY · click an Action, speak with Live STT, or type any text below'
  };

  function applyCameraPreset(tabName) {
    if (legendBar) {
      legendBar.innerHTML = KEYCAP_LEGENDS[tabName] || '';
    }
    const targetFov = tabName === 'multiplayer' && state.mpCamera === 'cockpit' ? 62 : 44;
    if (camera.fov !== targetFov) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    if (tabName === 'rov') {
      camera.position.set(4.15, 2.05, -4.65);
      controls.target.set(0.15, -0.55, -0.65);
      controls.minDistance = 2.4;
      controls.maxDistance = 12.5;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.enabled = state.rovCamera === 'orbit';
    } else if (tabName === 'multiplayer') {
      camera.position.set(2.5, 32.5, 38.5);
      controls.target.set(0.0, 0.2, -0.5);
      controls.minDistance = 8;
      controls.maxDistance = 72;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.enabled = state.mpCamera === 'overview';
    } else {
      camera.position.set(0.18, 0.48, 5.85);
      controls.target.set(0.15, -0.05, 0.05);
      controls.minDistance = 2.8;
      controls.maxDistance = 8.6;
      controls.maxPolarAngle = Math.PI * 0.54;
      controls.enabled = true;
    }
    controls.update();
  }

  function resize() {
    const wrap = canvas.parentElement;
    if (!wrap) return;
    const w = Math.max(300, wrap.clientWidth);
    const h = Math.max(320, wrap.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let resizeQueued = false;
  const ro = new ResizeObserver(() => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      resize();
    });
  });
  ro.observe(canvas.parentElement);
  resize();
  applyCameraPreset(state.tab);

  function setStatus(text, tone) {
    if (!statusPill) return;
    statusPill.textContent = text;
    statusPill.dataset.tone = tone || 'ok';
  }

  function runSpatialContract(actionKey, customUserText) {
    const item = SPATIAL_CONTRACTS[actionKey] || SPATIAL_CONTRACTS.scan;
    voiceDemo.stopNeuralSpeech();
    state.voiceActive = true;
    state.voiceElapsed = 0;
    state.voicePhase = 'listening';
    state.voicePendingAction = actionKey;
    state.voiceAudioUrl = item.audio;
    state.voiceSttMs = 0;
    state.voiceLlmMs = 0;
    state.voiceTtfaMs = 0;
    state.voiceUserText = customUserText || item.user;
    state.voiceSchemaText = item.schema;
    state.voiceFullText = item.reply;
    state.voiceVisibleText = '';
    state.voiceLog = state.voiceStreaming
      ? `STREAMING CONTRACT (${actionKey.toUpperCase()}): validating JSON -> Neural TTS at ~420ms`
      : `BLOCKING CONTRACT (${actionKey.toUpperCase()}): stalling ~2.45s waiting for full response`;
    renderControls();
  }

  function handleUserUtterance(rawText, viaStt) {
    const text = (rawText || '').trim();
    if (!text) return;
    const routed = routeNaturalCommand(text, state.voiceEnv, state.voiceCadSpawned);
    if (routed === 'barge') {
      triggerBargeIn(viaStt ? 'LIVE STT' : 'TEXT');
      return;
    }
    if (routed !== 'unknown') {
      runSpatialContract(routed, `${viaStt ? '[STT] ' : ''}${text}`);
      return;
    }
    // Custom arbitrary sentence -> synthesize live in-browser with Kokoro-82M ONNX Realtime Neural TTS!
    state.voiceUserText = `${viaStt ? '[STT] ' : ''}${text}`;
    state.voiceSchemaText = `{"action":"SPEAK_REALTIME_NEURAL","engine":"kokoro_82m_onnx","chars":${text.length}}`;
    voiceDemo.speakRealtimeText(text, state, renderControls);
  }

  function triggerBargeIn(source = 'MANUAL') {
    voiceDemo.stopNeuralSpeech();
    state.voiceActive = true;
    state.voiceElapsed = 0.06;
    state.voicePhase = 'interrupted';
    state.voicePendingAction = null;
    state.voiceAudioUrl = SPATIAL_CONTRACTS.barge.audio;
    state.voiceUserText = SPATIAL_CONTRACTS.barge.user;
    state.voiceSchemaText = SPATIAL_CONTRACTS.barge.schema;
    state.voiceFullText = SPATIAL_CONTRACTS.barge.reply;
    state.voiceVisibleText = `${source} BARGE-IN: active neural audio buffer flushed in 32 ms.`;
    state.voiceSttMs = 32;
    state.voiceLlmMs = 0;
    state.voiceTtfaMs = 32;
    state.voiceLog = `${source} BARGE-IN INTERRUPT · active audio flushed in 32ms`;
    voiceDemo.playNeuralClip(SPATIAL_CONTRACTS.barge.audio, state.voiceTtsOn);
    renderControls();
  }

  function renderControls() {
    if (state.tab === 'rov') {
      const dllCount = state.rovDllMounted ? 3 : 0;
      controlsHost.innerHTML = `
        <div>
          <p class="eyebrow" style="margin-bottom:0.35rem;">Real WebGL 3D · Capgemini R&amp;D Simulation</p>
          <h3>Underwater ROV: 2-Bone IK, Verlet Tether &amp; PID</h3>
          <p><strong>Click anywhere on the subsea pipe or valve</strong> to solve live 2-bone IK. Pilot with <strong>W/A/S/D + Q/E</strong> (16-node Verlet rope &amp; raycast lasers), or inject a thruster fault and stabilize with <strong>PID Auto-Trim</strong>.</p>
          <div class="lab-actions">
            <button type="button" class="lab-btn" data-act="rov-valve" aria-pressed="${state.rovIkMode === 'valve'}">
              ${state.rovIkMode === 'valve' ? 'Grip & Turn Valve (IK): ON' : 'Grip & Turn Valve (2-Bone IK)'}
            </button>
            <button type="button" class="lab-btn" data-act="rov-dll" aria-pressed="${state.rovDllMounted}">
              ${state.rovDllMounted ? 'DLL Modules: 3/3 (60 MB)' : 'Mount Addressables + DLLs'}
            </button>
            <button type="button" class="lab-btn is-danger" data-act="rov-thruster" aria-pressed="${state.rovFault === 'thruster'}">Port Thruster Fault</button>
            <button type="button" class="lab-btn" data-act="rov-pid" aria-pressed="${state.rovPidTrim}">
              PID Auto-Trim: ${state.rovPidTrim ? 'ON' : 'OFF'}
            </button>
            <button type="button" class="lab-btn is-danger" data-act="rov-silt" aria-pressed="${state.rovFault === 'silt'}">Silt Plume</button>
            <button type="button" class="lab-btn" data-act="rov-cam" aria-pressed="${state.rovCamera === 'fpv'}">
              Cam: ${state.rovCamera === 'fpv' ? 'ROV Nose FPV' : 'Free Orbit'}
            </button>
            <button type="button" class="lab-btn" data-act="rov-reset">Reset</button>
          </div>
          <div class="lab-metrics-mini">
            <div class="lab-metric-box"><span>Laser Range</span><strong data-rov-range data-state="good">${state.rovLaserRange.toFixed(2)} m</strong></div>
            <div class="lab-metric-box"><span>IK Shd / Elb</span><strong data-rov-ik data-state="good">${dllCount ? 'SOLVING' : 'OFFLINE'}</strong></div>
            <div class="lab-metric-box"><span>ROV Trim</span><strong data-state="${state.rovFault === 'none' || state.rovPidTrim ? 'good' : 'bad'}">${state.rovFault === 'thruster' ? (state.rovPidTrim ? 'PID LOCK' : 'UNSTABLE') : state.rovFault === 'silt' ? 'SILT' : 'NOMINAL'}</strong></div>
          </div>
        </div>
        <div class="lab-panel-foot">
          <div class="lab-telemetry"><strong>INSTRUCTOR WS:</strong> ${state.rovLog}</div>
          <div class="lab-footer-link">
            <span>Addressables/DLL builds, Obi physics &amp; Instructor Web App</span>
            <a class="text-link" href="/work/#enterprise">Read case summary</a>
          </div>
        </div>
      `;
    } else if (state.tab === 'multiplayer') {
      const camLabel =
        state.mpCamera === 'cockpit'
          ? 'Cockpit (Halo FPV)'
          : state.mpCamera === 'chase'
            ? 'Chase Car A'
            : state.mpCamera === 'broadcast'
              ? 'Trackside TV'
              : 'Orbit Overview';
      controlsHost.innerHTML = `
        <div>
          <p class="eyebrow" style="margin-bottom:0.35rem;">Real WebGL 3D · RaceClub Beta Multiplayer &amp; Netcode</p>
          <h3>Grand Prix Circuit, Halo Cockpit &amp; Reconciliation</h3>
          <p>Switch <strong>Auto-Drive OFF</strong> (or press <strong>W/S/A/D</strong>) to throttle, brake, and steer yourself — try <strong>Cockpit (Halo FPV)</strong> with <strong>Prediction OFF</strong> to feel raw server snap lag directly in the steering wheel.</p>
          <div class="lab-sliders-grid">
            <div class="lab-slider-row">
              <div class="lab-slider-head"><span>Network RTT</span><span data-rtt-val>${state.mpLatencyMs} ms</span></div>
              <input type="range" min="20" max="280" step="10" value="${state.mpLatencyMs}" data-mp-rtt aria-label="Simulated network latency in milliseconds" />
            </div>
            <div class="lab-slider-row">
              <div class="lab-slider-head"><span>Packet Loss</span><span data-loss-val>${state.mpPacketLoss}%</span></div>
              <input type="range" min="0" max="25" step="5" value="${state.mpPacketLoss}" data-mp-loss aria-label="Simulated packet loss percentage" />
            </div>
          </div>
          <div class="lab-actions">
            <button type="button" class="lab-btn" data-act="mp-auto" aria-pressed="${state.mpAutoDrive}">
              Auto-Drive: ${state.mpAutoDrive ? 'ON' : 'OFF (Manual)'}
            </button>
            <button type="button" class="lab-btn" data-act="mp-pred" aria-pressed="${state.mpPrediction}">
              Prediction: ${state.mpPrediction ? 'ON' : 'OFF'}
            </button>
            <button type="button" class="lab-btn" data-act="mp-cam" aria-pressed="${state.mpCamera !== 'overview'}">
              Cam: ${camLabel}
            </button>
            <button type="button" class="lab-btn" data-act="mp-boost">DRS Boost</button>
            <button type="button" class="lab-btn is-danger" data-act="mp-drop">2s Disconnect</button>
          </div>
          <div class="lab-graph-wrap">
            <div class="lab-graph-head"><span>SYNC ERROR &amp; SPEED</span><strong data-mp-err data-state="${state.mpPrediction ? 'good' : 'warn'}">${state.mpErrorMeters.toFixed(2)} m</strong></div>
            <canvas class="lab-graph-canvas" data-mp-graph width="380" height="44" aria-label="Live client to server sync error graph"></canvas>
          </div>
        </div>
        <div class="lab-panel-foot">
          <div class="lab-telemetry"><strong>NET STATE:</strong> ${state.mpLog}</div>
          <div class="lab-footer-link">
            <span>Socket.IO / NestJS, Unity Netcode &amp; idempotent state sync</span>
            <a class="text-link" href="/insights/adding-multiplayer-single-player-unity/">Read multiplayer guide</a>
          </div>
        </div>
      `;
    } else {
      const rtLabel =
        state.voiceRealtimeStatus === 'ready'
          ? 'Realtime ONNX: READY'
          : state.voiceRealtimeStatus === 'loading'
            ? 'Loading ONNX...'
            : 'Preload Realtime ONNX';
      controlsHost.innerHTML = `
        <div>
          <p class="eyebrow" style="margin-bottom:0.35rem;">Real WebGL 3D · Meta Quest 3 MR, STT &amp; Neural TTS</p>
          <h3>Spatial Action Contracts, Live STT &amp; Neural TTS</h3>
          <p>Speak via <strong>Live Mic STT</strong>, run a 3D Spatial Contract, or <strong>type any custom sentence</strong> to synthesize real-time Neural TTS (Kokoro-82M ONNX) directly in your browser with 60 FPS FFT visor lip-sync.</p>
          <form class="lab-voice-form" data-voice-form>
            <input type="text" class="lab-voice-input" data-voice-input value="${state.voiceInputDraft.replace(/"/g, '&quot;')}" placeholder="Type a command ('scan room') or any text to speak..." aria-label="Enter voice command or custom text for Neural TTS" />
            <button type="submit" class="lab-btn is-active">Speak / Run</button>
          </form>
          <div class="lab-actions">
            <button type="button" class="lab-btn" data-act="v-stt" aria-pressed="${state.voiceSttListening}">
              ${state.voiceSttListening ? 'Listening (Stop STT)' : 'Speak (Live Mic STT)'}
            </button>
            <button type="button" class="lab-btn" data-act="v-scan">Scan Room (LiDAR)</button>
            <button type="button" class="lab-btn" data-act="v-spawn" aria-pressed="${state.voiceCadSpawned}">
              ${state.voiceCadSpawned ? 'Clear 3D CAD' : 'Spawn 3D CAD'}
            </button>
            <button type="button" class="lab-btn" data-act="v-env" aria-pressed="${state.voiceEnv === 'vr'}">
              ${state.voiceEnv === 'mr' ? 'VR Stage' : 'Quest 3 MR'}
            </button>
            <button type="button" class="lab-btn" data-act="v-mode" aria-pressed="${state.voiceStreaming}">
              ${state.voiceStreaming ? 'Streaming (~420ms)' : 'Blocking (~2.45s)'}
            </button>
            <button type="button" class="lab-btn" data-act="v-tts" aria-pressed="${state.voiceTtsOn}">
              Neural TTS: ${state.voiceTtsOn ? 'ON' : 'MUTED'}
            </button>
            <button type="button" class="lab-btn" data-act="v-rt" aria-pressed="${state.voiceRealtimeStatus === 'ready'}">${rtLabel}</button>
            <button type="button" class="lab-btn is-danger" data-act="v-barge">Barge-In</button>
          </div>
        </div>
        <div class="lab-panel-foot">
          <div class="lab-telemetry"><strong>VOICE BUS:</strong> ${state.voiceLog}</div>
          <div class="lab-footer-link">
            <span>OpenXR passthrough, streaming STT/LLM/TTS &amp; capability contracts</span>
            <a class="text-link" href="/services/unity-xr-voice-ai/">Explore XR &amp; Voice AI</a>
          </div>
        </div>
      `;
    }
    bindControls();
  }

  function bindControls() {
    const q = (act) => controlsHost.querySelector(`[data-act="${act}"]`);
    if (state.tab === 'rov') {
      q('rov-valve')?.addEventListener('click', () => {
        state.rovIkMode = state.rovIkMode === 'valve' ? 'idle' : 'valve';
        if (state.rovIkMode === 'valve' && !state.rovDllMounted) state.rovDllMounted = true;
        state.rovLog = state.rovIkMode === 'valve'
          ? '2-BONE IK LOCKED: gripping yellow subsea valve rim (0.27m orbit) & applying torque'
          : 'IK VALVE RELEASED: arm stowed — fly freely with W/A/S/D or click any pipe surface for IK';
        renderControls();
      });
      q('rov-dll')?.addEventListener('click', () => {
        state.rovDllMounted = !state.rovDllMounted;
        state.rovLog = state.rovDllMounted
          ? 'MOUNTED: arm_ik.dll (analytical 2-bone IK), sonar_v2.dll, hazards.dll (+18 MB)'
          : 'UNMOUNTED: optional Addressables/DLL packages released — slim 42 MB base active';
        renderControls();
      });
      q('rov-thruster')?.addEventListener('click', () => {
        state.rovFault = state.rovFault === 'thruster' ? 'none' : 'thruster';
        state.rovLog = state.rovFault === 'thruster'
          ? '{"event":"INJECT_HAZARD","fault":"port_thruster_loss"} -> enable PID Auto-Trim to restore valve lock!'
          : 'INSTRUCTOR WEB: port thruster restored — nominal 4-thruster trim';
        renderControls();
      });
      q('rov-pid')?.addEventListener('click', () => {
        state.rovPidTrim = !state.rovPidTrim;
        state.rovLog = state.rovPidTrim
          ? 'PID AUTO-TRIM ON: counter-torque stabilizer holding level heading on 3 active thrusters'
          : 'PID AUTO-TRIM OFF: raw open-loop hydrodynamic torque exposed';
        renderControls();
      });
      q('rov-silt')?.addEventListener('click', () => {
        state.rovFault = state.rovFault === 'silt' ? 'none' : 'silt';
        state.rovLog = state.rovFault === 'silt'
          ? '{"event":"INJECT_HAZARD","env":"seabed_silt_plume","vis_m":2.1}'
          : 'INSTRUCTOR WEB: turbidity cleared — caustics & optical lasers nominal';
        renderControls();
      });
      q('rov-cam')?.addEventListener('click', () => {
        state.rovCamera = state.rovCamera === 'orbit' ? 'fpv' : 'orbit';
        applyCameraPreset('rov');
        state.rovLog = state.rovCamera === 'fpv'
          ? 'CAMERA: ROV optical pressure dome FPV · real raycast laser rangefinder active'
          : 'CAMERA: free 360-degree external orbit camera';
        renderControls();
      });
      q('rov-reset')?.addEventListener('click', () => {
        state.rovFault = 'none';
        state.rovPidTrim = false;
        state.rovIkMode = 'valve';
        state.rovDllMounted = true;
        state.rovCamera = 'orbit';
        state.rovPos.set(-0.18, -0.1, 0.32);
        state.rovVel.set(0, 0, 0);
        state.rovYaw = 0;
        applyCameraPreset('rov');
        state.rovLog = 'NOMINAL · ROV re-centered · 2-bone IK & 16-node Verlet tether active';
        renderControls();
      });
    } else if (state.tab === 'multiplayer') {
      const rttSlider = controlsHost.querySelector('[data-mp-rtt]');
      const rttVal = controlsHost.querySelector('[data-rtt-val]');
      rttSlider?.addEventListener('input', () => {
        state.mpLatencyMs = Number(rttSlider.value);
        if (rttVal) rttVal.textContent = `${state.mpLatencyMs} ms`;
      });
      const lossSlider = controlsHost.querySelector('[data-mp-loss]');
      const lossVal = controlsHost.querySelector('[data-loss-val]');
      lossSlider?.addEventListener('input', () => {
        state.mpPacketLoss = Number(lossSlider.value);
        if (lossVal) lossVal.textContent = `${state.mpPacketLoss}%`;
      });
      q('mp-auto')?.addEventListener('click', () => {
        state.mpAutoDrive = !state.mpAutoDrive;
        state.mpLog = state.mpAutoDrive
          ? 'AUTO-DRIVE ON · AI racing line active (press W/S/A/D anytime to take over)'
          : 'MANUAL DRIVE ON · hold W to accelerate, S to brake, A/D to steer, Space for DRS Boost!';
        renderControls();
      });
      q('mp-pred')?.addEventListener('click', () => {
        state.mpPrediction = !state.mpPrediction;
        state.mpLog = state.mpPrediction
          ? 'PREDICTION ON · 0ms local throttle/steering + smooth server reconciliation'
          : 'PREDICTION OFF · raw discrete server snapshots lagging behind authoritative ghost';
        renderControls();
      });
      q('mp-boost')?.addEventListener('click', () => {
        state.mpBoostTimer = 1.6;
        state.mpLog = state.mpPrediction
          ? 'DRS BOOST · Client A responds at 0ms while Server Ghost reconciles over RTT'
          : 'DRS BOOST (NO PREDICTION) · Client A visibly lags behind Server Ghost!';
        renderControls();
      });
      q('mp-cam')?.addEventListener('click', () => {
        const order = ['overview', 'chase', 'cockpit', 'broadcast'];
        state.mpCamera = order[(order.indexOf(state.mpCamera) + 1) % order.length];
        applyCameraPreset('multiplayer');
        renderControls();
      });
      q('mp-drop')?.addEventListener('click', () => {
        state.mpDisconnected = true;
        state.mpDisconnectTimer = 2.1;
        state.mpLog = 'SOCKET DROPPED · buffering local inputs · watch error graph spike then recover';
        renderControls();
      });
    } else {
      const form = controlsHost.querySelector('[data-voice-form]');
      const input = controlsHost.querySelector('[data-voice-input]');
      input?.addEventListener('input', () => {
        state.voiceInputDraft = input.value;
      });
      form?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const txt = (input?.value || '').trim();
        if (!txt) return;
        state.voiceInputDraft = '';
        handleUserUtterance(txt, false);
      });
      q('v-stt')?.addEventListener('click', () => {
        voiceDemo.toggleLiveStt(state, renderControls, (spoken) => handleUserUtterance(spoken, true));
      });
      q('v-scan')?.addEventListener('click', () => runSpatialContract('scan'));
      q('v-spawn')?.addEventListener('click', () => runSpatialContract(state.voiceCadSpawned ? 'clear' : 'spawn'));
      q('v-env')?.addEventListener('click', () => runSpatialContract(state.voiceEnv === 'mr' ? 'env_vr' : 'env_mr'));
      q('v-barge')?.addEventListener('click', () => triggerBargeIn('MANUAL'));
      q('v-mode')?.addEventListener('click', () => {
        state.voiceStreaming = !state.voiceStreaming;
        state.voiceLog = state.voiceStreaming
          ? 'MODE: Streaming pipeline (~420ms to start Neural TTS & 3D action)'
          : 'MODE: Blocking wait (~2.45s stall before starting Neural TTS & 3D action)';
        renderControls();
      });
      q('v-tts')?.addEventListener('click', () => {
        state.voiceTtsOn = !state.voiceTtsOn;
        if (!state.voiceTtsOn) voiceDemo.stopNeuralSpeech();
        state.voiceLog = state.voiceTtsOn
          ? 'NEURAL TTS ON · studio Kokoro-82M neural voice playback enabled'
          : 'NEURAL TTS MUTED · silent 3D waveform & spatial UI mode';
        renderControls();
      });
      q('v-rt')?.addEventListener('click', () => {
        voiceDemo.loadRealtimeTts(state, renderControls);
      });
    }
  }

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      voiceDemo.stopNeuralSpeech();
      if (state.voiceSttListening) voiceDemo.stopLiveStt(state);
      state.tab = btn.dataset.labTab;
      tabs.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      applyCameraPreset(state.tab);
      renderControls();
    });
  });

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    state.t += dt;

    if (state.tab === 'rov') {
      const { statusText, statusTone } = rovDemo.update(dt, state, keys, camera, controls, controlsHost);
      setStatus(statusText, statusTone);
      renderer.render(rovDemo.scene, camera);
    } else if (state.tab === 'multiplayer') {
      const { statusText, statusTone } = raceDemo.update(dt, now, state, keys, camera, controls, controlsHost, renderControls);
      setStatus(statusText, statusTone);
      renderer.render(raceDemo.scene, camera);
    } else {
      const { statusText, statusTone } = voiceDemo.update(dt, state, pointer, controls, renderControls);
      setStatus(statusText, statusTone);
      renderer.render(voiceDemo.scene, camera);
    }
  }

  tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.labTab === state.tab)));
  renderControls();
  requestAnimationFrame(animate);
}
