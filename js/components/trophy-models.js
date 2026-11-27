/**
 * Procedural 3D Trophy Models & Studio Showroom Environment
 *
 * Crafts bespoke F1-factory-style 3D trophies (Chalice Cup, Aero Monolith,
 * Innovation Globe Spire, and Championship Medallion Easel) with physically
 * based metallic finishes, illuminated plinth rings, and engraved plaques.
 */

import * as THREE from '../vendor/three.module.min.js';

// Hand-curated archetype & metallic finish per achievement ID
const TROPHY_SPEC_BY_ID = {
  // Wall 1 — Robotics & Engineering
  wro2026: { archetype: 'monolith', finish: 'platinum', accent: 0xee0405, scale: 1.08 },
  materov2026: { archetype: 'chalice', finish: 'gold', accent: 0x4599fe, scale: 1.12 },
  techkriti26: { archetype: 'globe_spire', finish: 'platinum', accent: 0xee0405, scale: 1.04 },
  materov: { archetype: 'monolith', finish: 'electric_blue', accent: 0x4599fe, scale: 1.0 },
  techkriti: { archetype: 'medallion', finish: 'bronze', accent: 0xee0405, scale: 0.98 },

  // Wall 2 — Software & Hackathons
  'veritas-ai-2026': { archetype: 'globe_spire', finish: 'gold', accent: 0x4599fe, scale: 1.14 },
  buildwithpython2026: { archetype: 'chalice', finish: 'gold', accent: 0xf59e0b, scale: 1.08 },
  icsc2026: { archetype: 'medallion', finish: 'platinum', accent: 0x4599fe, scale: 1.02 },
  hackmars2026: { archetype: 'monolith', finish: 'electric_blue', accent: 0x4599fe, scale: 1.02 },
  norcalhacks2026: { archetype: 'monolith', finish: 'rose_red', accent: 0xee0405, scale: 1.02 },
  tisbhacks2026: { archetype: 'globe_spire', finish: 'titanium', accent: 0x10b981, scale: 0.98 },
  youthcodexai2026: { archetype: 'medallion', finish: 'electric_blue', accent: 0x4599fe, scale: 0.95 },
  perse: { archetype: 'medallion', finish: 'titanium', accent: 0x94a3b8, scale: 0.95 },
  tisbhacks: { archetype: 'chalice', finish: 'platinum', accent: 0x4599fe, scale: 0.98 },

  // Wall 3 — Science, Academics & Innovation
  sciencefair: { archetype: 'globe_spire', finish: 'gold', accent: 0xf59e0b, scale: 1.1 },
  odyssey: { archetype: 'chalice', finish: 'platinum', accent: 0x4599fe, scale: 1.04 },
  amo2026: { archetype: 'medallion', finish: 'bronze', accent: 0xf59e0b, scale: 1.0 },
  abacus: { archetype: 'monolith', finish: 'gold', accent: 0xf59e0b, scale: 1.02 },

  // Wall 4 — Miscellaneous & Sports
  karate: { archetype: 'chalice', finish: 'platinum', accent: 0xee0405, scale: 1.1 },
  multisport: { archetype: 'medallion', finish: 'gold', accent: 0xf59e0b, scale: 1.05 }
};

const FINISH_PRESETS = {
  gold: { color: 0xffcf5c, metalness: 0.92, roughness: 0.17 },
  platinum: { color: 0xe6edf7, metalness: 0.94, roughness: 0.14 },
  titanium: { color: 0xaab4c4, metalness: 0.88, roughness: 0.24 },
  bronze: { color: 0xd98a54, metalness: 0.88, roughness: 0.22 },
  electric_blue: { color: 0x5ca8ff, metalness: 0.86, roughness: 0.2 },
  rose_red: { color: 0xff3b47, metalness: 0.84, roughness: 0.22 }
};

/**
 * Generates a procedural HDR-like studio softbox environment map via PMREM
 * so metallic trophies display crisp automotive showroom reflections.
 */
export function createStudioEnvironment(renderer) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep studio room gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0.0, '#1c2230');
  bg.addColorStop(0.42, '#0d1017');
  bg.addColorStop(0.52, '#06070a');
  bg.addColorStop(1.0, '#040507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Soft overhead gallery key-light strips (creates clean vertical metal highlights)
  const drawSoftbox = (x, y, w, h, color, blur) => {
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };

  drawSoftbox(40, 18, 150, 26, 'rgba(255, 250, 240, 0.95)', 10);
  drawSoftbox(260, 14, 180, 28, 'rgba(235, 245, 255, 0.92)', 12);
  drawSoftbox(90, 62, 110, 16, 'rgba(69, 153, 254, 0.55)', 14);
  drawSoftbox(320, 64, 110, 16, 'rgba(238, 4, 5, 0.48)', 14);
  drawSoftbox(18, 96, 476, 8, 'rgba(255, 255, 255, 0.38)', 6);

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);

  eqTex.dispose();
  pmrem.dispose();

  return envRT.texture;
}

function wrapTextLines(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // Truncate overflow cleanly on final line if needed
  const consumed = lines.join(' ').split(/\s+/).length;
  if (consumed < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 4) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

/**
 * Renders an engraved dark-anodized plinth nameplate texture.
 */
function createPlaqueTexture(title, date, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');

  // Brushed dark carbon-metal background
  const grad = ctx.createLinearGradient(0, 0, 512, 176);
  grad.addColorStop(0, '#14161e');
  grad.addColorStop(0.5, '#1b1e28');
  grad.addColorStop(1, '#101218');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 176);

  // Outer hairline border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 500, 164);

  // Top motorsport accent bar
  const hexStr = `#${accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = hexStr;
  ctx.fillRect(22, 18, 72, 5);

  // Title (1-2 crisp lines)
  ctx.fillStyle = '#f8f9fb';
  ctx.font = '700 26px "Chakra Petch", "Manrope", sans-serif';
  ctx.textBaseline = 'top';
  const lines = wrapTextLines(ctx, title, 464, 2);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 22, 36 + idx * 33);
  });

  // Date label at bottom
  ctx.fillStyle = '#9aa3b5';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText(String(date || '').toUpperCase(), 22, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Renders a crisp overhead architectural wall header sign texture.
 */
export function createWallSignTexture(kicker, title, countLabel, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0d13';
  ctx.fillRect(0, 0, 1024, 192);

  // Subtle border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 1016, 184);

  // Motorsport tri-stripe bar on left
  const hexStr = `#${accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = hexStr;
  ctx.fillRect(36, 36, 10, 120);

  // Kicker
  ctx.fillStyle = hexStr;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(kicker.toUpperCase(), 68, 62);

  // Wall Title
  ctx.fillStyle = '#f8f9fb';
  ctx.font = '700 50px "Chakra Petch", "Manrope", sans-serif';
  ctx.fillText(title, 66, 126);

  // Right-aligned trophy count pill
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(810, 62, 174, 64);
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 2;
  ctx.strokeRect(810, 62, 174, 64);

  ctx.fillStyle = '#f8f9fb';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(countLabel, 897, 103);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Shared reusable base materials
const plinthDarkMat = new THREE.MeshStandardMaterial({
  color: 0x11131a,
  metalness: 0.45,
  roughness: 0.35
});

const plinthCollarMat = new THREE.MeshStandardMaterial({
  color: 0x262b38,
  metalness: 0.85,
  roughness: 0.22
});

function buildChaliceBody(metalMat, accentMat) {
  const group = new THREE.Group();

  // Lathe profile for classic sculpted Grand Prix chalice
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.28, 0.08),
    new THREE.Vector2(0.10, 0.18),
    new THREE.Vector2(0.07, 0.46),
    new THREE.Vector2(0.14, 0.56),
    new THREE.Vector2(0.34, 0.84),
    new THREE.Vector2(0.42, 1.18),
    new THREE.Vector2(0.45, 1.34),
    new THREE.Vector2(0.40, 1.36),
    new THREE.Vector2(0.34, 1.10),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.0, 0.66)
  ];
  const cupGeo = new THREE.LatheGeometry(pts, 32);
  const cup = new THREE.Mesh(cupGeo, metalMat);
  group.add(cup);

  // Accent collar ring around stem
  const stemRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 12, 28), accentMat);
  stemRing.rotation.x = Math.PI / 2;
  stemRing.position.y = 0.52;
  group.add(stemRing);

  // Twin swept racing handles
  const handleGeo = new THREE.TorusGeometry(0.24, 0.026, 12, 28, Math.PI * 1.05);
  const leftHandle = new THREE.Mesh(handleGeo, metalMat);
  leftHandle.position.set(-0.29, 1.0, 0);
  leftHandle.rotation.z = Math.PI * 0.48;
  group.add(leftHandle);

  const rightHandle = new THREE.Mesh(handleGeo, metalMat);
  rightHandle.position.set(0.29, 1.0, 0);
  rightHandle.rotation.z = -Math.PI * 0.48;
  group.add(rightHandle);

  // Floating emblem gem inside chalice crown
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
  crown.position.y = 1.46;
  group.add(crown);

  return group;
}

function buildAeroMonolithBody(metalMat, accentMat) {
  const group = new THREE.Group();

  // Base metallic puck
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 28), metalMat);
  puck.position.y = 0.05;
  group.add(puck);

  // Left taller swept F1 aero wing blade
  const wingGeoTall = new THREE.BoxGeometry(0.14, 1.38, 0.28);
  const leftBlade = new THREE.Mesh(wingGeoTall, metalMat);
  leftBlade.position.set(-0.14, 0.74, 0);
  leftBlade.rotation.z = -0.09;
  leftBlade.rotation.y = 0.28;
  group.add(leftBlade);

  // Right shorter counter-angled wing blade
  const wingGeoShort = new THREE.BoxGeometry(0.13, 1.12, 0.25);
  const rightBlade = new THREE.Mesh(wingGeoShort, metalMat);
  rightBlade.position.set(0.15, 0.61, 0.02);
  rightBlade.rotation.z = 0.11;
  rightBlade.rotation.y = -0.28;
  group.add(rightBlade);

  // Luminous central telemetry core spire
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.26, 0.08), accentMat);
  core.position.set(0, 0.72, 0.04);
  group.add(core);

  // Apex halo ring
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 12, 32), accentMat);
  halo.position.set(0, 1.18, 0);
  halo.rotation.x = Math.PI * 0.38;
  group.add(halo);

  return group;
}

function buildGlobeSpireBody(metalMat, accentMat) {
  const group = new THREE.Group();

  // Tri-fin architectural spire base
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.96, 0.22), metalMat);
    fin.position.set(Math.sin(angle) * 0.13, 0.48, Math.cos(angle) * 0.13);
    fin.rotation.y = angle;
    fin.rotation.x = -0.14;
    group.add(fin);
  }

  // Faceted geodesic core
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), accentMat);
  globe.position.y = 1.12;
  group.add(globe);

  // Dual precision orbital rings
  const orbitGeo = new THREE.TorusGeometry(0.39, 0.02, 12, 40);
  const orbitA = new THREE.Mesh(orbitGeo, metalMat);
  orbitA.position.y = 1.12;
  orbitA.rotation.set(Math.PI * 0.32, Math.PI * 0.2, 0);
  group.add(orbitA);

  const orbitB = new THREE.Mesh(orbitGeo, metalMat);
  orbitB.position.y = 1.12;
  orbitB.rotation.set(-Math.PI * 0.28, -Math.PI * 0.25, Math.PI * 0.15);
  group.add(orbitB);

  return group;
}

function buildMedallionBody(metalMat, accentMat) {
  const group = new THREE.Group();

  // Angled carbon easel support spine
  const easel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.08), plinthDarkMat);
  easel.position.set(0, 0.44, -0.1);
  easel.rotation.x = -0.24;
  group.add(easel);

  // Medallion holder cradle
  const discGroup = new THREE.Group();
  discGroup.position.set(0, 0.68, 0.04);
  discGroup.rotation.x = -0.2;

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), metalMat);
  disc.rotation.x = Math.PI / 2;
  discGroup.add(disc);

  // Outer beveled championship rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 14, 42), metalMat);
  discGroup.add(rim);

  // Inner accent telemetry ring
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 12, 36), accentMat);
  innerRing.position.z = 0.045;
  discGroup.add(innerRing);

  // Central embossed crest star
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), accentMat);
  crest.position.z = 0.055;
  crest.scale.set(1, 1, 0.45);
  discGroup.add(crest);

  group.add(discGroup);
  return group;
}

/**
 * Builds a complete interactive 3D trophy + pedestal + nameplate + hit collider.
 */
export function createTrophyAssembly(achievement, wallAccentHex) {
  const spec = TROPHY_SPEC_BY_ID[achievement.id] || {
    archetype: 'chalice',
    finish: 'platinum',
    accent: wallAccentHex,
    scale: 1.0
  };
  const preset = FINISH_PRESETS[spec.finish] || FINISH_PRESETS.platinum;

  const root = new THREE.Group();
  root.name = `trophy-${achievement.id}`;

  // 1. Stepped Carbon Plinth Base (stays stationary while sculpture can rotate)
  const baseBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.16, 32), plinthDarkMat);
  baseBottom.position.y = 0.08;
  root.add(baseBottom);

  const baseMid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.76), plinthDarkMat);
  baseMid.position.y = 0.31;
  root.add(baseMid);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 32), plinthCollarMat);
  collar.position.y = 0.51;
  root.add(collar);

  // Illuminated LED status ring around the collar (glows brighter on hover/inspect)
  const ringMat = new THREE.MeshStandardMaterial({
    color: spec.accent,
    emissive: spec.accent,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.2
  });
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.016, 10, 36), ringMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.49;
  root.add(glowRing);

  // Engraved Front Nameplate Plaque
  const plaqueTex = createPlaqueTexture(achievement.title, achievement.date, spec.accent);
  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.28), plaqueMat);
  plaque.position.set(0, 0.31, 0.386);
  root.add(plaque);

  // 2. Sculpted Metallic Trophy Turntable Group
  const metalMat = new THREE.MeshStandardMaterial({
    color: preset.color,
    metalness: preset.metalness,
    roughness: preset.roughness,
    envMapIntensity: 1.45
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accent,
    emissive: spec.accent,
    emissiveIntensity: 0.38,
    metalness: 0.55,
    roughness: 0.22
  });

  let sculpture;
  switch (spec.archetype) {
    case 'monolith':
      sculpture = buildAeroMonolithBody(metalMat, accentMat);
      break;
    case 'globe_spire':
      sculpture = buildGlobeSpireBody(metalMat, accentMat);
      break;
    case 'medallion':
      sculpture = buildMedallionBody(metalMat, accentMat);
      break;
    case 'chalice':
    default:
      sculpture = buildChaliceBody(metalMat, accentMat);
      break;
  }

  sculpture.position.y = 0.54;
  sculpture.scale.setScalar(spec.scale);
  root.add(sculpture);

  // 3. Forgiving invisible raycast hit cylinder (Fitts's Law)
  const hitGeo = new THREE.CylinderGeometry(0.68, 0.68, 2.25, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 1.12;
  hitMesh.userData.trophyId = achievement.id;
  root.add(hitMesh);

  root.userData = {
    id: achievement.id,
    achievement,
    sculpture,
    ringMat,
    accentMat,
    hitMesh,
    accentHex: spec.accent
  };

  return root;
}
