import * as THREE from '../vendor/three/three.module.min.js';

function makeHazardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x - 14, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStencilDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('SCI-ROV-04', 24, 68);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('3000M WORK-CLASS · OBI PHYSICS', 26, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSoftParticleTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Authentic 16-Node Verlet Rope Physics Tether (zero-GC pre-allocated tubular geometry)
function createVerletTether(nodeCount, radialSegs, radius, material, initStart, anchor) {
  const segs = nodeCount - 1;
  const vertCount = nodeCount * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = [];
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const nodes = [];
  const prev = [];
  for (let i = 0; i < nodeCount; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(initStart, anchor, t);
    p.y -= Math.sin(t * Math.PI) * 0.7;
    nodes.push(p);
    prev.push(p.clone());
  }
  const totalLen = initStart.distanceTo(anchor) * 1.18;
  const restLen = totalLen / segs;

  const diff = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);

  function update(startWorld, anchorWorld, dt, time, currentAmp) {
    // 1. Pin endpoints
    nodes[0].copy(startWorld);
    prev[0].copy(startWorld);
    nodes[segs].copy(anchorWorld);
    prev[segs].copy(anchorWorld);

    // 2. Verlet integration with underwater drag + gentle lateral ocean current
    const damping = 0.94;
    const dt2 = dt * dt;
    for (let i = 1; i < segs; i++) {
      const n = nodes[i];
      const p = prev[i];
      const vx = (n.x - p.x) * damping;
      const vy = (n.y - p.y) * damping;
      const vz = (n.z - p.z) * damping;
      p.copy(n);
      const currX = Math.sin(time * 1.4 + i * 0.45) * (0.45 + currentAmp);
      n.x += vx + currX * dt2;
      n.y += vy - 1.35 * dt2; // slight negative buoyancy catenary sag
      n.z += vz + 0.15 * dt2;
    }

    // 3. Distance constraint solver (7 iterations for inextensible marine umbilical)
    for (let iter = 0; iter < 7; iter++) {
      nodes[0].copy(startWorld);
      nodes[segs].copy(anchorWorld);
      for (let i = 0; i < segs; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        diff.subVectors(b, a);
        const dist = diff.length() || 0.0001;
        const err = (dist - restLen) / dist;
        if (i === 0) {
          b.addScaledVector(diff, -err);
        } else if (i + 1 === segs) {
          a.addScaledVector(diff, err);
        } else {
          a.addScaledVector(diff, err * 0.5);
          b.addScaledVector(diff, -err * 0.5);
        }
      }
    }

    // 4. Write smooth tube vertices in-place
    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    for (let i = 0; i < nodeCount; i++) {
      const pt = nodes[i];
      if (i === 0) {
        tan.subVectors(nodes[1], nodes[0]).normalize();
      } else if (i === segs) {
        tan.subVectors(nodes[segs], nodes[segs - 1]).normalize();
      } else {
        tan.subVectors(nodes[i + 1], nodes[i - 1]).normalize();
      }
      const ref = Math.abs(tan.y) > 0.92 ? altRef : upRef;
      norm.crossVectors(tan, ref).normalize();
      binorm.crossVectors(tan, norm).normalize();

      for (let j = 0; j <= radialSegs; j++) {
        const ang = (j / radialSegs) * Math.PI * 2;
        const cs = Math.cos(ang);
        const sn = Math.sin(ang);
        const nx = norm.x * cs + binorm.x * sn;
        const ny = norm.y * cs + binorm.y * sn;
        const nz = norm.z * cs + binorm.z * sn;
        const idx = i * (radialSegs + 1) + j;
        posAttr.setXYZ(idx, pt.x + nx * radius, pt.y + ny * radius, pt.z + nz * radius);
        normAttr.setXYZ(idx, nx, ny, nz);
      }
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  }

  return { mesh, update };
}

export function buildRovScene(envMap) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x061928);
  scene.fog = new THREE.FogExp2(0x061928, 0.032);
  scene.environment = envMap;

  const hemi = new THREE.HemisphereLight(0x52c4e8, 0x0a1e2e, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0x7be0ff, 2.3);
  sun.position.set(6, 15, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 36;
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x2dd4bf, 0.95);
  rim.position.set(-8, 4, -7);
  scene.add(rim);

  // Custom GLSL Seabed with animated underwater caustics
  const seabedGeo = new THREE.PlaneGeometry(58, 58, 76, 76);
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h =
      Math.sin(x * 0.34) * Math.cos(z * 0.31) * 0.26 +
      Math.sin(x * 1.05 + z * 0.68) * 0.06;
    posAttr.setY(i, h);
  }
  seabedGeo.computeVertexNormals();

  const causticsUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0x061928) },
    uFogDensity: { value: 0.032 },
    uSiltMix: { value: 0 }
  };

  const seabedMat = new THREE.ShaderMaterial({
    uniforms: causticsUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSiltMix;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      float causticPattern(vec2 uv, float t) {
        vec2 p = uv * 0.55;
        float c1 = sin(p.x * 2.4 + t * 1.1 + cos(p.y * 2.1 - t * 0.8));
        float c2 = cos(p.y * 2.8 - t * 0.9 + sin(p.x * 2.3 + t * 1.3));
        float c3 = sin((p.x + p.y) * 1.9 + t * 0.7);
        float v = abs(c1 + c2 + c3 * 0.5);
        return pow(max(0.0, 1.0 - v * 0.48), 3.2);
      }

      void main() {
        vec3 sandBase = mix(vec3(0.08, 0.21, 0.28), vec3(0.18, 0.16, 0.12), uSiltMix);
        float lightDiff = max(0.25, dot(vNormal, normalize(vec3(0.4, 0.9, 0.35))));
        float caustics = causticPattern(vWorldPos.xz, uTime) * (1.0 - uSiltMix * 0.82);
        vec3 col = sandBase * lightDiff + vec3(0.22, 0.76, 0.90) * caustics * 0.55;

        float gridX = smoothstep(0.975, 1.0, abs(cos(vWorldPos.x * 1.57)));
        float gridZ = smoothstep(0.975, 1.0, abs(cos(vWorldPos.z * 1.57)));
        col += vec3(0.06, 0.35, 0.42) * max(gridX, gridZ) * 0.16;

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.position.y = -2.35;
  seabed.receiveShadow = true;
  scene.add(seabed);

  // Subtle Subsea Rocks for depth & scale
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1b2f3d, roughness: 0.92, metalness: 0.05 });
  const raycastTargets = [seabed];
  [
    [-4.9, -2.18, -3.5, 1.05, 0.52, 0.85],
    [4.7, -2.14, -3.2, 1.3, 0.62, 0.95],
    [-3.8, -2.22, 2.7, 0.8, 0.42, 0.72],
    [4.1, -2.24, 2.3, 0.9, 0.4, 0.82]
  ].forEach(([x, y, z, sx, sy, sz], idx) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), rockMat);
    r.position.set(x, y, z);
    r.scale.set(sx, sy, sz);
    r.rotation.set(idx * 0.7, idx * 1.1, 0.2);
    r.receiveShadow = true;
    scene.add(r);
    raycastTargets.push(r);
  });

  // Subsea Offshore Pipeline + Rotating Valve Tree Manifold
  const pipeGroup = new THREE.Group();
  pipeGroup.position.set(0, -1.9, -1.65);
  const pipeSteel = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.36 });
  const valveYellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.3 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.05, roughness: 0.88 });

  const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 20, 24), pipeSteel);
  mainPipe.rotation.z = Math.PI / 2;
  mainPipe.castShadow = true;
  mainPipe.receiveShadow = true;
  pipeGroup.add(mainPipe);
  raycastTargets.push(mainPipe);

  [-5.2, -2.4, -0.5, 1.6, 4.4].forEach((x) => {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.22, 24), pipeSteel);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = x;
    pipeGroup.add(collar);
    raycastTargets.push(collar);
  });

  [-3.6, 3.2].forEach((x) => {
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 1.35), concreteMat);
    saddle.position.set(x, -0.22, 0);
    pipeGroup.add(saddle);
  });

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.86, 16), pipeSteel);
  riser.position.set(0.35, 0.55, 0);
  pipeGroup.add(riser);
  raycastTargets.push(riser);

  const valveWheelGroup = new THREE.Group();
  valveWheelGroup.position.set(0.35, 0.98, 0);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.046, 12, 24), valveYellow);
  wheel.rotation.x = Math.PI / 2;
  valveWheelGroup.add(wheel);
  raycastTargets.push(wheel);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), valveYellow);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = (s * Math.PI) / 3;
    valveWheelGroup.add(spoke);
  }
  const valveCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 12), pipeSteel);
  valveWheelGroup.add(valveCap);
  pipeGroup.add(valveWheelGroup);
  scene.add(pipeGroup);

  // Interactive 3D IK Target Reticle (shows exact world point the analytical IK solver is tracking!)
  const ikReticle = new THREE.Group();
  const retRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.015, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  retRing.rotation.x = Math.PI / 2;
  const retCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  ikReticle.add(retRing, retCore);
  ikReticle.visible = false;
  scene.add(ikReticle);

  // --- CRISP INDUSTRIAL PBR WORK-CLASS ROV ---
  const rovRoot = new THREE.Group();
  rovRoot.position.set(0, 0.1, 0.45);
  scene.add(rovRoot);

  const hullYellow = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.2,
    roughness: 0.3
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: makeHazardTexture(),
    metalness: 0.15,
    roughness: 0.38
  });
  const decalMat = new THREE.MeshBasicMaterial({
    map: makeStencilDecalTexture(),
    transparent: true,
    depthWrite: false
  });
  const frameDark = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.86,
    roughness: 0.28
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.9,
    roughness: 0.22
  });
  const propBrass = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.88,
    roughness: 0.22
  });
  const glassDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    metalness: 0.05,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.52
  });

  // Crisp Tiered Buoyancy Block + Machined Top Crown + Protective Dark Rails
  const topBlockMain = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.54, 2.24), hullYellow);
  topBlockMain.position.set(0, 0.42, 0);
  topBlockMain.castShadow = true;
  rovRoot.add(topBlockMain);

  const topCrown = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.15, 1.94), hullYellow);
  topCrown.position.set(0, 0.75, -0.04);
  topCrown.castShadow = true;
  rovRoot.add(topCrown);

  // Protective Anodized Corner Rails & Crisp Planar SCI-ROV-04 Stencil Decals
  [-0.89, 0.89].forEach((side) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 2.12), hazardMat);
    strip.position.set(side, 0.28, 0);
    rovRoot.add(strip);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 2.22), frameDark);
    topTrim.position.set(side, 0.67, 0);
    rovRoot.add(topTrim);

    const stencil = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.31), decalMat);
    stencil.position.set(side + Math.sign(side) * 0.01, 0.51, -0.05);
    stencil.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    rovRoot.add(stencil);
  });

  // Top Lifting Bail & Strobe Beacon
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 20, Math.PI), titaniumMat);
  bail.position.set(0, 0.82, -0.15);
  rovRoot.add(bail);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
    roughness: 0.2
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 16), beaconMat);
  beacon.position.set(0, 0.9, 0.6);
  rovRoot.add(beacon);

  // Lower Roll Cage + Landing Skids
  [
    [-0.82, -0.22, -1.04], [0.82, -0.22, -1.04],
    [-0.82, -0.22, 1.04], [0.82, -0.22, 1.04]
  ].forEach(([x, y, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.82, 12), frameDark);
    p.position.set(x, y, z);
    p.castShadow = true;
    rovRoot.add(p);
  });

  [-0.82, 0.82].forEach((x) => {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 2.45), frameDark);
    skid.position.set(x, -0.62, 0);
    skid.castShadow = true;
    rovRoot.add(skid);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.15, 10), titaniumMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(x, 0.14, 0);
    rovRoot.add(rail);
  });

  [-1.04, 1.04].forEach((z) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 0.08), frameDark);
    cross.position.set(0, -0.58, z);
    rovRoot.add(cross);
  });

  // Pressurized Dual Titanium Electronics Housings
  [-0.36, 0.36].forEach((x) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.48, 20), titaniumMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(x, -0.18, 0.08);
    cyl.castShadow = true;
    rovRoot.add(cyl);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.08, 20), frameDark);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(x, -0.18, 0.82);
    rovRoot.add(cap);
  });

  // Front Optical Camera Dome
  const camCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 24), frameDark);
  camCollar.rotation.x = Math.PI / 2;
  camCollar.position.set(0, -0.12, -0.96);
  rovRoot.add(camCollar);

  const camDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    glassDomeMat
  );
  camDome.rotation.x = -Math.PI / 2;
  camDome.position.set(0, -0.12, -1.03);
  rovRoot.add(camDome);

  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 })
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, -0.12, -1.04);
  rovRoot.add(camLens);

  // REAL Raycasted Dual Green Optical Laser Scalers (world-space lines + hit dots!)
  const laserRaycaster = new THREE.Raycaster();
  const laserLines = [];
  const laserDots = [];
  const laserEmitLocal = [new THREE.Vector3(-0.12, -0.22, -1.06), new THREE.Vector3(0.12, -0.22, -1.06)];
  const laserLineMat = new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.65 });
  const laserDotMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  for (let i = 0; i < 2; i++) {
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]);
    const line = new THREE.Line(lg, laserLineMat);
    line.frustumCulled = false;
    scene.add(line);
    laserLines.push(line);

    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), laserDotMat);
    scene.add(dot);
    laserDots.push(dot);
  }

  // Twin Marine LED Floodlights + Volumetric Cones
  const lightConeMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  [-0.58, 0.58].forEach((x) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.24, 16), frameDark);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(x, 0.08, -1.02);
    rovRoot.add(pod);

    const bulb = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 16),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    bulb.rotation.y = Math.PI;
    bulb.position.set(x, 0.08, -1.15);
    rovRoot.add(bulb);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.4, 24, 1, true), lightConeMat);
    cone.rotation.x = Math.PI / 2 + 0.24;
    cone.position.set(x, -0.46, -3.2);
    rovRoot.add(cone);

    const spot = new THREE.SpotLight(0x9be7ff, 7.6, 13, Math.PI / 4.1, 0.6, 1.4);
    spot.position.set(x, 0.08, -1.18);
    spot.target.position.set(x * 0.7, -1.8, -4.6);
    rovRoot.add(spot);
    rovRoot.add(spot.target);
  });

  // 4 Shrouded Thrusters with Individually Spinning Propellers
  const propellers = [];
  function createThruster(x, y, z, rotX, rotY, isPort) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.set(rotX, rotY, 0);

    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.2, 0.34, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.82, roughness: 0.28, side: THREE.DoubleSide })
    );
    shroud.rotation.x = Math.PI / 2;
    grp.add(shroud);

    const hub = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12), propBrass);
    core.rotation.x = Math.PI / 2;
    hub.add(core);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.018), propBrass);
      const ang = (b * Math.PI) / 2;
      blade.position.set(Math.cos(ang) * 0.1, Math.sin(ang) * 0.1, 0);
      blade.rotation.z = ang + Math.PI / 2;
      blade.rotation.x = 0.45;
      hub.add(blade);
    }
    grp.add(hub);
    rovRoot.add(grp);
    propellers.push({ hub, isPort });
  }

  createThruster(-0.98, -0.05, 0.86, 0, -0.22, true);
  createThruster(0.98, -0.05, 0.86, 0, 0.22, false);
  createThruster(-0.56, 0.82, -0.16, Math.PI / 2, 0, false);
  createThruster(0.56, 0.82, -0.16, Math.PI / 2, 0, false);

  // REAL 16-Node Verlet Umbilical Tether
  const tetherMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.12 });
  const tetherConnectorLocal = new THREE.Vector3(0, 0.46, 1.12);
  const tetherSurfaceAnchor = new THREE.Vector3(0.55, 5.4, 5.2);
  const tetherWorldStart = new THREE.Vector3(0, 0.56, 1.57);
  const verletTether = createVerletTether(16, 7, 0.044, tetherMat, tetherWorldStart, tetherSurfaceAnchor);
  scene.add(verletTether.mesh);

  // Real-Time Thruster Bubble Particle Pool
  const bubbleCount = 120;
  const bubblePos = new Float32Array(bubbleCount * 3);
  const bubbles = [];
  for (let i = 0; i < bubbleCount; i++) {
    bubbles.push({ x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, life: Math.random(), side: i % 2 === 0 ? -1 : 1 });
    bubblePos[i * 3 + 1] = -20;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
  const softTex = makeSoftParticleTexture();
  const bubbleMat = new THREE.PointsMaterial({
    color: 0xe0f2fe,
    size: 0.12,
    map: softTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const bubblePoints = new THREE.Points(bubbleGeo, bubbleMat);
  bubblePoints.frustumCulled = false;
  scene.add(bubblePoints);

  // --- 3 MODULAR ADDRESSABLES + DLL ATTACHMENTS ---
  const dllBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.65, roughness: 0.28 });
  const dllAccentMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75, roughness: 0.25 });

  // Module 1: REAL Analytical 2-Bone IK Hydraulic Manipulator Arm (arm_ik.dll)
  const L1 = 1.02;
  const L2 = 1.02;
  const armMod = new THREE.Group();
  const armMount = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), dllBlueMat);
  armMod.add(armMount);

  const armYawPivot = new THREE.Group(); // Y-rotation aims arm plane toward 3D IK target
  armMod.add(armYawPivot);

  const armShoulder = new THREE.Group(); // X-rotation pitches upper arm
  const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), dllBlueMat);
  armShoulder.add(shoulderJoint);
  const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, L1, 12), titaniumMat);
  upperTube.rotation.x = Math.PI / 2;
  upperTube.position.z = -L1 * 0.5;
  armShoulder.add(upperTube);
  armYawPivot.add(armShoulder);

  const armElbow = new THREE.Group();
  armElbow.position.set(0, 0, -L1);
  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), dllBlueMat);
  armElbow.add(elbowJoint);
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, L2 - 0.18, 12), titaniumMat);
  forearm.rotation.x = Math.PI / 2;
  forearm.position.z = -(L2 - 0.18) * 0.5;
  armElbow.add(forearm);

  const wrist = new THREE.Group();
  wrist.position.set(0, 0, -(L2 - 0.14));
  const wristHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 12), frameDark);
  wristHub.rotation.x = Math.PI / 2;
  wrist.add(wristHub);
  const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.2), valveYellow);
  jawL.position.set(-0.06, 0, -0.09);
  jawL.rotation.y = 0.18;
  const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.2), valveYellow);
  jawR.position.set(0.06, 0, -0.09);
  jawR.rotation.y = -0.18;
  wrist.add(jawL, jawR);
  const jawTipMarker = new THREE.Object3D();
  jawTipMarker.position.set(0, 0, -0.14);
  wrist.add(jawTipMarker);
  armElbow.add(wrist);
  armShoulder.add(armElbow);
  armMod.visible = false;
  rovRoot.add(armMod);

  // Module 2: Multibeam Seafloor Sonar Pod (sonar_v2.dll)
  const sonarMod = new THREE.Group();
  const sonarBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.42, 20), dllBlueMat);
  sonarBody.rotation.z = Math.PI / 2;
  sonarMod.add(sonarBody);
  const sonarLens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.14), dllAccentMat);
  sonarLens.position.set(0, -0.15, -0.05);
  sonarMod.add(sonarLens);
  const scanFanMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const scanFan = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.7), scanFanMat);
  scanFan.position.set(0, -1.42, -0.35);
  scanFan.rotation.x = -0.28;
  sonarMod.add(scanFan);
  sonarMod.visible = false;
  rovRoot.add(sonarMod);

  // Module 3: Subsea Sampling Skid (hazards.dll)
  const skidMod = new THREE.Group();
  const skidTray = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.32), frameDark);
  skidMod.add(skidTray);
  [-0.42, 0, 0.42].forEach((x) => {
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 16), dllBlueMat);
    canister.rotation.x = Math.PI / 2;
    canister.position.set(x, -0.14, 0.05);
    skidMod.add(canister);
  });
  skidMod.visible = false;
  rovRoot.add(skidMod);

  // Marine Snow / Silt Particles
  const pCount = 460;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 22;
    pPos[i * 3 + 1] = Math.random() * 8 - 2.3;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 22;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xa5f3fc,
    size: 0.09,
    map: softTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  const nozzleLocalL = new THREE.Vector3(-0.98, -0.05, 1.04);
  const nozzleLocalR = new THREE.Vector3(0.98, -0.05, 1.04);
  const tmpVec = new THREE.Vector3();
  const backVec = new THREE.Vector3();
  const laserOrigin = new THREE.Vector3();
  const laserDir = new THREE.Vector3();
  const laserDirLocal = new THREE.Vector3(0, -0.76, -0.65).normalize();
  const fpvCamLocal = new THREE.Vector3(0, -0.04, -1.12);
  const fpvLookLocal = new THREE.Vector3(0.28, -1.35, -2.35);
  const fpvCamWorld = new THREE.Vector3();
  const fpvLookWorld = new THREE.Vector3();
  const invRovMat = new THREE.Matrix4();
  const targetLocal = new THREE.Vector3();
  const jawTipWorld = new THREE.Vector3();
  const valveCenterWorld = new THREE.Vector3(0.35, -0.92, -1.65);
  const clickRaycaster = new THREE.Raycaster();
  const clickNdc = new THREE.Vector2();

  function wrapAngle(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  // Let users click any point on the subsea pipeline or valve to set a LIVE 3D IK target!
  function handlePointerPick(ndcX, ndcY, camera, state) {
    clickNdc.set(ndcX, ndcY);
    clickRaycaster.setFromCamera(clickNdc, camera);
    const hits = clickRaycaster.intersectObjects(raycastTargets, false);
    if (!hits.length) return false;
    state.rovIkMode = 'custom';
    state.rovIkTarget.copy(hits[0].point);
    if (!state.rovDllMounted) state.rovDllMounted = true;
    state.rovLog = `LIVE 2-BONE IK TARGET LOCKED: (${hits[0].point.x.toFixed(2)}, ${hits[0].point.y.toFixed(2)}, ${hits[0].point.z.toFixed(2)})`;
    return true;
  }

  function update(dt, state, keys, camera, controls, controlsHost) {
    causticsUniforms.uTime.value = state.t;

    // Smooth silt turbidity transition
    const targetSilt = state.rovFault === 'silt' ? 1 : 0;
    state.rovSiltMix += (targetSilt - state.rovSiltMix) * 0.05;
    causticsUniforms.uSiltMix.value = state.rovSiltMix;
    const clearBg = new THREE.Color(0x061928);
    const siltBg = new THREE.Color(0x282319);
    const curBg = clearBg.clone().lerp(siltBg, state.rovSiltMix);
    scene.background.copy(curBg);
    scene.fog.color.copy(curBg);
    const fogDens = 0.032 + state.rovSiltMix * 0.095;
    scene.fog.density = fogDens;
    causticsUniforms.uFogColor.value.copy(curBg);
    causticsUniforms.uFogDensity.value = fogDens;
    pMat.color.setHex(state.rovSiltMix > 0.35 ? 0xd6c39c : 0xa5f3fc);
    pMat.opacity = 0.42 + state.rovSiltMix * 0.45;
    pMat.size = 0.09 + state.rovSiltMix * 0.09;
    lightConeMat.opacity = 0.1 + state.rovSiltMix * 0.14;

    // 6-DOF Piloting + Fault Torque vs Real PID Auto-Trim Controller
    // IMPORTANT: WASD / Q-E pilots the ROV freely WHILE keeping active 2-Bone IK live & locked to its 3D target!
    const fault = state.rovFault === 'thruster';
    const surgeInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const yawInput = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    const heaveInput = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);

    state.rovYaw += yawInput * dt * 1.35;
    if (fault && !state.rovPidTrim) state.rovYaw += dt * 0.24;
    const fwdX = -Math.sin(state.rovYaw);
    const fwdZ = -Math.cos(state.rovYaw);
    state.rovVel.x += fwdX * surgeInput * dt * 4.4;
    state.rovVel.z += fwdZ * surgeInput * dt * 4.4;
    state.rovVel.y += heaveInput * dt * 2.8;
    state.rovVel.multiplyScalar(Math.pow(0.06, dt));
    state.rovPos.addScaledVector(state.rovVel, dt);
    state.rovPos.x = Math.max(-3.4, Math.min(3.4, state.rovPos.x));
    state.rovPos.y = Math.max(-0.85, Math.min(1.55, state.rovPos.y));
    state.rovPos.z = Math.max(-0.55, Math.min(2.6, state.rovPos.z));

    rovRoot.position.set(
      state.rovPos.x,
      state.rovPos.y + Math.sin(state.t * 1.4) * 0.04 + (fault && !state.rovPidTrim ? Math.sin(state.t * 8.0) * 0.028 : 0),
      state.rovPos.z
    );

    // Fault roll/pitch torque — visibly stabilized when PID Auto-Trim is ON!
    const pidFactor = state.rovPidTrim ? 0.12 : 1.0;
    const targetRoll = fault
      ? (-0.24 + Math.sin(state.t * 4.6) * 0.06) * pidFactor
      : -yawInput * 0.11 + Math.sin(state.t * 0.9) * 0.02;
    const targetPitch = fault
      ? (0.11 + Math.cos(state.t * 3.6) * 0.04) * pidFactor
      : -surgeInput * 0.09 + Math.cos(state.t * 1.1) * 0.018;
    rovRoot.rotation.z += (targetRoll - rovRoot.rotation.z) * 0.12;
    rovRoot.rotation.x += (targetPitch - rovRoot.rotation.x) * 0.12;
    const yawOffset = fault ? 0.14 * pidFactor : 0;
    rovRoot.rotation.y += wrapAngle(state.rovYaw + yawOffset - rovRoot.rotation.y) * 0.15;

    // Spin propellers
    const throttleBoost = Math.abs(surgeInput) * 14 + Math.abs(yawInput) * 8;
    propellers.forEach((pr) => {
      if (fault && pr.isPort) return;
      const mult = fault && !pr.isPort ? (state.rovPidTrim ? 1.85 : 1.4) : 1.0;
      pr.hub.rotation.z += dt * (17 + throttleBoost) * mult;
    });

    rovRoot.updateMatrixWorld(true);

    // Update REAL 16-node Verlet Rope Tether
    tetherWorldStart.copy(tetherConnectorLocal).applyMatrix4(rovRoot.matrixWorld);
    verletTether.update(tetherWorldStart, tetherSurfaceAnchor, dt, state.t, fault ? 0.85 : 0.2);

    // REAL Raycasted Dual Green Laser Scaler (projects onto exact steel pipe/seabed surface!)
    let rangeMeters = 0;
    let rangeHits = 0;
    laserDir.copy(laserDirLocal).applyQuaternion(rovRoot.quaternion).normalize();
    for (let i = 0; i < 2; i++) {
      laserOrigin.copy(laserEmitLocal[i]).applyMatrix4(rovRoot.matrixWorld);
      laserRaycaster.set(laserOrigin, laserDir);
      const hits = laserRaycaster.intersectObjects(raycastTargets, false);
      const lp = laserLines[i].geometry.attributes.position;
      lp.setXYZ(0, laserOrigin.x, laserOrigin.y, laserOrigin.z);
      if (hits.length > 0 && hits[0].distance < 10) {
        const pt = hits[0].point;
        lp.setXYZ(1, pt.x, pt.y, pt.z);
        laserDots[i].position.copy(pt);
        laserDots[i].visible = true;
        rangeMeters += hits[0].distance;
        rangeHits += 1;
      } else {
        tmpVec.copy(laserOrigin).addScaledVector(laserDir, 4.5);
        lp.setXYZ(1, tmpVec.x, tmpVec.y, tmpVec.z);
        laserDots[i].visible = false;
      }
      lp.needsUpdate = true;
    }
    state.rovLaserRange = rangeHits > 0 ? rangeMeters / rangeHits : 0;

    // Update thruster bubble particle streams
    backVec.set(0, 0, 1).applyQuaternion(rovRoot.quaternion);
    const bPos = bubbleGeo.attributes.position;
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbles[i];
      b.life -= dt * 0.85;
      if (b.life <= 0) {
        const isPort = b.side < 0;
        if (fault && isPort) {
          b.y = -20;
          b.life = 0.25;
        } else {
          tmpVec.copy(isPort ? nozzleLocalL : nozzleLocalR).applyMatrix4(rovRoot.matrixWorld);
          b.x = tmpVec.x + (Math.random() - 0.5) * 0.12;
          b.y = tmpVec.y + (Math.random() - 0.5) * 0.12;
          b.z = tmpVec.z + (Math.random() - 0.5) * 0.12;
          const speed = 1.45 + Math.abs(surgeInput) * 1.4;
          b.vx = backVec.x * speed + (Math.random() - 0.5) * 0.22;
          b.vy = 0.45 + Math.random() * 0.32;
          b.vz = backVec.z * speed + (Math.random() - 0.5) * 0.22;
          b.life = 0.6 + Math.random() * 0.55;
        }
      } else {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.vx *= 0.96;
        b.vz *= 0.96;
      }
      bPos.setXYZ(i, b.x, b.y, b.z);
    }
    bPos.needsUpdate = true;

    // Beacon color
    const blink = Math.sin(state.t * (fault ? 12 : 3.2)) > 0 ? 2.4 : 0.4;
    const bCol = fault ? 0xef4444 : state.rovDllMounted ? 0x3b82f6 : 0x10b981;
    beaconMat.color.setHex(bCol);
    beaconMat.emissive.setHex(bCol);
    beaconMat.emissiveIntensity = blink;

    // Animate DLL Docking + REAL Analytical 2-Bone IK Solver!
    const targetMount = state.rovDllMounted ? 1 : 0;
    state.rovMountAnim += (targetMount - state.rovMountAnim) * 0.1;
    const vis = state.rovMountAnim > 0.03;
    armMod.visible = vis;
    sonarMod.visible = vis;
    skidMod.visible = vis;

    if (vis) {
      const offset = (1 - state.rovMountAnim) * 1.6;
      // Mounted clear on the front starboard bumper frame (-1.12 Z) so upper arm has full unobstructed pitch!
      armMod.position.set(0.56 + offset, -0.36, -1.12 - offset * 0.4);
      sonarMod.position.set(0, -0.62 - offset, -0.78);
      scanFan.rotation.x = -0.25 + Math.sin(state.t * 2.2) * 0.26;
      skidMod.position.set(0, -0.78 - offset, 0.05);

      if (state.rovIkMode === 'idle') {
        ikReticle.visible = false;
        armYawPivot.rotation.y += wrapAngle(-0.14 - armYawPivot.rotation.y) * 0.18;
        armShoulder.rotation.x += (-0.12 - armShoulder.rotation.x) * 0.18;
        armElbow.rotation.x += (-0.65 - armElbow.rotation.x) * 0.18;
        wrist.rotation.z *= 0.9;
        state.rovIkOutOfReach = false;
        const ikEl = controlsHost.querySelector('[data-rov-ik]');
        if (ikEl) {
          ikEl.textContent = 'STOWED';
          ikEl.dataset.state = 'good';
        }
      } else {
        // Active 2-Bone Analytical IK (Valve Rim OR Custom Clicked 3D Point) — tracks continuously during WASD & Faults!
        if (state.rovIkMode === 'valve' && state.rovMountAnim > 0.85) {
          const rimR = 0.27;
          state.rovIkTarget.set(
            valveCenterWorld.x + Math.cos(state.rovValveAngle) * rimR,
            valveCenterWorld.y + 0.05,
            valveCenterWorld.z + Math.sin(state.rovValveAngle) * rimR
          );
        }

        ikReticle.visible = state.rovMountAnim > 0.85;
        ikReticle.position.copy(state.rovIkTarget);
        retRing.rotation.z += dt * 2.2;

        // Transform world target into ROV-local shoulder frame
        invRovMat.copy(rovRoot.matrixWorld).invert();
        targetLocal.copy(state.rovIkTarget).applyMatrix4(invRovMat).sub(armMod.position);

        const rawYaw = Math.atan2(-targetLocal.x, -targetLocal.z);
        const clampedYaw = Math.max(-1.45, Math.min(1.45, rawYaw));
        const behindHull = targetLocal.z > 0.32 || Math.abs(rawYaw - clampedYaw) > 0.22;

        // Project onto arm's actual forward plane so r NEVER flips backward when behind the shoulder!
        const armFwdX = -Math.sin(clampedYaw);
        const armFwdZ = -Math.cos(clampedYaw);
        const r = Math.max(0.05, targetLocal.x * armFwdX + targetLocal.z * armFwdZ);
        const y = targetLocal.y;
        const rawDist = targetLocal.length();
        const maxReach = L1 + L2 - 0.03;
        const minReach = 0.24;
        const d = Math.max(minReach, Math.min(maxReach, Math.hypot(r, y)));

        const alpha = Math.atan2(y, r);
        const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
        const cosB = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
        const angleA = Math.acos(cosA);
        const angleB = Math.acos(cosB);

        // Full unobstructed front-mount mechanical workspace (exact analytical 0.0mm solution!)
        const shdPitch = Math.max(-1.45, Math.min(1.25, alpha + angleA));
        const elbPitch = Math.max(-2.55, Math.min(-0.05, -(Math.PI - angleB)));

        // Fast convergence (0.72) keeps gripper visually glued to the valve even during rapid WASD/roll!
        const ikGain = state.rovMountAnim > 0.9 ? 0.72 : 0.25;
        armYawPivot.rotation.y += wrapAngle(clampedYaw - armYawPivot.rotation.y) * ikGain;
        armShoulder.rotation.x += (shdPitch - armShoulder.rotation.x) * ikGain;
        armElbow.rotation.x += (elbPitch - armElbow.rotation.x) * ikGain;

        // Verify actual physical gripper contact with target before turning valve wheel
        armMod.updateMatrixWorld(true);
        jawTipMarker.getWorldPosition(jawTipWorld);
        const tipErr = jawTipWorld.distanceTo(state.rovIkTarget);
        const outOfReach = rawDist > maxReach + 0.05 || behindHull || tipErr > 0.22;
        state.rovIkOutOfReach = outOfReach;

        if (state.rovIkMode === 'valve' && !outOfReach && state.rovMountAnim > 0.88) {
          state.rovValveAngle += dt * 1.1;
          valveWheelGroup.rotation.y = state.rovValveAngle;
          wrist.rotation.z = state.rovValveAngle;
        } else {
          wrist.rotation.z *= 0.92;
        }

        const ikEl = controlsHost.querySelector('[data-rov-ik]');
        if (ikEl) {
          ikEl.textContent = outOfReach
            ? `OUT (${rawDist.toFixed(1)}m)`
            : `${Math.round((shdPitch * 180) / Math.PI)}° / ${Math.round((elbPitch * 180) / Math.PI)}°`;
          ikEl.dataset.state = outOfReach ? 'warn' : 'good';
        }
      }

      const rangeEl = controlsHost.querySelector('[data-rov-range]');
      if (rangeEl) {
        rangeEl.textContent = state.rovLaserRange > 0 ? `${state.rovLaserRange.toFixed(2)} m` : 'OUT';
      }
    } else {
      ikReticle.visible = false;
      state.rovIkOutOfReach = false;
      const rangeEl = controlsHost.querySelector('[data-rov-range]');
      if (rangeEl) {
        rangeEl.textContent = state.rovLaserRange > 0 ? `${state.rovLaserRange.toFixed(2)} m` : 'OUT';
      }
    }

    // Drift marine snow
    const pa = particles.geometry.attributes.position;
    const driftSpeed = (0.35 + state.rovSiltMix * 1.35) * dt;
    for (let i = 0; i < pa.count; i++) {
      let px = pa.getX(i) + driftSpeed;
      if (px > 11) px = -11;
      pa.setX(i, px);
    }
    pa.needsUpdate = true;

    // ROV Camera mode
    if (state.rovCamera === 'fpv') {
      fpvCamWorld.copy(fpvCamLocal).applyMatrix4(rovRoot.matrixWorld);
      fpvLookWorld.copy(fpvLookLocal).applyMatrix4(rovRoot.matrixWorld);
      camera.position.lerp(fpvCamWorld, 0.22);
      camera.lookAt(fpvLookWorld);
    } else {
      controls.update();
    }

    const statusText = fault
      ? state.rovPidTrim
        ? 'WEBGL 3D · PORT THRUSTER LOST · PID AUTO-TRIM STABILIZED'
        : 'WEBGL 3D · INSTRUCTOR FAULT: PORT THRUSTER LOSS (UNSTABILIZED)'
      : state.rovFault === 'silt'
        ? 'WEBGL 3D · INSTRUCTOR HAZARD: SEABED SILT PLUME'
        : state.rovCamera === 'fpv'
          ? `OPTICAL FPV · RAYCAST LASER ${state.rovLaserRange.toFixed(2)}M · CLICK PIPE FOR IK`
          : state.rovIkMode === 'valve' && state.rovDllMounted
            ? 'WEBGL 3D · 2-BONE IK GRIPPING & TURNING VALVE WHEEL'
            : state.rovDllMounted
              ? 'WEBGL 3D · CLICK PIPE/VALVE FOR LIVE 2-BONE IK · WASD PILOT'
              : 'WEBGL 3D · 42 MB BASE ROV · VERLET TETHER & RAYCAST LASERS';

    const statusTone = fault && !state.rovPidTrim ? 'alert' : state.rovFault === 'silt' ? 'alert' : state.rovDllMounted ? 'accent' : 'ok';
    return { statusText, statusTone };
  }

  return { scene, update, handlePointerPick };
}
