import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PROJECT_INFO,
  TOWERS,
  AMENITIES,
  FLOOR_MATERIALS,
  WALL_PALETTES,
  APARTMENT_SPECS,
  PANORAMA_SCENES,
  generateInventory,
} from './data/projectData.js';
import { loadHDRI, onAssetProgress, IS_MOBILE } from './scene/assetLoader.js';
import { createSocietyScene } from './scene/societyScene.js';

// Application State
const inventory = generateInventory();
const state = {
  mode: 'society', // 'society' | 'apartment' | 'panorama'
  timeOfDay: 'day', // 'day' | 'sunset' | 'night'
  selectedTowerId: 'A',
  selectedUnit: inventory.find((u) => u.id === 'A-701') || inventory[0],
  aptLayout: '3BHK',
  activeRoomId: 'dollhouse',
  activePanoId: 'living_3bhk',
  floorMatId: FLOOR_MATERIALS[0].id,
  wallPaletteId: WALL_PALETTES[0].id,
  furnished: true,
  cutaway: true,
  showLabels: true,
  autoOrbit: false,
  walkMode: false,
  peelUpperFloors: false,
  inventoryFilter: 'all',
  loanPct: 80,
  tenureYrs: 20,
};

const container = document.getElementById('canvas-container');
const labelsLayer = document.getElementById('labels-layer');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingStatus = document.getElementById('loading-status');
const webglFallback = document.getElementById('webgl-fallback');

let loadingDismissed = false;
function dismissLoadingOverlay() {
  if (loadingDismissed || !loadingOverlay) return;
  loadingDismissed = true;
  loadingBarFill.style.width = '100%';
  loadingStatus.textContent = 'Ready';
  loadingOverlay.classList.add('fade-out');
}

const unsubscribeProgress = onAssetProgress(({ loaded, total, done }) => {
  if (loadingDismissed) return;
  if (total > 0) {
    const pct = Math.min(96, Math.max(12, Math.round((loaded / total) * 100)));
    loadingBarFill.style.width = `${pct}%`;
    loadingStatus.textContent = `Loading 3D Residences (${loaded}/${total})…`;
  }
  if (done && total > 0) {
    requestAnimationFrame(() => dismissLoadingOverlay());
  }
});

// Safety fallback so slow secondary assets never trap the user behind the loader
setTimeout(dismissLoadingOverlay, 4500);

const renderer = new THREE.WebGLRenderer({
  antialias: !IS_MOBILE,
  powerPreference: IS_MOBILE ? 'default' : 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = IS_MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
container.appendChild(renderer.domElement);

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (webglFallback) webglFallback.classList.remove('hidden');
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  if (webglFallback) webglFallback.classList.add('hidden');
});
document.getElementById('btn-reload-webgl')?.addEventListener('click', () => {
  window.location.reload();
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ec2df);
scene.fog = new THREE.FogExp2(0x9ec2df, 0.0022);

// Initial IBL Fallback (upgraded asynchronously by Poly Haven .hdr sky maps)
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 600);
camera.position.set(44, 34, 52);

// Post-Processing Pipeline (Desktop only — bypassed on mobile for crash-free 60fps rendering)
let composer = null;
let gtaoPass = null;
let bloomPass = null;

if (!IS_MOBILE) {
  Promise.all([
    import('three/examples/jsm/postprocessing/EffectComposer.js'),
    import('three/examples/jsm/postprocessing/RenderPass.js'),
    import('three/examples/jsm/postprocessing/GTAOPass.js'),
    import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    import('three/examples/jsm/postprocessing/OutputPass.js'),
  ]).then(([
    { EffectComposer },
    { RenderPass },
    { GTAOPass },
    { UnrealBloomPass },
    { OutputPass },
  ]) => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    gtaoPass = new GTAOPass(scene, camera, w, h);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = 0.65;
    gtaoPass.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.5, thickness: 1.2, samples: 8 });
    gtaoPass.enabled = state.mode !== 'panorama';
    composer.addPass(gtaoPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      LIGHTING_PRESETS[state.timeOfDay]?.bloom ?? 0.04,
      0.26,
      1.45
    );
    bloomPass.enabled = state.mode !== 'panorama';
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  });
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 2;
controls.maxDistance = 135;
controls.target.set(0, 6, -4);

// Lighting Rig
const hemiLight = new THREE.HemisphereLight(0xd9ecff, 0x3b424d, 0.62);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e6, 1.65);
sunLight.position.set(55, 68, 42);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(IS_MOBILE ? 1024 : 2048, IS_MOBILE ? 1024 : 2048);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 200;
const d = 56;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0x9ec5ff, 0.35);
fillLight.position.set(-40, 25, -35);
scene.add(fillLight);

// Create Society 3D Scene upfront; lazy-load Apartment & Panorama on demand
const society = createSocietyScene(inventory);
scene.add(society.group);

let apartment = null;
let apartmentPromise = null;
async function ensureApartmentScene() {
  if (apartment) return apartment;
  if (!apartmentPromise) {
    apartmentPromise = import('./scene/apartmentScene.js').then(({ createApartmentScene }) => {
      apartment = createApartmentScene();
      apartment.group.visible = state.mode === 'apartment';
      apartment.setLightingMode(state.timeOfDay);
      apartment.setFloorMaterial(state.floorMatId);
      apartment.setWallPalette(state.wallPaletteId);
      apartment.setFurnished(state.furnished);
      apartment.setCutaway(state.cutaway);
      scene.add(apartment.group);
      return apartment;
    });
  }
  return apartmentPromise;
}

let panorama = null;
let panoramaPromise = null;
async function ensurePanoramaScene() {
  if (panorama) return panorama;
  if (!panoramaPromise) {
    panoramaPromise = import('./scene/panoramaScene.js').then(({ createPanoramaScene }) => {
      panorama = createPanoramaScene();
      panorama.group.visible = state.mode === 'panorama';
      scene.add(panorama.group);
      return panorama;
    });
  }
  return panoramaPromise;
}

// Smooth Camera Flight
let camAnim = null;
function flyTo(posArr, targetArr, durationMs = 850) {
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...posArr),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...targetArr),
    startTime: performance.now(),
    duration: durationMs,
  };
}

// First-Person Walk & Panorama Drag State
const keysPressed = new Set();
let walkYaw = 0;
let walkPitch = 0;
let panoYaw = 0;
let panoPitch = 0;
let isDraggingLook = false;
let prevMouse = { x: 0, y: 0 };

window.addEventListener('keydown', (e) => {
  keysPressed.add(e.code);
  if (e.code === 'Escape') {
    closeVisitModal();
    if (state.walkMode) setWalkMode(false);
  }
});
window.addEventListener('keyup', (e) => keysPressed.delete(e.code));

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (state.walkMode || state.mode === 'panorama') {
    isDraggingLook = true;
    prevMouse = { x: e.clientX, y: e.clientY };
  }
});

window.addEventListener('pointermove', (e) => {
  if (!isDraggingLook) return;
  const dx = e.clientX - prevMouse.x;
  const dy = e.clientY - prevMouse.y;
  prevMouse = { x: e.clientX, y: e.clientY };

  if (state.mode === 'panorama') {
    panoYaw += dx * 0.0045;
    panoPitch = Math.max(-0.62, Math.min(0.62, panoPitch + dy * 0.0045));
  } else if (state.walkMode) {
    walkYaw -= dx * 0.004;
    walkPitch = Math.max(-0.65, Math.min(0.65, walkPitch - dy * 0.004));
  }
});

window.addEventListener('pointerup', () => {
  isDraggingLook = false;
});

renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    if (state.mode !== 'panorama') return;
    e.preventDefault();
    camera.fov = Math.max(36, Math.min(78, camera.fov + e.deltaY * 0.03));
    camera.updateProjectionMatrix();
  },
  { passive: false }
);

// Raycasting for Society Tower Units
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.mode !== 'society') return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(society.interactiveUnitMeshes, false);
  if (hits.length > 0) {
    const unit = hits[0].object.userData.unit;
    if (unit) selectUnit(unit, true);
  }
});

// Time-of-Day Lighting with Real Poly Haven .hdr Sky Environments
const HDRI_URLS = {
  day: './assets/hdris/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
  sunset: './assets/hdris/qwantani_sunset_puresky_1k.hdr',
  night: './assets/hdris/qwantani_night_puresky_1k.hdr',
};

const LIGHTING_PRESETS = {
  day: {
    skyColor: 0x9ec2df,
    fogDensity: 0.0022,
    hemiSky: 0xd9ecff,
    hemiGround: 0x3b424d,
    hemiInt: 0.55,
    sunColor: 0xfff5e6,
    sunInt: 1.55,
    sunPos: [55, 68, 42],
    envInt: 0.72,
    bloom: 0.04,
    exposure: 0.94,
  },
  sunset: {
    skyColor: 0x36253b,
    fogDensity: 0.0028,
    hemiSky: 0xffb88c,
    hemiGround: 0x241d30,
    hemiInt: 0.48,
    sunColor: 0xff9457,
    sunInt: 1.7,
    sunPos: [-70, 18, 30],
    envInt: 0.65,
    bloom: 0.12,
    exposure: 0.9,
  },
  night: {
    skyColor: 0x090d17,
    fogDensity: 0.0036,
    hemiSky: 0x3f5880,
    hemiGround: 0x0b1019,
    hemiInt: 0.35,
    sunColor: 0x8bb4f0,
    sunInt: 0.5,
    sunPos: [30, 50, -35],
    envInt: 0.45,
    bloom: 0.22,
    exposure: 1.0,
  },
};

const hdriEnvCache = new Map();

async function applyLighting(mode) {
  state.timeOfDay = mode;
  const p = LIGHTING_PRESETS[mode];
  scene.fog.color.setHex(p.skyColor);
  scene.fog.density = state.mode === 'apartment' ? 0 : p.fogDensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiInt;
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunInt;
  sunLight.position.set(...p.sunPos);
  scene.environmentIntensity = p.envInt;
  if (bloomPass) bloomPass.strength = p.bloom;
  renderer.toneMappingExposure = p.exposure;

  society.setLightingMode(mode);
  if (apartment) apartment.setLightingMode(mode);

  document.querySelectorAll('.light-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.time === mode);
  });

  try {
    let cached = hdriEnvCache.get(mode);
    if (!cached) {
      const hdrTex = await loadHDRI(HDRI_URLS[mode]);
      const envRT = pmremGenerator.fromEquirectangular(hdrTex).texture;
      cached = { hdrTex, envRT };
      hdriEnvCache.set(mode, cached);
    }
    if (state.timeOfDay !== mode) return;
    scene.environment = cached.envRT;
    if (state.mode !== 'panorama') {
      scene.background = IS_MOBILE ? cached.envRT : cached.hdrTex;
      scene.backgroundBlurriness = IS_MOBILE ? 0.04 : 0.01;
    }
  } catch (err) {
    scene.background = new THREE.Color(p.skyColor);
  }
}

function setShadowFrustum(mode) {
  const extent = mode === 'society' ? 56 : 15;
  sunLight.shadow.camera.left = -extent;
  sunLight.shadow.camera.right = extent;
  sunLight.shadow.camera.top = extent;
  sunLight.shadow.camera.bottom = -extent;
  sunLight.shadow.camera.updateProjectionMatrix();
}

async function setMode(mode, optionalId = null) {
  state.mode = mode;
  setWalkMode(false);
  setShadowFrustum(mode);

  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });

  const socPanel = document.getElementById('society-inspector');
  const aptPanel = document.getElementById('apartment-inspector');
  const panoPanel = document.getElementById('panorama-inspector');
  const toast = document.getElementById('amenity-toast');

  socPanel.classList.toggle('hidden', mode !== 'society');
  aptPanel.classList.toggle('hidden', mode !== 'apartment');
  panoPanel.classList.toggle('hidden', mode !== 'panorama');
  if (mode !== 'society') toast.classList.add('hidden');

  society.group.visible = mode === 'society';
  if (apartment) apartment.group.visible = mode === 'apartment';
  if (panorama) panorama.group.visible = mode === 'panorama';

  if (mode === 'society') {
    controls.enabled = true;
    camera.fov = getResponsiveFov(48);
    camera.updateProjectionMatrix();
    if (gtaoPass) gtaoPass.enabled = true;
    if (bloomPass) bloomPass.enabled = true;
    scene.fog.density = LIGHTING_PRESETS[state.timeOfDay].fogDensity;
    controls.maxDistance = 135;
    controls.minDistance = 8;
    applyLighting(state.timeOfDay);
    flyTo([44, 34, 52], [0, 6, -4]);
  } else if (mode === 'apartment') {
    controls.enabled = true;
    camera.fov = getResponsiveFov(48);
    camera.updateProjectionMatrix();
    if (gtaoPass) gtaoPass.enabled = true;
    if (bloomPass) bloomPass.enabled = true;
    scene.fog.density = 0;
    controls.maxDistance = 44;
    controls.minDistance = 1.5;
    await ensureApartmentScene();
    if (state.mode !== 'apartment') return;
    apartment.group.visible = true;
    applyLighting(state.timeOfDay);
    setApartmentLayout(optionalId || state.aptLayout);
  } else if (mode === 'panorama') {
    camAnim = null;
    controls.enabled = false;
    if (gtaoPass) gtaoPass.enabled = false;
    if (bloomPass) bloomPass.enabled = false;
    scene.fog.density = 0;
    camera.position.set(0, 0, 0);
    camera.fov = getResponsiveFov(62, 74);
    camera.updateProjectionMatrix();
    panoYaw = 0;
    panoPitch = 0;
    await ensurePanoramaScene();
    if (state.mode !== 'panorama') return;
    panorama.group.visible = true;
    openPanorama(optionalId || state.activePanoId);
  }

  renderDock();
  rebuildLabels();
}

// Society Selection Logic
function selectTower(towerId) {
  state.selectedTowerId = towerId;
  renderTowerTabs();
  renderFloorMatrix();
  const tower = TOWERS.find((t) => t.id === towerId);
  if (tower && state.mode === 'society') {
    const [tx, , tz] = tower.position;
    flyTo([tx + 22, 24, tz + 30], [tx, 14, tz]);
  }
}

function selectUnit(unit, focusCamera = false) {
  state.selectedUnit = unit;
  state.selectedTowerId = unit.towerId;
  state.aptLayout = unit.type;

  society.highlightUnit(unit.id);
  if (state.peelUpperFloors) {
    society.setMaxVisibleFloor(unit.floor);
  }
  renderTowerTabs();
  renderFloorMatrix();
  renderUnitCard();

  if (focusCamera && state.mode === 'society') {
    const tower = TOWERS.find((t) => t.id === unit.towerId);
    const floorY = 4.4 + (unit.floor - 1) * 2.95 + 1.5;
    flyTo(
      [tower.position[0] + 18, floorY + 7, tower.position[2] + 22],
      [tower.position[0], floorY, tower.position[2]]
    );
  }
}

// Apartment Logic
function setApartmentLayout(layoutType) {
  state.aptLayout = layoutType === '4BHK' ? '4BHK' : '3BHK';
  if (apartment) apartment.build(state.aptLayout);
  document.getElementById('apt-title').textContent = `${APARTMENT_SPECS[state.aptLayout].label} · ${APARTMENT_SPECS[state.aptLayout].area}`;
  renderLayoutTabs();
  renderRoomPresets();
  selectRoomPreset('dollhouse');
  rebuildLabels();
}

function selectRoomPreset(roomId) {
  state.activeRoomId = roomId;
  setWalkMode(false);
  const spec = APARTMENT_SPECS[state.aptLayout];
  const room = spec.rooms.find((r) => r.id === roomId) || spec.rooms[0];
  flyTo(room.cam, room.target);
  renderRoomPresets();
  renderRoomInfo(room);
}

let cachedHudTop = 84;

function getResponsiveFov(baseFov, maxFov = 68) {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  const aspect = w / Math.max(1, h);
  if (aspect >= 0.85) return baseFov;
  return Math.min(maxFov, baseFov / Math.pow(aspect / 0.85, 0.35));
}

function syncLayoutMetrics() {
  const topBar = document.querySelector('.top-bar');
  if (!topBar) return;
  const rect = topBar.getBoundingClientRect();
  cachedHudTop = Math.ceil(rect.bottom + 8);
  document.documentElement.style.setProperty('--hud-top', `${cachedHudTop}px`);
}

function isCompactViewport() {
  return window.innerWidth <= 680;
}

function collapseInspectorOnCompact() {
  if (isCompactViewport()) {
    document.getElementById('inspector-panel').classList.add('collapsed');
  }
}

function setWalkMode(enabled) {
  state.walkMode = enabled;
  const hud = document.getElementById('walk-hud');
  const btn = document.getElementById('btn-toggle-walk');
  btn.classList.toggle('active', enabled);
  hud.classList.toggle('hidden', !enabled);

  if (enabled) {
    collapseInspectorOnCompact();
    camAnim = null;
    controls.enabled = false;
    camera.position.set(-0.2, 1.68, 3.8);
    walkYaw = 0;
    walkPitch = -0.05;
  } else if (state.mode !== 'panorama') {
    controls.enabled = true;
  }
}

// 360° Panorama Logic
async function openPanorama(panoId) {
  state.activePanoId = panoId;
  const pano = await ensurePanoramaScene();
  const sceneMeta = await pano.setPanorama(panoId);
  document.getElementById('pano-title').textContent = sceneMeta.title;
  document.getElementById('pano-subtitle').textContent = sceneMeta.subtitle;
  renderPanoramaList();
  rebuildLabels();
}

// Floating 3D Pin Labels
let activePinElements = [];

function rebuildLabels() {
  labelsLayer.innerHTML = '';
  activePinElements = [];

  if (!state.showLabels) return;

  if (state.mode === 'society') {
    AMENITIES.forEach((am) => {
      const el = document.createElement('button');
      el.className = 'pin-label';
      el.innerHTML = `<span class="pin-dot"></span><span>${am.name}</span>`;
      el.addEventListener('click', () => focusAmenity(am));
      labelsLayer.appendChild(el);
      activePinElements.push({
        el,
        pos: new THREE.Vector3(am.position[0], am.position[1] + 2.2, am.position[2]),
      });
    });
  } else if (state.mode === 'apartment' && apartment) {
    const anchors = apartment.getRoomAnchors();
    anchors.forEach((rm) => {
      const el = document.createElement('button');
      el.className = 'pin-label';
      el.innerHTML = `<span class="pin-dot"></span><span>${rm.name}</span><span class="pin-sub">${rm.dims}</span>`;
      el.addEventListener('click', () => selectRoomPreset(rm.id));
      labelsLayer.appendChild(el);
      activePinElements.push({ el, pos: rm.pos });
    });
  } else if (state.mode === 'panorama' && panorama) {
    const anchors = panorama.getHotspotAnchors();
    anchors.forEach((hs) => {
      const el = document.createElement('button');
      el.className = 'pin-label';
      el.innerHTML = `<span class="pin-dot"></span><span>${hs.label}</span>`;
      el.addEventListener('click', () => openPanorama(hs.target));
      labelsLayer.appendChild(el);
      activePinElements.push({ el, pos: hs.pos });
    });
  }
}

function updateLabelsProjection() {
  if (!state.showLabels || activePinElements.length === 0) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = isCompactViewport();
  const minY = compact ? cachedHudTop + 14 : 68;
  const maxY = compact ? h - 68 : h - 54;
  const proj = new THREE.Vector3();

  activePinElements.forEach(({ el, pos }) => {
    proj.copy(pos).project(camera);
    if (proj.z > 1 || proj.z < -1) {
      el.style.display = 'none';
      return;
    }
    const x = (proj.x * 0.5 + 0.5) * w;
    const y = (-proj.y * 0.5 + 0.5) * h;
    if (compact && (y < minY || y > maxY || x < 24 || x > w - 24)) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'inline-flex';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  });
}

function focusAmenity(am) {
  collapseInspectorOnCompact();
  flyTo(am.cameraPos, am.target);
  const toast = document.getElementById('amenity-toast');
  document.getElementById('amenity-tag').textContent = am.tag;
  document.getElementById('amenity-name').textContent = am.name;
  document.getElementById('amenity-desc').textContent = am.desc;
  const panoBtn = document.getElementById('btn-amenity-pano');
  if (am.panoId) {
    panoBtn.classList.remove('hidden');
    panoBtn.onclick = () => setMode('panorama', am.panoId);
  } else {
    panoBtn.classList.add('hidden');
  }
  toast.classList.remove('hidden');
}

// UI Renderers
function renderTowerTabs() {
  const el = document.getElementById('tower-tabs');
  el.innerHTML = '';
  TOWERS.forEach((t) => {
    const btn = document.createElement('button');
    btn.className = `pill-btn ${state.selectedTowerId === t.id ? 'active' : ''}`;
    btn.textContent = t.short;
    btn.addEventListener('click', () => selectTower(t.id));
    el.appendChild(btn);
  });
}

function renderFloorMatrix() {
  const el = document.getElementById('floor-matrix');
  el.innerHTML = '';
  const towerUnits = inventory.filter((u) => u.towerId === state.selectedTowerId);
  for (let f = 10; f >= 1; f--) {
    const row = document.createElement('div');
    row.className = 'floor-row';
    const lbl = document.createElement('span');
    lbl.className = 'floor-num';
    lbl.textContent = `F${f}`;
    row.appendChild(lbl);

    const floorUnits = towerUnits.filter((u) => u.floor === f);
    floorUnits.forEach((unit) => {
      const chip = document.createElement('button');
      const matchesFilter =
        state.inventoryFilter === 'all' ||
        (state.inventoryFilter === 'available' && unit.status === 'available') ||
        unit.type === state.inventoryFilter;
      chip.className = `unit-chip ${unit.status} ${state.selectedUnit.id === unit.id ? 'selected' : ''} ${matchesFilter ? '' : 'dimmed'}`;
      chip.textContent = `${unit.id.split('-')[1]}·${unit.type[0]}`;
      chip.title = `${unit.id} · ${unit.title} (${unit.status})`;
      chip.addEventListener('click', () => selectUnit(unit, true));
      row.appendChild(chip);
    });
    el.appendChild(row);
  }
}

function computeEmiLakhs(priceLakhs, loanPct, tenureYrs) {
  const principal = priceLakhs * (loanPct / 100);
  const r = 8.5 / 12 / 100;
  const n = tenureYrs * 12;
  const emi = (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  return emi.toFixed(2);
}

function renderUnitCard() {
  const u = state.selectedUnit;
  const el = document.getElementById('selected-unit-card');
  const emiLakhs = computeEmiLakhs(u.priceLakhs, state.loanPct, state.tenureYrs);
  el.innerHTML = `
    <div class="unit-card-head">
      <div>
        <div class="unit-code">${u.id} · ${u.title}</div>
        <span class="status-pill ${u.status}">${u.status}</span>
      </div>
      <div class="unit-price">${u.priceDisplay}</div>
    </div>
    <div class="unit-specs">
      <div><span>Carpet / Built-up</span><strong>${u.carpetSqFt} / ${u.builtUpSqFt} sq.ft.</strong></div>
      <div><span>Config</span><strong>${u.bedrooms} Bed · ${u.bathrooms} Bath · ${u.balconies} Deck</strong></div>
      <div><span>Facing</span><strong>${u.facing}</strong></div>
      <div><span>Parking</span><strong>${u.parking}</strong></div>
    </div>
    <div class="emi-box">
      <div class="emi-row">
        <span>Est. EMI (8.5% p.a.)</span>
        <strong id="emi-val" style="color:var(--gold);">₹${emiLakhs} L / mo</strong>
      </div>
      <div class="emi-row">
        <span>Loan <b id="loan-lbl">${state.loanPct}%</b></span>
        <input id="emi-loan" type="range" min="50" max="85" step="5" value="${state.loanPct}" />
      </div>
      <div class="emi-row">
        <span>Tenure <b id="ten-lbl">${state.tenureYrs} yrs</b></span>
        <input id="emi-ten" type="range" min="10" max="30" step="5" value="${state.tenureYrs}" />
      </div>
    </div>
    <div class="unit-actions">
      <button id="btn-enter-flat" class="cta-btn">3D Floor Plan</button>
      <button id="btn-enter-pano" class="secondary-btn">360° Photo Tour</button>
    </div>
  `;

  const updateEmiUI = () => {
    document.getElementById('loan-lbl').textContent = `${state.loanPct}%`;
    document.getElementById('ten-lbl').textContent = `${state.tenureYrs} yrs`;
    document.getElementById('emi-val').textContent = `₹${computeEmiLakhs(u.priceLakhs, state.loanPct, state.tenureYrs)} L / mo`;
  };
  document.getElementById('emi-loan').addEventListener('input', (e) => {
    state.loanPct = Number(e.target.value);
    updateEmiUI();
  });
  document.getElementById('emi-ten').addEventListener('input', (e) => {
    state.tenureYrs = Number(e.target.value);
    updateEmiUI();
  });

  document.getElementById('btn-enter-flat').addEventListener('click', () => {
    state.aptLayout = u.type;
    setMode('apartment', u.type);
  });
  document.getElementById('btn-enter-pano').addEventListener('click', () => {
    setMode('panorama', u.type === '4BHK' ? 'living_4bhk' : 'living_3bhk');
  });
}

function renderLayoutTabs() {
  const el = document.getElementById('layout-tabs');
  el.innerHTML = '';
  ['3BHK', '4BHK'].forEach((type) => {
    const btn = document.createElement('button');
    btn.className = `pill-btn ${state.aptLayout === type ? 'active' : ''}`;
    btn.textContent = type === '3BHK' ? '3BHK Luxe' : '4BHK Sky Villa';
    btn.addEventListener('click', () => setApartmentLayout(type));
    el.appendChild(btn);
  });
}

function renderRoomPresets() {
  const el = document.getElementById('room-presets');
  el.innerHTML = '';
  const spec = APARTMENT_SPECS[state.aptLayout];
  spec.rooms.forEach((rm) => {
    const btn = document.createElement('button');
    btn.className = `room-btn ${state.activeRoomId === rm.id ? 'active' : ''}`;
    btn.innerHTML = `${rm.name}<span>${rm.dims}</span>`;
    btn.addEventListener('click', () => selectRoomPreset(rm.id));
    el.appendChild(btn);
  });
}

function renderRoomInfo(room) {
  const el = document.getElementById('room-info-card');
  el.innerHTML = `
    <span class="eyebrow">${room.dims}</span>
    <strong>${room.name}</strong>
    <p style="font-size:12px;color:var(--text-muted);line-height:1.45;">${room.desc}</p>
    ${room.panoId ? `<button id="btn-room-360" class="cta-btn" style="margin-top:6px;padding:8px 12px;font-size:12px;">Enter 360° Photo View</button>` : ''}
  `;
  const btn360 = document.getElementById('btn-room-360');
  if (btn360) {
    btn360.addEventListener('click', () => setMode('panorama', room.panoId));
  }
}

function renderPanoramaList() {
  const el = document.getElementById('pano-list');
  el.innerHTML = '';
  PANORAMA_SCENES.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = `pano-item ${state.activePanoId === p.id ? 'active' : ''}`;
    btn.innerHTML = `<strong>${p.title}</strong><span>${p.subtitle}</span>`;
    btn.addEventListener('click', () => openPanorama(p.id));
    el.appendChild(btn);
  });
}

function renderFinishSwatches() {
  const floorRow = document.getElementById('floor-swatches');
  floorRow.innerHTML = '';
  FLOOR_MATERIALS.forEach((fm) => {
    const sw = document.createElement('button');
    sw.className = `color-swatch ${state.floorMatId === fm.id ? 'active' : ''}`;
    sw.style.background = `#${fm.color.toString(16).padStart(6, '0')}`;
    sw.title = fm.name;
    sw.addEventListener('click', () => {
      state.floorMatId = fm.id;
      if (apartment) apartment.setFloorMaterial(fm.id);
      renderFinishSwatches();
    });
    floorRow.appendChild(sw);
  });

  const wallRow = document.getElementById('wall-swatches');
  wallRow.innerHTML = '';
  WALL_PALETTES.forEach((wp) => {
    const sw = document.createElement('button');
    sw.className = `color-swatch ${state.wallPaletteId === wp.id ? 'active' : ''}`;
    sw.style.background = `#${wp.color.toString(16).padStart(6, '0')}`;
    sw.title = wp.name;
    sw.addEventListener('click', () => {
      state.wallPaletteId = wp.id;
      if (apartment) apartment.setWallPalette(wp.id);
      renderFinishSwatches();
    });
    wallRow.appendChild(sw);
  });
}

function renderDock() {
  const dock = document.getElementById('dock-items');
  dock.innerHTML = '';
  if (state.mode === 'society') {
    AMENITIES.forEach((am) => {
      const b = document.createElement('button');
      b.className = 'dock-btn';
      b.textContent = am.name;
      b.addEventListener('click', () => focusAmenity(am));
      dock.appendChild(b);
    });
  } else if (state.mode === 'apartment') {
    APARTMENT_SPECS[state.aptLayout].rooms.slice(0, 6).forEach((rm) => {
      const b = document.createElement('button');
      b.className = `dock-btn ${state.activeRoomId === rm.id ? 'active' : ''}`;
      b.textContent = rm.name;
      b.addEventListener('click', () => selectRoomPreset(rm.id));
      dock.appendChild(b);
    });
  } else {
    PANORAMA_SCENES.forEach((p) => {
      const b = document.createElement('button');
      b.className = `dock-btn ${state.activePanoId === p.id ? 'active' : ''}`;
      b.textContent = p.title;
      b.addEventListener('click', () => openPanorama(p.id));
      dock.appendChild(b);
    });
  }
}

// Site Visit Modal
function openVisitModal() {
  const u = state.selectedUnit;
  document.getElementById('modal-unit-summary').innerHTML = `
    <div><strong>${u.id} · ${u.title}</strong> (${u.towerName}, Floor ${u.floor})</div>
    <div style="color:var(--gold);font-weight:700;">${u.priceDisplay}</div>
  `;
  document.getElementById('visit-form').classList.remove('hidden');
  document.getElementById('visit-success').classList.add('hidden');
  document.getElementById('visit-modal').classList.remove('hidden');
}

function closeVisitModal() {
  document.getElementById('visit-modal').classList.add('hidden');
}

document.getElementById('btn-open-visit').addEventListener('click', openVisitModal);
document.getElementById('close-visit-modal').addEventListener('click', closeVisitModal);
document.getElementById('btn-done-modal').addEventListener('click', closeVisitModal);

document.getElementById('visit-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('buyer-name').value.trim();
  const date = document.getElementById('visit-date').value;
  const u = state.selectedUnit;
  document.getElementById('visit-form').classList.add('hidden');
  document.getElementById('visit-success').classList.remove('hidden');
  document.getElementById('visit-success-msg').textContent =
    `Thank you, ${name}. Your private tour for Unit ${u.id} (${u.title}) is scheduled for ${date}. Our senior relationship manager will share your site-pass shortly.`;
});

document.getElementById('btn-download-summary').addEventListener('click', () => {
  const u = state.selectedUnit;
  const content = [
    `${PROJECT_INFO.name} — Unit Specification Sheet`,
    `Location: ${PROJECT_INFO.location} | RERA: ${PROJECT_INFO.rera}`,
    `Possession: ${PROJECT_INFO.possession}`,
    `--------------------------------------------------`,
    `Unit Code: ${u.id} (${u.towerName}, Floor ${u.floor})`,
    `Configuration: ${u.title} (${u.bedrooms} Bed / ${u.bathrooms} Bath)`,
    `Carpet Area: ${u.carpetSqFt} sq.ft. | Built-up: ${u.builtUpSqFt} sq.ft.`,
    `Facing: ${u.facing}`,
    `Parking: ${u.parking}`,
    `Indicative Price: ${u.priceDisplay}`,
    `Status: ${u.status.toUpperCase()}`,
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${u.id}-Aurelia-Heights-Spec.txt`;
  a.click();
});

// Wire Controls
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});
document.querySelectorAll('.light-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyLighting(btn.dataset.time));
});
document.getElementById('toggle-panel-btn').addEventListener('click', () => {
  const panel = document.getElementById('inspector-panel');
  const isNowOpen = !panel.classList.toggle('collapsed');
  if (isNowOpen && isCompactViewport()) {
    document.getElementById('amenity-toast').classList.add('hidden');
  }
});
document.getElementById('close-amenity-toast').addEventListener('click', () => {
  document.getElementById('amenity-toast').classList.add('hidden');
});
document.getElementById('btn-toggle-furnished').addEventListener('click', (e) => {
  state.furnished = !state.furnished;
  e.currentTarget.classList.toggle('active', state.furnished);
  if (apartment) apartment.setFurnished(state.furnished);
});
document.getElementById('btn-toggle-cutaway').addEventListener('click', (e) => {
  state.cutaway = !state.cutaway;
  e.currentTarget.classList.toggle('active', state.cutaway);
  if (apartment) apartment.setCutaway(state.cutaway);
});
document.getElementById('btn-toggle-walk').addEventListener('click', () => setWalkMode(!state.walkMode));
document.getElementById('btn-exit-walk').addEventListener('click', () => setWalkMode(false));

// Touch Walk Pad for Tablet & Mobile
document.querySelectorAll('#walk-touch-pad .walk-pad-btn').forEach((padBtn) => {
  const code = padBtn.dataset.key;
  const release = () => {
    keysPressed.delete(code);
    padBtn.classList.remove('active');
  };
  padBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    keysPressed.add(code);
    padBtn.classList.add('active');
  });
  padBtn.addEventListener('pointerup', release);
  padBtn.addEventListener('pointercancel', release);
  padBtn.addEventListener('pointerleave', release);
});
document.getElementById('btn-toggle-labels').addEventListener('click', (e) => {
  state.showLabels = !state.showLabels;
  e.currentTarget.classList.toggle('active', state.showLabels);
  rebuildLabels();
});
document.querySelectorAll('.filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.inventoryFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderFloorMatrix();
  });
});

document.getElementById('btn-peel-floors').addEventListener('click', (e) => {
  state.peelUpperFloors = !state.peelUpperFloors;
  e.currentTarget.classList.toggle('active', state.peelUpperFloors);
  society.setMaxVisibleFloor(state.peelUpperFloors ? state.selectedUnit.floor : 11);
});
document.getElementById('btn-auto-orbit').addEventListener('click', (e) => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  controls.autoRotateSpeed = 0.7;
  e.currentTarget.classList.toggle('active', state.autoOrbit);
});
document.getElementById('btn-reset-cam').addEventListener('click', () => {
  if (state.mode === 'society') {
    flyTo([44, 34, 52], [0, 6, -4]);
  } else if (state.mode === 'apartment') {
    selectRoomPreset('dollhouse');
  } else {
    panoYaw = 0;
    panoPitch = 0;
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }
});

function handleResize() {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  if (state.mode !== 'panorama') {
    camera.fov = getResponsiveFov(48);
  }
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  if (gtaoPass) gtaoPass.setSize(w, h);
  if (bloomPass) bloomPass.resolution.set(w, h);
  syncLayoutMetrics();
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));

const topBarEl = document.querySelector('.top-bar');
if (topBarEl && typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(syncLayoutMetrics).observe(topBarEl);
}

// Initialize
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
document.getElementById('visit-date').value = tomorrow;

collapseInspectorOnCompact();
handleResize();

renderTowerTabs();
renderFloorMatrix();
renderUnitCard();
renderFinishSwatches();
renderDock();
society.highlightUnit(state.selectedUnit.id);
applyLighting('day');
rebuildLabels();

// Animation Loop (pauses cleanly when tab/app is backgrounded)
const clock = new THREE.Clock();
let rafId = null;

function animate() {
  if (document.hidden) {
    rafId = null;
    return;
  }
  rafId = requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (state.mode === 'society') {
    society.update(elapsed);
  }

  if (state.mode === 'panorama') {
    if (state.autoOrbit && !isDraggingLook) {
      panoYaw += dt * 0.08;
    }
    const lookTarget = new THREE.Vector3(
      -Math.sin(panoYaw) * Math.cos(panoPitch),
      Math.sin(panoPitch),
      -Math.cos(panoYaw) * Math.cos(panoPitch)
    );
    camera.lookAt(lookTarget);
  } else if (state.walkMode && state.mode === 'apartment') {
    const speed = 4.2 * dt;
    const forward = new THREE.Vector3(-Math.sin(walkYaw), 0, -Math.cos(walkYaw));
    const right = new THREE.Vector3(Math.cos(walkYaw), 0, -Math.sin(walkYaw));

    if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) camera.position.addScaledVector(forward, speed);
    if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) camera.position.addScaledVector(forward, -speed);
    if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) camera.position.addScaledVector(right, -speed);
    if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) camera.position.addScaledVector(right, speed);

    camera.position.x = Math.max(-8.2, Math.min(8.2, camera.position.x));
    camera.position.z = Math.max(-5.2, Math.min(7.5, camera.position.z));
    camera.position.y = 1.68;

    const lookTarget = new THREE.Vector3(
      camera.position.x - Math.sin(walkYaw) * Math.cos(walkPitch),
      camera.position.y + Math.sin(walkPitch),
      camera.position.z - Math.cos(walkYaw) * Math.cos(walkPitch)
    );
    camera.lookAt(lookTarget);
  } else {
    if (camAnim) {
      const t = Math.min((performance.now() - camAnim.startTime) / camAnim.duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (t >= 1) camAnim = null;
    }
    controls.update();
  }

  if (composer && state.mode !== 'panorama') {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
  updateLabelsProjection();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && rafId === null) {
    clock.getDelta();
    animate();
  }
});

animate();
