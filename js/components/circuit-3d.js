/**
 * 3D Circuit Flythrough — Three.js Scroll-Synchronized Motorsport Experience
 *
 * Procedurally constructs a banked, elevation-sculpted Grand Prix circuit with:
 * - Matte carbon asphalt track ribbon & subtle centerline markings
 * - Alternating F1 red/white apex kerbs
 * - Dual luminous telemetry boundary rails (#4599fe & #ee0405) & ideal racing line
 * - Start/Finish gantry with 5 glowing red start lights + Sector LED portals + apex bollards
 * - Animated ghost telemetry pace beacons with soft radial glow sprites
 * - Grounded wireframe telemetry terrain & velocity-reactive slipstream particles
 * - Frame-rate-independent damped camera flythrough linked to scroll & active section
 * - Synchronized 2D SVG mini-circuit telemetry HUD
 */

import * as THREE from '../vendor/three.module.min.js';

const SECTION_SECTOR_BASE = {
  home: 0.015,
  about: 0.19,
  school: 0.34,
  projects: 0.49,
  achievements: 0.64,
  hobbies: 0.78,
  blog: 0.90
};

const CIRCUIT_CONTROL_POINTS = [
  [0, 0, 118],
  [58, 0, 118],
  [112, 3, 102],
  [146, 11, 62],
  [138, 19, 12],
  [96, 23, -24],
  [124, 18, -76],
  [92, 10, -118],
  [30, 5, -124],
  [-26, 12, -96],
  [-68, 22, -114],
  [-128, 16, -92],
  [-148, 8, -36],
  [-116, 4, 8],
  [-136, 9, 58],
  [-104, 5, 104],
  [-56, 1, 118]
];

function createRadialGlowTexture(innerRgba, midRgba, outerRgba) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.35, midRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildTrackFrames(curve, segments) {
  const worldUp = new THREE.Vector3(0, 1, 0);
  const points = [];
  const tangents = [];
  const rights = [];
  const normals = [];
  const curvatures = [];

  for (let i = 0; i <= segments; i++) {
    const t = (i % segments) / segments;
    points.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
  }

  for (let i = 0; i <= segments; i++) {
    const prevT = tangents[(i - 1 + segments) % segments];
    const nextT = tangents[(i + 1) % segments];
    const currT = tangents[i];
    const dT = new THREE.Vector3().subVectors(nextT, prevT);
    const flatRight = new THREE.Vector3().crossVectors(currT, worldUp).normalize();
    const lateralCurve = dT.dot(flatRight);
    curvatures.push(lateralCurve);

    // Subtle realistic corner banking proportional to lateral curvature
    const bankAngle = THREE.MathUtils.clamp(lateralCurve * 4.2, -0.22, 0.22);
    const right = flatRight.clone().applyAxisAngle(currT, bankAngle).normalize();
    const normal = new THREE.Vector3().crossVectors(right, currT).normalize();
    rights.push(right);
    normals.push(normal);
  }

  return { points, tangents, rights, normals, curvatures };
}

function buildRibbonGeometry(frames, segments, offsetLeft, offsetRight, yOffset, colorFn) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const tmpPos = new THREE.Vector3();
  const cLeft = new THREE.Color();
  const cRight = new THREE.Color();

  for (let i = 0; i <= segments; i++) {
    const p = frames.points[i];
    const r = frames.rights[i];
    const n = frames.normals[i];

    // Left vertex
    tmpPos.copy(p).addScaledVector(r, offsetLeft).addScaledVector(n, yOffset);
    positions.push(tmpPos.x, tmpPos.y, tmpPos.z);
    normals.push(n.x, n.y, n.z);

    // Right vertex
    tmpPos.copy(p).addScaledVector(r, offsetRight).addScaledVector(n, yOffset);
    positions.push(tmpPos.x, tmpPos.y, tmpPos.z);
    normals.push(n.x, n.y, n.z);

    if (colorFn) {
      colorFn(i, cLeft, cRight);
      colors.push(cLeft.r, cLeft.g, cLeft.b, cRight.r, cRight.g, cRight.b);
    }

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (colorFn) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  return geo;
}

function buildKerbMesh(frames, segments, sideSign, innerOffset, outerOffset) {
  // Build crisp non-interpolated alternating red & white kerb quads
  const positions = [];
  const normals = [];
  const colors = [];

  const red = new THREE.Color(0xee0405);
  const white = new THREE.Color(0xeef2f7);
  const dark = new THREE.Color(0x161820);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();

  for (let i = 0; i < segments; i++) {
    const curv = Math.abs(frames.curvatures[i]);
    const isApexZone = curv > 0.012 || (i % 24 < 6);
    const col = !isApexZone ? dark : (Math.floor(i / 2) % 2 === 0 ? red : white);

    const a = frames.points[i];
    const b = frames.points[i + 1];
    const ra = frames.rights[i];
    const rb = frames.rights[i + 1];
    const na = frames.normals[i];
    const nb = frames.normals[i + 1];

    const y = isApexZone ? 0.12 : 0.04;
    const oIn = sideSign * innerOffset;
    const oOut = sideSign * outerOffset;

    p0.copy(a).addScaledVector(ra, oIn).addScaledVector(na, y);
    p1.copy(a).addScaledVector(ra, oOut).addScaledVector(na, y + 0.03);
    p2.copy(b).addScaledVector(rb, oIn).addScaledVector(nb, y);
    p3.copy(b).addScaledVector(rb, oOut).addScaledVector(nb, y + 0.03);

    const verts = sideSign > 0
      ? [p0, p2, p1, p1, p2, p3]
      : [p0, p1, p2, p1, p3, p2];

    for (const v of verts) {
      positions.push(v.x, v.y, v.z);
      normals.push(na.x, na.y, na.z);
      colors.push(col.r, col.g, col.b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9
  });
  return new THREE.Mesh(geo, mat);
}

function buildGantry(framePoint, frameTangent, frameRight, frameNormal, options = {}) {
  const { isStartFinish = false, accentColor = 0x4599fe } = options;
  const group = new THREE.Group();

  const width = 17.6;
  const height = isStartFinish ? 9.2 : 8.2;

  const basis = new THREE.Matrix4().makeBasis(frameRight, frameNormal, frameTangent);
  group.position.copy(framePoint);
  group.quaternion.setFromRotationMatrix(basis);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x12141b,
    metalness: 0.65,
    roughness: 0.35
  });

  const pillarGeo = new THREE.BoxGeometry(0.55, height, 0.75);
  const leftPillar = new THREE.Mesh(pillarGeo, carbonMat);
  leftPillar.position.set(-width / 2, height / 2, 0);
  const rightPillar = new THREE.Mesh(pillarGeo, carbonMat);
  rightPillar.position.set(width / 2, height / 2, 0);

  const beamGeo = new THREE.BoxGeometry(width + 0.8, 0.75, 0.9);
  const topBeam = new THREE.Mesh(beamGeo, carbonMat);
  topBeam.position.set(0, height, 0);

  const stripMat = new THREE.MeshBasicMaterial({ color: accentColor });
  const stripGeo = new THREE.BoxGeometry(width - 0.8, 0.14, 0.96);
  const topStrip = new THREE.Mesh(stripGeo, stripMat);
  topStrip.position.set(0, height - 0.36, 0);

  const sideStripGeo = new THREE.BoxGeometry(0.12, height - 1.2, 0.8);
  const leftStrip = new THREE.Mesh(sideStripGeo, stripMat);
  leftStrip.position.set(-width / 2 + 0.28, height / 2, 0);
  const rightStrip = new THREE.Mesh(sideStripGeo, stripMat);
  rightStrip.position.set(width / 2 - 0.28, height / 2, 0);

  group.add(leftPillar, rightPillar, topBeam, topStrip, leftStrip, rightStrip);

  if (isStartFinish) {
    // Signature 5 F1 red start lights suspended under the gantry
    const bulbGeo = new THREE.SphereGeometry(0.32, 12, 12);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xff1e24 });
    for (let k = -2; k <= 2; k++) {
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(k * 1.45, height - 0.88, 0);
      group.add(bulb);
    }
  }

  return group;
}

function buildMiniCircuitSvg(curve) {
  const hud = document.getElementById('circuit-hud');
  if (!hud) return null;

  const svgPath = hud.querySelector('#circuit-hud-path');
  const dot = hud.querySelector('#circuit-hud-dot');
  const sectorEl = hud.querySelector('#circuit-hud-sector');
  const speedEl = hud.querySelector('#circuit-hud-speed');
  const lapEl = hud.querySelector('#circuit-hud-lap');
  if (!svgPath || !dot) return null;

  const sampleCount = 120;
  const pts = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < sampleCount; i++) {
    const p = curve.getPointAt(i / sampleCount);
    pts.push(p);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const pad = 7;
  const vbW = 84;
  const vbH = 60;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min((vbW - pad * 2) / spanX, (vbH - pad * 2) / spanZ);
  const offX = (vbW - spanX * scale) / 2;
  const offY = (vbH - spanZ * scale) / 2;

  const project = (p) => ({
    x: offX + (p.x - minX) * scale,
    y: offY + (p.z - minZ) * scale
  });

  const d = pts
    .map((p, idx) => {
      const { x, y } = project(p);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';

  svgPath.setAttribute('d', d);

  let lastSector = '';
  let lastSpeed = -1;
  let lastLap = -1;

  return {
    update(t, speedKmh) {
      const wrapped = ((t % 1) + 1) % 1;
      const pos = project(curve.getPointAt(wrapped));
      dot.setAttribute('cx', pos.x.toFixed(1));
      dot.setAttribute('cy', pos.y.toFixed(1));

      const sector = wrapped < 0.333 ? 'S1' : wrapped < 0.666 ? 'S2' : 'S3';
      if (sectorEl && sector !== lastSector) {
        sectorEl.textContent = sector;
        sectorEl.dataset.sector = sector;
        lastSector = sector;
      }

      const roundedSpeed = Math.round(speedKmh);
      if (speedEl && roundedSpeed !== lastSpeed) {
        speedEl.textContent = `${roundedSpeed}`;
        lastSpeed = roundedSpeed;
      }

      const lapPct = Math.round(wrapped * 100);
      if (lapEl && lapPct !== lastLap) {
        lapEl.textContent = `${String(lapPct).padStart(2, '0')}%`;
        lastLap = lapPct;
      }
    }
  };
}

export function initCircuit3D() {
  const canvas = document.getElementById('circuit-3d-canvas');
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch {
    // Graceful no-WebGL fallback
    canvas.style.display = 'none';
    const hud = document.getElementById('circuit-hud');
    if (hud) hud.style.display = 'none';
    return;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x08090c, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08090c);
  scene.fog = new THREE.FogExp2(0x08090c, 0.0064);

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.5,
    520
  );

  // Subtle architectural lighting for metallic gantries & asphalt depth
  const ambientLight = new THREE.AmbientLight(0xdbe8ff, 0.45);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x4599fe, 0x160a0c, 0.65);
  scene.add(hemiLight);

  const camHeadlight = new THREE.PointLight(0xffffff, 2.2, 68, 1.5);
  scene.add(camHeadlight);

  // Build closed Grand Prix spline
  const ctrlVectors = CIRCUIT_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const circuitCurve = new THREE.CatmullRomCurve3(ctrlVectors, true, 'centripetal', 0.5);

  const SEGMENTS = 480;
  const TRACK_HALF_WIDTH = 6.6;
  const frames = buildTrackFrames(circuitCurve, SEGMENTS);

  // 1. Matte Carbon Asphalt Ribbon
  const asphaltGeo = buildRibbonGeometry(
    frames,
    SEGMENTS,
    -TRACK_HALF_WIDTH,
    TRACK_HALF_WIDTH,
    0,
    (i, cL, cR) => {
      // Subtle tonal variation along track segments for motion cues
      const pulse = (i % 10 < 5) ? 1.0 : 0.92;
      cL.setRGB(0.08 * pulse, 0.086 * pulse, 0.11 * pulse);
      cR.setRGB(0.08 * pulse, 0.086 * pulse, 0.11 * pulse);
    }
  );
  const asphaltMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.18,
    side: THREE.DoubleSide
  });
  scene.add(new THREE.Mesh(asphaltGeo, asphaltMat));

  // 2. Signature F1 Red & White Apex Kerbs (Left & Right)
  scene.add(buildKerbMesh(frames, SEGMENTS, -1, TRACK_HALF_WIDTH - 0.15, TRACK_HALF_WIDTH + 0.95));
  scene.add(buildKerbMesh(frames, SEGMENTS, 1, TRACK_HALF_WIDTH - 0.15, TRACK_HALF_WIDTH + 0.95));

  // 3. Dual Luminous Telemetry Boundary Rails (Left: Telemetry Blue, Right: Motorsport Red)
  const buildRailLine = (offset, yOff, hex, opacity) => {
    const pts = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      pts.push(
        frames.points[i]
          .clone()
          .addScaledVector(frames.rights[i], offset)
          .addScaledVector(frames.normals[i], yOff)
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity });
    return new THREE.Line(geo, mat);
  };

  scene.add(buildRailLine(-TRACK_HALF_WIDTH - 1.15, 0.35, 0x4599fe, 0.72));
  scene.add(buildRailLine(-TRACK_HALF_WIDTH - 1.15, 0.85, 0x4599fe, 0.24));
  scene.add(buildRailLine(TRACK_HALF_WIDTH + 1.15, 0.35, 0xee0405, 0.78));
  scene.add(buildRailLine(TRACK_HALF_WIDTH + 1.15, 0.85, 0xee0405, 0.26));

  // Crisp inner white track edge markings
  scene.add(buildRailLine(-TRACK_HALF_WIDTH + 0.35, 0.06, 0xe8edf5, 0.32));
  scene.add(buildRailLine(TRACK_HALF_WIDTH - 0.35, 0.06, 0xe8edf5, 0.32));

  // 4. Ideal Racing Line (curves smoothly into each corner apex!)
  const racingLinePts = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const apexShift = THREE.MathUtils.clamp(-frames.curvatures[i] * 28, -TRACK_HALF_WIDTH * 0.58, TRACK_HALF_WIDTH * 0.58);
    racingLinePts.push(
      frames.points[i]
        .clone()
        .addScaledVector(frames.rights[i], apexShift)
        .addScaledVector(frames.normals[i], 0.12)
    );
  }
  const racingLineCurve = new THREE.CatmullRomCurve3(racingLinePts.slice(0, SEGMENTS), true);
  const racingLineTube = new THREE.TubeGeometry(racingLineCurve, 420, 0.09, 6, true);
  const racingLineMat = new THREE.MeshBasicMaterial({
    color: 0xee0405,
    transparent: true,
    opacity: 0.72
  });
  scene.add(new THREE.Mesh(racingLineTube, racingLineMat));

  // Secondary faint centerline dashed markers
  const dashPositions = [];
  for (let i = 0; i < SEGMENTS; i += 4) {
    const p1 = frames.points[i].clone().addScaledVector(frames.normals[i], 0.07);
    const p2 = frames.points[(i + 2) % SEGMENTS].clone().addScaledVector(frames.normals[(i + 2) % SEGMENTS], 0.07);
    dashPositions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
  }
  const dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPositions, 3));
  scene.add(new THREE.LineSegments(dashGeo, new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16
  })));

  // 5. Trackside Gantries & Sector Portals
  const gantrySpecs = [
    { t: 0.0, isStartFinish: true, accentColor: 0xee0405 },
    { t: 0.18, isStartFinish: false, accentColor: 0x4599fe },
    { t: 0.34, isStartFinish: false, accentColor: 0xee0405 },
    { t: 0.52, isStartFinish: false, accentColor: 0x4599fe },
    { t: 0.70, isStartFinish: false, accentColor: 0xee0405 },
    { t: 0.86, isStartFinish: false, accentColor: 0x4599fe }
  ];

  for (const spec of gantrySpecs) {
    const idx = Math.floor(spec.t * SEGMENTS) % SEGMENTS;
    scene.add(
      buildGantry(frames.points[idx], frames.tangents[idx], frames.rights[idx], frames.normals[idx], spec)
    );
  }

  // Trackside vertical light bollards (InstancedMesh for single draw call!)
  const bollardInterval = 12;
  const bollardCount = Math.floor(SEGMENTS / bollardInterval) * 2;
  const bollardGeo = new THREE.BoxGeometry(0.14, 2.2, 0.14);
  const bollardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCount);
  const dummy = new THREE.Object3D();
  const cBlue = new THREE.Color(0x4599fe);
  const cRed = new THREE.Color(0xee0405);
  let bIdx = 0;

  for (let i = 0; i < SEGMENTS && bIdx + 1 < bollardCount; i += bollardInterval) {
    const p = frames.points[i];
    const r = frames.rights[i];
    const n = frames.normals[i];

    // Left bollard (blue)
    dummy.position.copy(p).addScaledVector(r, -TRACK_HALF_WIDTH - 2.3).addScaledVector(n, 1.1);
    dummy.updateMatrix();
    bollards.setMatrixAt(bIdx, dummy.matrix);
    bollards.setColorAt(bIdx, cBlue);
    bIdx++;

    // Right bollard (red)
    dummy.position.copy(p).addScaledVector(r, TRACK_HALF_WIDTH + 2.3).addScaledVector(n, 1.1);
    dummy.updateMatrix();
    bollards.setMatrixAt(bIdx, dummy.matrix);
    bollards.setColorAt(bIdx, cRed);
    bIdx++;
  }
  bollards.instanceMatrix.needsUpdate = true;
  if (bollards.instanceColor) bollards.instanceColor.needsUpdate = true;
  scene.add(bollards);

  // 6. Grounded Telemetry Architectural Grid
  const primaryGrid = new THREE.GridHelper(520, 65, 0x262e42, 0x151822);
  primaryGrid.position.y = -4.5;
  primaryGrid.material.transparent = true;
  primaryGrid.material.opacity = 0.55;
  scene.add(primaryGrid);

  // 7. Animated Ghost Telemetry Pace Beacons (Red & Blue streaking along apex)
  const redGlowTex = createRadialGlowTexture(
    'rgba(255, 220, 220, 1)',
    'rgba(238, 4, 5, 0.65)',
    'rgba(238, 4, 5, 0)'
  );
  const blueGlowTex = createRadialGlowTexture(
    'rgba(225, 242, 255, 1)',
    'rgba(69, 153, 254, 0.65)',
    'rgba(69, 153, 254, 0)'
  );

  const createBeacon = (tex, hex) => {
    const group = new THREE.Group();
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9
      })
    );
    sprite.scale.set(5.2, 5.2, 1);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: hex })
    );
    group.add(sprite, core);
    scene.add(group);
    return group;
  };

  const redBeacon = createBeacon(redGlowTex, 0xff4248);
  const blueBeacon = createBeacon(blueGlowTex, 0x76b8ff);

  // 8. Slipstream Atmospheric Particles along circuit corridor
  const PARTICLE_COUNT = 460;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pCol = new Float32Array(PARTICLE_COUNT * 3);
  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0x4599fe),
    new THREE.Color(0xee0405)
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const t = Math.random();
    const idx = Math.floor(t * SEGMENTS) % SEGMENTS;
    const base = frames.points[idx];
    const r = frames.rights[idx];
    const n = frames.normals[idx];

    const lateral = (Math.random() < 0.5 ? -1 : 1) * (8.5 + Math.random() * 14);
    const height = 1.2 + Math.random() * 14;
    const pos = base.clone().addScaledVector(r, lateral).addScaledVector(n, height);

    pPos[i * 3] = pos.x;
    pPos[i * 3 + 1] = pos.y;
    pPos[i * 3 + 2] = pos.z;

    const c = palette[i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    pCol[i * 3] = c.r;
    pCol[i * 3 + 1] = c.g;
    pCol[i * 3 + 2] = c.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const particleTex = createRadialGlowTexture(
    'rgba(255, 255, 255, 0.95)',
    'rgba(255, 255, 255, 0.35)',
    'rgba(255, 255, 255, 0)'
  );
  const particleMat = new THREE.PointsMaterial({
    size: 0.48,
    map: particleTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  scene.add(new THREE.Points(particleGeo, particleMat));

  // Mini-circuit 2D SVG telemetry HUD
  const hud = buildMiniCircuitSvg(circuitCurve);

  // Scroll, Section & Mouse state
  let activeSection = 'home';
  const activeEl = document.querySelector('.section.active');
  if (activeEl && activeEl.id) activeSection = activeEl.id;

  let scrollProgress = 0;
  let sectionOffset = SECTION_SECTOR_BASE[activeSection] || 0;
  let currentT = sectionOffset;
  let idleCruise = 0;
  let smoothedSpeed = 124;

  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;

  const updateScrollProgress = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollProgress = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
  };

  updateScrollProgress();

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', () => {
    updateScrollProgress();
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  window.addEventListener('sectionchange', (e) => {
    const sec = e.detail?.section;
    if (sec && SECTION_SECTOR_BASE[sec] !== undefined) {
      activeSection = sec;
      sectionOffset = SECTION_SECTOR_BASE[sec];
      updateScrollProgress();
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    targetMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, { passive: true });

  // Reusable scratch vectors (zero per-frame GC allocations)
  const camPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const upVec = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const camRight = new THREE.Vector3();

  let lastTime = performance.now();
  let isTabVisible = !document.hidden;
  let rafId = null;

  const positionCameraAt = (tValue, dt) => {
    const wrappedT = ((tValue % 1) + 1) % 1;
    const lookT = ((wrappedT + 0.028) % 1 + 1) % 1;

    const p = circuitCurve.getPointAt(wrappedT);
    const tangent = circuitCurve.getTangentAt(wrappedT).normalize();
    const nextP = circuitCurve.getPointAt(lookT);

    // Sample curvature smoothly from precomputed frame table
    const fIdx = Math.floor(wrappedT * SEGMENTS) % SEGMENTS;
    const curv = frames.curvatures[fIdx];
    const bankRoll = THREE.MathUtils.clamp(curv * 2.1, -0.13, 0.13);

    camRight.crossVectors(tangent, worldUp).normalize();
    upVec.copy(worldUp).applyAxisAngle(tangent, bankRoll + mouseX * -0.025).normalize();

    // T-cam / cinematic chase height just above the circuit
    camPos.copy(p)
      .addScaledVector(worldUp, 4.3 + mouseY * -0.45)
      .addScaledVector(camRight, 0.85 + mouseX * 1.15);

    lookTarget.copy(nextP)
      .addScaledVector(worldUp, 1.9 - mouseY * 0.6)
      .addScaledVector(camRight, mouseX * 1.6);

    camera.position.copy(camPos);
    camera.up.copy(upVec);
    camera.lookAt(lookTarget);

    camHeadlight.position.copy(camPos).addScaledVector(tangent, 12);

    // Update ghost pace beacons sweeping ahead along racing line
    const redT = (wrappedT + 0.038 + idleCruise * 1.8) % 1;
    const blueT = (wrappedT + 0.072 + idleCruise * 1.45) % 1;
    redBeacon.position.copy(racingLineCurve.getPointAt(redT)).add(new THREE.Vector3(0, 0.55, 0));
    blueBeacon.position.copy(racingLineCurve.getPointAt(blueT)).add(new THREE.Vector3(0, 0.65, 0));

    // Gently boost FOV & particle shimmer during rapid scroll
    const targetFov = THREE.MathUtils.clamp(60 + (smoothedSpeed - 118) * 0.032, 60, 67);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    particleMat.opacity = THREE.MathUtils.clamp(0.42 + (smoothedSpeed - 118) / 420, 0.42, 0.85);

    if (hud) {
      hud.update(wrappedT, smoothedSpeed);
    }
  };

  const renderFrame = (now) => {
    if (!isTabVisible) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!prefersReducedMotion) {
      idleCruise += dt * 0.0022;
    }

    const mouseLerp = 1 - Math.exp(-5.0 * dt);
    mouseX += (targetMouseX - mouseX) * mouseLerp;
    mouseY += (targetMouseY - mouseY) * mouseLerp;

    // Target track position combines section base + scroll progress (0.45 lap) + gentle cruise
    const targetT = sectionOffset + scrollProgress * 0.45 + idleCruise;

    // Shortest-path circular delta so section jumps never whip backwards across the loop
    let delta = targetT - currentT;
    while (delta > 0.5) delta -= 1;
    while (delta < -0.5) delta += 1;

    const damp = 1 - Math.exp(-5.8 * dt);
    const prevT = currentT;
    currentT += delta * damp;

    // Pass previous T inside smoothedSpeed calculation cleanly
    const instantVel = Math.abs(currentT - prevT) / Math.max(0.008, dt);
    const targetSpeed = THREE.MathUtils.clamp(118 + instantVel * 1350, 118, 336);
    smoothedSpeed += (targetSpeed - smoothedSpeed) * (1 - Math.exp(-7 * dt));

    positionCameraAt(currentT, dt);
    renderer.render(scene, camera);

    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  // Render initial frame immediately
  positionCameraAt(currentT, 0.016);
  renderer.render(scene, camera);

  if (prefersReducedMotion) {
    // On reduced motion, re-render only on explicit scroll or section switch (no continuous loop)
    const staticRender = () => {
      updateScrollProgress();
      currentT = sectionOffset + scrollProgress * 0.45;
      smoothedSpeed = 120;
      positionCameraAt(currentT, 0.016);
      renderer.render(scene, camera);
    };
    window.addEventListener('scroll', staticRender, { passive: true });
    window.addEventListener('sectionchange', staticRender);
    return;
  }

  document.addEventListener('visibilitychange', () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  rafId = window.requestAnimationFrame(renderFrame);
}
