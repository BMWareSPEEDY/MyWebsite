/**
 * 3D F1 Factory Trophy Room Component
 *
 * Renders an interactive 4-wall architectural motorsport gallery for the
 * Trophies (#achievements) section on desktop (>= 900px), featuring:
 * - 4 category walls (Robotics, Software & Hackathons, Science & Academics, Sports & Misc)
 * - Frosted glass display shelves, corner pilasters, overhead fascia signage & museum spotlights
 * - Polar + dolly critically-damped camera choreography (zero gimbal lock on 90°/180° turns,
 *   cinema-slider lateral glides between trophies, framed left-of-center close-up for Inspector)
 * - Raycast hover highlights + tooltip, click-to-inspect drawer, Pit Wall blog & PDF links
 * - Strict lifecycle management (lazy init, pauses rAF when off-section or tab hidden)
 */

import * as THREE from '../vendor/three.module.min.js';
import {
  createStudioEnvironment,
  createTrophyAssembly,
  createWallSignTexture
} from './trophy-models.js';

const MOBILE_BREAKPOINT = 900;

export function buildWallsConfig(achievementsData) {
  const robotics = achievementsData.robotics || [];
  const software = achievementsData.software || [];
  const scienceAndAcademic = [
    ...(achievementsData.science || []),
    ...(achievementsData.academic || [])
  ];
  const sports = achievementsData.sports || [];

  return [
    {
      index: 0,
      id: 'robotics',
      shortLabel: 'Robotics',
      kicker: 'Wall 01 · Hardware & Autonomy',
      title: 'Robotics & Engineering',
      accentHex: 0xee0405,
      accentCss: '#ee0405',
      yaw: 0,
      items: robotics
    },
    {
      index: 1,
      id: 'software',
      shortLabel: 'Software & AI',
      kicker: 'Wall 02 · Intelligent Systems',
      title: 'Software & Hackathons',
      accentHex: 0x4599fe,
      accentCss: '#4599fe',
      yaw: -Math.PI / 2,
      items: software
    },
    {
      index: 2,
      id: 'science-academic',
      shortLabel: 'Science & Academics',
      kicker: 'Wall 03 · Research & Olympiads',
      title: 'Science & Academics',
      accentHex: 0xf59e0b,
      accentCss: '#f59e0b',
      yaw: -Math.PI,
      items: scienceAndAcademic
    },
    {
      index: 3,
      id: 'sports',
      shortLabel: 'Sports & Misc',
      kicker: 'Wall 04 · Discipline & Athletics',
      title: 'Miscellaneous & Sports',
      accentHex: 0xe2e8f0,
      accentCss: '#e2e8f0',
      yaw: -Math.PI * 1.5,
      items: sports
    }
  ];
}

function shortestAngleDelta(fromRad, toRad) {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function initTrophyRoom(achievementsData) {
  const wrapper = document.getElementById('trophy-room-wrapper');
  const stage = document.getElementById('trophy-room-stage');
  const canvas = document.getElementById('trophy-room-canvas');
  const toggleBtn = document.getElementById('trophy-view-toggle');
  const classicGridWrapper = document.getElementById('achievements-classic-grid');

  if (!wrapper || !stage || !canvas || !classicGridWrapper) return;

  const walls = buildWallsConfig(achievementsData);
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let viewMode = '3d'; // '3d' | 'grid'
  let engine = null;

  const isDesktopEligible = () => window.innerWidth >= MOBILE_BREAKPOINT && !prefersReducedMotion;

  const applyViewMode = () => {
    const canShow3D = isDesktopEligible() && viewMode === '3d';

    if (isDesktopEligible()) {
      wrapper.classList.add('is-desktop-capable');
    } else {
      wrapper.classList.remove('is-desktop-capable');
    }

    if (canShow3D) {
      stage.hidden = false;
      classicGridWrapper.classList.add('is-hidden-desktop');
      if (toggleBtn) {
        toggleBtn.innerHTML = '<i class="fas fa-th-large"></i><span>Grid View</span>';
        toggleBtn.setAttribute('aria-pressed', 'false');
      }
      const achievementsSection = document.getElementById('achievements');
      if (achievementsSection && achievementsSection.classList.contains('active')) {
        ensureEngineStarted();
        engine?.resume();
      }
    } else {
      stage.hidden = true;
      classicGridWrapper.classList.remove('is-hidden-desktop');
      if (toggleBtn) {
        toggleBtn.innerHTML = '<i class="fas fa-cube"></i><span>3D Trophy Room</span>';
        toggleBtn.setAttribute('aria-pressed', 'true');
      }
      engine?.pause();
    }
  };

  const ensureEngineStarted = () => {
    if (engine) return;
    try {
      engine = createTrophyRoomEngine({ stage, canvas, walls });
    } catch {
      // Fallback cleanly to classic grid if WebGL fails
      viewMode = 'grid';
      if (toggleBtn) toggleBtn.hidden = true;
      stage.hidden = true;
      classicGridWrapper.classList.remove('is-hidden-desktop');
    }
  };

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      viewMode = viewMode === '3d' ? 'grid' : '3d';
      applyViewMode();
    });
  }

  window.addEventListener('resize', () => {
    applyViewMode();
    engine?.handleResize();
  });

  window.addEventListener('sectionchange', (e) => {
    const sec = e.detail?.section;
    if (sec === 'achievements' && isDesktopEligible() && viewMode === '3d') {
      ensureEngineStarted();
      // Wait a microtask for layout display:block before measuring stage dimensions
      requestAnimationFrame(() => {
        engine?.handleResize();
        engine?.resume();
      });
    } else {
      engine?.pause();
    }
  });

  // Initial sync on load (handles direct #achievements deep-link too)
  applyViewMode();
}

function createTrophyRoomEngine({ stage, canvas, walls }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });

  const getStageSize = () => {
    const rect = stage.getBoundingClientRect();
    return {
      width: Math.max(320, rect.width || stage.clientWidth || 1100),
      height: Math.max(420, rect.height || stage.clientHeight || 640)
    };
  };

  const initSize = getStageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initSize.width, initSize.height, false);
  renderer.setClearColor(0x07080c, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080a10);
  scene.fog = new THREE.FogExp2(0x080a10, 0.0075);
  scene.environment = createStudioEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(48, initSize.width / initSize.height, 0.25, 80);

  // Ambient + Overhead Atrium Lighting
  scene.add(new THREE.AmbientLight(0xdce6f7, 0.62));

  const atriumKeyLight = new THREE.PointLight(0xfff8ee, 2.8, 38, 1.2);
  atriumKeyLight.position.set(0, 7.6, 0);
  scene.add(atriumKeyLight);

  // Dedicated hero inspection spotlight that tracks the camera subtly
  const inspectLight = new THREE.SpotLight(0xffffff, 2.8, 18, Math.PI / 5, 0.55, 1.2);
  const inspectLightTarget = new THREE.Object3D();
  scene.add(inspectLight, inspectLightTarget);
  inspectLight.target = inspectLightTarget;

  // Build Architectural Gallery Shell (23 x 23 x 8.4)
  const ROOM_HALF = 11.4;
  const ROOM_HEIGHT = 8.4;

  // Floor: dark polished gallery slab + subtle radial sector compass lines
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x090a0f,
    roughness: 0.28,
    metalness: 0.35,
    envMapIntensity: 0.65
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const floorRingGeo = new THREE.RingGeometry(4.2, 4.26, 64);
  const floorRingMat = new THREE.MeshBasicMaterial({
    color: 0x4599fe,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide
  });
  const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.01;
  scene.add(floorRing);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(8.6, 8.65, 64),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.01;
  scene.add(outerRing);

  // Ceiling with subtle recessed light-track square
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x06070b,
    roughness: 0.85,
    metalness: 0.1
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM_HEIGHT;
  scene.add(ceiling);

  const trackFramePts = [
    new THREE.Vector3(-7.5, ROOM_HEIGHT - 0.05, -7.5),
    new THREE.Vector3(7.5, ROOM_HEIGHT - 0.05, -7.5),
    new THREE.Vector3(7.5, ROOM_HEIGHT - 0.05, 7.5),
    new THREE.Vector3(-7.5, ROOM_HEIGHT - 0.05, 7.5),
    new THREE.Vector3(-7.5, ROOM_HEIGHT - 0.05, -7.5)
  ];
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(trackFramePts),
      new THREE.LineBasicMaterial({ color: 0x3b455e, transparent: true, opacity: 0.5 })
    )
  );

  // Shared Architectural Materials (visible gallery walls, corner columns & cove trim)
  const wallPanelMat = new THREE.MeshStandardMaterial({
    color: 0x131722,
    roughness: 0.72,
    metalness: 0.22
  });
  const alcoveBackMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d14,
    roughness: 0.62,
    metalness: 0.28
  });
  const pilasterMat = new THREE.MeshStandardMaterial({
    color: 0x202636,
    roughness: 0.34,
    metalness: 0.78
  });

  // 4 Room Corner Columns + Floor/Ceiling Perimeter Cove Trim so the 3D room envelope reads unmistakably
  const cornerColGeo = new THREE.BoxGeometry(0.65, ROOM_HEIGHT, 0.65);
  const cornerOffsets = [
    [-ROOM_HALF + 0.32, -ROOM_HALF + 0.32],
    [ROOM_HALF - 0.32, -ROOM_HALF + 0.32],
    [ROOM_HALF - 0.32, ROOM_HALF - 0.32],
    [-ROOM_HALF + 0.32, ROOM_HALF - 0.32]
  ];
  cornerOffsets.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(cornerColGeo, pilasterMat);
    col.position.set(cx, ROOM_HEIGHT / 2, cz);
    scene.add(col);
  });

  const makePerimeterLoop = (yLevel, hex, opacity) => {
    const r = ROOM_HALF - 0.08;
    const pts = [
      new THREE.Vector3(-r, yLevel, -r),
      new THREE.Vector3(r, yLevel, -r),
      new THREE.Vector3(r, yLevel, r),
      new THREE.Vector3(-r, yLevel, r),
      new THREE.Vector3(-r, yLevel, -r)
    ];
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity })
    );
  };
  scene.add(makePerimeterLoop(0.03, 0x3b4866, 0.55));
  scene.add(makePerimeterLoop(ROOM_HEIGHT - 0.12, 0x4599fe, 0.42));
  const glassShelfMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.28,
    envMapIntensity: 1.6
  });

  // Registry of all trophies & hit meshes for raycasting + navigation
  const trophyRecords = []; // { id, wallIndex, slotIndex, achievement, assembly, localX, localY, localZ }
  const hitMeshes = [];
  const assetPromises = [];

  // Construct each of the 4 Category Walls
  walls.forEach((wall) => {
    const wallGroup = new THREE.Group();
    wallGroup.rotation.y = wall.yaw;
    scene.add(wallGroup);

    // Main Wall Backdrop
    const wallPlane = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HEIGHT), wallPanelMat);
    wallPlane.position.set(0, ROOM_HEIGHT / 2, -ROOM_HALF);
    wallGroup.add(wallPlane);

    // Recessed Trophy Alcove Frame
    const alcoveWidth = 14.4;
    const alcoveHeight = 5.4;
    const alcoveY = 3.1;
    const alcoveBack = new THREE.Mesh(new THREE.PlaneGeometry(alcoveWidth, alcoveHeight), alcoveBackMat);
    alcoveBack.position.set(0, alcoveY, -ROOM_HALF + 0.04);
    wallGroup.add(alcoveBack);

    // Left & Right Architectural Titanium Pilasters
    const pilasterGeo = new THREE.BoxGeometry(0.42, ROOM_HEIGHT, 0.55);
    const leftPilaster = new THREE.Mesh(pilasterGeo, pilasterMat);
    leftPilaster.position.set(-alcoveWidth / 2 - 0.22, ROOM_HEIGHT / 2, -ROOM_HALF + 0.22);
    const rightPilaster = new THREE.Mesh(pilasterGeo, pilasterMat);
    rightPilaster.position.set(alcoveWidth / 2 + 0.22, ROOM_HEIGHT / 2, -ROOM_HALF + 0.22);
    wallGroup.add(leftPilaster, rightPilaster);

    // Vertical Accent LED Strips inside Pilasters
    const ledMat = new THREE.MeshBasicMaterial({ color: wall.accentHex });
    const ledGeo = new THREE.BoxGeometry(0.05, alcoveHeight, 0.06);
    const leftLed = new THREE.Mesh(ledGeo, ledMat);
    leftLed.position.set(-alcoveWidth / 2 + 0.04, alcoveY, -ROOM_HALF + 0.35);
    const rightLed = new THREE.Mesh(ledGeo, ledMat);
    rightLed.position.set(alcoveWidth / 2 - 0.04, alcoveY, -ROOM_HALF + 0.35);
    wallGroup.add(leftLed, rightLed);

    // Overhead Wall Signage Fascia
    const countText = `${wall.items.length} ${wall.items.length === 1 ? 'TROPHY' : 'TROPHIES'}`;
    const signTex = createWallSignTexture(wall.kicker, wall.title, countText, wall.accentHex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 1.46),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(0, 6.72, -ROOM_HALF + 0.16);
    wallGroup.add(signMesh);

    // Warm Gallery Downlight illuminating the wall alcove
    const wallLight = new THREE.PointLight(0xfff6e8, 2.4, 16, 1.35);
    wallLight.position.set(0, 5.9, -ROOM_HALF + 2.8);
    wallGroup.add(wallLight);

    const accentWash = new THREE.PointLight(wall.accentHex, 0.85, 14, 1.5);
    accentWash.position.set(0, 1.2, -ROOM_HALF + 2.2);
    wallGroup.add(accentWash);

    // Shelf Layout: 2 tiers for > 5 items (Wall 2: 9 items -> 5 top, 4 bottom), 1 hero tier otherwise
    const total = wall.items.length;
    const isTwoTier = total > 5;
    const shelfZ = -ROOM_HALF + 1.15;
    const shelfDepth = 1.55;

    const addGlassShelf = (yPos, shelfW) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(shelfW, 0.08, shelfDepth), glassShelfMat);
      shelf.position.set(0, yPos, shelfZ);
      wallGroup.add(shelf);

      // Crisp illuminated front bevel strip along the glass shelf
      const frontStrip = new THREE.Mesh(
        new THREE.BoxGeometry(shelfW, 0.025, 0.03),
        new THREE.MeshBasicMaterial({ color: wall.accentHex, transparent: true, opacity: 0.78 })
      );
      frontStrip.position.set(0, yPos, shelfZ + shelfDepth / 2 + 0.01);
      wallGroup.add(frontStrip);
    };

    if (isTwoTier) {
      const topCount = Math.ceil(total / 2); // 5
      const bottomCount = total - topCount; // 4
      const topY = 3.55;
      const bottomY = 1.25;
      const topSpacing = 2.52;
      const bottomSpacing = 2.65;

      addGlassShelf(topY, 13.4);
      addGlassShelf(bottomY, 11.8);

      wall.items.forEach((item, idx) => {
        const onTop = idx < topCount;
        const rowIdx = onTop ? idx : idx - topCount;
        const rowCount = onTop ? topCount : bottomCount;
        const spacing = onTop ? topSpacing : bottomSpacing;
        const localX = (rowIdx - (rowCount - 1) / 2) * spacing;
        const localY = (onTop ? topY : bottomY) + 0.04;

        const assembly = createTrophyAssembly(item, wall.accentHex);
        if (assembly.userData.loadPromise) assetPromises.push(assembly.userData.loadPromise);
        assembly.scale.setScalar(0.88);
        assembly.position.set(localX, localY, shelfZ);
        wallGroup.add(assembly);

        const record = {
          id: item.id,
          wallIndex: wall.index,
          slotIndex: idx,
          achievement: item,
          assembly,
          localX,
          localY,
          localZ: shelfZ,
          wallYaw: wall.yaw,
          wall
        };
        trophyRecords.push(record);
        hitMeshes.push(assembly.userData.hitMesh);
      });
    } else {
      const shelfY = 2.15;
      const spacing = total <= 2 ? 3.4 : total <= 4 ? 2.85 : 2.52;
      const shelfW = Math.max(7.2, (total - 1) * spacing + 3.0);
      addGlassShelf(shelfY, shelfW);

      wall.items.forEach((item, idx) => {
        const localX = (idx - (total - 1) / 2) * spacing;
        const localY = shelfY + 0.04;

        const assembly = createTrophyAssembly(item, wall.accentHex);
        if (assembly.userData.loadPromise) assetPromises.push(assembly.userData.loadPromise);
        assembly.position.set(localX, localY, shelfZ);
        wallGroup.add(assembly);

        const record = {
          id: item.id,
          wallIndex: wall.index,
          slotIndex: idx,
          achievement: item,
          assembly,
          localX,
          localY,
          localZ: shelfZ,
          wallYaw: wall.yaw,
          wall
        };
        trophyRecords.push(record);
        hitMeshes.push(assembly.userData.hitMesh);
      });
    }
  });

  // Hide loading overlay only after all custom 3D GLB models finish loading (with 8s safety fallback)
  const loaderEl = document.getElementById('trophy-room-loader');
  if (loaderEl) {
    const finishLoading = () => loaderEl.classList.add('is-loaded');
    if (assetPromises.length === 0) {
      finishLoading();
    } else {
      Promise.race([
        Promise.allSettled(assetPromises),
        new Promise((resolve) => setTimeout(resolve, 8000))
      ]).then(finishLoading);
    }
  }

  // ============================================================================
  // Polar + Dolly Critically-Damped Camera State
  // ============================================================================
  let activeWallIndex = 0;
  let inspectedRecord = null;
  let hoveredRecord = null;

  // Overview camera defaults (in wall-local frame rotated by camYaw)
  const OVERVIEW_FORWARD = -1.35; // Slightly behind room center -> ~11.6 units from shelf
  const OVERVIEW_HEIGHT = 3.55;
  const OVERVIEW_LOOK_Y = 3.35;
  const OVERVIEW_LOOK_DEPTH = 10.25;

  const state = {
    yaw: walls[0].yaw,
    forward: OVERVIEW_FORWARD,
    lateral: 0,
    height: OVERVIEW_HEIGHT,
    lookLateral: 0,
    lookY: OVERVIEW_LOOK_Y,
    lookDepth: OVERVIEW_LOOK_DEPTH,
    mouseX: 0,
    mouseY: 0
  };

  const target = {
    yaw: walls[0].yaw,
    forward: OVERVIEW_FORWARD,
    lateral: 0,
    height: OVERVIEW_HEIGHT,
    lookLateral: 0,
    lookY: OVERVIEW_LOOK_Y,
    lookDepth: OVERVIEW_LOOK_DEPTH,
    mouseX: 0,
    mouseY: 0
  };

  // HUD DOM Elements
  const wallTabsContainer = document.getElementById('trophy-wall-tabs');
  const prevWallBtn = document.getElementById('trophy-wall-prev');
  const nextWallBtn = document.getElementById('trophy-wall-next');
  const wallHeaderBadge = document.getElementById('trophy-stage-wall-label');
  const tooltipEl = document.getElementById('trophy-hover-tooltip');

  // Inspector Drawer DOM Elements
  const inspectorEl = document.getElementById('trophy-inspector');
  const inspCategoryEl = document.getElementById('trophy-insp-category');
  const inspTitleEl = document.getElementById('trophy-insp-title');
  const inspDateEl = document.getElementById('trophy-insp-date');
  const inspDescEl = document.getElementById('trophy-insp-desc');
  const inspActionBtn = document.getElementById('trophy-insp-action');
  const inspPrevBtn = document.getElementById('trophy-insp-prev');
  const inspNextBtn = document.getElementById('trophy-insp-next');
  const inspCloseBtn = document.getElementById('trophy-insp-close');

  // Render Bottom Wall Switcher Tabs
  if (wallTabsContainer) {
    wallTabsContainer.innerHTML = walls
      .map(
        (w, i) => `
        <button type="button"
                class="trophy-wall-tab${i === 0 ? ' is-active' : ''}"
                data-wall-index="${i}"
                style="--wall-accent: ${w.accentCss}">
          <span class="trophy-wall-tab-name">${w.shortLabel}</span>
          <span class="trophy-wall-tab-count">${w.items.length}</span>
        </button>
      `
      )
      .join('');

    wallTabsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wall-index]');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-wall-index'));
      goToWall(idx);
    });
  }

  const syncHudState = () => {
    const wall = walls[activeWallIndex];
    if (wallTabsContainer) {
      wallTabsContainer.querySelectorAll('.trophy-wall-tab').forEach((btn, idx) => {
        btn.classList.toggle('is-active', idx === activeWallIndex);
      });
    }
    if (wallHeaderBadge && wall) {
      const wallNum = String(activeWallIndex + 1).padStart(2, '0');
      wallHeaderBadge.textContent = `Factory Trophy Atrium · Wall ${wallNum} / 04`;
      const badgeWrap = document.getElementById('trophy-stage-wall-badge');
      badgeWrap?.style.setProperty('--wall-accent', wall.accentCss);
    }
  };

  const closeInspector = () => {
    inspectedRecord = null;
    if (inspectorEl) {
      inspectorEl.classList.remove('is-open');
      inspectorEl.setAttribute('aria-hidden', 'true');
    }
    const wall = walls[activeWallIndex];
    const isTwoTier = wall.items.length > 5;
    target.yaw = target.yaw; // preserve unwrapped continuous yaw
    target.forward = isTwoTier ? -1.85 : OVERVIEW_FORWARD;
    target.lateral = 0;
    target.height = isTwoTier ? 3.45 : OVERVIEW_HEIGHT;
    target.lookLateral = 0;
    target.lookY = isTwoTier ? 3.18 : OVERVIEW_LOOK_Y;
    target.lookDepth = OVERVIEW_LOOK_DEPTH;
  };

  const goToWall = (nextIndex) => {
    const wrapped = ((nextIndex % walls.length) + walls.length) % walls.length;
    activeWallIndex = wrapped;
    const wall = walls[wrapped];

    // Shortest angular turn from current target yaw so 0 <-> 3 never spins 270° backwards
    target.yaw = state.yaw + shortestAngleDelta(state.yaw, wall.yaw);

    // Exit trophy inspection smoothly when switching walls
    inspectedRecord = null;
    if (inspectorEl) {
      inspectorEl.classList.remove('is-open');
      inspectorEl.setAttribute('aria-hidden', 'true');
    }

    const isTwoTier = wall.items.length > 5;
    target.forward = isTwoTier ? -1.85 : OVERVIEW_FORWARD;
    target.lateral = 0;
    target.height = isTwoTier ? 3.45 : OVERVIEW_HEIGHT;
    target.lookLateral = 0;
    target.lookY = isTwoTier ? 3.18 : OVERVIEW_LOOK_Y;
    target.lookDepth = OVERVIEW_LOOK_DEPTH;

    syncHudState();
  };

  const inspectTrophy = (record) => {
    if (!record) return;
    if (record.wallIndex !== activeWallIndex) {
      activeWallIndex = record.wallIndex;
      syncHudState();
    }
    inspectedRecord = record;

    // Smoothly align yaw to this trophy's wall along shortest arc
    target.yaw = state.yaw + shortestAngleDelta(state.yaw, record.wallYaw);

    // Frame the 3D trophy slightly left of center so the right-side Inspector card never overlaps it
    const trophyDepth = Math.abs(record.localZ); // ~10.25
    target.forward = trophyDepth - 3.25; // 3.25 units in front of trophy
    target.lateral = record.localX + 0.68;
    target.height = record.localY + 0.92;
    target.lookLateral = record.localX + 0.56;
    target.lookY = record.localY + 0.78;
    target.lookDepth = trophyDepth;

    // Populate Inspector Card
    const { achievement, wall } = record;
    if (inspCategoryEl) {
      inspCategoryEl.textContent = wall.title;
      inspCategoryEl.style.color = wall.accentCss;
    }
    if (inspTitleEl) inspTitleEl.textContent = achievement.title;
    if (inspDateEl) inspDateEl.textContent = achievement.date;
    if (inspDescEl) inspDescEl.textContent = achievement.description;

    if (inspActionBtn) {
      const hasBlog = Boolean(achievement.blogId && window.blogPostsData?.[achievement.blogId]);
      const hasPdf = Boolean(achievement.pdfUrl);
      const certUrl = record.assembly.userData?.certUrl;
      if (hasBlog) {
        inspActionBtn.hidden = false;
        inspActionBtn.innerHTML = '<i class="fas fa-book-open"></i><span>Read Full Story on Pit Wall</span>';
        inspActionBtn.onclick = () => {
          if (typeof window.openPopup === 'function') {
            window.openPopup('blog-popup', achievement.blogId);
          }
        };
      } else if (hasPdf) {
        inspActionBtn.hidden = false;
        inspActionBtn.innerHTML = '<i class="fas fa-award"></i><span>View Certificate (PDF)</span>';
        inspActionBtn.onclick = () => {
          window.open(achievement.pdfUrl, '_blank', 'noopener,noreferrer');
        };
      } else if (certUrl) {
        inspActionBtn.hidden = false;
        inspActionBtn.innerHTML = '<i class="fas fa-award"></i><span>Open Full-Res Certificate</span>';
        inspActionBtn.onclick = () => {
          window.open(certUrl, '_blank', 'noopener,noreferrer');
        };
      } else {
        inspActionBtn.hidden = true;
        inspActionBtn.onclick = null;
      }
    }

    if (inspectorEl) {
      inspectorEl.classList.add('is-open');
      inspectorEl.setAttribute('aria-hidden', 'false');
    }
    if (tooltipEl) tooltipEl.classList.remove('is-visible');
  };

  const stepInspectedTrophy = (dir) => {
    if (!inspectedRecord) return;
    const wallItems = trophyRecords.filter((r) => r.wallIndex === activeWallIndex);
    if (wallItems.length <= 1) return;
    const currIdx = wallItems.findIndex((r) => r.id === inspectedRecord.id);
    const nextIdx = (currIdx + dir + wallItems.length) % wallItems.length;
    inspectTrophy(wallItems[nextIdx]);
  };

  prevWallBtn?.addEventListener('click', () => goToWall(activeWallIndex - 1));
  nextWallBtn?.addEventListener('click', () => goToWall(activeWallIndex + 1));
  inspCloseBtn?.addEventListener('click', closeInspector);
  inspPrevBtn?.addEventListener('click', () => stepInspectedTrophy(-1));
  inspNextBtn?.addEventListener('click', () => stepInspectedTrophy(1));

  // Raycasting (Hover Highlight + Click to Zoom/Inspect)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-99, -99);
  let pointerClientX = 0;
  let pointerClientY = 0;

  const findRecordById = (id) => trophyRecords.find((r) => r.id === id) || null;

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
    pointerClientX = e.clientX - rect.left;
    pointerClientY = e.clientY - rect.top;

    // Gentle camera parallax
    target.mouseX = (nx - 0.5) * 2;
    target.mouseY = (ny - 0.5) * 2;

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const hitId = hits.length > 0 ? hits[0].object.userData.trophyId : null;
    const rec = hitId ? findRecordById(hitId) : null;

    // Only highlight trophies on the active wall (or any visible nearby wall)
    hoveredRecord = rec && rec.wallIndex === activeWallIndex ? rec : null;
    canvas.style.cursor = hoveredRecord ? 'pointer' : 'grab';

    if (tooltipEl) {
      if (hoveredRecord && (!inspectedRecord || inspectedRecord.id !== hoveredRecord.id)) {
        tooltipEl.textContent = hoveredRecord.achievement.title;
        tooltipEl.style.transform = `translate3d(${Math.round(pointerClientX + 14)}px, ${Math.round(pointerClientY - 14)}px, 0)`;
        tooltipEl.classList.add('is-visible');
      } else {
        tooltipEl.classList.remove('is-visible');
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    hoveredRecord = null;
    target.mouseX = 0;
    target.mouseY = 0;
    canvas.style.cursor = 'default';
    tooltipEl?.classList.remove('is-visible');
  });

  // Support drag-swipe horizontally to rotate walls AND click to inspect a trophy
  let pointerDownX = null;
  let pointerDownTime = 0;

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownX = e.clientX;
    pointerDownTime = performance.now();
  });

  canvas.addEventListener('pointerup', (e) => {
    if (pointerDownX === null) return;
    const dx = e.clientX - pointerDownX;
    const elapsed = performance.now() - pointerDownTime;
    pointerDownX = null;

    // Quick horizontal swipe rotates to adjacent wall
    if (Math.abs(dx) > 55 && elapsed < 500) {
      goToWall(dx < 0 ? activeWallIndex + 1 : activeWallIndex - 1);
      return;
    }

    // Crisp click -> raycast trophy or background click to exit inspector
    if (Math.abs(dx) < 8) {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const rec = findRecordById(hits[0].object.userData.trophyId);
        if (rec) {
          inspectTrophy(rec);
          return;
        }
      }
      if (inspectedRecord) {
        closeInspector();
      }
    }
  });

  // Keyboard Controls (when Achievements section is active & no modal popup is open)
  document.addEventListener('keydown', (e) => {
    const achievementsSec = document.getElementById('achievements');
    if (!achievementsSec?.classList.contains('active') || stage.hidden) return;
    if (document.querySelector('dialog.popup[open], .popup.active')) return;

    if (e.key === 'Escape' && inspectedRecord) {
      e.preventDefault();
      closeInspector();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (inspectedRecord) stepInspectedTrophy(-1);
      else goToWall(activeWallIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (inspectedRecord) stepInspectedTrophy(1);
      else goToWall(activeWallIndex + 1);
    }
  });

  syncHudState();

  // ============================================================================
  // Frame Loop & Lifecycle Management
  // ============================================================================
  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();

  let isRunning = false;
  let rafId = null;
  let lastTime = performance.now();

  const updateCameraAndScene = (dt) => {
    const dampCam = 1 - Math.exp(-6.8 * dt);
    const dampMouse = 1 - Math.exp(-7.0 * dt);

    // Pull back gently toward room center during wide wall-to-wall yaw turns
    const remainingTurn = Math.abs(target.yaw - state.yaw);
    const turnPullback = Math.min(1.2, remainingTurn * 0.7);

    state.yaw += (target.yaw - state.yaw) * dampCam;
    state.forward += (target.forward - turnPullback - state.forward) * dampCam;
    state.lateral += (target.lateral - state.lateral) * dampCam;
    state.height += (target.height - state.height) * dampCam;
    state.lookLateral += (target.lookLateral - state.lookLateral) * dampCam;
    state.lookY += (target.lookY - state.lookY) * dampCam;
    state.lookDepth += (target.lookDepth - state.lookDepth) * dampCam;

    state.mouseX += (target.mouseX - state.mouseX) * dampMouse;
    state.mouseY += (target.mouseY - state.mouseY) * dampMouse;

    // Convert polar yaw + wall-local dolly coordinates into world space
    // For yaw = 0: forward = (0, 0, -1), right = (1, 0, 0)
    forwardVec.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    rightVec.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

    const parallaxLat = inspectedRecord ? state.mouseX * 0.14 : state.mouseX * 0.38;
    const parallaxY = inspectedRecord ? -state.mouseY * 0.08 : -state.mouseY * 0.16;

    camPos
      .set(0, state.height + parallaxY, 0)
      .addScaledVector(forwardVec, state.forward)
      .addScaledVector(rightVec, state.lateral + parallaxLat);

    lookPos
      .set(0, state.lookY, 0)
      .addScaledVector(forwardVec, state.lookDepth)
      .addScaledVector(rightVec, state.lookLateral);

    camera.position.copy(camPos);
    camera.lookAt(lookPos);

    // Aim soft key spotlight onto current look target
    inspectLight.position.copy(camPos).add(new THREE.Vector3(0, 1.8, 0));
    inspectLightTarget.position.copy(lookPos);

    // Animate hovered & inspected trophy highlights + turntable / exhibition sway
    const ringDamp = 1 - Math.exp(-8 * dt);
    const swayTime = performance.now() * 0.001;
    for (const rec of trophyRecords) {
      const { sculpture, ringMat, accentMat, isGlassCert } = rec.assembly.userData;
      const isInspected = inspectedRecord?.id === rec.id;
      const isHovered = hoveredRecord?.id === rec.id;

      const targetRingIntensity = isInspected ? 1.8 : isHovered ? 1.35 : 0.5;
      const targetAccentIntensity = isInspected ? 0.85 : isHovered ? 0.62 : 0.35;
      ringMat.emissiveIntensity += (targetRingIntensity - ringMat.emissiveIntensity) * ringDamp;
      accentMat.emissiveIntensity += (targetAccentIntensity - accentMat.emissiveIntensity) * ringDamp;

      if (isInspected) {
        if (isGlassCert) {
          // Gentle museum exhibition sway (±8°) so certificate stays readable while glass catches light
          const desiredAngle = Math.sin(swayTime * 0.7) * 0.14;
          sculpture.rotation.y += (desiredAngle - sculpture.rotation.y) * (1 - Math.exp(-5 * dt));
        } else {
          sculpture.rotation.y += dt * 0.45;
        }
      } else {
        // Gently settle back to front-facing angle
        const deltaRot = shortestAngleDelta(sculpture.rotation.y, 0);
        sculpture.rotation.y += deltaRot * (1 - Math.exp(-4.5 * dt));
      }
    }
  };

  const tick = (now) => {
    if (!isRunning) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    updateCameraAndScene(dt);
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(tick);
  };

  const handleResize = () => {
    const { width, height } = getStageSize();
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    if (isRunning) renderer.render(scene, camera);
  };

  const resume = () => {
    if (isRunning || document.hidden) return;
    isRunning = true;
    lastTime = performance.now();
    handleResize();
    rafId = window.requestAnimationFrame(tick);
  };

  const pause = () => {
    isRunning = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
    } else {
      const achievementsSec = document.getElementById('achievements');
      if (achievementsSec?.classList.contains('active') && !stage.hidden) {
        resume();
      }
    }
  });

  // Expose imperative hook for automated testing & quick-links
  window.__trophyRoom = {
    goToWall,
    inspectTrophyById(id) {
      const rec = findRecordById(id);
      if (rec) inspectTrophy(rec);
    },
    closeInspector,
    getState: () => ({
      activeWallIndex,
      inspectedId: inspectedRecord?.id || null,
      yaw: state.yaw,
      forward: state.forward
    })
  };

  // Render initial frame immediately
  updateCameraAndScene(0.016);
  renderer.render(scene, camera);

  return { resume, pause, handleResize };
}
