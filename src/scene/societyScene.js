import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOWERS, AMENITIES } from '../data/projectData.js';
import {
  createWaterNormalMap,
  createTowerWindowTextures,
  createContactShadowTexture,
  createGateSignTexture,
  createTowerSignTexture,
} from './textures.js';
import { loadPBRTextureSet, loadGLTFModel, loadCarGLB, IS_MOBILE } from './assetLoader.js';

export function createSocietyScene(inventory) {
  const group = new THREE.Group();
  group.name = 'SocietyMasterPlan';

  const interactiveUnitMeshes = [];
  const unitHighlightMap = new Map();
  const nightGlowMaterials = [];
  const lampBulbs = [];
  const towerFloorGroups = [];

  const waterNormal = createWaterNormalMap(3);
  const windowTex = createTowerWindowTextures();
  const shadowTex = createContactShadowTexture();
  const gateSignTex = createGateSignTexture();

  // Base Materials (upgraded asynchronously with real Poly Haven 1K PBR scans)
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.92, metalness: 0.04 });
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c3, roughness: 0.68, metalness: 0.04 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b693c, roughness: 0.9 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x8f6644, roughness: 0.58 });
  const facadeMat = new THREE.MeshStandardMaterial({ color: 0xeae4d9, roughness: 0.56, metalness: 0.05 });

  loadPBRTextureSet('smooth_concrete_floor', 20, 20).then((t) => {
    if (t.map) earthMat.map = t.map;
    if (t.normalMap) earthMat.normalMap = t.normalMap;
    if (t.roughnessMap) earthMat.roughnessMap = t.roughnessMap;
    earthMat.needsUpdate = true;
  });
  loadPBRTextureSet('concrete_pavers', 12, 10).then((t) => {
    if (t.map) podiumMat.map = t.map;
    if (t.normalMap) podiumMat.normalMap = t.normalMap;
    if (t.roughnessMap) podiumMat.roughnessMap = t.roughnessMap;
    podiumMat.needsUpdate = true;
  });
  loadPBRTextureSet('leafy_grass', 8, 6).then((t) => {
    if (t.map) grassMat.map = t.map;
    if (t.normalMap) grassMat.normalMap = t.normalMap;
    if (t.roughnessMap) grassMat.roughnessMap = t.roughnessMap;
    grassMat.needsUpdate = true;
  });
  loadPBRTextureSet('wood_floor_deck', 5, 4).then((t) => {
    if (t.map) deckMat.map = t.map;
    if (t.normalMap) deckMat.normalMap = t.normalMap;
    if (t.roughnessMap) deckMat.roughnessMap = t.roughnessMap;
    deckMat.needsUpdate = true;
  });
  loadPBRTextureSet('beige_wall_001', 4, 2).then((t) => {
    if (t.map) facadeMat.map = t.map;
    if (t.normalMap) facadeMat.normalMap = t.normalMap;
    facadeMat.needsUpdate = true;
  });

  // 1. SURROUNDING GROUND & COMPLETE ROAD NETWORK
  const earth = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), earthMat);
  earth.rotation.x = -Math.PI / 2;
  earth.position.y = -0.05;
  earth.receiveShadow = true;
  group.add(earth);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x2c313a, roughness: 0.85 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9c988f, roughness: 0.78 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe3c882, roughness: 0.65 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });

  // Outer Main Avenue Road (z = 36.5) + Sidewalks
  const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(170, 0.08, 11.5), roadMat);
  mainRoad.position.set(0, 0.03, 36.5);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  const frontSidewalk = new THREE.Mesh(new THREE.BoxGeometry(170, 0.14, 2.2), sidewalkMat);
  frontSidewalk.position.set(0, 0.06, 30.2);
  frontSidewalk.receiveShadow = true;
  group.add(frontSidewalk);

  for (let x = -72; x <= 72; x += 6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.16), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.08, 36.5);
    group.add(dash);
  }

  // Zebra Crosswalk at Main Entrance
  for (let cx = -5; cx <= 5; cx += 1.4) {
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 3.8), whiteLineMat);
    cw.rotation.x = -Math.PI / 2;
    cw.position.set(cx, 0.085, 33.2);
    group.add(cw);
  }

  // Internal Society Ring Driveway (at ground level y = 0.05 around the central podium)
  // Entry Boulevard through Main Gate -> Arrival Plaza (z = 24.5)
  const entryRoad = new THREE.Mesh(new THREE.BoxGeometry(12, 0.09, 13), roadMat);
  entryRoad.position.set(0, 0.04, 28);
  entryRoad.receiveShadow = true;
  group.add(entryRoad);

  const frontRingRoad = new THREE.Mesh(new THREE.BoxGeometry(86, 0.09, 6.2), roadMat);
  frontRingRoad.position.set(0, 0.04, 24.2);
  frontRingRoad.receiveShadow = true;
  group.add(frontRingRoad);

  const leftRingRoad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.09, 66), roadMat);
  leftRingRoad.position.set(-40.2, 0.04, -5.5);
  leftRingRoad.receiveShadow = true;
  group.add(leftRingRoad);

  const rightRingRoad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.09, 66), roadMat);
  rightRingRoad.position.set(40.2, 0.04, -5.5);
  rightRingRoad.receiveShadow = true;
  group.add(rightRingRoad);

  const rearRingRoad = new THREE.Mesh(new THREE.BoxGeometry(86.0, 0.09, 5.6), roadMat);
  rearRingRoad.position.set(0, 0.04, -36.2);
  rearRingRoad.receiveShadow = true;
  group.add(rearRingRoad);

  // 2. COMPLETE PERIMETER COMPOUND WALL + MAIN GATE ("AURELIA HEIGHTS") + ALL-AROUND COMPOUND PARKING
  const bronzeTrimMat = new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.34, metalness: 0.72 });
  buildCompoundWall(group, podiumMat, bronzeTrimMat);
  buildPerimeterParking(group, roadMat, bronzeTrimMat, shadowTex);

  const gateGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b05c,
    roughness: 0.25,
    metalness: 0.88,
    emissive: 0x5c4212,
    emissiveIntensity: 0.05,
  });
  nightGlowMaterials.push({ mat: gateGoldMat, day: 0.03, sunset: 0.25, night: 0.6 });

  buildMainGate(group, bronzeTrimMat, gateGoldMat, podiumMat, gateSignTex, nightGlowMaterials);

  // 3. ELEVATED LANDSCAPED PODIUM (Vehicle-Free Central Sanctuary)
  const podium = new THREE.Mesh(new RoundedBoxGeometry(74, 1.3, 54, 3, 0.16), podiumMat);
  podium.position.set(0, 0.6, -6);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(74.4, 0.2, 54.4), bronzeTrimMat);
  podiumTrim.position.set(0, 1.18, -6);
  group.add(podiumTrim);

  // Pedestrian steps from Arrival Plaza up onto Podium Clubhouse Plaza
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(10, 0.32, 0.55), podiumMat);
    step.position.set(0, 0.16 + s * 0.3, 21.6 - s * 0.45);
    step.receiveShadow = true;
    group.add(step);
  }

  // 4. CENTRAL LUSH GARDEN & PAVED WALKING PROMENADE (In the heart of the Society)
  buildCentralGardenAndWalkway(group, grassMat, podiumMat, deckMat, bronzeTrimMat);

  // 5. SHIFTED INFINITY SWIMMING POOL & RESORT DECK (West Wing: [-23, 1.28, 11])
  const poolWater = buildShiftedSwimmingPool(group, deckMat, podiumMat, waterNormal, nightGlowMaterials);

  // 6. SOCIETY TEMPLE — SHANTI MANDIR (East Vastu Courtyard: [24, 1.24, 9])
  buildSocietyTemple(group, podiumMat, facadeMat, grassMat, nightGlowMaterials);

  // 7. FURNISHED SEE-THROUGH HORIZON CLUBHOUSE ([0, 1.24, 14.5])
  const clubGroup = buildFurnishedClubhouse(nightGlowMaterials, deckMat, facadeMat, bronzeTrimMat, shadowTex);
  clubGroup.position.set(0, 1.24, 14.5);
  group.add(clubGroup);

  // 7B. RECREATION COURT, KIDS PLAY PARK, FOUNTAIN & BASEMENT PARKING RAMP
  buildRecreationAndInfra(group, podiumMat, bronzeTrimMat, deckMat, grassMat, waterNormal);

  // 7C. 360° SURROUNDING CITY SKYLINE, GREEN PARK BELT & ROLLING HILLS BACKGROUND
  buildCityAndHillsBackground(group, grassMat, nightGlowMaterials);

  // 8. EV CHARGING PLAZA & REAL SCULPTED LUXURY CARS (Along Front Arrival Driveway: [18, 24.5])
  buildEVPlaza(group, shadowTex);

  // 9. REAL POLY HAVEN TREES, SHRUBS & GARDEN PATIO SEATING
  const treeCoords = [
    // Central Garden & Walking Promenade Trees
    [-11, -3], [11, -3], [-10, 5], [10, 5], [-6, -9], [6, -9],
    // West Poolside & East Temple Trees
    [-33, 12], [-33, 3], [33, 12], [33, 3],
    // Outer Perimeter Tree Belt (outside the compound wall & parking bays)
    [-51.5, 24], [-51.5, 8], [-51.5, -8], [-51.5, -24], [-51.5, -40],
    [51.5, 24], [51.5, 8], [51.5, -8], [51.5, -24], [51.5, -40],
    [-32, -46.5], [-12, -46.5], [12, -46.5], [32, -46.5],
    [-32, 32.5], [32, 32.5],
  ];

  Promise.all([
    loadGLTFModel('jacaranda_tree', 6.8, { castShadow: false, receiveShadow: false }).catch(() => null),
    loadGLTFModel('island_tree_01', 6.0, { castShadow: false, receiveShadow: false }).catch(() => null),
    loadGLTFModel('shrub_01', 1.25, { castShadow: false }).catch(() => null),
    loadGLTFModel('outdoor_table_chair_set_01', 0.92).catch(() => null),
  ]).then(([makeJacaranda, makeIslandTree, makeShrub, makePatio]) => {
    const treeShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const treeShadowGeo = new THREE.PlaneGeometry(5.6, 5.6);

    treeCoords.forEach(([x, z], idx) => {
      const factory = idx % 2 === 0 ? makeJacaranda || makeIslandTree : makeIslandTree || makeJacaranda;
      if (factory) {
        const tree = factory();
        const scaleJitter = 0.85 + ((idx * 17) % 28) / 100;
        tree.scale.setScalar(scaleJitter);
        const isOnPodium = Math.abs(x) < 36 && z > -32 && z < 20;
        const baseY = isOnPodium ? 1.26 : 0.05;
        tree.position.set(x, baseY, z);
        tree.rotation.y = (idx * 1.37) % (Math.PI * 2);
        group.add(tree);

        const ts = new THREE.Mesh(treeShadowGeo, treeShadowMat);
        ts.rotation.x = -Math.PI / 2;
        ts.position.set(x, baseY + 0.03, z);
        ts.scale.setScalar(scaleJitter);
        group.add(ts);
      }
    });

    if (makeShrub) {
      const shrubCoords = [
        [-7.5, 10.5], [7.5, 10.5], [-13, 1.5], [13, 1.5],
        [-14, 15.5], [-14, 7], [18.5, 13.5], [29.5, 13.5], [18.5, 4.5], [29.5, 4.5],
        [-10, 29.5], [10, 29.5],
      ];
      shrubCoords.forEach(([sx, sz], i) => {
        const sh = makeShrub();
        const isOnPodium = Math.abs(sx) < 36 && sz > -32 && sz < 20;
        sh.position.set(sx, isOnPodium ? 1.26 : 0.05, sz);
        sh.rotation.y = i * 0.9;
        group.add(sh);
      });
    }

    if (makePatio) {
      [[-13.6, 15.5], [-13.6, 6.5], [8, 9.5]].forEach(([px, pz]) => {
        const patio = makePatio();
        patio.position.set(px, 1.28, pz);
        group.add(patio);
      });
    }
  });

  // Street & Pathway Lamps
  const lampCoords = [
    [-10, 31.2, 0.08], [10, 31.2, 0.08], [-25, 31.2, 0.08], [25, 31.2, 0.08],
    [-10, 12, 1.24], [10, 12, 1.24], [-11, -7, 1.24], [11, -7, 1.24],
    [-15, 17, 1.24], [17, 13, 1.24], [31, 13, 1.24],
  ];
  lampCoords.forEach(([x, z, ly]) => {
    const { lampGroup, bulbMat } = buildPathLamp();
    lampGroup.position.set(x, ly, z);
    group.add(lampGroup);
    lampBulbs.push(bulbMat);
  });

  // 10. BUILD THE 3 SEE-THROUGH ARCHITECTURAL TOWERS + 120 FURNISHED FLATS
  TOWERS.forEach((tower) => {
    const towerGroup = buildArchitecturalTower(
      tower,
      inventory,
      interactiveUnitMeshes,
      unitHighlightMap,
      nightGlowMaterials,
      facadeMat,
      bronzeTrimMat,
      windowTex,
      towerFloorGroups,
      deckMat,
      grassMat
    );
    towerGroup.position.set(tower.position[0], 1.24, tower.position[2]);
    group.add(towerGroup);
  });

  buildAllFlatInteriors(group, nightGlowMaterials, towerFloorGroups);

  // Amenity Beacon Rings
  const beaconMeshes = [];
  AMENITIES.forEach((am) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 36),
      new THREE.MeshBasicMaterial({ color: 0xe6be6a, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(am.position[0], am.position[1] + 0.18, am.position[2]);
    group.add(ring);
    beaconMeshes.push(ring);
  });

  let selectedUnitId = null;

  function highlightUnit(unitId) {
    if (selectedUnitId && unitHighlightMap.has(selectedUnitId)) {
      unitHighlightMap.get(selectedUnitId).visible = false;
    }
    selectedUnitId = unitId;
    if (unitId && unitHighlightMap.has(unitId)) {
      unitHighlightMap.get(unitId).visible = true;
    }
  }

  function setLightingMode(mode) {
    nightGlowMaterials.forEach((item) => {
      item.mat.emissiveIntensity = item[mode] ?? 0.08;
    });
    lampBulbs.forEach((mat) => {
      mat.emissiveIntensity = mode === 'night' ? 1.25 : mode === 'sunset' ? 0.68 : 0.04;
    });
  }

  function setMaxVisibleFloor(maxFloor) {
    towerFloorGroups.forEach((item) => {
      item.group.visible = item.floor <= maxFloor;
    });
  }

  function update(elapsed) {
    waterNormal.offset.x = elapsed * 0.032;
    waterNormal.offset.y = elapsed * 0.02;
    poolWater.position.y = 1.38 + Math.sin(elapsed * 1.9) * 0.008;
    beaconMeshes.forEach((ring, i) => {
      const s = 1 + Math.sin(elapsed * 2.4 + i) * 0.1;
      ring.scale.set(s, s, 1);
    });
  }

  return {
    group,
    interactiveUnitMeshes,
    highlightUnit,
    setLightingMode,
    setMaxVisibleFloor,
    update,
  };
}

function buildCompoundWall(group, stoneMat, metalMat) {
  const wallH = 2.1;
  const addSegment = (x1, z1, x2, z2) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, wallH, len), stoneMat);
    wall.position.set((x1 + x2) / 2, wallH / 2, (z1 + z2) / 2);
    wall.rotation.y = angle;
    wall.castShadow = true;
    wall.receiveShadow = true;

    const coping = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, len + 0.1), metalMat);
    coping.position.set((x1 + x2) / 2, wallH + 0.05, (z1 + z2) / 2);
    coping.rotation.y = angle;
    group.add(wall, coping);

    const steps = Math.max(2, Math.floor(len / 9));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, wallH + 0.45, 0.7), stoneMat);
      pillar.position.set(px, (wallH + 0.45) / 2, pz);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), metalMat);
      cap.position.set(px, wallH + 0.5, pz);
      group.add(pillar, cap);
    }
  };

  // Front Wall (Left & Right of Main Gate)
  addSegment(-49.5, 30, -8.8, 30);
  addSegment(8.8, 30, 49.5, 30);
  // West, East, and Rear Compound Walls (leaving 6m parking strip all around!)
  addSegment(-49.5, 30, -49.5, -44.5);
  addSegment(49.5, 30, 49.5, -44.5);
  addSegment(-49.5, -44.5, 49.5, -44.5);
}

function buildPerimeterParking(group, roadMat, metalMat, shadowTex) {
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.82 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.6 });
  const stopMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
  const carportMat = new THREE.MeshStandardMaterial({ color: 0x252b34, metalness: 0.65, roughness: 0.35 });

  // Paved Parking Strips sticking directly against the Compound Wall on all 4 sides
  const westStrip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 74.0), apronMat);
  westStrip.position.set(-46.2, 0.04, -7.2);
  westStrip.receiveShadow = true;

  const eastStrip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 74.0), apronMat);
  eastStrip.position.set(46.2, 0.04, -7.2);
  eastStrip.receiveShadow = true;

  const rearStrip = new THREE.Mesh(new THREE.BoxGeometry(98.5, 0.08, 5.6), apronMat);
  rearStrip.position.set(0, 0.04, -41.6);
  rearStrip.receiveShadow = true;

  const frontLeftStrip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 2.8), apronMat);
  frontLeftStrip.position.set(-28, 0.04, 28.4);
  frontLeftStrip.receiveShadow = true;

  const frontRightStrip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 2.8), apronMat);
  frontRightStrip.position.set(28, 0.04, 28.4);
  frontRightStrip.receiveShadow = true;

  group.add(westStrip, eastStrip, rearStrip, frontLeftStrip, frontRightStrip);

  // Parking Stall Lines & Wheel Stops: West & East Compound Walls
  [-46.2, 46.2].forEach((px) => {
    const dir = px < 0 ? -1 : 1;
    for (let pz = -36; pz <= 20; pz += 4.0) {
      const divider = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.12), lineMat);
      divider.rotation.x = -Math.PI / 2;
      divider.position.set(px, 0.09, pz);
      group.add(divider);

      const stop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 2.2), stopMat);
      stop.position.set(px + dir * 2.2, 0.14, pz + 2.0);
      group.add(stop);
    }
    // Shaded Covered Carport Roof along middle bays
    const shed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.1, 28), carportMat);
    shed.position.set(px + dir * 0.3, 2.65, -8);
    shed.rotation.z = dir * -0.08;
    shed.castShadow = true;
    group.add(shed);
    [-20, -8, 4].forEach((cz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.65, 8), metalMat);
      post.position.set(px + dir * 2.7, 1.32, cz);
      group.add(post);
    });
  });

  // Parking Stall Lines & Wheel Stops: Rear Compound Wall
  for (let px = -40; px <= 40; px += 4.0) {
    const divider = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4.8), lineMat);
    divider.rotation.x = -Math.PI / 2;
    divider.position.set(px, 0.09, -41.6);
    group.add(divider);

    const stop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.18), stopMat);
    stop.position.set(px + 2.0, 0.14, -43.5);
    group.add(stop);
  }

  // Front Compound Wall Parallel Visitor Bays
  [-36, -28, -20, 20, 28, 36].forEach((fx) => {
    const divider = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.5), lineMat);
    divider.rotation.x = -Math.PI / 2;
    divider.position.set(fx, 0.09, 28.4);
    group.add(divider);
  });

  // Park Real Sculpted Cars around the Compound Wall Perimeter
  const perimeterCars = [
    { x: -46.2, z: -26.0, rotY: Math.PI / 2, color: 0xe2e8f0 },
    { x: -46.2, z: -14.0, rotY: Math.PI / 2, color: 0x3b82a6 },
    { x: -46.2, z: -2.0, rotY: Math.PI / 2, color: 0xc59b49 },
    { x: -46.2, z: 10.0, rotY: Math.PI / 2, color: 0x475569 },
    { x: 46.2, z: -22.0, rotY: -Math.PI / 2, color: 0xf8fafc },
    { x: 46.2, z: -6.0, rotY: -Math.PI / 2, color: 0x1e4d7b },
    { x: 46.2, z: 6.0, rotY: -Math.PI / 2, color: 0x991b1b },
    { x: -26.0, z: -41.6, rotY: 0, color: 0xd1d5db },
    { x: -6.0, z: -41.6, rotY: 0, color: 0xc59b49 },
    { x: 14.0, z: -41.6, rotY: 0, color: 0x1e3a5f },
    { x: 30.0, z: -41.6, rotY: 0, color: 0x334155 },
    { x: -24.0, z: 28.4, rotY: Math.PI / 2, color: 0xf1f5f9 },
    { x: 24.0, z: 28.4, rotY: -Math.PI / 2, color: 0x1e4d7b },
  ];

  loadCarGLB('./assets/models/car/ferrari.glb', 4.25).then((makeCar) => {
    perimeterCars.forEach(({ x, z, rotY, color }) => {
      const car = makeCar(color);
      car.position.set(x, 0.08, z);
      car.rotation.y = rotY;
      group.add(car);

      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 4.7),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false })
      );
      sh.rotation.x = -Math.PI / 2;
      sh.rotation.z = rotY;
      sh.position.set(x, 0.095, z);
      group.add(sh);
    });
  });
}

function buildMainGate(group, darkBronzeMat, goldMat, stoneMat, gateSignTex, nightGlowMaterials) {
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 30);

  const pillarL = new THREE.Mesh(new RoundedBoxGeometry(1.6, 5.8, 2.0, 2, 0.08), darkBronzeMat);
  pillarL.position.set(-8.0, 2.9, 0);
  pillarL.castShadow = true;
  const pillarR = pillarL.clone();
  pillarR.position.x = 8.0;

  const gateBeam = new THREE.Mesh(new RoundedBoxGeometry(18.6, 1.55, 2.6, 2, 0.08), darkBronzeMat);
  gateBeam.position.set(0, 6.0, 0);
  gateBeam.castShadow = true;

  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.16, 2.72), goldMat);
  goldTrim.position.set(0, 5.3, 0);

  // Project Nameplate ("AURELIA HEIGHTS") on both front and inner sides of Main Gate!
  const signMat = new THREE.MeshStandardMaterial({
    map: gateSignTex,
    emissiveMap: gateSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  nightGlowMaterials.push({ mat: signMat, day: 0.2, sunset: 0.65, night: 1.0 });

  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.3), signMat);
  frontSign.position.set(0, 6.0, 1.32);
  const backSign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.3), signMat);
  backSign.position.set(0, 6.0, -1.32);
  backSign.rotation.y = Math.PI;

  // Guard Cabin + RFID Boom Barriers
  const guardCabin = new THREE.Mesh(new RoundedBoxGeometry(2.4, 2.6, 2.2, 2, 0.06), stoneMat);
  guardCabin.position.set(-5.8, 1.3, -1.2);
  guardCabin.castShadow = true;
  const boomMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
  const barrierL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.4, 8), boomMat);
  barrierL.rotation.z = Math.PI / 2;
  barrierL.position.set(-2.3, 1.1, 0.2);
  const barrierR = barrierL.clone();
  barrierR.position.set(2.3, 1.1, 0.2);

  gateGroup.add(pillarL, pillarR, gateBeam, goldTrim, frontSign, backSign, guardCabin, barrierL, barrierR);
  group.add(gateGroup);
}

function buildCentralGardenAndWalkway(group, grassMat, stoneMat, woodMat, metalMat) {
  // Lush Central Lawn
  const mainGarden = new THREE.Mesh(new RoundedBoxGeometry(24, 0.16, 17, 2, 0.08), grassMat);
  mainGarden.position.set(0, 1.28, -2);
  mainGarden.receiveShadow = true;
  group.add(mainGarden);

  // Paved Stone Walking Promenade circling the Central Garden
  const walkPathMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.72 });
  const outerLoop = new THREE.Mesh(new THREE.RingGeometry(8.2, 10.2, 56), walkPathMat);
  outerLoop.rotation.x = -Math.PI / 2;
  outerLoop.position.set(0, 1.37, -2);
  outerLoop.receiveShadow = true;
  group.add(outerLoop);

  // Cross-Garden Paved Footpaths
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(24.5, 0.04, 1.8), walkPathMat);
  crossH.position.set(0, 1.37, -2);
  crossH.receiveShadow = true;
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 17.5), walkPathMat);
  crossV.position.set(0, 1.37, -2);
  crossV.receiveShadow = true;
  group.add(crossH, crossV);

  // Central Shaded Timber Gazebo Pergola
  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.25, 24), stoneMat);
  gazeboBase.position.set(0, 1.42, -2);
  gazeboBase.receiveShadow = true;
  group.add(gazeboBase);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 10), metalMat);
    post.position.set(Math.cos(a) * 2.5, 2.85, -2 + Math.sin(a) * 2.5);
    post.castShadow = true;
    group.add(post);
  }
  const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.1, 6), woodMat);
  gazeboRoof.position.set(0, 4.75, -2);
  gazeboRoof.castShadow = true;
  group.add(gazeboRoof);

  // Garden Benches along Walking Area
  [
    [-8.8, -2, Math.PI / 2],
    [8.8, -2, -Math.PI / 2],
    [0, 6.8, Math.PI],
    [0, -10.8, 0],
  ].forEach(([bx, bz, ry]) => {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.1, 0.55, 2, 0.02), woodMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.42, 0.08, 2, 0.02), woodMat);
    back.position.set(0, 0.72, -0.24);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.44), metalMat);
    legs.position.y = 0.21;
    bench.add(seat, back, legs);
    bench.position.set(bx, 1.36, bz);
    bench.rotation.y = ry;
    group.add(bench);
  });
}

function buildShiftedSwimmingPool(group, deckMat, podiumMat, waterNormal, nightGlowMaterials) {
  // West Wing Resort Pool Deck at [-23, 1.28, 11]
  const px = -23;
  const pz = 11;

  const poolDeck = new THREE.Mesh(new RoundedBoxGeometry(15.5, 0.22, 16.5, 2, 0.06), deckMat);
  poolDeck.position.set(px, 1.28, pz);
  poolDeck.receiveShadow = true;
  group.add(poolDeck);

  const coping = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 12.6), podiumMat);
  coping.position.set(px - 0.8, 1.32, pz);
  group.add(coping);

  const poolWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x18a3c4,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    transparent: true,
    opacity: 0.9,
    emissive: 0x094f66,
    emissiveIntensity: 0.04,
  });
  nightGlowMaterials.push({ mat: poolWaterMat, day: 0.03, sunset: 0.2, night: 0.55 });

  const poolWater = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 11.8), poolWaterMat);
  poolWater.position.set(px - 0.8, 1.38, pz);
  group.add(poolWater);

  // Poolside Sun Loungers along East edge of pool deck
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.85 });
  for (let dz = -4.0; dz <= 4.0; dz += 2.6) {
    const frame = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.16, 0.95, 2, 0.04), deckMat);
    frame.position.set(px + 5.3, 1.48, pz + dz);
    frame.castShadow = true;
    const cushion = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.1, 0.86, 2, 0.03), cushionMat);
    cushion.position.set(px + 5.3, 1.58, pz + dz);
    group.add(frame, cushion);
  }

  return poolWater;
}

function buildSocietyTemple(group, stoneMat, marbleMat, grassMat, nightGlowMaterials) {
  // Serene East Vastu Courtyard Temple (Shanti Mandir) at [24, 1.24, 9]
  const tx = 24;
  const tz = 9;
  const temple = new THREE.Group();
  temple.position.set(tx, 1.26, tz);

  // Landscaped Courtyard Base
  const lawn = new THREE.Mesh(new RoundedBoxGeometry(13.5, 0.14, 12.5, 2, 0.06), grassMat);
  lawn.position.y = 0.05;
  lawn.receiveShadow = true;
  temple.add(lawn);

  const courtyardPad = new THREE.Mesh(new RoundedBoxGeometry(9.2, 0.18, 9.2, 2, 0.05), stoneMat);
  courtyardPad.position.y = 0.12;
  courtyardPad.receiveShadow = true;
  temple.add(courtyardPad);

  // Stepped White Marble Plinth + Front Stairs
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.65, 6.2, 2, 0.05), marbleMat);
  plinth.position.y = 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  temple.add(plinth);

  for (let s = 0; s < 3; s++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.45), marbleMat);
    stair.position.set(0, 0.24 + s * 0.18, 3.35 - s * 0.35);
    temple.add(stair);
  }

  // Carved Mandap Pillars
  const pillarCoords = [
    [-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4],
    [-2.4, 0], [2.4, 0], [0, -2.4],
  ];
  pillarCoords.forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.6, 12), marbleMat);
    col.position.set(px, 2.1, pz);
    col.castShadow = true;
    temple.add(col);
  });

  // Back Sanctum Wall + Warm Glowing Diya Altar
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.5, 0.3), marbleMat);
  backWall.position.set(0, 2.05, -2.25);
  temple.add(backWall);

  const diyaMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9e,
    emissive: 0xffa733,
    emissiveIntensity: 0.9,
  });
  nightGlowMaterials.push({ mat: diyaMat, day: 0.55, sunset: 1.2, night: 1.8 });
  const sanctumLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), diyaMat);
  sanctumLight.position.set(0, 1.55, -1.55);
  const altar = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.65, 0.85, 2, 0.03), marbleMat);
  altar.position.set(0, 1.15, -1.6);
  temple.add(sanctumLight, altar);

  // Roof Eave + Tiered Shikhara Spire + Golden Kalash
  const roofBase = new THREE.Mesh(new RoundedBoxGeometry(6.6, 0.32, 6.6, 2, 0.04), marbleMat);
  roofBase.position.y = 3.55;
  roofBase.castShadow = true;
  temple.add(roofBase);

  const tiers = [
    [4.6, 0.75, 4.05],
    [3.4, 0.75, 4.75],
    [2.2, 0.85, 5.48],
    [1.1, 0.9, 6.25],
  ];
  tiers.forEach(([w, h, y]) => {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.6, h, 4), marbleMat);
    tier.rotation.y = Math.PI / 4;
    tier.position.y = y;
    tier.castShadow = true;
    temple.add(tier);
  });

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3b95b, metalness: 0.9, roughness: 0.2 });
  const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), goldMat);
  kalash.position.y = 6.95;
  const spireTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 12), goldMat);
  spireTip.position.y = 7.35;
  temple.add(kalash, spireTip);

  group.add(temple);
}

function buildFurnishedClubhouse(nightGlowMaterials, deckMat, facadeMat, stoneMat, shadowTex) {
  const club = new THREE.Group();

  // Crystal-clear see-through clubhouse glass so interior reception, sofas, cafe, & gym are visible!
  const clearClubGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd8eefc,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // Interior Hardwood Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.14, 8.6), deckMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  club.add(floor);

  // See-through Glass Envelope + Slim Mullions
  const body = new THREE.Mesh(new THREE.BoxGeometry(15.8, 3.6, 8.8), clearClubGlass);
  body.position.y = 1.9;
  club.add(body);

  for (let mx = -7.8; mx <= 7.8; mx += 3.9) {
    [-4.4, 4.4].forEach((mz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), stoneMat);
      m.position.set(mx, 1.9, mz);
      club.add(m);
    });
  }

  // Cantilevered Roof + Timber Soffit + Recessed Ceiling Light Strip
  const roof = new THREE.Mesh(new RoundedBoxGeometry(18.8, 0.45, 11.4, 2, 0.06), facadeMat);
  roof.position.y = 3.9;
  roof.castShadow = true;
  club.add(roof);

  const woodSoffit = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.14, 10.6), deckMat);
  woodSoffit.position.y = 3.64;
  club.add(woodSoffit);

  const ceilingStripMat = new THREE.MeshStandardMaterial({
    color: 0xffecc2,
    emissive: 0xffbe66,
    emissiveIntensity: 0.3,
  });
  nightGlowMaterials.push({ mat: ceilingStripMat, day: 0.2, sunset: 0.75, night: 1.3 });
  const lightRing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.06, 6.2), ceilingStripMat);
  lightRing.position.y = 3.55;
  club.add(lightRing);

  // === FURNISHED CLUBHOUSE INTERIOR ===
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: 0.25 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.5 });
  const gymMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, metalness: 0.6, roughness: 0.35 });

  // 1. Center Reception Desk
  const desk = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.05, 0.85, 2, 0.04), walnutMat);
  desk.position.set(0, 0.65, -2.4);
  const deskTop = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.08, 0.92, 2, 0.02), marbleMat);
  deskTop.position.set(0, 1.2, -2.4);
  club.add(desk, deskTop);

  // 2. Left Lounge Zone + Right Café / Gym Zone with Real Poly Haven Furniture
  Promise.all([
    loadGLTFModel('sofa_03', 0.86).catch(() => null),
    loadGLTFModel('modern_coffee_table_01', 0.42).catch(() => null),
    loadGLTFModel('modern_arm_chair_01', 0.8).catch(() => null),
    loadGLTFModel('dining_table', 0.76).catch(() => null),
    loadGLTFModel('dining_chair_02', 0.84).catch(() => null),
    loadGLTFModel('potted_plant_01', 1.3).catch(() => null),
  ]).then(([makeSofa, makeCoffee, makeArm, makeTable, makeChair, makePlant]) => {
    if (makeSofa) {
      const s1 = makeSofa();
      s1.position.set(-4.6, 0.15, 0.8);
      s1.rotation.y = Math.PI;
      club.add(s1);
    }
    if (makeCoffee) {
      const c1 = makeCoffee();
      c1.position.set(-4.6, 0.15, -0.5);
      club.add(c1);
    }
    if (makeArm) {
      const a1 = makeArm();
      a1.position.set(-6.2, 0.15, -0.6);
      a1.rotation.y = 1.1;
      club.add(a1);
    }
    if (makeTable) {
      const t1 = makeTable();
      t1.position.set(0, 0.15, 1.2);
      club.add(t1);
      if (makeChair) {
        [[-0.5, 0.5, Math.PI], [0.5, 0.5, Math.PI], [-0.5, 1.9, 0], [0.5, 1.9, 0]].forEach(([cx, cz, ry]) => {
          const ch = makeChair();
          ch.position.set(cx, 0.15, cz);
          ch.rotation.y = ry;
          club.add(ch);
        });
      }
    }
    if (makePlant) {
      [[-7.0, -3.5], [7.0, -3.5], [-7.0, 3.5], [7.0, 3.5]].forEach(([px, pz]) => {
        const pl = makePlant();
        pl.position.set(px, 0.15, pz);
        club.add(pl);
      });
    }
  });

  // 3. East Wing Fitness / Gym Zone (Treadmills & Dumbbell Rack)
  [3.6, 5.1, 6.6].forEach((tx) => {
    const deck = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.16, 1.9, 2, 0.03), gymMat);
    deck.position.set(tx, 0.24, -0.8);
    const consolePost = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.18), gymMat);
    consolePost.position.set(tx, 0.85, -1.6);
    club.add(deck, consolePost);
  });
  const rack = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.8, 0.55, 2, 0.03), gymMat);
  rack.position.set(5.1, 0.55, 2.2);
  club.add(rack);

  // Exterior Colonnade Columns
  for (let x = -8; x <= 8; x += 4) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.7, 14), stoneMat);
    col.position.set(x, 1.85, 5.1);
    col.castShadow = true;
    club.add(col);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(21, 13),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  club.add(shadow);

  return club;
}

function buildEVPlaza(group, shadowTex) {
  // Situated along the Front Arrival Driveway at [18, 0.08, 24.5]
  const pad = new THREE.Mesh(
    new RoundedBoxGeometry(15.5, 0.12, 7.6, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x353c47, roughness: 0.78 })
  );
  pad.position.set(18, 0.07, 24.5);
  pad.receiveShadow = true;
  group.add(pad);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const chargerBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, metalness: 0.7, roughness: 0.3 });
  const chargerGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
  });

  [12.0, 16.0, 20.0, 24.0].forEach((lx) => {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 5.0), lineMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(lx, 0.14, 24.5);
    group.add(stripe);
  });

  [14.0, 18.0, 22.0].forEach((cx) => {
    const pedestal = new THREE.Mesh(new RoundedBoxGeometry(0.32, 1.45, 0.24, 2, 0.03), chargerBodyMat);
    pedestal.position.set(cx, 0.82, 21.4);
    pedestal.castShadow = true;
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.26), chargerGlowMat);
    ledStrip.position.set(cx, 1.16, 21.4);
    group.add(pedestal, ledStrip);
  });

  const carSpecs = [
    { x: 14.0, color: 0xf1f5f9, rotY: 0 },
    { x: 18.0, color: 0x1e4d7b, rotY: Math.PI },
    { x: 22.0, color: 0xc59b49, rotY: 0 },
  ];

  loadCarGLB('./assets/models/car/ferrari.glb', 4.35).then((makeCar) => {
    carSpecs.forEach(({ x, color, rotY }) => {
      const car = makeCar(color);
      car.position.set(x, 0.13, 24.6);
      car.rotation.y = rotY;
      group.add(car);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 4.9),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.68, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(x, 0.145, 24.6);
      group.add(shadow);
    });
  });
}

function buildArchitecturalTower(
  tower,
  inventory,
  interactiveUnitMeshes,
  unitHighlightMap,
  nightGlowMaterials,
  facadeMat,
  darkBronzeMat,
  windowTex,
  towerFloorGroups,
  deckMat,
  grassMat
) {
  const towerGroup = new THREE.Group();
  towerGroup.name = `Tower_${tower.id}`;

  const glassBalconyMat = new THREE.MeshPhysicalMaterial({
    color: 0x99c4e0,
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const champagneRailMat = new THREE.MeshStandardMaterial({
    color: 0xd1ab66,
    roughness: 0.25,
    metalness: 0.88,
  });

  const clearFacadeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8eefc,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  const lobbyGlassMat = new THREE.MeshPhysicalMaterial({
    map: windowTex.map,
    emissiveMap: windowTex.emissiveMap,
    emissive: 0xffc66e,
    emissiveIntensity: 0.08,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.65,
  });
  nightGlowMaterials.push({ mat: lobbyGlassMat, day: 0.06, sunset: 0.45, night: 0.92 });

  // === PROPER DOUBLE-HEIGHT GLASS ENTRANCE LOBBY & SUPPORTED PORTE-COCHÈRE ===
  const lobbyFloor = new THREE.Mesh(
    new THREE.BoxGeometry(15.8, 0.14, 14.2),
    new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.28 })
  );
  lobbyFloor.position.y = 0.08;
  lobbyFloor.receiveShadow = true;
  towerGroup.add(lobbyFloor);

  // Structural Corner Piers & Entrance Wall Framing (leaving wide open glass interior!)
  [
    [-7.6, -6.8], [7.6, -6.8], [-7.6, 6.8], [7.6, 6.8],
    [-3.4, 6.8], [3.4, 6.8],
  ].forEach(([lx, lz]) => {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(1.1, 4.35, 1.1, 2, 0.04), facadeMat);
    pier.position.set(lx, 2.18, lz);
    pier.castShadow = true;
    towerGroup.add(pier);
  });

  // Solid Rear Lobby Core Wall & Side Wall Wainscoting
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(14.8, 4.2, 0.3), darkBronzeMat);
  rearWall.position.set(0, 2.1, -6.8);
  towerGroup.add(rearWall);

  // Crystal-Clear Lobby Glass Curtain Walls (4 thin perimeter panels)
  [
    [14.6, 4.1, 0.06, 0, 6.8],
    [0.06, 4.1, 13.4, -7.6, 0],
    [0.06, 4.1, 13.4, 7.6, 0],
  ].forEach(([w, h, d, gx, gz]) => {
    const lg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), clearFacadeGlassMat);
    lg.position.set(gx, 2.1, gz);
    towerGroup.add(lg);
  });

  // Grand Double Glass Entrance Portal with Brushed Gold Arch & Sliding Doors (z = 6.9)
  const portalArch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 0.35), champagneRailMat);
  portalArch.position.set(0, 3.65, 6.95);
  const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.28), champagneRailMat);
  doorFrameL.position.set(-2.72, 1.82, 6.95);
  const doorFrameR = doorFrameL.clone();
  doorFrameR.position.x = 2.72;
  const doorDivider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.55, 0.16), darkBronzeMat);
  doorDivider.position.set(0, 1.8, 6.95);
  towerGroup.add(portalArch, doorFrameL, doorFrameR, doorDivider);

  // Furnished Lobby Interior (Concierge Desk, Lounge Sofas & Warm Lobby Ceiling Glow)
  const deskWood = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.48 });
  const deskMarble = new THREE.MeshStandardMaterial({ color: 0xf7f4ed, roughness: 0.22 });
  const lobbyDesk = new THREE.Mesh(new RoundedBoxGeometry(3.8, 1.05, 0.9, 2, 0.04), deskWood);
  lobbyDesk.position.set(0, 0.6, -2.8);
  const lobbyDeskTop = new THREE.Mesh(new RoundedBoxGeometry(4.0, 0.08, 1.0, 2, 0.02), deskMarble);
  lobbyDeskTop.position.set(0, 1.15, -2.8);

  const lSofaMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.85 });
  [-4.6, 4.6].forEach((sx) => {
    const sofa = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.65, 0.9, 3, 0.06), lSofaMat);
    sofa.position.set(sx, 0.42, 1.2);
    towerGroup.add(sofa);
  });

  const lobbyGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffecc2,
    emissive: 0xffbe66,
    emissiveIntensity: 0.3,
  });
  nightGlowMaterials.push({ mat: lobbyGlowMat, day: 0.22, sunset: 0.78, night: 1.3 });
  const lobbyCove = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.08, 9.0), lobbyGlowMat);
  lobbyCove.position.y = 4.1;
  towerGroup.add(lobbyDesk, lobbyDeskTop, lobbyCove);

  // Granite Arrival Landing Apron, Steps & Supported Porte-Cochère Canopy (NO floating canopy!)
  const arrivalLanding = new THREE.Mesh(new RoundedBoxGeometry(11.2, 0.16, 5.4, 2, 0.04), facadeMat);
  arrivalLanding.position.set(0, 0.08, 9.4);
  arrivalLanding.receiveShadow = true;
  towerGroup.add(arrivalLanding);

  const canopy = new THREE.Mesh(new RoundedBoxGeometry(10.0, 0.4, 4.6, 2, 0.05), darkBronzeMat);
  canopy.position.set(0, 4.05, 9.3);
  canopy.castShadow = true;
  towerGroup.add(canopy);

  // Two Stately Canopy Support Columns resting on the arrival landing
  [-4.2, 4.2].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.95, 14), facadeMat);
    col.position.set(cx, 2.02, 11.1);
    col.castShadow = true;
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 0.75), darkBronzeMat);
    basePlinth.position.set(cx, 0.25, 11.1);
    towerGroup.add(col, basePlinth);
  });

  // Illuminated Tower Name Board mounted cleanly on the Front Canopy Fascia
  const towerSignTex = createTowerSignTexture(tower.short.toUpperCase(), tower.name.split('·')[1]?.trim() || tower.facing);
  const towerSignMat = new THREE.MeshStandardMaterial({
    map: towerSignTex,
    emissiveMap: towerSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.22,
    roughness: 0.3,
  });
  nightGlowMaterials.push({ mat: towerSignMat, day: 0.16, sunset: 0.55, night: 0.9 });
  const towerSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.3), towerSignMat);
  towerSign.position.set(0, 4.55, 11.62);
  towerGroup.add(towerSign);

  const coreHeight = tower.floors * 2.95 + 4.4;
  const core = new THREE.Mesh(new THREE.BoxGeometry(4.2, coreHeight, 4.2), darkBronzeMat);
  core.position.y = coreHeight / 2;
  core.castShadow = true;
  towerGroup.add(core);

  const bladeH = tower.floors * 2.95 + 3.2;
  [
    [-8.35, 0, 0.42, 2.2],
    [8.35, 0, 0.42, 2.2],
    [0, 7.65, 2.2, 0.42],
    [0, -7.65, 2.2, 0.42],
  ].forEach(([fx, fz, fw, fd]) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(fw, bladeH, fd), facadeMat);
    blade.position.set(fx, bladeH / 2 + 0.6, fz);
    blade.castShadow = true;
    blade.receiveShadow = true;
    towerGroup.add(blade);
  });

  const towerUnits = inventory.filter((u) => u.towerId === tower.id);
  const quadrantOffsets = [
    [-3.75, 3.25],
    [3.75, 3.25],
    [-3.75, -3.25],
    [3.75, -3.25],
  ];

  const selectHighlightMat = new THREE.MeshBasicMaterial({
    color: 0xe6be6a,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const invisibleHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  for (let f = 1; f <= tower.floors; f++) {
    const floorGroup = new THREE.Group();
    towerGroup.add(floorGroup);
    towerFloorGroups.push({ floor: f, group: floorGroup });

    const floorY = 4.4 + (f - 1) * 2.95;
    const scaleXZ = f >= 9 ? 0.9 : 1.0;

    const slabW = (16.8 + (f % 2 === 0 ? 0.45 : 0)) * scaleXZ;
    const slabD = (15.4 + (f % 2 === 1 ? 0.45 : 0)) * scaleXZ;
    const slab = new THREE.Mesh(new RoundedBoxGeometry(slabW, 0.24, slabD, 2, 0.04), facadeMat);
    slab.position.y = floorY;
    slab.castShadow = true;
    slab.receiveShadow = true;
    floorGroup.add(slab);

    // Subtle reflective window glass inset behind facade piers (clear enough to see into Living & Windows)
    const glassEnvelope = new THREE.Mesh(
      new THREE.BoxGeometry(14.1 * scaleXZ, 2.66, 12.7 * scaleXZ),
      clearFacadeGlassMat
    );
    glassEnvelope.position.y = floorY + 1.45;
    floorGroup.add(glassEnvelope);

    // 4 thin perimeter balcony glass panels + 4 thin perimeter handrails (no solid horizontal lid!)
    const bw = slabW - 0.15;
    const bd = slabD - 0.15;
    [
      [bw, 0.9, 0.05, 0, bd / 2],
      [bw, 0.9, 0.05, 0, -bd / 2],
      [0.05, 0.9, bd, -bw / 2, 0],
      [0.05, 0.9, bd, bw / 2, 0],
    ].forEach(([w, h, d, px, pz]) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassBalconyMat);
      panel.position.set(px, floorY + 0.56, pz);
      floorGroup.add(panel);
    });
    [
      [bw + 0.06, 0.055, 0.08, 0, bd / 2],
      [bw + 0.06, 0.055, 0.08, 0, -bd / 2],
      [0.08, 0.055, bd + 0.06, -bw / 2, 0],
      [0.08, 0.055, bd + 0.06, bw / 2, 0],
    ].forEach(([w, h, d, px, pz]) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), champagneRailMat);
      rail.position.set(px, floorY + 1.02, pz);
      floorGroup.add(rail);
    });

    [
      [-7.2 * scaleXZ, 6.4 * scaleXZ],
      [7.2 * scaleXZ, 6.4 * scaleXZ],
      [-7.2 * scaleXZ, -6.4 * scaleXZ],
      [7.2 * scaleXZ, -6.4 * scaleXZ],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.7, 0.36), facadeMat);
      col.position.set(cx, floorY + 1.45, cz);
      col.castShadow = true;
      floorGroup.add(col);
    });

    const floorUnits = towerUnits.filter((u) => u.floor === f);
    floorUnits.forEach((unit, idx) => {
      const [qx, qz] = quadrantOffsets[idx];
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(7.2 * scaleXZ, 2.65, 6.4 * scaleXZ),
        invisibleHitMat
      );
      hitMesh.position.set(qx * scaleXZ, floorY + 1.45, qz * scaleXZ);
      hitMesh.userData = { unit };
      floorGroup.add(hitMesh);
      interactiveUnitMeshes.push(hitMesh);

      const hlGroup = new THREE.Group();
      const hlBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.35 * scaleXZ, 2.65, 6.55 * scaleXZ),
        selectHighlightMat
      );
      const hlEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(7.4 * scaleXZ, 2.7 * scaleXZ, 6.6 * scaleXZ)),
        new THREE.LineBasicMaterial({ color: 0xf4cf76 })
      );
      hlGroup.add(hlBox, hlEdges);
      hlGroup.position.copy(hitMesh.position);
      hlGroup.visible = false;
      floorGroup.add(hlGroup);
      unitHighlightMap.set(unit.id, hlGroup);
    });
  }

  // Rooftop Sky Deck & Furnished Sky Lounge
  const roofGroup = new THREE.Group();
  towerGroup.add(roofGroup);
  towerFloorGroups.push({ floor: tower.floors + 1, group: roofGroup });

  const roofY = 4.4 + tower.floors * 2.95;
  const roofSlab = new THREE.Mesh(new RoundedBoxGeometry(15.4, 0.42, 14.0, 2, 0.06), darkBronzeMat);
  roofSlab.position.y = roofY;
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  roofGroup.add(roofSlab);

  // Teak Timber Sky Deck & Rooftop Lawn Strip
  const skyDeck = new THREE.Mesh(new RoundedBoxGeometry(13.8, 0.08, 12.4, 2, 0.03), deckMat);
  skyDeck.position.y = roofY + 0.24;
  skyDeck.receiveShadow = true;
  roofGroup.add(skyDeck);

  const skyLawn = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.1, 11.4, 2, 0.04), grassMat);
  skyLawn.position.set(4.5, roofY + 0.26, 0);
  skyLawn.receiveShadow = true;
  roofGroup.add(skyLawn);

  // Frameless Glass Rooftop Parapet & Handrail (4 thin perimeter panels ONLY — zero solid lid!)
  [
    [15.0, 1.05, 0.06, 0, 6.8],
    [15.0, 1.05, 0.06, 0, -6.8],
    [0.06, 1.05, 13.6, -7.5, 0],
    [0.06, 1.05, 13.6, 7.5, 0],
  ].forEach(([w, h, d, px, pz]) => {
    const gPanel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassBalconyMat);
    gPanel.position.set(px, roofY + 0.72, pz);
    roofGroup.add(gPanel);
  });

  [
    [15.1, 0.06, 0.09, 0, 6.8],
    [15.1, 0.06, 0.09, 0, -6.8],
    [0.09, 0.06, 13.7, -7.5, 0],
    [0.09, 0.06, 13.7, 7.5, 0],
  ].forEach(([w, h, d, px, pz]) => {
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), champagneRailMat);
    rBar.position.set(px, roofY + 1.26, pz);
    roofGroup.add(rBar);
  });

  const crownGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xd4a853,
    emissiveIntensity: 0.08,
  });
  nightGlowMaterials.push({ mat: crownGlowMat, day: 0.04, sunset: 0.4, night: 0.85 });
  const crownEdge1 = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 0.14), crownGlowMat);
  crownEdge1.position.set(0, roofY + 0.15, 7.0);
  const crownEdge2 = crownEdge1.clone();
  crownEdge2.position.z = -7.0;
  const crownEdge3 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 14.0), crownGlowMat);
  crownEdge3.position.set(-7.7, roofY + 0.15, 0);
  const crownEdge4 = crownEdge3.clone();
  crownEdge4.position.x = 7.7;
  roofGroup.add(crownEdge1, crownEdge2, crownEdge3, crownEdge4);

  // Pergola Columns, Louvered Cross-Rafters & Warm String Light Strips
  [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.35, 10), darkBronzeMat);
    post.position.set(px, roofY + 1.38, pz);
    post.castShadow = true;
    roofGroup.add(post);
  });
  for (let i = -4.5; i <= 4.5; i += 1.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 10.2), champagneRailMat);
    beam.position.set(i, roofY + 2.55, 0);
    beam.castShadow = true;
    roofGroup.add(beam);
  }
  [-4.8, 0, 4.8].forEach((cz) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.22, 0.18), darkBronzeMat);
    cross.position.set(0, roofY + 2.48, cz);
    roofGroup.add(cross);
  });

  // Immediate Plush L-Sectional Lounge around the Fire-Pit (visible right away!)
  const loungeCushionMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
  const loungeBaseMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.55 });
  const lSofa1 = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.48, 0.95, 3, 0.08), loungeCushionMat);
  lSofa1.position.set(-0.6, roofY + 0.54, 4.1);
  const lBack1 = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.45, 0.22, 3, 0.06), loungeCushionMat);
  lBack1.position.set(-0.6, roofY + 0.88, 4.48);
  const lSofa2 = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.48, 3.2, 3, 0.08), loungeCushionMat);
  lSofa2.position.set(-3.1, roofY + 0.54, 2.0);
  const lBack2 = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.45, 3.2, 3, 0.06), loungeCushionMat);
  lBack2.position.set(-3.48, roofY + 0.88, 2.0);
  const lPlinth = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.14, 1.0, 2, 0.03), loungeBaseMat);
  lPlinth.position.set(-0.6, roofY + 0.34, 4.1);
  roofGroup.add(lSofa1, lBack1, lSofa2, lBack2, lPlinth);

  // Rooftop Sky Bar Counter & Bar Stools (North-West Sky Deck)
  const barBase = new THREE.Mesh(
    new RoundedBoxGeometry(3.6, 0.95, 0.8, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.5 })
  );
  barBase.position.set(-3.2, roofY + 0.72, -3.6);
  const barTop = new THREE.Mesh(
    new RoundedBoxGeometry(3.8, 0.08, 0.92, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.2 })
  );
  barTop.position.set(-3.2, roofY + 1.22, -3.6);
  roofGroup.add(barBase, barTop);

  [-4.2, -3.2, -2.2].forEach((sx) => {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 12), champagneRailMat);
    stool.position.set(sx, roofY + 0.88, -2.85);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.6, 10), darkBronzeMat);
    leg.position.set(sx, roofY + 0.56, -2.85);
    roofGroup.add(stool, leg);
  });

  // Sunken Fire-Pit Lounge Ring (Center-South Sky Deck)
  const pitRing = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.36, 20), facadeMat);
  pitRing.position.set(-0.6, roofY + 0.44, 1.8);
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff6b1a,
    emissiveIntensity: 0.65,
  });
  nightGlowMaterials.push({ mat: emberMat, day: 0.3, sunset: 0.95, night: 1.6 });
  const fireBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 16), emberMat);
  fireBowl.position.set(-0.6, roofY + 0.62, 1.8);
  roofGroup.add(pitRing, fireBowl);

  // Stargazing Observatory Telescope Stand on Tower B Sky Lounge
  if (tower.id === 'B') {
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.35, 1.15, 8), darkBronzeMat);
    tripod.position.set(4.5, roofY + 0.85, 3.2);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.2, 14), champagneRailMat);
    scopeTube.position.set(4.5, roofY + 1.55, 3.2);
    scopeTube.rotation.x = -0.55;
    roofGroup.add(tripod, scopeTube);
  }

  // Real Poly Haven Rooftop Lounge Sofas, Patio Sets, Plants & Shrubs
  Promise.all([
    loadGLTFModel('sofa_03', 0.84, { castShadow: false }).catch(() => null),
    loadGLTFModel('modern_coffee_table_01', 0.42, { castShadow: false }).catch(() => null),
    loadGLTFModel('outdoor_table_chair_set_01', 0.88, { castShadow: false }).catch(() => null),
    loadGLTFModel('potted_plant_01', 1.25, { castShadow: false }).catch(() => null),
    loadGLTFModel('shrub_01', 0.95, { castShadow: false }).catch(() => null),
  ]).then(([makeSofa, makeCoffee, makePatio, makePlant, makeShrub]) => {
    if (makeSofa) {
      const s1 = makeSofa();
      s1.position.set(-3.4, roofY + 0.28, 1.8);
      s1.rotation.y = Math.PI / 2;
      const s2 = makeSofa();
      s2.position.set(-0.6, roofY + 0.28, 4.2);
      s2.rotation.y = Math.PI;
      roofGroup.add(s1, s2);
    }
    if (makeCoffee) {
      const cf = makeCoffee();
      cf.position.set(-1.9, roofY + 0.28, 2.5);
      roofGroup.add(cf);
    }
    if (makePatio) {
      const p1 = makePatio();
      p1.position.set(4.5, roofY + 0.3, -2.5);
      roofGroup.add(p1);
    }
    if (makePlant) {
      [[-6.0, -5.2], [1.8, -5.2], [-6.0, 5.2], [1.8, 5.2]].forEach(([px, pz]) => {
        const pl = makePlant();
        pl.position.set(px, roofY + 0.28, pz);
        roofGroup.add(pl);
      });
    }
    if (makeShrub) {
      [[4.5, 0.5], [4.5, -4.5]].forEach(([sx, sz]) => {
        const sh = makeShrub();
        sh.position.set(sx, roofY + 0.3, sz);
        roofGroup.add(sh);
      });
    }
  });

  return towerGroup;
}

function buildAllFlatInteriors(societyGroup, nightGlowMaterials, towerFloorGroups) {
  const flatConfigs = [];
  // Mirror X for right-side units so local -X is ALWAYS outer side facade and +X is ALWAYS inner party wall
  const quadrantOffsets = [
    { qx: -3.75, qz: 3.25, rot: 0, mirrorX: 1 },
    { qx: 3.75, qz: 3.25, rot: 0, mirrorX: -1 },
    { qx: -3.75, qz: -3.25, rot: Math.PI, mirrorX: -1 },
    { qx: 3.75, qz: -3.25, rot: Math.PI, mirrorX: 1 },
  ];

  TOWERS.forEach((tower) => {
    for (let f = 1; f <= tower.floors; f++) {
      const floorY = 1.24 + 4.4 + (f - 1) * 2.95 + 0.14;
      const scaleXZ = f >= 9 ? 0.9 : 1.0;
      quadrantOffsets.forEach(({ qx, qz, rot, mirrorX }) => {
        flatConfigs.push({
          floor: f,
          x: tower.position[0] + qx * scaleXZ,
          y: floorY,
          z: tower.position[2] + qz * scaleXZ,
          rot,
          scale: scaleXZ,
          mirrorX,
        });
      });
    }
  });

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xba8f63, roughness: 0.55, side: THREE.DoubleSide });
  const extWallMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d7, roughness: 0.65, side: THREE.DoubleSide });
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf3eee5, roughness: 0.85, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.65, roughness: 0.35, side: THREE.DoubleSide });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.92, side: THREE.DoubleSide });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.88, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.5, side: THREE.DoubleSide });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: 0.25, side: THREE.DoubleSide });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.86, side: THREE.DoubleSide });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4b6073, roughness: 0.86, side: THREE.DoubleSide });
  const ceilingGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffefc9,
    emissive: 0xffbe66,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  nightGlowMaterials.push({ mat: ceilingGlowMat, day: 0.16, sunset: 0.78, night: 1.35 });

  const dummy = new THREE.Object3D();
  const helper = new THREE.Object3D();

  const floorLevels = [...new Set(flatConfigs.map((c) => c.floor))];
  floorLevels.forEach((floorNum) => {
    const items = flatConfigs.filter((c) => c.floor === floorNum);
    const count = items.length;
    const fGroup = new THREE.Group();
    societyGroup.add(fGroup);
    towerFloorGroups.push({ floor: floorNum, group: fGroup });

    const mkInst = (geo, mat, mult = 1, shadow = false) => {
      const m = new THREE.InstancedMesh(geo, mat, count * mult);
      m.castShadow = !IS_MOBILE && shadow;
      m.receiveShadow = !IS_MOBILE;
      fGroup.add(m);
      return m;
    };

    // Architectural Privacy Shell (Party Walls, Exterior Piers, Sills, Headers, Mullions & Curtains)
    const mFloor = mkInst(new THREE.BoxGeometry(6.6, 0.04, 5.8), floorMat);
    const mPartyInnerX = mkInst(new THREE.BoxGeometry(0.18, 2.7, 6.1), extWallMat, 1, true);
    const mPartyBackZ = mkInst(new THREE.BoxGeometry(6.8, 2.7, 0.18), extWallMat, 1, true);
    const mSideSolidRear = mkInst(new THREE.BoxGeometry(0.22, 2.7, 2.7), extWallMat, 1, true);
    const mSideSolidFront = mkInst(new THREE.BoxGeometry(0.22, 2.7, 1.15), extWallMat, 1, true);
    const mSideSill = mkInst(new THREE.BoxGeometry(0.22, 0.92, 2.4), extWallMat, 1, true);
    const mSideHeader = mkInst(new THREE.BoxGeometry(0.22, 0.48, 2.4), extWallMat, 1, true);

    // Front Facade Privacy (Solid Corner Pier, Bedroom Waist Sill + Header, Living Door Header, Curtains)
    const mFrontPier = mkInst(new THREE.BoxGeometry(1.15, 2.7, 0.22), extWallMat, 1, true);
    const mFrontMidPier = mkInst(new THREE.BoxGeometry(0.65, 2.7, 0.22), extWallMat, 1, true);
    const mFrontBedSill = mkInst(new THREE.BoxGeometry(2.15, 0.94, 0.22), extWallMat, 1, true);
    const mFrontHeader = mkInst(new THREE.BoxGeometry(6.8, 0.44, 0.22), extWallMat, 1, true);
    const mMullion = mkInst(new THREE.BoxGeometry(0.06, 2.26, 0.1), trimMat, 2);
    const mCurtain = mkInst(new THREE.BoxGeometry(0.42, 2.24, 0.12), curtainMat, 3);

    // Interior Room Partitions & Furniture
    const mPartWall = mkInst(new THREE.BoxGeometry(0.14, 2.5, 4.4), intWallMat);
    const mBathWall = mkInst(new THREE.BoxGeometry(2.4, 2.5, 0.14), intWallMat);
    const mSofa = mkInst(new RoundedBoxGeometry(2.1, 0.62, 0.82, 2, 0.06), sofaMat);
    const mCoffee = mkInst(new RoundedBoxGeometry(0.95, 0.34, 0.56, 2, 0.03), woodMat);
    const mTvWall = mkInst(new THREE.BoxGeometry(1.75, 1.45, 0.12), woodMat);
    const mDining = mkInst(new RoundedBoxGeometry(1.35, 0.68, 0.78, 2, 0.03), quartzMat);
    const mKitchen = mkInst(new RoundedBoxGeometry(2.1, 0.78, 0.62, 2, 0.03), quartzMat);
    const mBed = mkInst(new RoundedBoxGeometry(1.55, 0.48, 1.85, 2, 0.05), bedMat);
    const mBlanket = mkInst(new RoundedBoxGeometry(1.58, 0.12, 1.05, 2, 0.04), blanketMat);
    const mLamp = mkInst(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), ceilingGlowMat, 2);

    const place = (inst, idx, cfg, lx, ly, lz) => {
      dummy.position.set(cfg.x, cfg.y, cfg.z);
      dummy.rotation.set(0, cfg.rot, 0);
      dummy.scale.set(cfg.scale * cfg.mirrorX, cfg.scale, cfg.scale);
      dummy.updateMatrix();

      helper.position.set(lx, ly, lz);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(1, 1, 1);
      helper.updateMatrix();
      helper.matrix.premultiply(dummy.matrix);
      inst.setMatrixAt(idx, helper.matrix);
    };

    items.forEach((cfg, i) => {
      // Solid Inter-Flat Party Walls & Exterior Privacy Enclosure
      place(mFloor, i, cfg, 0, 0.02, 0);
      place(mPartyInnerX, i, cfg, 3.3, 1.35, 0);
      place(mPartyBackZ, i, cfg, 0, 1.35, -3.05);

      // Outer Side Wall (-X) with Solid Bathroom/Kitchen Zone & Framed Side Window
      place(mSideSolidRear, i, cfg, -3.3, 1.35, -1.75);
      place(mSideSolidFront, i, cfg, -3.3, 1.35, 2.55);
      place(mSideSill, i, cfg, -3.3, 0.46, 0.8);
      place(mSideHeader, i, cfg, -3.3, 2.46, 0.8);

      // Front Facade (+Z) with Living Balcony Opening + Framed Bedroom Window (Sill + Curtains)
      place(mFrontPier, i, cfg, -2.75, 1.35, 3.05);
      place(mFrontMidPier, i, cfg, 0.35, 1.35, 3.05);
      place(mFrontBedSill, i, cfg, 1.75, 0.47, 3.05);
      place(mFrontHeader, i, cfg, 0, 2.48, 3.05);

      // Window Mullions & Curtains
      place(mMullion, i * 2, cfg, -1.1, 1.13, 3.02);
      place(mMullion, i * 2 + 1, cfg, 1.75, 1.6, 3.02);
      place(mCurtain, i * 3, cfg, -2.02, 1.14, 2.84);
      place(mCurtain, i * 3 + 1, cfg, 0.88, 1.6, 2.84);
      place(mCurtain, i * 3 + 2, cfg, 2.65, 1.6, 2.84);

      // Interior Room Partitions (Private Bedroom & En-Suite Bath)
      place(mPartWall, i, cfg, 0.35, 1.25, -0.2);
      place(mBathWall, i, cfg, 1.9, 1.25, -1.1);

      // Furnished Rooms
      place(mSofa, i, cfg, -1.35, 0.33, 1.4);
      place(mCoffee, i, cfg, -1.35, 0.19, 0.45);
      place(mTvWall, i, cfg, -1.35, 0.76, -0.32);
      place(mDining, i, cfg, -1.45, 0.36, -1.25);
      place(mKitchen, i, cfg, -1.45, 0.41, -2.25);
      place(mBed, i, cfg, 1.85, 0.26, 0.85);
      place(mBlanket, i, cfg, 1.85, 0.48, 1.18);
      place(mLamp, i * 2, cfg, -1.35, 2.48, 0.85);
      place(mLamp, i * 2 + 1, cfg, 1.8, 2.48, 0.85);
    });

    [
      mFloor, mPartyInnerX, mPartyBackZ, mSideSolidRear, mSideSolidFront, mSideSill, mSideHeader,
      mFrontPier, mFrontMidPier, mFrontBedSill, mFrontHeader, mMullion, mCurtain,
      mPartWall, mBathWall, mSofa, mCoffee, mTvWall, mDining, mKitchen, mBed, mBlanket, mLamp,
    ].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
  });
}

function buildRecreationAndInfra(group, stoneMat, metalMat, woodMat, grassMat, waterNormal) {
  // 1. Arrival Cascade Fountain in front of Clubhouse Steps
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.42, 24), stoneMat);
  basin.position.set(-7.5, 0.25, 22.0);
  basin.receiveShadow = true;
  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 0.36, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x1aa8c9, roughness: 0.08, normalMap: waterNormal, clearcoat: 1 })
  );
  fWater.position.set(-7.5, 0.3, 22.0);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 1.35, 16), stoneMat);
  spire.position.set(-7.5, 0.9, 22.0);
  group.add(basin, fWater, spire);

  // 2. Basement Parking Entry Ramp (South-West Arrival Driveway)
  const rampWallL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 9.5), stoneMat);
  rampWallL.position.set(-28.6, 0.7, 25.0);
  const rampWallR = rampWallL.clone();
  rampWallR.position.x = -23.4;
  const rampFloor = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.16, 9.2),
    new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.85 })
  );
  rampFloor.position.set(-26.0, -0.35, 25.0);
  rampFloor.rotation.x = 0.22;
  group.add(rampWallL, rampWallR, rampFloor);

  // 3. Badminton / Pickleball Multi-Court (North-West Podium Plaza behind Tower A — zero overlap!)
  const courtX = -25.0;
  const courtZ = -27.5;
  const courtSurface = new THREE.Mesh(
    new RoundedBoxGeometry(11.2, 0.12, 7.2, 2, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x2d6a54, roughness: 0.72 })
  );
  courtSurface.position.set(courtX, 1.29, courtZ);
  courtSurface.receiveShadow = true;
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(10.2, 0.02, 6.2)),
    lineMat
  );
  border.position.set(courtX, 1.37, courtZ);
  const net = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.72, 6.2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 })
  );
  net.position.set(courtX, 1.72, courtZ);
  group.add(courtSurface, border, net);

  // 4. Realistic Kids Adventure Play Park (North-East Podium Plaza behind Tower C — zero overlap!)
  const kidsX = 25.0;
  const kidsZ = -27.5;

  // Two-tone EPDM Soft Safety Turf + Curved Play Zone Circle
  const kidsBase = new THREE.Mesh(new RoundedBoxGeometry(10.5, 0.12, 9.2, 2, 0.08), grassMat);
  kidsBase.position.set(kidsX, 1.28, kidsZ);
  kidsBase.receiveShadow = true;
  const epdmCircle = new THREE.Mesh(
    new THREE.CylinderGeometry(4.1, 4.1, 0.05, 32),
    new THREE.MeshStandardMaterial({ color: 0x3b7a8c, roughness: 0.85 })
  );
  epdmCircle.position.set(kidsX, 1.35, kidsZ);
  epdmCircle.receiveShadow = true;
  const epdmInner = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 0.06, 28),
    new THREE.MeshStandardMaterial({ color: 0xc97b4b, roughness: 0.85 })
  );
  epdmInner.position.set(kidsX - 1.2, 1.36, kidsZ - 0.5);
  group.add(kidsBase, epdmCircle, epdmInner);

  // Low Timber Safety Fence Border
  for (let fx = -4.6; fx <= 4.6; fx += 1.5) {
    [-4.6, 4.6].forEach((fz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), woodMat);
      post.position.set(kidsX + fx, 1.65, kidsZ + fz);
      group.add(post);
    });
  }

  // Timber & Canopy Adventure Playhouse (2 Towers + Connecting Bridge + Slide + Ladder)
  const playTimberMat = new THREE.MeshStandardMaterial({ color: 0x8d5e3c, roughness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe6a13c, roughness: 0.65 });
  const slideMat = new THREE.MeshPhysicalMaterial({ color: 0xd97724, roughness: 0.25, clearcoat: 0.7 });

  [-2.1, 0.3].forEach((tx, idx) => {
    const plat = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.12, 1.3, 2, 0.03), playTimberMat);
    plat.position.set(kidsX + tx, 2.35, kidsZ - 1.1);
    plat.castShadow = true;
    [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([cx, cz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), playTimberMat);
      leg.position.set(kidsX + tx + cx, 2.4, kidsZ - 1.1 + cz);
      leg.castShadow = true;
      group.add(leg);
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.75, 4), canopyMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(kidsX + tx, 3.78, kidsZ - 1.1);
    roof.castShadow = true;
    group.add(plat, roof);

    if (idx === 0) {
      // Curved Slide Chute with safety rails
      const slide = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.1, 2.2, 2, 0.04), slideMat);
      slide.position.set(kidsX + tx, 1.88, kidsZ + 0.52);
      slide.rotation.x = 0.48;
      slide.castShadow = true;
      group.add(slide);
    }
  });

  // Suspension Bridge between play towers
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.1, 0.9, 2, 0.02), playTimberMat);
  bridge.position.set(kidsX - 0.9, 2.35, kidsZ - 1.1);
  group.add(bridge);

  // A-Frame Double Swing Set (East side of Kids Park)
  const swingX = kidsX + 2.5;
  const swingZ = kidsZ + 1.2;
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 10), metalMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(swingX, 3.15, swingZ);
  group.add(topBar);
  [[-1.35, -0.6, 0.28], [-1.35, 0.6, -0.28], [1.35, -0.6, 0.28], [1.35, 0.6, -0.28]].forEach(([lx, lz, rx]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.95, 8), metalMat);
    leg.position.set(swingX + lx, 2.25, swingZ + lz);
    leg.rotation.x = rx;
    leg.castShadow = true;
    group.add(leg);
  });
  [-0.55, 0.55].forEach((sx) => {
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.06, 0.24, 2, 0.02), slideMat);
    seat.position.set(swingX + sx, 1.85, swingZ);
    [-0.18, 0.18].forEach((cx) => {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), metalMat);
      chain.position.set(swingX + sx + cx, 2.5, swingZ);
      group.add(chain);
    });
    group.add(seat);
  });

  // Merry-Go-Round Spinner + Parent Bench
  const spinner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 20), canopyMat);
  spinner.position.set(kidsX - 1.8, 1.5, kidsZ + 2.2);
  const spinRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 20), metalMat);
  spinRing.rotation.x = Math.PI / 2;
  spinRing.position.set(kidsX - 1.8, 2.05, kidsZ + 2.2);
  const bench = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.45, 0.55, 2, 0.04), playTimberMat);
  bench.position.set(kidsX + 0.5, 1.58, kidsZ + 3.8);
  group.add(spinner, spinRing, bench);
}

function buildCityAndHillsBackground(group, grassMat, nightGlowMaterials) {
  const bgGroup = new THREE.Group();
  bgGroup.name = 'SurroundingCityContext';

  // 1. Rolling Green Horizon Hills Ring (eliminates empty void edge!)
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x35583a, roughness: 0.94 });
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 148 + (i % 3) * 14;
    const radius = 26 + (i % 4) * 8;
    const height = 14 + (i % 5) * 5;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 10), hillMat);
    hill.position.set(Math.cos(angle) * dist, height * 0.35 - 1, Math.sin(angle) * dist);
    hill.scale.set(1.6, 0.7, 1.3);
    bgGroup.add(hill);
  }

  // 2. Surrounding Urban Green Park Belt outside the Compound Wall
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x385e3c, roughness: 0.92 });
  const parkBelt = new THREE.Mesh(new THREE.RingGeometry(58, 138, 48), parkMat);
  parkBelt.rotation.x = -Math.PI / 2;
  parkBelt.position.y = -0.02;
  parkBelt.receiveShadow = true;
  bgGroup.add(parkBelt);

  // 3. Surrounding Neighboring City Skyline Buildings (Mid-Rise & High-Rise Context)
  const cityTowerMat1 = new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.65 });
  const cityTowerMat2 = new THREE.MeshStandardMaterial({ color: 0x87837b, roughness: 0.7 });
  const cityWinMat = new THREE.MeshStandardMaterial({
    color: 0xaec6da,
    emissive: 0xffc66e,
    emissiveIntensity: 0.05,
    roughness: 0.25,
    metalness: 0.3,
  });
  nightGlowMaterials.push({ mat: cityWinMat, day: 0.03, sunset: 0.45, night: 0.85 });

  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2 + 0.08;
    const dist = 76 + (i % 4) * 18;
    // Keep front arrival avenue (z > 40, |x| < 32) clear for clean boulevard view
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist;
    if (bz > 38 && Math.abs(bx) < 35) continue;

    const w = 9 + (i % 3) * 4;
    const d = 9 + ((i + 1) % 3) * 4;
    const h = 14 + ((i * 7) % 24);

    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      i % 2 === 0 ? cityTowerMat1 : cityTowerMat2
    );
    bldg.position.set(bx, h / 2, bz);
    bldg.rotation.y = (i * 0.4) % Math.PI;
    bldg.receiveShadow = true;

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h * 0.78, d + 0.08), cityWinMat);
    winBand.position.copy(bldg.position);
    winBand.rotation.copy(bldg.rotation);
    bgGroup.add(bldg, winBand);
  }

  // 4. Distant Boulevard Trees & Street Lamps along Main Front Road
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x325e38, roughness: 0.88 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3827, roughness: 0.9 });
  for (let tx = -75; tx <= 75; tx += 12) {
    [43.8, -46].forEach((tz) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 7), trunkMat);
      trunk.position.set(tx, 1.1, tz);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 1), treeMat);
      canopy.position.set(tx, 3.2, tz);
      bgGroup.add(trunk, canopy);
    });
  }

  group.add(bgGroup);
}

function buildPathLamp() {
  const lampGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1d2430, metalness: 0.75, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.3, 10), poleMat);
  pole.position.y = 1.15;
  pole.castShadow = true;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffc663,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), bulbMat);
  bulb.position.y = 2.35;
  lampGroup.add(pole, bulb);
  return { lampGroup, bulbMat };
}
