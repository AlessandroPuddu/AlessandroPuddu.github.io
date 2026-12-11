import * as THREE from '../vendor/three/three.module.min.js';

export const SPATIAL_CONTRACTS = {
  scan: {
    user: 'Scan this room with OpenXR Scene Mesh and lock spatial anchors.',
    schema: '{"action":"OPENXR_SCENE_SCAN","mesh":"lidar_planes","anchors":3,"validated":true}',
    reply:
      'Executing OpenXR scene mesh sweep. Detected horizontal desk anchor, floor plane, and room boundary mesh. Spatial anchors are locked at 90 Hz.',
    audio: '/assets/audio/aria-scan.mp3'
  },
  spawn: {
    user: 'Spawn the 3D turbine CAD hologram on the desk anchor for inspection.',
    schema: '{"action":"SPAWN_SPATIAL_CAD","prefab":"turbine_assembly","anchor":"desk_center"}',
    reply:
      'Capability contract verified. Instantiating interactive 3D turbine hologram on the desk anchor, with gaze tracking locked onto the target.',
    audio: '/assets/audio/aria-spawn.mp3'
  },
  clear: {
    user: 'Clear the 3D turbine hologram from the desk anchor.',
    schema: '{"action":"UNLOAD_SPATIAL_CAD","anchor":"desk_center","memory_freed":true}',
    reply: 'Spatial anchor cleared. Turbine hologram unloaded from scene memory cleanly.',
    audio: '/assets/audio/aria-clear.mp3'
  },
  env_vr: {
    user: 'Switch to the full VR training stage.',
    schema: '{"action":"SET_XR_ENVIRONMENT","mode":"vr_stage","foveation":"high"}',
    reply:
      'Transitioning OpenXR composition layers into the full VR training stage. Lighting rig and spatial reflections updated with zero frame drops.',
    audio: '/assets/audio/aria-env-vr.mp3'
  },
  env_mr: {
    user: 'Restore Quest 3 Mixed Reality passthrough.',
    schema: '{"action":"SET_XR_ENVIRONMENT","mode":"quest3_mr_passthrough","mesh":true}',
    reply: 'Restoring Quest 3 mixed reality passthrough. Spatial room mesh and daylight anchors are active.',
    audio: '/assets/audio/aria-env-mr.mp3'
  },
  barge: {
    user: 'Stop — cancel current action and hold listening state.',
    schema: '{"action":"BARGE_IN_CANCEL","flush_ms":32,"state":"listening"}',
    reply: 'Barge-in received. Active audio buffer flushed in 32 ms. Ready for your next command.',
    audio: '/assets/audio/aria-barge.mp3'
  },
  unknown: {
    user: 'Unrecognized spatial intent.',
    schema: '{"action":"REJECT_UNGUARDED","reason":"no_matching_capability","safe":true}',
    reply:
      'Input received and validated against the capability contract. Ask me to scan the room, spawn the turbine hologram, or switch between mixed reality and VR.',
    audio: '/assets/audio/aria-unknown.mp3'
  }
};

export function routeNaturalCommand(transcript, currentEnv, cadSpawned) {
  const t = (transcript || '').toLowerCase();
  if (/(stop|cancel|wait|quiet|shut|interrupt|hold)/.test(t)) return 'barge';
  if (/(scan|lidar|mesh|room|anchor|map)/.test(t)) return 'scan';
  if (/(clear|remove|hide|delete|unload|destroy)/.test(t)) return 'clear';
  if (/(spawn|turbine|hologram|cad|model|show|object|create|inspect)/.test(t)) return cadSpawned ? 'clear' : 'spawn';
  if (/(vr|virtual|dark|stage|night|immersive)/.test(t)) return 'env_vr';
  if (/(mr|mixed|passthrough|day|light|desk|real)/.test(t)) return 'env_mr';
  if (/(switch|toggle|mode|space|environment)/.test(t)) return currentEnv === 'mr' ? 'env_vr' : 'env_mr';
  return 'unknown';
}

function createVisorRenderer() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function draw(phase, time, gazeX, gazeY, liveBins, isLiveSpectrum) {
    ctx.fillStyle = '#060c18';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }

    const palette =
      phase === 'listening'
        ? { main: '#2dd4bf', label: 'STT · LISTENING LIVE' }
        : phase === 'thinking'
          ? { main: '#f59e0b', label: 'CONTRACT · VALIDATING' }
          : phase === 'speaking'
            ? { main: '#38bdf8', label: 'NEURAL TTS · SPEAKING' }
            : phase === 'interrupted'
              ? { main: '#fb7185', label: 'BARGE-IN · FLUSHED' }
              : { main: '#38bdf8', label: 'OPENXR · READY' };

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(palette.label, 28, 30);
    ctx.fillText('90 HZ · MR', 402, 30);

    const blinkCycle = time % 4.3;
    const isBlinking = phase === 'idle' && blinkCycle > 4.16;
    const eyeH = isBlinking ? 4 : phase === 'speaking' ? 28 : 34;
    // gazeX > 0 = right, gazeY < 0 = UP, gazeY > 0 = DOWN (matches 2D canvas coordinates!)
    const ox = Math.max(-28, Math.min(28, gazeX * 26));
    const oy = Math.max(-18, Math.min(18, gazeY * 22));

    ctx.save();
    ctx.shadowColor = palette.main;
    ctx.shadowBlur = 18;
    ctx.fillStyle = palette.main;

    [-88, 88].forEach((dx) => {
      const cx = 256 + dx + ox;
      const cy = 104 + oy;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(cx - 28, cy - eyeH / 2, 56, eyeH, 14);
      } else {
        ctx.rect(cx - 28, cy - eyeH / 2, 56, eyeH);
      }
      ctx.fill();

      if (!isBlinking) {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(cx + ox * 0.25, cy + oy * 0.2 - 3, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.main;
      }
    });
    ctx.restore();

    // 22-band Audio-Reactive FFT Equalizer (driven by real Neural TTS MP3 or Live Mic FFT!)
    const barCount = 22;
    const startX = 76;
    const gap = 16.5;
    const baseY = 196;
    ctx.fillStyle = palette.main;
    ctx.shadowColor = palette.main;
    ctx.shadowBlur = 10;

    for (let i = 0; i < barCount; i++) {
      const norm = (i / (barCount - 1)) * 2 - 1;
      const env = Math.max(0.24, 1 - norm * norm * 0.78);
      let h = 5;
      if (isLiveSpectrum && liveBins && liveBins.length >= barCount) {
        const idx = Math.min(liveBins.length - 1, Math.floor(i * 0.85) + 1);
        const amp = liveBins[idx] / 255;
        h = 6 + amp * 64 * env;
      } else if (phase === 'speaking') {
        const wave = Math.abs(Math.sin(time * 13 + i * 0.7) * Math.cos(time * 7.2 - i * 0.34));
        h = 8 + wave * 48 * env;
      } else if (phase === 'listening') {
        const wave = Math.abs(Math.sin(time * 9 + i * 0.5));
        h = 6 + wave * 28 * env;
      } else if (phase === 'thinking') {
        const pulse = Math.max(0, Math.sin(time * 8 - i * 0.45));
        h = 6 + pulse * 24 * env;
      } else if (phase === 'interrupted') {
        h = 18 * env;
      } else {
        h = 4 + Math.abs(Math.sin(time * 2.2 + i * 0.35)) * 6 * env;
      }
      ctx.fillRect(startX + i * gap, baseY - h / 2, 9, h);
    }
    ctx.shadowBlur = 0;
    texture.needsUpdate = true;
  }

  return { texture, draw };
}

function createSpatialPanelRenderer() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function wrapLines(text, maxWidth) {
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? `${cur} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function draw(state) {
    ctx.clearRect(0, 0, 640, 440);

    const bg = ctx.createLinearGradient(0, 0, 640, 440);
    bg.addColorStop(0, 'rgba(10, 17, 31, 0.94)');
    bg.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
    ctx.fillStyle = bg;
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(8, 8, 624, 424, 24);
      ctx.fill();
    } else {
      ctx.fillRect(8, 8, 624, 424);
    }

    ctx.strokeStyle = state.voicePhase === 'interrupted' ? '#fb7185' : 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = 3;
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(8, 8, 624, 424, 24);
      ctx.stroke();
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('UNITY 6 WORLD-SPACE UI TOOLKIT · VOICE & CONTRACTS', 34, 42);

    const modeBadge = state.voiceStreaming ? 'STREAMING · 420MS TTFA' : 'BLOCKING · 2.45S STALL';
    ctx.fillStyle = state.voiceStreaming ? 'rgba(16, 185, 129, 0.22)' : 'rgba(245, 158, 11, 0.22)';
    ctx.fillRect(34, 56, 250, 26);
    ctx.fillStyle = state.voiceStreaming ? '#34d399' : '#fbbf24';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(modeBadge, 46, 74);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(state.voiceTtsOn ? 'NEURAL TTS: ON' : 'NEURAL TTS: MUTED', 442, 74);

    // 3 Pipeline Stage Boxes
    const stages = [
      { id: 'listening', title: '01 LIVE STT', val: state.voiceSttMs ? `${state.voiceSttMs}ms` : 'READY' },
      { id: 'thinking', title: '02 SCHEMA', val: state.voiceLlmMs ? `${state.voiceLlmMs}ms` : 'VALID' },
      { id: 'speaking', title: '03 NEURAL TTS', val: state.voiceTtfaMs ? `${state.voiceTtfaMs}ms` : 'IDLE' }
    ];
    stages.forEach((st, idx) => {
      const x = 34 + idx * 194;
      const active = state.voicePhase === st.id;
      ctx.fillStyle = active ? 'rgba(37, 99, 235, 0.36)' : 'rgba(30, 41, 59, 0.78)';
      ctx.strokeStyle = active ? '#60a5fa' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2;
      ctx.fillRect(x, 96, 180, 54);
      ctx.strokeRect(x, 96, 180, 54);

      ctx.fillStyle = active ? '#93c5fd' : '#94a3b8';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(st.title, x + 12, 116);
      ctx.fillStyle = active ? '#ffffff' : '#e2e8f0';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(st.val, x + 12, 140);
    });

    // Live STT Transcript Input Box
    ctx.fillStyle = 'rgba(30, 41, 59, 0.62)';
    ctx.fillRect(34, 162, 572, 46);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(state.voiceSttListening ? 'LIVE MICROPHONE STT (SPEAK NOW):' : 'USER INPUT / STT TRANSCRIPT:', 46, 179);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '15px sans-serif';
    const userLines = wrapLines(state.voiceUserText, 544);
    ctx.fillText(userLines[0] || '', 46, 199);

    // Validated Typed JSON Action Contract Box
    ctx.fillStyle = 'rgba(13, 35, 54, 0.9)';
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(34, 218, 572, 60);
    ctx.strokeRect(34, 218, 572, 60);
    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('VALIDATED CAPABILITY CONTRACT (JSON -> UNITY SCENE):', 46, 236);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '12.5px monospace';
    const schemaLines = wrapLines(state.voiceSchemaText, 544);
    schemaLines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 46, 254 + i * 16));

    // Neural TTS Response Stream Box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(34, 288, 572, 102);
    ctx.strokeRect(34, 288, 572, 102);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('ARIA-XR NEURAL RESPONSE:', 46, 306);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '16px sans-serif';
    const replyDisplay =
      state.voicePhase === 'thinking' && !state.voiceStreaming
        ? 'Blocking wait: stalling ~2.45s for full LLM completion before speaking...'
        : state.voiceVisibleText || 'Click an Action Contract or Speak a Command (Live STT).';
    const rLines = wrapLines(replyDisplay, 544);
    rLines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, 46, 330 + i * 22);
    });

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('STUDIO NEURAL TTS (KOKORO-82M) · WEB SPEECH STT · VAD BARGE-IN', 34, 414);
    texture.needsUpdate = true;
  }

  return { texture, draw };
}

export function buildVoiceScene(envMap) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe4ef);
  scene.fog = new THREE.FogExp2(0xdbe4ef, 0.045);
  scene.environment = envMap;

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.position.set(5, 9, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
  rimLight.position.set(-6, 4, -5);
  scene.add(rimLight);

  const accentGlow = new THREE.PointLight(0x2dd4bf, 1.8, 9);
  accentGlow.position.set(-0.9, 0.2, 1.2);
  scene.add(accentGlow);

  // Switchable Quest 3 MR Passthrough Room <-> Full VR Stage
  const roomMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.9, metalness: 0.05, side: THREE.BackSide });
  const roomBox = new THREE.Mesh(new THREE.BoxGeometry(15, 9, 15), roomMat);
  roomBox.position.y = 2.4;
  scene.add(roomBox);

  const lidarMesh = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 8.6, 14.6, 8, 5, 8),
    new THREE.MeshBasicMaterial({ color: 0x0284c7, wireframe: true, transparent: true, opacity: 0.16 })
  );
  lidarMesh.position.y = 2.4;
  scene.add(lidarMesh);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.15 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.16, 48), floorMat);
  floor.position.y = -1.72;
  floor.receiveShadow = true;
  scene.add(floor);

  const mrGrid = new THREE.GridHelper(13, 26, 0x0284c7, 0x94a3b8);
  mrGrid.position.y = -1.63;
  scene.add(mrGrid);

  const propMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72, metalness: 0.18 });
  const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 2.3), propMat);
  deskSlab.position.set(0.25, -1.56, -0.05);
  deskSlab.receiveShadow = true;
  scene.add(deskSlab);

  // Volumetric OpenXR LiDAR Scan Ring + Desk Spatial Anchor Wireframe
  const scanRingMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 64), scanRingMat);
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.position.set(0.25, -1.48, 0);
  scene.add(scanRing);

  const anchorBoxMat = new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0 });
  const deskAnchorWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.88, 0.24, 2.38)), anchorBoxMat);
  deskAnchorWire.position.set(0.25, -1.5, -0.05);
  scene.add(deskAnchorWire);

  // Spawnable 3D Holographic CAD Turbine Assembly
  const cadGroup = new THREE.Group();
  cadGroup.position.set(0.32, -0.92, 0.42);
  cadGroup.scale.setScalar(0.001);
  cadGroup.visible = false;
  scene.add(cadGroup);

  const cadSolidMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    metalness: 0.7,
    roughness: 0.22,
    transparent: true,
    opacity: 0.78
  });
  const cadWireMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true, transparent: true, opacity: 0.55 });
  const cadPedestal = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.018, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.85 })
  );
  cadPedestal.rotation.x = Math.PI / 2;
  cadPedestal.position.y = -0.52;
  cadGroup.add(cadPedestal);

  const rotorSpinGroup = new THREE.Group();
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 20), cadSolidMat);
  rotorHub.rotation.z = Math.PI / 2;
  rotorSpinGroup.add(rotorHub);
  for (let b = 0; b < 8; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.03), cadSolidMat);
    const a = (b / 8) * Math.PI * 2;
    blade.position.set(0, Math.cos(a) * 0.24, Math.sin(a) * 0.24);
    blade.rotation.x = a;
    blade.rotation.y = 0.42;
    rotorSpinGroup.add(blade);
  }
  const shroudWire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 20, 2, true), cadWireMat);
  shroudWire.rotation.z = Math.PI / 2;
  cadGroup.add(rotorSpinGroup, shroudWire);

  // Precision PBR 3D Spatial Companion ("ARIA-XR")
  const botRoot = new THREE.Group();
  botRoot.position.set(-1.22, -0.05, 0.08);
  scene.add(botRoot);

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.08,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12
  });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.24 });
  const accentRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.6,
    roughness: 0.2
  });

  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.14, 36), titaniumMat);
  basePlate.position.y = -1.42;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  botRoot.add(basePlate);

  const baseGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.024, 12, 48), accentRingMat);
  baseGlowRing.rotation.x = Math.PI / 2;
  baseGlowRing.position.y = -1.35;
  botRoot.add(baseGlowRing);

  const hoverGroup = new THREE.Group();
  botRoot.add(hoverGroup);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.42, 32), ceramicMat);
  collar.position.y = -0.78;
  collar.castShadow = true;
  hoverGroup.add(collar);

  const collarBand = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.03, 12, 36), accentRingMat);
  collarBand.rotation.x = Math.PI / 2;
  collarBand.position.y = -0.62;
  hoverGroup.add(collarBand);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 20), titaniumMat);
  neck.position.y = -0.42;
  hoverGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.18, 0);
  hoverGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.76, 36, 28), ceramicMat);
  cranium.scale.set(1.06, 0.88, 0.94);
  cranium.castShadow = true;
  headGroup.add(cranium);

  [-0.82, 0.82].forEach((x) => {
    const earOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24), titaniumMat);
    earOuter.rotation.z = Math.PI / 2;
    earOuter.position.set(x, 0, -0.02);
    headGroup.add(earOuter);

    const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 10, 24), accentRingMat);
    earRing.rotation.y = Math.PI / 2;
    earRing.position.set(x + Math.sign(x) * 0.075, 0, -0.02);
    headGroup.add(earRing);
  });

  const visorRenderer = createVisorRenderer();
  const visorGeo = new THREE.SphereGeometry(0.785, 40, 24, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.4);
  const visorMat = new THREE.MeshPhysicalMaterial({
    map: visorRenderer.texture,
    emissive: 0xffffff,
    emissiveMap: visorRenderer.texture,
    emissiveIntensity: 0.95,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.scale.set(1.06, 0.88, 0.96);
  headGroup.add(visor);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.026, 12, 44), titaniumMat);
  bezel.position.set(0, 0, 0.37);
  bezel.scale.set(1.05, 0.66, 1);
  headGroup.add(bezel);

  const orbitRingA = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.013, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.52 })
  );
  orbitRingA.rotation.x = Math.PI * 0.44;
  hoverGroup.add(orbitRingA);

  const orbitRingB = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.01, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.36 })
  );
  orbitRingB.rotation.x = Math.PI * 0.58;
  orbitRingB.rotation.y = 0.4;
  hoverGroup.add(orbitRingB);

  // Floating 3D World-Space Unity UI Toolkit Glass Panel
  const panelRenderer = createSpatialPanelRenderer();
  const panelGroup = new THREE.Group();
  panelGroup.position.set(1.32, 0.12, 0.02);
  panelGroup.rotation.y = -0.22;
  scene.add(panelGroup);

  const panelPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.36, 1.62),
    new THREE.MeshBasicMaterial({ map: panelRenderer.texture, transparent: true, side: THREE.DoubleSide })
  );
  panelGroup.add(panelPlane);

  const panelBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 1.68, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25, transparent: true, opacity: 0.55 })
  );
  panelBack.position.z = -0.025;
  panelGroup.add(panelBack);

  const linkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, -0.62, 0.14),
    new THREE.Vector3(0.32, -0.78, 0.25),
    new THREE.Vector3(1.04, -0.52, 0.15)
  ]);
  const linkTube = new THREE.Mesh(
    new THREE.TubeGeometry(linkCurve, 20, 0.012, 8, false),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
  );
  scene.add(linkTube);

  // --- STUDIO NEURAL TTS ENGINE (Instant Kokoro-82M Clips + On-Demand Realtime In-Browser Kokoro-82M ONNX!) ---
  let audioCtx = null;
  let ttsAnalyser = null;
  let ttsBins = null;
  let activeTtsSource = null;
  let ttsPlaying = false;
  let realtimeEngine = null;
  let realtimeLoading = false;
  const audioBufferCache = new Map();

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      ttsAnalyser = audioCtx.createAnalyser();
      ttsAnalyser.fftSize = 64;
      ttsAnalyser.smoothingTimeConstant = 0.65;
      ttsAnalyser.connect(audioCtx.destination);
      ttsBins = new Uint8Array(ttsAnalyser.frequencyBinCount);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function stopNeuralSpeech() {
    if (activeTtsSource) {
      try {
        activeTtsSource.onended = null;
        activeTtsSource.stop();
        activeTtsSource.disconnect();
      } catch (_) {}
      activeTtsSource = null;
    }
    ttsPlaying = false;
  }

  function playAudioBuffer(buf) {
    const ctx = ensureAudioCtx();
    if (!ctx || !ttsAnalyser || !buf) return;
    stopNeuralSpeech();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ttsAnalyser);
    src.onended = () => {
      if (activeTtsSource === src) {
        activeTtsSource = null;
        ttsPlaying = false;
      }
    };
    activeTtsSource = src;
    ttsPlaying = true;
    src.start(0);
  }

  async function playNeuralClip(url, enabled) {
    stopNeuralSpeech();
    if (!enabled || !url) return;
    const ctx = ensureAudioCtx();
    if (!ctx || !ttsAnalyser) return;
    try {
      let buf = audioBufferCache.get(url);
      if (!buf) {
        const res = await fetch(url);
        if (!res.ok) return;
        const ab = await res.arrayBuffer();
        buf = await ctx.decodeAudioData(ab);
        audioBufferCache.set(url, buf);
      }
      playAudioBuffer(buf);
    } catch (_) {
      ttsPlaying = false;
    }
  }

  async function loadRealtimeTts(state, onProgress) {
    if (realtimeEngine) return realtimeEngine;
    if (realtimeLoading) return null;
    realtimeLoading = true;
    state.voiceRealtimeStatus = 'loading';
    state.voiceLog = 'LOADING REALTIME NEURAL TTS: Kokoro-82M ONNX (q8/WASM, cached after first load)...';
    onProgress();
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm');
      realtimeEngine = await mod.KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info) => {
          if (info && typeof info.progress === 'number') {
            const pct = Math.round(info.progress);
            state.voiceLog = `LOADING KOKORO-82M IN BROWSER: ${pct}% (${info.file || 'onnx'})`;
            onProgress();
          }
        }
      });
      state.voiceRealtimeStatus = 'ready';
      state.voiceLog = 'REALTIME NEURAL TTS READY (Kokoro-82M ONNX in browser) · type any custom text to synthesize live!';
      realtimeLoading = false;
      onProgress();
      return realtimeEngine;
    } catch (err) {
      realtimeLoading = false;
      state.voiceRealtimeStatus = 'error';
      state.voiceLog = 'REALTIME ONNX LOAD BLOCKED/OFFLINE · studio neural clips for spatial commands remain active';
      onProgress();
      return null;
    }
  }

  async function speakRealtimeText(text, state, onUiSync) {
    stopNeuralSpeech();
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    let engine = realtimeEngine;
    if (!engine) {
      engine = await loadRealtimeTts(state, onUiSync);
      if (!engine) {
        await playNeuralClip('/assets/audio/aria-unknown.mp3', state.voiceTtsOn);
        return;
      }
    }
    state.voicePhase = 'thinking';
    state.voiceLog = `SYNTHESIZING REALTIME NEURAL TTS IN BROWSER: "${text.slice(0, 60)}"...`;
    onUiSync();
    const t0 = performance.now();
    try {
      const out = await engine.generate(text, { voice: 'af_heart' });
      const synthMs = Math.round(performance.now() - t0);
      const sr = out.sampling_rate || 24000;
      const samples = out.audio;
      const buf = ctx.createBuffer(1, samples.length, sr);
      buf.copyToChannel(samples, 0);
      state.voicePhase = 'speaking';
      state.voiceTtfaMs = synthMs;
      state.voiceFullText = text;
      state.voiceVisibleText = text;
      state.voiceActive = true;
      state.voiceElapsed = state.voiceStreaming ? 0.45 : 2.5;
      state.voiceLog = `REALTIME NEURAL TTS SPOKEN (${synthMs}ms local ONNX synthesis · live 60 FPS FFT lip-sync)`;
      if (state.voiceTtsOn) playAudioBuffer(buf);
      onUiSync();
    } catch (_) {
      state.voicePhase = 'idle';
      state.voiceLog = 'REALTIME TTS SYNTHESIS ERROR · try shorter English text';
      onUiSync();
    }
  }

  // --- BULLETPROOF DUAL-PATH LIVE STT: Synchronous Web Speech API -> Automatic Local In-Browser Whisper-Tiny-EN ONNX Fallback! ---
  let micStream = null;
  let micAnalyser = null;
  let micBins = null;
  let recognition = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let whisperPipeline = null;
  let whisperLoading = false;
  let forceLocalWhisper = false;
  let silenceTimerSec = 0;
  let heardVoiceInClip = false;

  async function ensureWhisper(state, onUiSync) {
    if (whisperPipeline) return whisperPipeline;
    if (whisperLoading) return null;
    whisperLoading = true;
    state.voiceLog = 'LOADING LOCAL WHISPER-TINY-EN ONNX STT (one-time ~40MB browser cache)...';
    onUiSync();
    try {
      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/+esm');
      whisperPipeline = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny.en', {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info) => {
          if (info && typeof info.progress === 'number') {
            state.voiceLog = `LOADING LOCAL WHISPER STT: ${Math.round(info.progress)}% (${info.file || 'onnx'})`;
            onUiSync();
          }
        }
      });
      whisperLoading = false;
      return whisperPipeline;
    } catch (_) {
      whisperLoading = false;
      state.voiceLog = 'WHISPER ONNX LOAD FAILED (offline/blocked) · use the text input or Action buttons';
      onUiSync();
      return null;
    }
  }

  async function decodeTo16kMono(blob) {
    const ab = await blob.arrayBuffer();
    const ctx = ensureAudioCtx();
    const decoded = await ctx.decodeAudioData(ab.slice(0));
    const targetRate = 16000;
    const targetLen = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, targetLen, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  }

  async function startWhisperRecording(state, onUiSync, onRecognizedTranscript) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      state.voiceLog = 'MIC UNAVAILABLE · type a command below or click an Action button';
      onUiSync();
      return;
    }
    try {
      const ctx = ensureAudioCtx();
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (ctx) {
        const src = ctx.createMediaStreamSource(micStream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 64;
        micAnalyser.smoothingTimeConstant = 0.7;
        src.connect(micAnalyser);
        micBins = new Uint8Array(micAnalyser.frequencyBinCount);
      }
      recordedChunks = [];
      silenceTimerSec = 0;
      heardVoiceInClip = false;
      mediaRecorder = new MediaRecorder(micStream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunks.push(e.data);
      };
      mediaRecorder.onstop = async () => {
        const chunks = recordedChunks.slice();
        recordedChunks = [];
        stopLiveStt(state);
        if (!chunks.length) {
          onUiSync();
          return;
        }
        state.voicePhase = 'thinking';
        state.voiceUserText = 'Transcribing your voice locally with Whisper-Tiny-EN...';
        onUiSync();
        try {
          const blob = new Blob(chunks, { type: chunks[0].type || 'audio/webm' });
          const [pcm16k, asr] = await Promise.all([decodeTo16kMono(blob), ensureWhisper(state, onUiSync)]);
          if (!asr) return;
          const t0 = performance.now();
          const res = await asr(pcm16k);
          const ms = Math.round(performance.now() - t0);
          const transcript = (res && res.text ? res.text : '').replace(/\[.*?\]/g, '').trim();
          if (transcript) {
            state.voiceSttMs = ms;
            state.voiceLog = `LOCAL WHISPER STT (${ms}ms): "${transcript}"`;
            onRecognizedTranscript(transcript);
          } else {
            state.voicePhase = 'idle';
            state.voiceLog = 'NO SPEECH DETECTED · click Speak and try saying "Scan the room" or "Spawn turbine"';
            onUiSync();
          }
        } catch (_) {
          state.voicePhase = 'idle';
          state.voiceLog = 'LOCAL WHISPER DECODE ERROR · try speaking again or type in the box below';
          onUiSync();
        }
      };
      mediaRecorder.start();
      state.voiceSttListening = true;
      state.voiceSttMode = 'whisper';
      state.voicePhase = 'listening';
      state.voiceUserText = 'Recording mic (Local Whisper STT)... speak, then pause or click Stop';
      state.voiceLog = 'LOCAL WHISPER MIC RECORDING · speak now, then pause ~1.3s or click Stop to transcribe';
      onUiSync();
      // Begin pre-warming Whisper ONNX right while the user is speaking!
      ensureWhisper(state, () => {});
    } catch (_) {
      stopLiveStt(state);
      state.voiceLog = 'MIC PERMISSION DECLINED · type a command below or click an Action button';
      onUiSync();
    }
  }

  function toggleLiveStt(state, onUiSync, onRecognizedTranscript) {
    if (state.voiceSttListening) {
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        return;
      }
      stopLiveStt(state);
      onUiSync();
      return;
    }

    stopNeuralSpeech();
    const SpeechRec = !forceLocalWhisper && (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (SpeechRec) {
      // IMPORTANT: Start Web Speech API SYNCHRONOUSLY inside click gesture (no prior await getUserMedia conflict!)
      try {
        recognition = new SpeechRec();
        recognition.lang = 'en-US';
        recognition.interimResults = true;
        recognition.continuous = false;
        state.voiceSttListening = true;
        state.voiceSttMode = 'webspeech';
        state.voicePhase = 'listening';
        state.voiceUserText = 'Listening... say "Scan the room", "Spawn turbine", or "Switch to VR"';
        state.voiceLog = 'LIVE STT ACTIVE · speak naturally into your microphone now';
        onUiSync();

        recognition.onresult = (ev) => {
          let interim = '';
          let finalText = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const txt = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) finalText += txt;
            else interim += txt;
          }
          if (interim) state.voiceUserText = interim;
          if (finalText.trim()) {
            stopLiveStt(state);
            onRecognizedTranscript(finalText.trim());
          }
        };
        recognition.onerror = (ev) => {
          const err = ev.error || 'unknown';
          stopLiveStt(state);
          // Automatic seamless fallback to Local In-Browser Whisper STT in Electron / WebView / Brave / Chromium!
          if (err === 'network' || err === 'service-not-allowed' || err === 'audio-capture' || err === 'aborted') {
            forceLocalWhisper = true;
            state.voiceLog = `WEB SPEECH UNAVAILABLE (${err}) · switching seamlessly to Local Whisper STT...`;
            onUiSync();
            startWhisperRecording(state, onUiSync, onRecognizedTranscript);
          } else {
            state.voicePhase = 'idle';
            state.voiceLog = `STT ENDED (${err}) · click Speak again or type in the box below`;
            onUiSync();
          }
        };
        recognition.onend = () => {
          if (state.voiceSttListening && state.voiceSttMode === 'webspeech') {
            stopLiveStt(state);
            onUiSync();
          }
        };
        recognition.start();
        return;
      } catch (_) {
        forceLocalWhisper = true;
        stopLiveStt(state);
      }
    }

    // Fallback directly to Local In-Browser Whisper-Tiny-EN STT
    startWhisperRecording(state, onUiSync, onRecognizedTranscript);
  }

  function stopLiveStt(state) {
    if (recognition) {
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }
    if (mediaRecorder) {
      try {
        if (mediaRecorder.state === 'recording') {
          mediaRecorder.onstop = null;
          mediaRecorder.stop();
        }
      } catch (_) {}
      mediaRecorder = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micAnalyser = null;
    micBins = null;
    if (state) {
      state.voiceSttListening = false;
      state.voiceSttMode = null;
    }
  }

  let lastPanelKey = '';

  function update(dt, state, pointer, controls, onUiSync) {
    // Capture real FFT spectrum from either active Neural TTS MP3 OR Live Mic!
    let liveBins = null;
    let isLiveSpectrum = false;
    if (ttsPlaying && ttsAnalyser && ttsBins) {
      ttsAnalyser.getByteFrequencyData(ttsBins);
      liveBins = ttsBins;
      isLiveSpectrum = true;
    } else if (state.voiceSttListening && micAnalyser && micBins) {
      micAnalyser.getByteFrequencyData(micBins);
      liveBins = micBins;
      isLiveSpectrum = true;
      // Auto end-of-speech silence detector for Local Whisper STT recording (~1.3s pause after speaking!)
      if (state.voiceSttMode === 'whisper' && mediaRecorder && mediaRecorder.state === 'recording') {
        let sum = 0;
        for (let i = 0; i < micBins.length; i++) sum += micBins[i];
        const avgLevel = sum / (micBins.length * 255);
        if (avgLevel > 0.08) {
          heardVoiceInClip = true;
          silenceTimerSec = 0;
        } else if (heardVoiceInClip) {
          silenceTimerSec += dt;
          if (silenceTimerSec > 1.35) {
            mediaRecorder.stop();
          }
        }
      }
    }

    // Smooth MR Passthrough <-> Full VR Stage lighting transition
    const targetVr = state.voiceEnv === 'vr' ? 1 : 0;
    state.voiceEnvBlend += (targetVr - state.voiceEnvBlend) * 0.08;
    const b = state.voiceEnvBlend;

    const mrBg = new THREE.Color(0xdbe4ef);
    const vrBg = new THREE.Color(0x070d19);
    const curBg = mrBg.clone().lerp(vrBg, b);
    scene.background.copy(curBg);
    scene.fog.color.copy(curBg);
    roomMat.color.copy(new THREE.Color(0xe6edf5).lerp(new THREE.Color(0x0b1222), b));
    floorMat.color.copy(new THREE.Color(0xcbd5e1).lerp(new THREE.Color(0x111a2e), b));
    propMat.color.copy(new THREE.Color(0x94a3b8).lerp(new THREE.Color(0x1e293b), b));
    hemi.intensity = 1.08 - b * 0.42;
    keyLight.intensity = 2.15 - b * 0.45;
    rimLight.intensity = 1.2 + b * 1.4;

    // Volumetric OpenXR LiDAR Room Scan Sweep
    if (state.voiceScanTimer > 0) {
      state.voiceScanTimer = Math.max(0, state.voiceScanTimer - dt);
      const prog = 1 - state.voiceScanTimer / 2.2;
      scanRing.scale.setScalar(0.5 + prog * 6.2);
      scanRingMat.opacity = Math.sin(prog * Math.PI) * 0.85;
      lidarMesh.material.opacity = 0.16 + Math.sin(prog * Math.PI) * 0.42;
      lidarMesh.material.color.setHex(0x2dd4bf);
      anchorBoxMat.opacity = Math.min(0.9, prog * 1.6);
    } else {
      scanRingMat.opacity = 0;
      lidarMesh.material.opacity = 0.16 * (1 - b * 0.65);
      lidarMesh.material.color.setHex(b > 0.5 ? 0x38bdf8 : 0x0284c7);
      anchorBoxMat.opacity = state.voiceAnchorsLocked ? 0.65 : 0;
    }

    // Spawned 3D Holographic CAD Turbine Animation
    const targetCad = state.voiceCadSpawned ? 1 : 0;
    state.voiceCadScale += (targetCad - state.voiceCadScale) * 0.11;
    cadGroup.visible = state.voiceCadScale > 0.02;
    if (cadGroup.visible) {
      cadGroup.scale.setScalar(state.voiceCadScale);
      cadGroup.position.y = -0.92 + Math.sin(state.t * 2.1) * 0.05;
      rotorSpinGroup.rotation.x += dt * 2.8;
      cadGroup.rotation.y += dt * 0.45;
    }

    // Streaming vs Blocking Pipeline State Machine + Studio Neural TTS Playback!
    if (state.voiceActive) {
      state.voiceElapsed += dt;
      const e = state.voiceElapsed;
      const sttEnd = 0.14;
      const execStart = state.voiceStreaming ? 0.42 : 2.45;

      if (e < sttEnd) {
        if (state.voicePhase !== 'listening') {
          state.voicePhase = 'listening';
          state.voiceSttMs = Math.round(e * 1000);
          onUiSync();
        }
      } else if (e < execStart) {
        if (state.voicePhase !== 'thinking') {
          state.voicePhase = 'thinking';
          state.voiceSttMs = 140;
          onUiSync();
        }
        state.voiceLlmMs = Math.round((e - sttEnd) * 1000);
      } else {
        if (state.voicePhase !== 'speaking') {
          state.voicePhase = 'speaking';
          state.voiceLlmMs = state.voiceStreaming ? 280 : 2310;
          state.voiceTtfaMs = Math.round(execStart * 1000);
          // Execute the validated 3D Unity spatial action!
          if (state.voicePendingAction === 'scan') {
            state.voiceScanTimer = 2.2;
            state.voiceAnchorsLocked = true;
          } else if (state.voicePendingAction === 'spawn') {
            state.voiceCadSpawned = true;
          } else if (state.voicePendingAction === 'clear') {
            state.voiceCadSpawned = false;
          } else if (state.voicePendingAction === 'env_vr') {
            state.voiceEnv = 'vr';
          } else if (state.voicePendingAction === 'env_mr') {
            state.voiceEnv = 'mr';
          }
          state.voicePendingAction = null;
          playNeuralClip(state.voiceAudioUrl, state.voiceTtsOn);
          onUiSync();
        }
        const words = state.voiceFullText.split(' ');
        const speakElapsed = e - execStart;
        const wordsShown = Math.min(words.length, Math.floor(speakElapsed * 3.8) + 1);
        state.voiceVisibleText = words.slice(0, wordsShown).join(' ');
        if (wordsShown >= words.length && !ttsPlaying && speakElapsed > words.length / 3.8 + 0.6) {
          state.voiceActive = false;
          state.voicePhase = 'idle';
          onUiSync();
        }
      }
    }

    // Companion Hover & FIXED 3D Gaze IK!
    // Verified right-handed sign: pointer.y = -1 (TOP) -> headGroup.rotation.x < 0 (LOOK UP!), pointer.y = +1 (BOTTOM) -> > 0 (LOOK DOWN!)
    hoverGroup.position.y = Math.sin(state.t * 1.8) * 0.075;
    let targetYaw = Math.max(-0.52, Math.min(0.52, pointer.x * 0.55));
    let targetPitch = Math.max(-0.34, Math.min(0.34, pointer.y * 0.36));

    if (state.voiceScanTimer > 0) {
      targetYaw = Math.sin(state.t * 3.2) * 0.52;
      targetPitch = 0.14;
    } else if (state.voiceCadSpawned && !pointer.active) {
      targetYaw = 0.42;
      targetPitch = 0.24;
    }

    const speakNod = state.voicePhase === 'speaking' ? Math.sin(state.t * 6.5) * 0.04 : 0;
    headGroup.rotation.y += (targetYaw - headGroup.rotation.y) * 0.1;
    headGroup.rotation.x += (targetPitch + speakNod - headGroup.rotation.x) * 0.1;
    headGroup.rotation.z += ((state.voicePhase === 'listening' ? 0.1 : 0) - headGroup.rotation.z) * 0.08;

    orbitRingA.rotation.z += dt * (state.voicePhase === 'thinking' ? 1.8 : 0.45);
    orbitRingB.rotation.z -= dt * (state.voicePhase === 'speaking' ? 1.4 : 0.32);
    panelGroup.position.y = 0.12 + Math.sin(state.t * 1.4 + 0.8) * 0.035;

    const ringCol =
      state.voicePhase === 'listening' || state.voiceScanTimer > 0
        ? 0x2dd4bf
        : state.voicePhase === 'thinking'
          ? 0xf59e0b
          : state.voicePhase === 'interrupted'
            ? 0xfb7185
            : 0x38bdf8;
    accentRingMat.color.setHex(ringCol);
    accentRingMat.emissive.setHex(ringCol);
    accentGlow.color.setHex(ringCol);

    // Visor eyes follow exact same verified X/Y sign (gazeY < 0 = UP, gazeY > 0 = DOWN)
    visorRenderer.draw(state.voicePhase, state.t, targetYaw * 1.35, targetPitch * 1.6, liveBins, isLiveSpectrum);

    const panelKey = `${state.voicePhase}|${state.voiceStreaming}|${state.voiceEnv}|${state.voiceTtsOn}|${state.voiceSttListening}|${state.voiceUserText}|${state.voiceSchemaText}|${state.voiceVisibleText}|${state.voiceTtfaMs}|${state.voiceLlmMs}`;
    if (panelKey !== lastPanelKey) {
      lastPanelKey = panelKey;
      panelRenderer.draw(state);
    }

    controls.update();

    const statusText =
      state.voiceSttListening
        ? 'WEBGL 3D · LIVE MICROPHONE STT ACTIVE · SPEAK A COMMAND'
        : state.voiceScanTimer > 0
          ? 'WEBGL 3D · OPENXR LIDAR SCENE MESH SWEEP ACTIVE'
          : state.voicePhase === 'thinking'
            ? state.voiceStreaming
              ? 'WEBGL 3D · VALIDATING TYPED ACTION CONTRACT...'
              : 'WEBGL 3D · BLOCKING WAIT (~2.45S STALL BEFORE SPEECH)...'
            : state.voicePhase === 'speaking'
              ? `WEBGL 3D · NEURAL TTS SPEAKING · TTFA ${state.voiceTtfaMs}ms (${state.voiceStreaming ? 'STREAMING' : 'BLOCKING'})`
              : state.voicePhase === 'interrupted'
                ? 'WEBGL 3D · BARGE-IN INTERRUPT · AUDIO FLUSHED IN 32MS'
                : state.voiceCadSpawned
                  ? 'WEBGL 3D · 3D TURBINE CAD ANCHORED · MOVE CURSOR FOR 3D GAZE'
                  : 'WEBGL 3D · QUEST 3 MR PASSTHROUGH · SPEAK OR RUN A CONTRACT';

    const statusTone =
      state.voicePhase === 'interrupted' || (state.voicePhase === 'thinking' && !state.voiceStreaming)
        ? 'alert'
        : state.voiceSttListening || state.voiceScanTimer > 0 || state.voicePhase === 'speaking'
          ? 'accent'
          : 'ok';

    return { statusText, statusTone };
  }

  return { scene, update, playNeuralClip, stopNeuralSpeech, loadRealtimeTts, speakRealtimeText, toggleLiveStt, stopLiveStt };
}
