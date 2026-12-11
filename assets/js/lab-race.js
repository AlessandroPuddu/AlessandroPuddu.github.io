import * as THREE from '../vendor/three/three.module.min.js';

function makeTurfTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  // Manicured dark-emerald motorsport park mowed turf stripes
  const stripeW = 32;
  for (let x = 0; x < 512; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#1b3528' : '#203d2e';
    ctx.fillRect(x, 0, stripeW, 512);
  }
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#282f3c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 32 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Subtle darker rubberized racing line
  const groove = ctx.createLinearGradient(0, 0, 256, 0);
  groove.addColorStop(0, 'rgba(0,0,0,0)');
  groove.addColorStop(0.28, 'rgba(10,12,18,0.28)');
  groove.addColorStop(0.5, 'rgba(10,12,18,0.12)');
  groove.addColorStop(0.72, 'rgba(10,12,18,0.28)');
  groove.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp FIA white track edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 34);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeKerbTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 56);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBarrierTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 128, 22);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 48, 256, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 30);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckeredGridTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  // Note: after PlaneGeometry.rotation.x = -PI/2, canvasY=512 maps to +Z (FRONT under gantry), canvasY=0 maps to -Z (BEHIND gantry)
  // Staggered F1 starting grid boxes behind the start/finish line, front stop-bar facing +Z (forward!)
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 6;
  const slots = [
    [42, 340], [146, 290],
    [42, 220], [146, 170],
    [42, 100], [146, 50]
  ];
  slots.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 36);
    ctx.lineTo(x + 68, y + 36);
    ctx.lineTo(x + 68, y);
    ctx.stroke();
  });
  // Checkered Start / Finish Line at FRONT (canvasY = 448..512 -> directly under overhead gantry!)
  const sq = 16;
  for (let y = 448; y < 512; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGantryBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#2dd4bf';
  ctx.fillRect(0, 84, 512, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('SOLID CODE GP · NETCODE', 26, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSyncRingTexture(hexCss) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = hexCss;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(64, 64, 40, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Live F1 Steering-Wheel OLED Telemetry Renderer (visible inside Cockpit Halo View!)
function createCockpitDashRenderer() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(kmh, gear, rtt, predOn, boostOn, errM) {
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, 256, 144);

    // Top 12-LED RPM Shift Light Bar
    const rpmFrac = Math.min(1, kmh / 300);
    const lit = Math.round(rpmFrac * 12);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle =
        i < lit
          ? i < 5
            ? '#22c55e'
            : i < 9
              ? '#ef4444'
              : '#38bdf8'
          : '#1e293b';
      ctx.beginPath();
      ctx.arc(20 + i * 19.6, 16, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center Gear Indicator
    ctx.fillStyle = boostOn ? '#38bdf8' : '#f8fafc';
    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(gear), 128, 86);

    // Left Speed Readout
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('KM/H', 14, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(String(Math.round(kmh)).padStart(3, '0'), 14, 82);

    // Right Sync / RTT Readout
    ctx.textAlign = 'right';
    ctx.fillStyle = predOn ? '#2dd4bf' : '#f59e0b';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(predOn ? 'PRED ON' : 'RAW SNAP', 242, 52);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${rtt}ms`, 242, 76);

    // Bottom Status Strip
    ctx.fillStyle = boostOn ? '#0284c7' : '#111827';
    ctx.fillRect(10, 104, 236, 30);
    ctx.textAlign = 'center';
    ctx.fillStyle = boostOn ? '#ffffff' : errM > 1.2 ? '#f59e0b' : '#2dd4bf';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(boostOn ? 'DRS BOOST ACTIVE' : `SYNC DELTA: ${errM.toFixed(2)}M`, 128, 124);
    ctx.textAlign = 'left';

    tex.needsUpdate = true;
  }
  return { tex, draw };
}

export function buildRaceScene(envMap) {
  const scene = new THREE.Scene();
  // Clean late-afternoon motorsport dusk sky (crisp visibility, zero muddy void!)
  scene.background = new THREE.Color(0x132033);
  scene.fog = new THREE.FogExp2(0x132033, 0.0085);
  scene.environment = envMap;

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1d3528, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e0, 2.45);
  sun.position.set(22, 34, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const coolFill = new THREE.DirectionalLight(0x60a5fa, 0.9);
  coolFill.position.set(-22, 14, -18);
  scene.add(coolFill);

  // Grounded Manicured Circuit Park Turf (100% flush with track — ZERO floating gaps!)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ map: makeTurfTexture(), roughness: 0.92, metalness: 0.02 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  // Smooth, Flowing, Wide Grand Prix Circuit Loop (zero pinched kinks!)
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-12.5, 0, -9.2),  // Pit straight entry
      new THREE.Vector3(0.0, 0, -9.4),    // Start/Finish straight
      new THREE.Vector3(12.2, 0, -9.0),   // Turn 1 braking zone
      new THREE.Vector3(17.8, 0, -2.5),   // Sweeping Turn 1-2 apex
      new THREE.Vector3(15.2, 0, 6.2),    // Turn 3 exit
      new THREE.Vector3(6.8, 0, 9.6),     // South straight
      new THREE.Vector3(-1.2, 0, 6.2),    // Smooth flowing S-chicane
      new THREE.Vector3(-10.5, 0, 9.4),   // West sweeper
      new THREE.Vector3(-17.4, 0, 3.0),   // Final corner entry
      new THREE.Vector3(-17.0, 0, -4.6)   // Final corner exit onto main straight
    ],
    true,
    'catmullrom',
    0.5
  );

  const worldUp = new THREE.Vector3(0, 1, 0);

  // VERIFIED RIGHT-HANDED ORTHONORMAL FRAME (det(xLeft, yUp, zFwd) = +1!)
  function sampleTrackFrame(u) {
    const uu = ((u % 1) + 1) % 1;
    const pos = curve.getPointAt(uu);
    const zFwd = curve.getTangentAt(uu).normalize();
    const tanAhead = curve.getTangentAt((uu + 0.01) % 1).normalize();
    const tanBehind = curve.getTangentAt((uu + 0.99) % 1).normalize();
    const delta = tanAhead.clone().sub(tanBehind);
    const xLeft = new THREE.Vector3().crossVectors(worldUp, zFwd).normalize();
    const yUp = worldUp.clone();
    const curvSign = delta.dot(xLeft);
    const brakingIntensity = Math.min(1, Math.abs(curvSign) * 4.5);
    return { pos, xLeft, yUp, zFwd, curvSign, brakingIntensity };
  }

  const segs = 260;
  const trackHalfW = 2.35;
  const kerbW = 0.42;
  const runoffW = 1.65;

  // VERIFIED UPWARD WINDING: (a, a+2, a+1) & (a+1, a+2, a+3) -> normal = +Y!
  function buildTrackRibbon(offA, offB, yHeight, mat) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const f = sampleTrackFrame(u);
      const pA = f.pos.clone().addScaledVector(f.xLeft, offA);
      const pB = f.pos.clone().addScaledVector(f.xLeft, offB);
      positions.push(pA.x, yHeight, pA.z, pB.x, yHeight, pB.z);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, u, 1, u);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }

  // Clean Continuous Grounded Perimeter Safety Barrier Wall (smooth & solid!)
  function buildSafetyWall(edgeOff, height, mat) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const f = sampleTrackFrame(u);
      const pt = f.pos.clone().addScaledVector(f.xLeft, edgeOff);
      positions.push(pt.x, 0, pt.z, pt.x, height, pt.z);
      const nDir = -Math.sign(edgeOff);
      normals.push(f.xLeft.x * nDir, 0, f.xLeft.z * nDir, f.xLeft.x * nDir, 0, f.xLeft.z * nDir);
      uvs.push(0, u, 1, u);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    return new THREE.Mesh(g, mat);
  }

  const asphaltMat = new THREE.MeshStandardMaterial({ map: makeAsphaltTexture(), roughness: 0.72, metalness: 0.08 });
  const kerbMat = new THREE.MeshStandardMaterial({ map: makeKerbTexture(), roughness: 0.58, metalness: 0.05 });
  const runoffMat = new THREE.MeshStandardMaterial({ color: 0x3b4554, roughness: 0.88, metalness: 0.05 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x9c8b70, roughness: 0.96, metalness: 0.02 });
  const wallMat = new THREE.MeshStandardMaterial({ map: makeBarrierTexture(), roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide });

  // Outer tarmac/gravel runoff apron + crisp asphalt + red/white FIA kerbs + continuous outer safety wall
  scene.add(buildTrackRibbon(-trackHalfW - kerbW - runoffW, trackHalfW + kerbW + runoffW, 0.015, runoffMat));
  scene.add(buildTrackRibbon(-trackHalfW, trackHalfW, 0.04, asphaltMat));
  scene.add(buildTrackRibbon(-trackHalfW - kerbW, -trackHalfW, 0.055, kerbMat));
  scene.add(buildTrackRibbon(trackHalfW, trackHalfW + kerbW, 0.055, kerbMat));
  scene.add(buildSafetyWall(trackHalfW + kerbW + runoffW, 0.62, wallMat));

  // Realistic Corner Gravel Runoff Traps outside Turn 1-2 & West Sweeper
  [
    [19.8, -1.8, 5.2, 8.2, 0.15],
    [-19.2, 1.5, 4.8, 7.6, -0.2]
  ].forEach(([gx, gz, gw, gd, rot]) => {
    const trap = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), gravelMat);
    trap.rotation.x = -Math.PI / 2;
    trap.rotation.z = rot;
    trap.position.set(gx, 0.01, gz);
    trap.receiveShadow = true;
    scene.add(trap);
  });

  // Start / Finish Checkered Line + Starting Grid + Illuminated Gantry on Main Straight (u = 0.10)
  const startFrame = sampleTrackFrame(0.10);
  const gantry = new THREE.Group();
  gantry.position.copy(startFrame.pos);
  const startMat4 = new THREE.Matrix4().makeBasis(startFrame.xLeft, startFrame.yUp, startFrame.zFwd);
  gantry.quaternion.setFromRotationMatrix(startMat4);

  const gridPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(trackHalfW * 1.92, 6.4),
    new THREE.MeshStandardMaterial({ map: makeCheckeredGridTexture(), transparent: true, roughness: 0.68 })
  );
  gridPlane.rotation.x = -Math.PI / 2;
  gridPlane.position.set(0, 0.06, -2.85);
  gantry.add(gridPlane);

  const gantryMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  [-3.1, 3.1].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.34), gantryMetal);
    pillar.position.set(x, 1.7, 0);
    pillar.castShadow = true;
    gantry.add(pillar);
  });
  const bannerMat = new THREE.MeshStandardMaterial({ map: makeGantryBannerTexture(), roughness: 0.35, metalness: 0.2 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.88, 0.45), [gantryMetal, gantryMetal, gantryMetal, gantryMetal, bannerMat, bannerMat]);
  beam.position.set(0, 3.25, 0);
  beam.castShadow = true;
  gantry.add(beam);
  for (let p = -2; p <= 2; p++) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    pod.position.set(p * 0.48, 2.72, -0.24);
    gantry.add(pod);
  }
  scene.add(gantry);

  // Architectural Pit Garages & Main Grandstand along Start/Finish Straight
  const pitBuilding = new THREE.Group();
  pitBuilding.position.set(0.5, 0, -16.2);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.22 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.55 });
  const windowGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pitMain = new THREE.Mesh(new THREE.BoxGeometry(18.5, 2.8, 3.4), concreteMat);
  pitMain.position.y = 1.4;
  pitMain.castShadow = true;
  pitMain.receiveShadow = true;
  pitBuilding.add(pitMain);
  const pitCanopy = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.24, 4.8), roofMat);
  pitCanopy.position.set(0, 2.95, 0.65);
  pitCanopy.castShadow = true;
  pitBuilding.add(pitCanopy);
  const pitStrip = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.14, 0.12), windowGlow);
  pitStrip.position.set(0, 2.52, 1.72);
  pitBuilding.add(pitStrip);
  for (let g = -3; g <= 3; g++) {
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.45), new THREE.MeshBasicMaterial({ color: 0x0b1220 }));
    bay.position.set(g * 2.4, 0.85, 1.72);
    pitBuilding.add(bay);
  }
  scene.add(pitBuilding);

  // Stylized Park Trees framing the outside perimeter (clean Monza/Imola circuit feel!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d33, roughness: 0.85 });
  [
    [-22.5, -13.5], [-24.5, -5.0], [-23.8, 8.5], [-16.0, 15.8],
    [13.5, 15.2], [22.8, 9.0], [24.2, -8.5], [16.5, -15.5],
    [-12.5, -16.8], [11.5, -16.8]
  ].forEach(([tx, tz], i) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const s = 0.85 + (i % 3) * 0.22;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 8), trunkMat);
    trunk.position.y = 0.55;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.1, 8), leafMat);
    crown.position.y = 2.35;
    crown.castShadow = true;
    tree.add(trunk, crown);
    tree.scale.setScalar(s);
    scene.add(tree);
  });

  // Sculpted PBR Open-Wheel Formula Car Builder (+Z nose forward, +Y roof up)
  const cockpitDash = createCockpitDashRenderer();

  function createFormulaCar(bodyColor, accentColor, isGhost, withCockpit) {
    const car = new THREE.Group();
    const wheels = [];

    const bodyMat = isGhost
      ? new THREE.MeshStandardMaterial({
          color: bodyColor,
          emissive: bodyColor,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.42,
          roughness: 0.18,
          depthWrite: false
        })
      : new THREE.MeshPhysicalMaterial({
          color: bodyColor,
          metalness: 0.46,
          roughness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08
        });

    const carbonMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.52, roughness: 0.38 });

    const accentMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.45, roughness: 0.26 });

    const tireMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.85, metalness: 0.08 });

    const rimMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.2 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 2.35), carbonMat);
    floor.position.set(0, 0.15, -0.05);
    car.add(floor);

    const tub = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 1.62), bodyMat);
    tub.position.set(0, 0.34, -0.15);
    tub.castShadow = !isGhost;
    car.add(tub);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.29, 1.38, 16), bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.0, 1.0, 0.52);
    nose.position.set(0, 0.27, 1.1);
    nose.castShadow = !isGhost;
    car.add(nose);

    [-0.45, 0.45].forEach((x) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.28, 1.2), bodyMat);
      pod.position.set(x, 0.3, -0.22);
      pod.castShadow = !isGhost;
      car.add(pod);
      if (!isGhost) {
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.18, 0.06), carbonMat);
        intake.position.set(x, 0.31, 0.4);
        car.add(intake);
      }
    });

    const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.78), bodyMat);
    airbox.position.set(0, 0.62, -0.5);
    car.add(airbox);

    // Driver Helmet (hidden only while camera is inside Cockpit Halo FPV!)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), accentMat);
    helmet.position.set(0, 0.58, 0.0);
    car.add(helmet);

    // Sculpted Carbon Safety Halo (frames upper cockpit like real F1 onboard cam!)
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 10, 28, Math.PI), carbonMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.set(0, 0.79, 0.2);
    car.add(haloRing);
    const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.34, 10), carbonMat);
    haloPillar.position.set(0, 0.64, 0.53);
    haloPillar.rotation.x = -0.26;
    car.add(haloPillar);

    // Interactive F1 Steering Wheel + Live Glowing OLED Telemetry Screen (centered cleanly in Cockpit FPV!)
    let steeringWheel = null;
    if (withCockpit) {
      steeringWheel = new THREE.Group();
      steeringWheel.position.set(0, 0.58, 0.35);
      steeringWheel.rotation.x = -0.22;
      const wheelPlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.026), carbonMat);
      steeringWheel.add(wheelPlate);
      [-0.15, 0.15].forEach((gx) => {
        const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.11, 6, 10), bodyMat);
        grip.position.set(gx, 0, 0);
        steeringWheel.add(grip);
      });
      const oledScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.21, 0.118),
        new THREE.MeshBasicMaterial({ map: cockpitDash.tex })
      );
      oledScreen.position.set(0, 0.005, -0.016);
      oledScreen.rotation.y = Math.PI;
      steeringWheel.add(oledScreen);
      car.add(steeringWheel);
    }

    // Front & Rear Wings
    const fWing = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.055, 0.36), carbonMat);
    fWing.position.set(0, 0.16, 1.72);
    car.add(fWing);
    const fFlap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.04, 0.16), accentMat);
    fFlap.position.set(0, 0.21, 1.62);
    fFlap.rotation.x = -0.24;
    car.add(fFlap);
    [-0.78, 0.78].forEach((x) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.44), bodyMat);
      ep.position.set(x, 0.22, 1.68);
      car.add(ep);
    });

    const rWing = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.075, 0.34), bodyMat);
    rWing.position.set(0, 0.82, -1.28);
    car.add(rWing);
    [-0.61, 0.61].forEach((x) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.44), carbonMat);
      plate.position.set(x, 0.63, -1.28);
      car.add(plate);
    });

    let brakeMat = null;
    if (!isGhost) {
      brakeMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
        roughness: 0.2
      });
      const rainLed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.05), brakeMat);
      rainLed.position.set(0, 0.3, -1.39);
      car.add(rainLed);
    }

    // 4 Wide Slick Tires with Front Steering Pivots + Metallic Alloy Rims
    const frontSteerPivots = [];
    [
      [-0.72, 0.26, 1.08], [0.72, 0.26, 1.08],
      [-0.76, 0.29, -0.96], [0.76, 0.29, -0.96]
    ].forEach(([x, y, z], idx) => {
      const isRear = idx >= 2;
      const steerPivot = new THREE.Group();
      steerPivot.position.set(x, y, z);
      const wGrp = new THREE.Group();
      const radius = isRear ? 0.29 : 0.26;
      const width = isRear ? 0.34 : 0.26;
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = !isGhost;
      wGrp.add(tire);
      if (!isGhost) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.015, 12), rimMat);
        rim.rotation.z = Math.PI / 2;
        wGrp.add(rim);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.025, radius * 0.95, 0.04), accentMat);
        wGrp.add(spoke);
      }
      steerPivot.add(wGrp);
      car.add(steerPivot);
      wheels.push(wGrp);
      if (!isRear) frontSteerPivots.push(steerPivot);
    });

    car.scale.setScalar(0.92);
    return { car, wheels, frontSteerPivots, helmet, steeringWheel, brakeMat };
  }

  const clientA = createFormulaCar(0x2563eb, 0x38bdf8, false, true);
  const serverGhost = createFormulaCar(0x10b981, 0x34d399, true, false);
  const peerB = createFormulaCar(0xea580c, 0xfbbf24, false, false);
  scene.add(clientA.car, serverGhost.car, peerB.car);

  const clientRing = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 3.3),
    new THREE.MeshBasicMaterial({
      map: makeSyncRingTexture('#38bdf8'),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  clientRing.rotation.x = -Math.PI / 2;
  clientRing.position.y = 0.07;
  clientA.car.add(clientRing);

  const ghostRing = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 3.45),
    new THREE.MeshBasicMaterial({
      map: makeSyncRingTexture('#34d399'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  ghostRing.rotation.x = -Math.PI / 2;
  ghostRing.position.y = 0.08;
  serverGhost.car.add(ghostRing);

  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0.5, 0)]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
  const deltaLine = new THREE.Line(lineGeo, lineMat);
  scene.add(deltaLine);

  const basisMat = new THREE.Matrix4();
  const broadcastPos = new THREE.Vector3(10.5, 6.2, 16.5);
  const cockpitCamLocal = new THREE.Vector3(0, 0.66, -0.14);
  const cockpitLookLocal = new THREE.Vector3(0, 0.45, 4.2);
  const cockpitCamWorld = new THREE.Vector3();
  const cockpitLookWorld = new THREE.Vector3();

  function orientCar(obj, pos, xLeft, yUp, zFwd, yawSlip = 0) {
    obj.position.copy(pos);
    obj.position.y = 0.045;
    basisMat.makeBasis(xLeft, yUp, zFwd);
    obj.quaternion.setFromRotationMatrix(basisMat);
    if (yawSlip) {
      obj.rotateY(yawSlip);
    }
  }

  function update(dt, now, state, keys, camera, controls, controlsHost, onUiSync) {
    const throttleKey = keys.has('KeyW') || keys.has('ArrowUp');
    const brakeKey = keys.has('KeyS') || keys.has('ArrowDown');
    const steerLeft = keys.has('KeyA') || keys.has('ArrowLeft');
    const steerRight = keys.has('KeyD') || keys.has('ArrowRight');
    const boostKey = state.mpBoostTimer > 0 || keys.has('Space');
    if (state.mpBoostTimer > 0) state.mpBoostTimer = Math.max(0, state.mpBoostTimer - dt);

    // Automatically hand control to Manual Drive if user presses W/S/A/D!
    if (state.mpAutoDrive && (throttleKey || brakeKey || steerLeft || steerRight)) {
      state.mpAutoDrive = false;
      state.mpLog = 'MANUAL DRIVE ACTIVE · W Throttle · S Brake · A/D Steer · Space Boost';
      onUiSync();
    }

    const steerInput = (steerLeft ? 1 : 0) - (steerRight ? 1 : 0);
    let isBraking = false;

    if (state.mpAutoDrive) {
      const targetSpeed = boostKey ? 0.095 : 0.064;
      state.mpSpeedU += (targetSpeed - state.mpSpeedU) * 0.08;
      // Smooth auto racing-line modulation
      const idealLane = Math.sin(state.mpServerU * Math.PI * 4) * 0.65;
      state.mpLaneOffset += (idealLane - state.mpLaneOffset) * 0.04;
      state.mpSteerAngle += (0 - state.mpSteerAngle) * 0.1;
    } else {
      // REAL Longitudinal Acceleration / Braking / Coasting Physics!
      const maxSpeed = boostKey ? 0.105 : 0.078;
      if (throttleKey || boostKey) {
        state.mpSpeedU += dt * (boostKey ? 0.075 : 0.048);
      } else if (brakeKey) {
        state.mpSpeedU -= dt * 0.085;
        isBraking = true;
      } else {
        // Aerodynamic drag coasting
        state.mpSpeedU *= Math.pow(0.55, dt);
      }
      state.mpSpeedU = Math.max(0, Math.min(maxSpeed, state.mpSpeedU));

      // Speed-sensitive lateral lane steering
      const speedAuthority = Math.min(1, state.mpSpeedU / 0.015);
      state.mpLaneOffset = Math.max(-1.6, Math.min(1.6, state.mpLaneOffset + steerInput * speedAuthority * dt * 3.2));
      state.mpSteerAngle += (steerInput * 0.38 - state.mpSteerAngle) * 0.18;
    }

    state.mpServerU = (state.mpServerU + dt * state.mpSpeedU) % 1;
    const kmh = state.mpSpeedU * 3200; // 0.078 -> ~250 km/h, 0.105 -> ~336 km/h!
    const gear = kmh < 5 ? 'N' : Math.min(8, Math.max(1, Math.ceil(kmh / 38)));

    // Authoritative Server Car Position
    const srvBase = sampleTrackFrame(state.mpServerU);
    const srvPos = srvBase.pos.clone().addScaledVector(srvBase.xLeft, state.mpLaneOffset);
    orientCar(serverGhost.car, srvPos, srvBase.xLeft, srvBase.yUp, srvBase.zFwd, state.mpSteerAngle * 0.3);
    ghostRing.rotation.z += dt * 1.4;

    // Peer B races independently around the circuit (NEVER coupled to player Auto-Drive or braking!)
    state.mpPeerU = ((state.mpPeerU ?? 0.94) + dt * 0.062) % 1;
    const peerBase = sampleTrackFrame(state.mpPeerU);
    const peerPos = peerBase.pos.clone().addScaledVector(peerBase.xLeft, -0.95);
    orientCar(peerB.car, peerPos, peerBase.xLeft, peerBase.yUp, peerBase.zFwd);
    peerB.wheels.forEach((w) => { w.rotation.x += dt * 15; });
    if (peerB.brakeMat) {
      peerB.brakeMat.emissiveIntensity = 0.7 + peerBase.brakingIntensity * 3.5;
    }

    state.mpHistory.push({
      ts: now,
      u: state.mpServerU,
      speedU: state.mpSpeedU,
      lane: state.mpLaneOffset,
      steer: state.mpSteerAngle,
      pos: srvPos.clone(),
      xLeft: srvBase.xLeft.clone(),
      yUp: srvBase.yUp.clone(),
      zFwd: srvBase.zFwd.clone(),
      braking: isBraking ? 1 : srvBase.brakingIntensity
    });
    if (state.mpHistory.length > 220) state.mpHistory.shift();

    if (state.mpDisconnected) {
      state.mpDisconnectTimer -= dt;
      if (state.mpDisconnectTimer <= 0) {
        state.mpDisconnected = false;
        state.mpLog = 'RECONNECTED · authoritative snapshot applied (idempotent lap sync OK)';
        onUiSync();
      }
    }

    const targetTs = now - state.mpLatencyMs;
    let snap = state.mpHistory[0] || {
      ts: now,
      u: state.mpServerU,
      speedU: state.mpSpeedU,
      lane: state.mpLaneOffset,
      steer: state.mpSteerAngle,
      pos: srvPos,
      xLeft: srvBase.xLeft,
      yUp: srvBase.yUp,
      zFwd: srvBase.zFwd,
      braking: 0
    };
    for (let i = state.mpHistory.length - 1; i >= 0; i--) {
      if (state.mpHistory[i].ts <= targetTs) {
        snap = state.mpHistory[i];
        break;
      }
    }

    let clientSteer = state.mpSteerAngle;
    if (!state.mpDisconnected) {
      const tickMs = state.mpPrediction ? 50 : 145;
      if (now - state.mpLastTickSnap >= tickMs) {
        state.mpLastTickSnap = now;
        const dropped = Math.random() * 100 < state.mpPacketLoss;
        if (!dropped) state.mpLastValidSnap = snap;
      }
      const activeSnap = state.mpLastValidSnap || snap;

      if (state.mpPrediction) {
        const extraSec = (now - activeSnap.ts) / 1000;
        const predU = (activeSnap.u + extraSec * (activeSnap.speedU ?? state.mpSpeedU)) % 1;
        const predFrame = sampleTrackFrame(predU);
        const predPos = predFrame.pos.clone().addScaledVector(predFrame.xLeft, state.mpLaneOffset);
        state.mpClientPos.lerp(predPos, 0.26);
        state.mpClientFwd.lerp(predFrame.zFwd, 0.25).normalize();
        state.mpClientLeft.crossVectors(worldUp, state.mpClientFwd).normalize();
        state.mpClientUp.copy(worldUp);
        state.mpClientBraking = isBraking ? 1 : predFrame.brakingIntensity;
      } else {
        state.mpClientPos.copy(activeSnap.pos);
        state.mpClientLeft.copy(activeSnap.xLeft);
        state.mpClientUp.copy(activeSnap.yUp);
        state.mpClientFwd.copy(activeSnap.zFwd);
        state.mpClientBraking = activeSnap.braking || 0;
        clientSteer = activeSnap.steer || 0;
      }
      clientA.wheels.forEach((w) => { w.rotation.x += dt * (state.mpSpeedU * 260); });
    }

    orientCar(clientA.car, state.mpClientPos, state.mpClientLeft, state.mpClientUp, state.mpClientFwd, clientSteer * 0.32);
    clientA.frontSteerPivots.forEach((p) => { p.rotation.y = clientSteer * 0.65; });
    if (clientA.steeringWheel) {
      clientA.steeringWheel.rotation.z = -clientSteer * 1.65;
    }
    clientA.helmet.visible = state.mpCamera !== 'cockpit';
    clientRing.visible = state.mpCamera !== 'cockpit';

    if (clientA.brakeMat) {
      clientA.brakeMat.emissiveIntensity = state.mpDisconnected || isBraking ? 5.0 : boostKey ? 0.35 : 0.7 + (state.mpClientBraking || 0) * 3.6;
    }

    // Reconciliation Delta Line & Live Error Oscilloscope
    state.mpErrorMeters = state.mpClientPos.distanceTo(srvPos);
    const lp = deltaLine.geometry.attributes.position;
    lp.setXYZ(0, state.mpClientPos.x, 0.6, state.mpClientPos.z);
    lp.setXYZ(1, srvPos.x, 0.6, srvPos.z);
    lp.needsUpdate = true;
    lineMat.color.setHex(state.mpDisconnected ? 0xef4444 : state.mpErrorMeters > 1.2 ? 0xf59e0b : 0x34d399);

    state.mpErrorGraph.push(state.mpErrorMeters);
    if (state.mpErrorGraph.length > 90) state.mpErrorGraph.shift();

    const graphCanvas = controlsHost.querySelector('[data-mp-graph]');
    if (graphCanvas) {
      const gctx = graphCanvas.getContext('2d');
      const gw = graphCanvas.width;
      const gh = graphCanvas.height;
      gctx.fillStyle = '#0b1220';
      gctx.fillRect(0, 0, gw, gh);
      gctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      gctx.lineWidth = 1;
      gctx.beginPath();
      gctx.moveTo(0, gh * 0.5);
      gctx.lineTo(gw, gh * 0.5);
      gctx.stroke();

      gctx.beginPath();
      const maxErr = 4.0;
      state.mpErrorGraph.forEach((val, idx) => {
        const x = (idx / Math.max(1, state.mpErrorGraph.length - 1)) * gw;
        const y = gh - Math.min(1, val / maxErr) * (gh - 8) - 4;
        if (idx === 0) gctx.moveTo(x, y);
        else gctx.lineTo(x, y);
      });
      gctx.strokeStyle = state.mpErrorMeters < 0.65 ? '#2dd4bf' : state.mpErrorMeters < 1.8 ? '#f59e0b' : '#ef4444';
      gctx.lineWidth = 2;
      gctx.stroke();
    }

    const errEl = controlsHost.querySelector('[data-mp-err]');
    if (errEl) {
      errEl.textContent = `${state.mpErrorMeters.toFixed(2)} m · ${Math.round(kmh)} km/h`;
      errEl.dataset.state = state.mpErrorMeters < 0.65 ? 'good' : state.mpErrorMeters < 2.2 ? 'warn' : 'bad';
    }

    // Redraw F1 Steering-Wheel OLED Display when in Cockpit Halo FPV!
    if (state.mpCamera === 'cockpit') {
      cockpitDash.draw(kmh, gear, state.mpLatencyMs, state.mpPrediction, boostKey, state.mpErrorMeters);
      clientA.car.updateMatrixWorld(true);
      cockpitCamWorld.copy(cockpitCamLocal).applyMatrix4(clientA.car.matrixWorld);
      cockpitLookWorld.copy(cockpitLookLocal).applyMatrix4(clientA.car.matrixWorld);
      camera.position.copy(cockpitCamWorld);
      camera.up.set(0, 1, 0);
      camera.lookAt(cockpitLookWorld);
    } else if (state.mpCamera === 'chase') {
      const desiredCam = state.mpClientPos
        .clone()
        .addScaledVector(state.mpClientFwd, -6.8)
        .add(new THREE.Vector3(0, 3.1, 0));
      camera.position.lerp(desiredCam, 0.14);
      const lookAt = state.mpClientPos.clone().addScaledVector(state.mpClientFwd, 3.2);
      camera.up.set(0, 1, 0);
      camera.lookAt(lookAt.x, 0.55, lookAt.z);
    } else if (state.mpCamera === 'broadcast') {
      camera.position.lerp(broadcastPos, 0.08);
      camera.up.set(0, 1, 0);
      camera.lookAt(state.mpClientPos.x, 0.6, state.mpClientPos.z);
    } else {
      controls.update();
    }

    const modeTag = state.mpAutoDrive ? 'AUTO-DRIVE' : 'MANUAL (WASD)';
    const statusText = state.mpDisconnected
      ? 'WEBGL 3D · SOCKET DROPPED · AUTO-RECONNECTING...'
      : state.mpCamera === 'cockpit'
        ? `F1 HALO COCKPIT · ${Math.round(kmh)} KM/H · G${gear} · ${state.mpPrediction ? 'PRED ON' : 'RAW SNAP'} (${state.mpErrorMeters.toFixed(2)}m)`
        : `${modeTag} · ${Math.round(kmh)} KM/H · RTT ${state.mpLatencyMs}ms · ${state.mpPrediction ? 'PREDICTION ON' : 'RAW SNAPSHOTS'} (${state.mpErrorMeters.toFixed(2)}m)`;

    const statusTone = state.mpDisconnected ? 'alert' : state.mpPrediction ? 'ok' : 'accent';
    return { statusText, statusTone };
  }

  return { scene, curve, sampleTrackFrame, update };
}
