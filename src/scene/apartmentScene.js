import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FLOOR_MATERIALS, WALL_PALETTES } from '../data/projectData.js';
import {
  createMarbleTextures,
  createWoodTextures,
  createFabricTextures,
  createContactShadowTexture,
  createArtworkTexture,
} from './textures.js';
import { loadPBRTextureSet, loadGLTFModel } from './assetLoader.js';

const LAYOUT_DIMENSIONS = {
  '3BHK': { halfW: 7.6, halfD: 5.2, balconyD: 2.2, is4BHK: false },
  '4BHK': { halfW: 9.0, halfD: 5.8, balconyD: 2.5, is4BHK: true },
};

export function createApartmentScene() {
  const root = new THREE.Group();
  root.name = 'ApartmentInterior';

  let currentLayout = '3BHK';
  let currentFloorId = FLOOR_MATERIALS[0].id;
  let currentWallId = WALL_PALETTES[0].id;
  let isFurnished = true;
  let isCutaway = true;
  let lightingMode = 'day';

  const interiorLights = [];
  let furnitureGroup = null;
  let currentWallMat = null;
  let currentFloorMat = null;
  let deckWoodMat = null;
  let currentAnchorPositions = [];

  const fallbackMarble = createMarbleTextures(4);
  const fallbackOak = createWoodTextures(5, 5, { r: 162, g: 118, b: 78 });
  const fabricTex = createFabricTextures(6, { r: 230, g: 224, b: 214 });
  const rugTex = createFabricTextures(10, { r: 196, g: 186, b: 171 });
  const shadowTex = createContactShadowTexture();
  const art0Tex = createArtworkTexture(0);
  const art1Tex = createArtworkTexture(1);

  const pbrFloorSets = { marble: null, teak: null, concrete: null };
  let pbrWallSet = null;
  let pbrDeckSet = null;

  Promise.all([
    loadPBRTextureSet('marble_01', 4, 3),
    loadPBRTextureSet('herringbone_parquet', 5, 4),
    loadPBRTextureSet('smooth_concrete_floor', 4, 3),
    loadPBRTextureSet('beige_wall_001', 3, 2),
    loadPBRTextureSet('wood_floor_deck', 4, 2),
  ]).then(([marble, parquet, concrete, wall, deck]) => {
    pbrFloorSets.marble = marble;
    pbrFloorSets.teak = parquet;
    pbrFloorSets.concrete = concrete;
    pbrWallSet = wall;
    pbrDeckSet = deck;
    applyFloorMaterial(currentFloorId);
    if (currentWallMat && wall.normalMap) {
      currentWallMat.normalMap = wall.normalMap;
      currentWallMat.normalScale.set(0.25, 0.25);
      currentWallMat.needsUpdate = true;
    }
    if (deckWoodMat && deck.map) {
      deckWoodMat.map = deck.map;
      if (deck.normalMap) deckWoodMat.normalMap = deck.normalMap;
      if (deck.roughnessMap) deckWoodMat.roughnessMap = deck.roughnessMap;
      deckWoodMat.needsUpdate = true;
    }
  });

  const furnitureFactoriesPromise = Promise.all([
    loadGLTFModel('sofa_03', 0.84).catch(() => null),
    loadGLTFModel('modern_arm_chair_01', 0.78).catch(() => null),
    loadGLTFModel('modern_coffee_table_01', 0.42).catch(() => null),
    loadGLTFModel('dining_table', 0.76).catch(() => null),
    loadGLTFModel('dining_chair_02', 0.85).catch(() => null),
    loadGLTFModel('modern_wooden_cabinet', 0.62).catch(() => null),
    loadGLTFModel('potted_plant_01', 1.15).catch(() => null),
    loadGLTFModel('potted_plant_02', 0.85).catch(() => null),
    loadGLTFModel('outdoor_table_chair_set_01', 0.85).catch(() => null),
  ]);

  // Elevated Exterior View Outside Apartment Windows & Balcony (6th/7th floor height overlooking society & city!)
  buildApartmentExteriorContext(root);

  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  function addContactShadow(parent, w, d, x, y, z, opacity = 0.42) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false })
    );
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, y, z);
    parent.add(s);
  }

  function applyFloorMaterial(floorId) {
    currentFloorId = floorId;
    const spec = FLOOR_MATERIALS.find((f) => f.id === floorId) || FLOOR_MATERIALS[0];
    if (!currentFloorMat) return;
    const pbr = pbrFloorSets[floorId];
    if (pbr && pbr.map) {
      currentFloorMat.map = pbr.map;
      currentFloorMat.normalMap = pbr.normalMap;
      currentFloorMat.roughnessMap = pbr.roughnessMap;
      currentFloorMat.bumpMap = null;
      currentFloorMat.color.setHex(floorId === 'marble' ? 0xf8f5ef : 0xffffff);
    } else {
      currentFloorMat.map = floorId === 'teak' ? fallbackOak.map : fallbackMarble.map;
      currentFloorMat.bumpMap = floorId === 'teak' ? fallbackOak.bumpMap : fallbackMarble.bumpMap;
      currentFloorMat.bumpScale = 0.015;
      currentFloorMat.color.setHex(spec.color);
    }
    currentFloorMat.roughness = spec.roughness;
    currentFloorMat.metalness = spec.metalness;
    currentFloorMat.needsUpdate = true;
  }

  function build(layoutType = currentLayout) {
    currentLayout = LAYOUT_DIMENSIONS[layoutType] ? layoutType : '3BHK';
    while (stageGroup.children.length) {
      stageGroup.remove(stageGroup.children[0]);
    }
    interiorLights.length = 0;

    const dims = LAYOUT_DIMENSIONS[currentLayout];
    const { halfW, halfD, balconyD, is4BHK } = dims;
    const splitX = halfW * 0.35; // West/East wing boundary

    const wallSpec = WALL_PALETTES.find((w) => w.id === currentWallId) || WALL_PALETTES[0];

    currentFloorMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      roughness: 0.28,
      metalness: 0.04,
    });
    applyFloorMaterial(currentFloorId);

    currentWallMat = new THREE.MeshStandardMaterial({
      color: wallSpec.color,
      normalMap: pbrWallSet?.normalMap || null,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.86,
    });

    const slabUnderMat = new THREE.MeshStandardMaterial({ color: 0x222731, roughness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xb7dcf0,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.3,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, metalness: 0.72, roughness: 0.3 });

    deckWoodMat = new THREE.MeshStandardMaterial({
      map: pbrDeckSet?.map || fallbackOak.map,
      normalMap: pbrDeckSet?.normalMap || null,
      roughnessMap: pbrDeckSet?.roughnessMap || null,
      color: pbrDeckSet?.map ? 0xffffff : 0xb8865c,
      roughness: 0.62,
    });

    // Base Slab & Main Interior Floor
    const baseSlab = new THREE.Mesh(
      new RoundedBoxGeometry(halfW * 2 + 0.65, 0.38, halfD * 2 + 0.65, 2, 0.04),
      slabUnderMat
    );
    baseSlab.position.set(0, -0.19, 0);
    baseSlab.receiveShadow = true;
    stageGroup.add(baseSlab);

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.08, halfD * 2), currentFloorMat);
    floorMesh.position.set(0, 0.04, 0);
    floorMesh.receiveShadow = true;
    stageGroup.add(floorMesh);

    // Kitchen Porcelain Floor (Back-Left)
    const kitchenFloor = new THREE.Mesh(
      new THREE.BoxGeometry(halfW - splitX - 0.1, 0.02, halfD - 0.15),
      new THREE.MeshStandardMaterial({ color: 0xe6e1d7, roughness: 0.3 })
    );
    kitchenFloor.position.set(-(halfW + splitX) / 2, 0.09, -halfD / 2);
    kitchenFloor.receiveShadow = true;
    stageGroup.add(kitchenFloor);

    // En-suite Bathroom Slate Zones (Master Bath in North-West of Master, Bed 2 & 3 Baths in South Inner Corners!)
    const bathFloorMat = new THREE.MeshStandardMaterial({ color: 0x5c646e, roughness: 0.28 });
    const bathZones = [
      { x: splitX + 1.12, z: -halfD + 1.08, w: 2.25, d: 2.15 }, // Master Bath
      { x: splitX + 1.08, z: halfD - 1.12, w: 2.15, d: 2.25 },  // Bed 2 Bath (South-West corner of Bed 2)
      { x: -splitX - 1.12, z: halfD - 1.08, w: 2.25, d: 2.15 }, // Bed 3 Bath (South-East corner of Bed 3)
    ];
    bathZones.forEach((bz) => {
      const bf = new THREE.Mesh(new THREE.BoxGeometry(bz.w, 0.02, bz.d), bathFloorMat);
      bf.position.set(bz.x, 0.09, bz.z);
      bf.receiveShadow = true;
      stageGroup.add(bf);
    });

    // Timber Balcony Deck
    const balcWidth = splitX * 2;
    const balconySlab = new THREE.Mesh(new RoundedBoxGeometry(balcWidth, 0.28, balconyD, 2, 0.04), deckWoodMat);
    balconySlab.position.set(0, -0.05, halfD + balconyD / 2);
    balconySlab.receiveShadow = true;
    balconySlab.castShadow = true;
    stageGroup.add(balconySlab);

    // Balcony Glass Railings
    const railH = 1.06;
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(balcWidth, railH, 0.05), glassMat);
    frontRail.position.set(0, railH / 2 + 0.08, halfD + balconyD - 0.05);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, railH, balconyD), glassMat);
    leftRail.position.set(-balcWidth / 2 + 0.03, railH / 2 + 0.08, halfD + balconyD / 2);
    const rightRail = leftRail.clone();
    rightRail.position.x = balcWidth / 2 - 0.03;
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(balcWidth + 0.08, 0.055, 0.09), frameMat);
    topCap.position.set(0, railH + 0.1, halfD + balconyD - 0.05);
    stageGroup.add(frontRail, leftRail, rightRail, topCap);

    // Architectural Walls + Skirting
    const wallH = isCutaway ? 2.1 : 3.1;
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.5 });

    const addWall = (w, d, x, z, customH = wallH) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, customH, d), currentWallMat);
      m.position.set(x, customH / 2 + 0.08, z);
      m.castShadow = true;
      m.receiveShadow = true;
      stageGroup.add(m);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.11, d + 0.02), skirtMat);
      skirt.position.set(x, 0.135, z);
      stageGroup.add(skirt);
    };

    // Outer Perimeter Walls (North Back Wall split cleanly for Main Entrance Door!)
    const foyerX = is4BHK ? -2.45 : -1.85;
    const doorHalfW = 0.6;
    const leftBackLen = foyerX - doorHalfW - (-halfW - 0.12);
    const rightBackLen = halfW + 0.12 - (foyerX + doorHalfW);
    addWall(leftBackLen, 0.22, -halfW - 0.12 + leftBackLen / 2, -halfD);
    addWall(rightBackLen, 0.22, foyerX + doorHalfW + rightBackLen / 2, -halfD);
    if (!isCutaway) {
      // Overhead wall lintel above the 2.15m doorway in Full-Walls mode
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2, wallH - 2.15, 0.22), currentWallMat);
      lintel.position.set(foyerX, 2.15 + (wallH - 2.15) / 2 + 0.08, -halfD);
      stageGroup.add(lintel);
    }

    // Grand Main Entrance Door & Threshold
    const mainDoor = createMainEntranceDoor(frameMat);
    mainDoor.position.set(foyerX, 0.08, -halfD);
    stageGroup.add(mainDoor);

    // East & West Exterior Walls with Framed Side Windows (real outside views from Master, Bed 2, Bed 3 & Kitchen!)
    const addSideWallWithWindows = (xPos, segments) => {
      segments.forEach(([zStart, zEnd, sillH]) => {
        const len = zEnd - zStart;
        const zMid = (zStart + zEnd) / 2;
        if (sillH === null) {
          addWall(0.22, len, xPos, zMid);
        } else {
          addWall(0.22, len, xPos, zMid, sillH);
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, wallH - sillH, len), glassMat);
          win.position.set(xPos, sillH + (wallH - sillH) / 2 + 0.08, zMid);
          stageGroup.add(win);
          const mull = new THREE.Mesh(new THREE.BoxGeometry(0.12, wallH - sillH, 0.06), frameMat);
          mull.position.set(xPos, sillH + (wallH - sillH) / 2 + 0.08, zMid);
          stageGroup.add(mull);
        }
      });
    };

    // West Exterior Wall (-halfW): Kitchen solid + Kitchen window + Bed 3 window + Bed 3 headboard solid + Bed 3 corner window
    addSideWallWithWindows(-halfW, [
      [-halfD - 0.12, -1.25, null],
      [-1.25, -0.1, 0.96],
      [-0.1, 0.55, null],
      [0.55, 1.75, 0.72],
      [1.75, 4.1, null],
      [4.1, 5.05, 0.72],
      [5.05, halfD + 0.12, null],
    ]);

    // East Exterior Wall (+halfW): Master corner window + Master headboard solid + Bed 2 study window + Bed 2 headboard solid + Bed 2 corner window
    addSideWallWithWindows(halfW, [
      [-halfD - 0.12, -4.9, null],
      [-4.9, -3.75, 0.72],
      [-3.75, 0.55, null],
      [0.55, 1.75, 0.72],
      [1.75, 4.1, null],
      [4.1, 5.05, 0.72],
      [5.05, halfD + 0.12, null],
    ]);

    // Front South Panoramic Glass Doors + Curtains
    const sliderGlass = new THREE.Mesh(new THREE.BoxGeometry(balcWidth, wallH - 0.08, 0.06), glassMat);
    sliderGlass.position.set(0, (wallH - 0.08) / 2 + 0.08, halfD);
    stageGroup.add(sliderGlass);
    for (let sx = -balcWidth / 2; sx <= balcWidth / 2 + 0.01; sx += balcWidth / 4) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.075, wallH, 0.13), frameMat);
      mullion.position.set(sx, wallH / 2 + 0.08, halfD);
      stageGroup.add(mullion);
    }

    const drapeMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      color: 0xf4efe6,
      roughness: 0.92,
      transparent: true,
      opacity: 0.86,
    });
    [-balcWidth / 2 + 0.45, balcWidth / 2 - 0.45].forEach((dx) => {
      for (let fold = 0; fold < 4; fold++) {
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, wallH - 0.08, 10), drapeMat);
        drape.position.set(dx + (fold - 1.5) * 0.14, (wallH - 0.08) / 2 + 0.08, halfD - 0.2);
        drape.castShadow = true;
        stageGroup.add(drape);
      }
    });

    // Wing Front Walls (Bed 2 & Bed 3 South Exterior: solid behind corner baths + frosted high window, clear bedroom window on outer bay!)
    const wingW = halfW - splitX;
    // Solid outer corners
    addWall(0.65, 0.22, halfW - 0.325, halfD);
    addWall(0.65, 0.22, -halfW + 0.325, halfD);
    // Solid bathroom exterior walls along South edge (x = ±splitX .. ±(splitX + 2.25)) with high frosted ventilator window
    addWall(2.25, 0.22, splitX + 1.125, halfD, wallH * 0.78);
    addWall(2.25, 0.22, -splitX - 1.125, halfD, wallH * 0.78);
    // Bedroom windows on outer half of Bed 2 & Bed 3
    const bedWinW = wingW - 2.9;
    [-halfW + 0.65 + bedWinW / 2, halfW - 0.65 - bedWinW / 2].forEach((wx) => {
      addWall(bedWinW, 0.22, wx, halfD, 0.72);
      const win = new THREE.Mesh(new THREE.BoxGeometry(bedWinW, wallH - 0.72, 0.06), glassMat);
      win.position.set(wx, 0.72 + (wallH - 0.72) / 2 + 0.08, halfD);
      stageGroup.add(win);
    });

    // Interior Wing Partitions (with clear bedroom entrance doorways at z = ±0.7!)
    addWall(0.16, halfD - 1.35, splitX, -halfD + (halfD - 1.35) / 2);
    addWall(0.16, halfD - 1.35, splitX, halfD - (halfD - 1.35) / 2);
    addWall(halfW - splitX, 0.16, (splitX + halfW) / 2, 0);

    addWall(0.16, halfD - 1.35, -splitX, halfD - (halfD - 1.35) / 2);
    addWall(1.6, 0.16, -halfW + 0.8, 0);
    addWall(halfW - splitX - 1.6, 0.16, -splitX - (halfW - splitX - 1.6) / 2, 0);

    // ENCLOSED BATHROOM WALLS (zero doorway overlap!)
    // 1. Master Bath (Back-Right North-West corner): doorway at z = -halfD + 2.15 (x = splitX+1.3 .. splitX+2.25)
    addWall(1.3, 0.14, splitX + 0.65, -halfD + 2.15, wallH * 0.94);
    addWall(0.14, 2.15, splitX + 2.25, -halfD + 1.075, wallH * 0.94);

    // 2. Bed 2 Bath (Front-Right South-West corner): doorway at x = splitX + 2.15 (z = halfD-2.25 .. halfD-1.35)
    addWall(2.15, 0.14, splitX + 1.075, halfD - 2.25, wallH * 0.94);
    addWall(0.14, 1.35, splitX + 2.15, halfD - 0.675, wallH * 0.94);

    // 3. Bed 3 Bath (Front-Left South-East corner): doorway at z = halfD - 2.15 (x = -splitX-2.25 .. -splitX-1.3)
    addWall(1.3, 0.14, -splitX - 0.65, halfD - 2.15, wallH * 0.94);
    addWall(0.14, 2.15, -splitX - 2.25, halfD - 1.075, wallH * 0.94);

    // 4BHK Bedroom 4 / Study Suite in North-Center-Right Wing
    if (is4BHK) {
      addWall(0.16, halfD - 2.4, 0.45, -halfD + (halfD - 2.4) / 2);
      addWall(splitX - 1.7, 0.16, 0.45 + (splitX - 1.7) / 2, -1.35);
    }

    // Wooden Doors & Frames
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.45 });
    [
      [splitX, -0.85, -0.55],
      [splitX, 1.1, 0.55],
      [-splitX, 1.1, -0.55],
    ].forEach(([dx, dz, rot]) => {
      const ajar = new THREE.Mesh(new THREE.BoxGeometry(0.05, wallH - 0.18, 0.85), doorMat);
      ajar.position.set(dx + (dx > 0 ? 0.38 : -0.38), (wallH - 0.18) / 2 + 0.08, dz);
      ajar.rotation.y = rot;
      ajar.castShadow = true;
      stageGroup.add(ajar);
    });

    // Frameless Glass Shower Partitions are now built directly inside createBathroomSuite!

    // Populate All Furniture & Bathroom/Cupboard Fixtures
    furnitureGroup = new THREE.Group();
    stageGroup.add(furnitureGroup);
    populateFurniture(furnitureGroup, { halfW, halfD, splitX, balconyD, is4BHK });
    furnitureGroup.visible = isFurnished;

    // Warm Ceiling Lights
    const lightCoords = [
      [0, 2.85, 0.4],
      [-(halfW + splitX) / 2, 2.75, -halfD * 0.48],
      [(splitX + halfW) / 2, 2.75, -halfD * 0.48],
      [(splitX + halfW) / 2, 2.75, halfD * 0.48],
      [-(splitX + halfW) / 2, 2.75, halfD * 0.48],
    ];
    lightCoords.forEach(([lx, ly, lz]) => {
      const pt = new THREE.PointLight(0xffdfb0, lightingMode === 'night' ? 2.8 : 0.45, 14, 1.6);
      pt.position.set(lx, ly, lz);
      stageGroup.add(pt);
      interiorLights.push(pt);
    });

    currentAnchorPositions = [
      { id: 'foyer', name: 'Main Entrance', dims: "6' × 5' Foyer", pos: new THREE.Vector3(is4BHK ? -2.45 : -1.85, 1.65, -halfD + 0.25) },
      { id: 'living', name: 'Living & Dining', dims: is4BHK ? "26' × 15.5'" : "22' × 14'", pos: new THREE.Vector3(-0.1, 1.6, 0.6) },
      { id: 'kitchen', name: 'Island Kitchen', dims: is4BHK ? "14' × 10'" : "12' × 9.5'", pos: new THREE.Vector3(-(halfW + splitX) / 2, 1.6, -halfD * 0.52) },
      { id: 'master', name: 'Master Suite (B1)', dims: is4BHK ? "17' × 13'" : "15' × 12'", pos: new THREE.Vector3((splitX + halfW) / 2, 1.6, -halfD * 0.52) },
      { id: 'bed2', name: 'Guest Suite (B2)', dims: is4BHK ? "13.5' × 11.5'" : "12.5' × 11'", pos: new THREE.Vector3((splitX + halfW) / 2, 1.6, halfD * 0.52) },
      { id: 'bed3', name: 'Kids / Guest (B3)', dims: is4BHK ? "12.5' × 10.5'" : "11.5' × 10'", pos: new THREE.Vector3(-(splitX + halfW) / 2, 1.6, halfD * 0.52) },
      { id: 'balcony', name: 'Sky Deck Balcony', dims: is4BHK ? "24' × 6.5'" : "16' × 5.5'", pos: new THREE.Vector3(0, 1.3, halfD + balconyD * 0.5) },
    ];
    if (is4BHK) {
      currentAnchorPositions.push({
        id: 'bed4',
        name: 'Study / Bed 4 (B4)',
        dims: "12' × 10'",
        pos: new THREE.Vector3(1.8, 1.6, -halfD * 0.62),
      });
    }
  }

  function populateFurniture(fg, { halfW, halfD, splitX, balconyD, is4BHK }) {
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.48 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb08962, roughness: 0.52 });
    const quartzMat = new THREE.MeshPhysicalMaterial({ color: 0xf7f4ed, roughness: 0.16, clearcoat: 0.75 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, metalness: 0.75, roughness: 0.28 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a853, metalness: 0.85, roughness: 0.22 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.14 });
    const smokedGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4450,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1.0,
    });
    const mirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6eff7,
      metalness: 0.95,
      roughness: 0.04,
      clearcoat: 1.0,
    });
    const ceramicMat = new THREE.MeshPhysicalMaterial({ color: 0xf9fafb, roughness: 0.14, clearcoat: 0.85 });
    const rugMat = new THREE.MeshStandardMaterial({ map: rugTex.map, bumpMap: rugTex.bumpMap, bumpScale: 0.03, roughness: 0.96 });
    const bedLinenMat = new THREE.MeshStandardMaterial({ map: fabricTex.map, color: 0xf7f4ed, roughness: 0.86 });
    const blanketMat = new THREE.MeshStandardMaterial({ map: fabricTex.map, color: 0x8f6f47, roughness: 0.88 });
    const slateBlanketMat = new THREE.MeshStandardMaterial({ map: fabricTex.map, color: 0x3b4d5e, roughness: 0.88 });

    // === 1. LIVING & DINING PAVILION (Zero TV/Dining Overlap!) ===
    const liveCenterX = is4BHK ? -0.55 : 0.35;
    const diningCenterX = is4BHK ? -1.95 : -1.5;

    const rug = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.035, 2.5, 2, 0.015), rugMat);
    rug.position.set(liveCenterX, 0.095, 1.55);
    rug.receiveShadow = true;
    fg.add(rug);

    // Media Feature Wall on North Wall (aligned directly in front of the Sofa!)
    const mediaZ = -halfD + 0.16;
    const mediaX = is4BHK ? -0.65 : liveCenterX;
    const mediaW = is4BHK ? 2.1 : 2.4;
    const mediaWall = new THREE.Mesh(new THREE.BoxGeometry(mediaW, 1.82, 0.06), walnutMat);
    mediaWall.position.set(mediaX, 1.02, mediaZ);
    const tvScreen = new THREE.Mesh(
      new RoundedBoxGeometry(is4BHK ? 1.65 : 1.85, 1.05, 0.05, 2, 0.015),
      new THREE.MeshPhysicalMaterial({ color: 0x0e131a, roughness: 0.08, metalness: 0.35, clearcoat: 1.0 })
    );
    tvScreen.position.set(mediaX, 1.26, mediaZ + 0.06);
    const coveStrip = new THREE.Mesh(
      new THREE.BoxGeometry(mediaW + 0.06, 0.04, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xffdfa8, emissive: 0xffb85c, emissiveIntensity: 0.45 })
    );
    coveStrip.position.set(mediaX, 1.92, mediaZ);
    fg.add(mediaWall, tvScreen, coveStrip);

    // Place Real Sculpted Poly Haven Furniture
    furnitureFactoriesPromise.then(
      ([makeSofa, makeArmChair, makeCoffee, makeDiningTable, makeDiningChair, makeCabinet, makePlant1, makePlant2, makeOutdoor]) => {
        if (!furnitureGroup || furnitureGroup !== fg) return;

        if (makeSofa) {
          const sofa = makeSofa();
          sofa.position.set(liveCenterX, 0.08, 2.4);
          sofa.rotation.y = Math.PI;
          fg.add(sofa);
          addContactShadow(fg, 2.4, 1.2, liveCenterX, 0.115, 2.4, 0.42);
        }
        if (makeArmChair) {
          const chair = makeArmChair();
          chair.position.set(liveCenterX + 1.45, 0.08, 1.25);
          chair.rotation.y = -0.85;
          fg.add(chair);
        }
        if (makeCoffee) {
          const coffee = makeCoffee();
          coffee.position.set(liveCenterX, 0.08, 1.25);
          fg.add(coffee);
          addContactShadow(fg, 1.35, 0.85, liveCenterX, 0.115, 1.25, 0.35);
        }
        if (makeCabinet) {
          const consoleCab = makeCabinet();
          consoleCab.position.set(mediaX, 0.08, mediaZ + 0.4);
          fg.add(consoleCab);
        }
        if (makeDiningTable) {
          const dZ = -1.35;
          const dTable = makeDiningTable();
          dTable.position.set(diningCenterX, 0.08, dZ);
          fg.add(dTable);
          addContactShadow(fg, 2.1, 1.35, diningCenterX, 0.095, dZ, 0.38);

          if (makeDiningChair) {
            [
              [-0.42, -0.66, 0],
              [0.42, -0.66, 0],
              [-0.42, 0.66, Math.PI],
              [0.42, 0.66, Math.PI],
            ].forEach(([cx, cz, ry]) => {
              const dc = makeDiningChair();
              dc.position.set(diningCenterX + cx, 0.08, dZ + cz);
              dc.rotation.y = ry;
              fg.add(dc);
            });
          }
        }
        if (makePlant1) {
          const p1 = makePlant1();
          p1.position.set(splitX - 0.6, 0.08, halfD - 0.6);
          fg.add(p1);
        }
        if (makePlant2) {
          const p2 = makePlant2();
          p2.position.set(-splitX + 0.6, 0.08, halfD - 0.6);
          fg.add(p2);
        }
        if (makeOutdoor) {
          const outSet = makeOutdoor();
          outSet.position.set(0, 0.09, halfD + balconyD * 0.52);
          fg.add(outSet);
        }
      }
    );

    // === 2. DESIGNER MODULAR ISLAND KITCHEN (Back-Left Wing, zero overlap!) ===
    buildDesignerKitchen(fg, {
      halfW,
      halfD,
      splitX,
      oakMat,
      walnutMat,
      quartzMat,
      darkMetalMat,
      brassMat,
      chromeMat,
      smokedGlassMat,
      marbleTex: pbrFloorSets.marble?.map || fallbackMarble.map,
      boucleMat: bedLinenMat,
      addContactShadow,
    });

    // === 3. BEDROOM 1: PRIMARY MASTER SUITE (Back-Right) ===
    const masterCenterZ = -halfD * 0.44;
    const bed1 = createPlushBed(bedLinenMat, blanketMat, walnutMat, slateBlanketMat, 1.9, 2.08);
    bed1.position.set(halfW - 1.2, 0.08, masterCenterZ);
    bed1.rotation.y = -Math.PI / 2;
    fg.add(bed1);
    addContactShadow(fg, 2.4, 2.2, halfW - 1.2, 0.095, masterCenterZ, 0.42);

    const masterArt = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.9),
      new THREE.MeshStandardMaterial({ map: art1Tex, roughness: 0.65 })
    );
    masterArt.rotation.y = -Math.PI / 2;
    masterArt.position.set(halfW - 0.13, 1.48, masterCenterZ);
    fg.add(masterArt);

    [-1.25, 1.25].forEach((nz) => {
      const stand = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.46, 0.44, 2, 0.03), walnutMat);
      stand.position.set(halfW - 0.44, 0.31, masterCenterZ + nz);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.17, 0.22, 14),
        new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb347, emissiveIntensity: 0.45 })
      );
      shade.position.set(halfW - 0.44, 0.66, masterCenterZ + nz);
      fg.add(stand, shade);
    });

    // Proper Designer 3-Door Wardrobe with Smoked Glass Center & Brass Handles (flush against partition z = -0.38!)
    const ward1 = createLuxuryWardrobe(2.15, 1.92, 0.58, oakMat, smokedGlassMat, brassMat, darkMetalMat);
    ward1.position.set(splitX + 1.65, 0.08, -0.39);
    ward1.rotation.y = Math.PI;
    fg.add(ward1);

    // === 4. BEDROOM 2: GUEST / JUNIOR SUITE (Front-Right) ===
    const bed2Z = halfD * 0.56;
    const bed2 = createPlushBed(bedLinenMat, slateBlanketMat, oakMat, blanketMat, 1.6, 2.02);
    bed2.position.set(halfW - 1.18, 0.08, bed2Z);
    bed2.rotation.y = -Math.PI / 2;
    fg.add(bed2);
    addContactShadow(fg, 2.2, 2.0, halfW - 1.18, 0.095, bed2Z, 0.4);

    // Bed 2 Nightstand + Lamp + Designer Wardrobe (flush against z = 0.39 inner partition!)
    const stand2 = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.45, 0.42, 2, 0.03), oakMat);
    stand2.position.set(halfW - 0.42, 0.3, bed2Z - 1.05);
    const lamp2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb347, emissiveIntensity: 0.45 })
    );
    lamp2.position.set(halfW - 0.42, 0.63, bed2Z - 1.05);
    fg.add(stand2, lamp2);

    const ward2 = createLuxuryWardrobe(1.85, 1.92, 0.56, walnutMat, smokedGlassMat, brassMat, darkMetalMat);
    ward2.position.set(halfW - 1.25, 0.08, 0.38);
    fg.add(ward2);

    // === 5. BEDROOM 3: KIDS / GUEST SUITE (Front-Left West Wing) ===
    const bed3Z = halfD * 0.56;
    const bed3 = createPlushBed(bedLinenMat, blanketMat, oakMat, slateBlanketMat, 1.48, 1.98);
    bed3.position.set(-halfW + 1.15, 0.08, bed3Z);
    bed3.rotation.y = Math.PI / 2;
    fg.add(bed3);
    addContactShadow(fg, 2.2, 1.9, -halfW + 1.15, 0.095, bed3Z, 0.4);

    // Bed 3 Designer Wardrobe (flush against z = 0.38 inner partition!) + Proper Study Desk & Chair
    const ward3 = createLuxuryWardrobe(1.8, 1.92, 0.56, oakMat, smokedGlassMat, brassMat, darkMetalMat);
    ward3.position.set(-halfW + 1.22, 0.08, 0.38);
    fg.add(ward3);

    const desk3 = createStudyDesk(1.25, 0.56, oakMat, darkMetalMat, chromeMat);
    desk3.position.set(-splitX - 1.3, 0.08, 0.42);
    fg.add(desk3);

    // === 6. PROPER ENCLOSED BATHROOMS (Vanity + Mirror on SOLID wall + Sculpted Toilet + Enclosed Glass Shower!) ===
    const bathGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xb7dcf0,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.3,
    });

    // Master Bath (Back-Right North-West corner)
    const masterBath = createBathroomSuite(quartzMat, walnutMat, ceramicMat, mirrorMat, chromeMat, darkMetalMat, bathGlassMat);
    masterBath.position.set(splitX + 0.08, 0.08, -halfD + 0.11);
    fg.add(masterBath);

    // Bed 2 Bath (Front-Right South-West corner — rotated +90 deg so solid back sits on splitX & side on South wall)
    const bath2 = createBathroomSuite(quartzMat, oakMat, ceramicMat, mirrorMat, chromeMat, darkMetalMat, bathGlassMat);
    bath2.position.set(splitX + 0.08, 0.08, halfD - 0.11);
    bath2.rotation.y = Math.PI / 2;
    fg.add(bath2);

    // Bed 3 Bath (Front-Left South-East corner — rotated 180 deg so solid back sits on South wall & side on -splitX)
    const bath3 = createBathroomSuite(quartzMat, walnutMat, ceramicMat, mirrorMat, chromeMat, darkMetalMat, bathGlassMat);
    bath3.position.set(-splitX - 0.08, 0.08, halfD - 0.11);
    bath3.rotation.y = Math.PI;
    fg.add(bath3);

    // === 7. BEDROOM 4: EXECUTIVE STUDY / BEDROOM 4 (4BHK Only!) ===
    if (is4BHK) {
      const b4X = (0.45 + splitX) / 2;
      const bed4 = createPlushBed(bedLinenMat, slateBlanketMat, walnutMat, blanketMat, 1.25, 1.95);
      bed4.position.set(b4X + 0.45, 0.08, -halfD + 1.15);
      fg.add(bed4);

      const desk4 = createStudyDesk(1.2, 0.54, walnutMat, darkMetalMat, brassMat);
      desk4.position.set(b4X - 0.3, 0.08, -1.75);
      desk4.rotation.y = Math.PI;
      fg.add(desk4);
    }

    // Living Corridor Framed Artwork
    const artFrame1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 1.45), darkMetalMat);
    artFrame1.position.set(-splitX + 0.12, 1.32, 2.2);
    const artCanvas1 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 1.0),
      new THREE.MeshStandardMaterial({ map: art0Tex, roughness: 0.65 })
    );
    artCanvas1.rotation.y = Math.PI / 2;
    artCanvas1.position.set(-splitX + 0.16, 1.32, 2.2);
    fg.add(artFrame1, artCanvas1);
  }

  function setFloorMaterial(floorId) {
    applyFloorMaterial(floorId);
  }

  function setWallPalette(wallId) {
    currentWallId = wallId;
    const spec = WALL_PALETTES.find((w) => w.id === wallId);
    if (spec && currentWallMat) {
      currentWallMat.color.setHex(spec.color);
    }
  }

  function setFurnished(val) {
    isFurnished = val;
    if (furnitureGroup) furnitureGroup.visible = val;
  }

  function setCutaway(val) {
    isCutaway = val;
    build(currentLayout);
  }

  function setLightingMode(mode) {
    lightingMode = mode;
    const intensity = mode === 'night' ? 2.8 : mode === 'sunset' ? 1.4 : 0.45;
    interiorLights.forEach((l) => {
      l.intensity = intensity;
    });
  }

  function getRoomAnchors() {
    return currentAnchorPositions;
  }

  build('3BHK');

  return {
    group: root,
    build,
    setFloorMaterial,
    setWallPalette,
    setFurnished,
    setCutaway,
    setLightingMode,
    getRoomAnchors,
  };
}

/**
 * Multi-door architectural wardrobe with recessed plinth, 3 door leaves,
 * smoked-glass center panel, and brushed brass handles.
 */
function createLuxuryWardrobe(w, h, d, woodMat, glassMat, brassMat, darkMat) {
  const g = new THREE.Group();
  const carcass = new THREE.Mesh(new RoundedBoxGeometry(w, h - 0.08, d - 0.04, 2, 0.02), woodMat);
  carcass.position.y = (h - 0.08) / 2 + 0.08;
  carcass.castShadow = true;
  carcass.receiveShadow = true;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.08, d - 0.08), darkMat);
  plinth.position.y = 0.04;
  g.add(carcass, plinth);

  const doorW = (w - 0.08) / 3;
  for (let i = 0; i < 3; i++) {
    const dx = -w / 2 + 0.04 + doorW / 2 + i * doorW;
    const mat = i === 1 ? glassMat : woodMat;
    const door = new THREE.Mesh(new RoundedBoxGeometry(doorW - 0.02, h - 0.14, 0.035, 2, 0.01), mat);
    door.position.set(dx, (h - 0.14) / 2 + 0.09, d / 2 - 0.01);
    door.castShadow = true;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8), brassMat);
    handle.position.set(dx + (i === 0 ? doorW * 0.34 : -doorW * 0.34), h * 0.52, d / 2 + 0.015);
    g.add(door, handle);
  }
  return g;
}

/**
 * Complete designer bathroom suite placed inside a 2.25m x 2.05m corner alcove:
 * - Walk-in glass shower stall in back-left corner (local x: 0.05..0.95, z: 0.05..0.98)
 * - Floating vanity + basin + LED-backlit mirror on solid back wall (local x: 1.56, z: 0.06..0.3)
 * - Sculpted ceramic WC toilet on solid side wall (local x: 0.34, z: 1.50) facing +X
 * - Open doorway clearance at local x: 1.25..2.20, z: 2.05
 */
function createBathroomSuite(quartzMat, woodMat, ceramicMat, mirrorMat, chromeMat, darkMat, glassMat) {
  const g = new THREE.Group();

  // 1. Walk-in Rain Shower Stall (back-left corner with frameless glass screen at x = 0.98)
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.88, 0.96), glassMat);
  showerGlass.position.set(0.98, 0.94, 0.48);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.15, 10), chromeMat);
  riser.position.set(0.5, 1.35, 0.06);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 10), chromeMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0.5, 1.9, 0.25);
  const rainHead = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.025, 0.24, 2, 0.01), chromeMat);
  rainHead.position.set(0.5, 1.88, 0.42);
  const mixer = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.14, 0.06, 2, 0.01), chromeMat);
  mixer.position.set(0.5, 1.0, 0.06);
  g.add(showerGlass, riser, arm, rainHead, mixer);

  // 2. Floating Vanity + Vessel Basin + Chrome Faucet + Backlit Mirror (on solid z = 0 wall, right of shower)
  const vanity = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.44, 0.46, 2, 0.02), woodMat);
  vanity.position.set(1.56, 0.56, 0.26);
  vanity.castShadow = true;
  const vTop = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.05, 0.48, 2, 0.015), quartzMat);
  vTop.position.set(1.56, 0.8, 0.26);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.12, 18), ceramicMat);
  basin.position.set(1.56, 0.88, 0.26);
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.22, 10), chromeMat);
  tap.position.set(1.56, 0.94, 0.12);

  const mirrorGlow = new THREE.Mesh(
    new RoundedBoxGeometry(0.82, 0.88, 0.02, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xffefc9, emissive: 0xffd08a, emissiveIntensity: 0.55 })
  );
  mirrorGlow.position.set(1.56, 1.44, 0.02);
  const mirrorFrame = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.82, 0.03, 2, 0.01), darkMat);
  mirrorFrame.position.set(1.56, 1.44, 0.035);
  const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.76), mirrorMat);
  mirrorGlass.position.set(1.56, 1.44, 0.055);
  g.add(vanity, vTop, basin, tap, mirrorGlow, mirrorFrame, mirrorGlass);

  // 3. Proper Sculpted Ceramic Toilet (WC) mounted against the solid x = 0 side wall, facing +X
  const wcGroup = new THREE.Group();
  wcGroup.position.set(0.06, 0, 1.5);
  wcGroup.rotation.y = Math.PI / 2;
  const wcPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 16), ceramicMat);
  wcPedestal.position.set(0, 0.18, 0.32);
  const wcBowl = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.14, 0.48, 4, 0.06), ceramicMat);
  wcBowl.position.set(0, 0.36, 0.34);
  wcBowl.castShadow = true;
  const wcLid = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.04, 0.42, 3, 0.02), ceramicMat);
  wcLid.position.set(0, 0.44, 0.36);
  const wcTank = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.44, 0.18, 2, 0.03), ceramicMat);
  wcTank.position.set(0, 0.58, 0.1);
  const flushPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.02), chromeMat);
  flushPlate.position.set(0, 0.72, 0.195);
  wcGroup.add(wcPedestal, wcBowl, wcLid, wcTank, flushPlate);
  g.add(wcGroup);

  return g;
}

/**
 * Architectural study desk with slim steel legs, side drawer pedestal,
 * monitor, and upholstered task chair.
 */
function createStudyDesk(w, d, woodMat, metalMat, accentMat) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.045, d, 2, 0.015), woodMat);
  top.position.y = 0.74;
  top.castShadow = true;

  const drawerBox = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.56, d - 0.06, 2, 0.02), woodMat);
  drawerBox.position.set(w / 2 - 0.22, 0.42, 0);
  drawerBox.castShadow = true;

  [
    [-w / 2 + 0.06, -d / 2 + 0.06],
    [-w / 2 + 0.06, d / 2 - 0.06],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.72, 8), metalMat);
    leg.position.set(lx, 0.36, lz);
    g.add(leg);
  });

  const monitor = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.36, 0.025, 2, 0.01), metalMat);
  monitor.position.set(-0.1, 1.02, -d / 2 + 0.12);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.16, 8), metalMat);
  stand.position.set(-0.1, 0.82, -d / 2 + 0.12);

  // Task Chair
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.07, 0.44, 3, 0.02), accentMat);
  seat.position.set(-0.1, 0.44, d / 2 + 0.28);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.42, 0.06, 3, 0.02), accentMat);
  back.position.set(-0.1, 0.68, d / 2 + 0.48);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 8), metalMat);
  stem.position.set(-0.1, 0.22, d / 2 + 0.28);

  g.add(top, drawerBox, monitor, stand, seat, back, stem);
  return g;
}

function createPlushBed(linenMat, blanketMat, frameMat, accentMat, w, l) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(w, 0.34, l, 3, 0.04), frameMat);
  base.position.y = 0.17;
  base.castShadow = true;

  const mattress = new THREE.Mesh(new RoundedBoxGeometry(w - 0.08, 0.25, l - 0.08, 4, 0.06), linenMat);
  mattress.position.y = 0.44;
  mattress.castShadow = true;

  const blanket = new THREE.Mesh(new RoundedBoxGeometry(w - 0.04, 0.1, l * 0.56, 4, 0.04), blanketMat);
  blanket.position.set(0, 0.55, l * 0.18);
  blanket.castShadow = true;

  const headboard = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, 1.08, 0.15, 3, 0.04), accentMat);
  headboard.position.set(0, 0.55, -l / 2 + 0.05);
  headboard.castShadow = true;

  const pillow1 = new THREE.Mesh(new RoundedBoxGeometry(w * 0.38, 0.16, 0.42, 4, 0.06), linenMat);
  pillow1.position.set(-w * 0.24, 0.62, -l / 2 + 0.34);
  pillow1.rotation.x = 0.18;
  const pillow2 = pillow1.clone();
  pillow2.position.x = w * 0.24;

  g.add(base, mattress, blanket, headboard, pillow1, pillow2);
  return g;
}

/**
 * Grand luxury main entrance door with teak frame, slightly open slatted door leaf,
 * long brushed-brass pull handle, smart digital lock, and granite welcome threshold.
 */
function createMainEntranceDoor(frameMat) {
  const g = new THREE.Group();
  const teakMat = new THREE.MeshStandardMaterial({ color: 0x623d23, roughness: 0.44 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a853, metalness: 0.88, roughness: 0.22 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.35 });

  // Granite Entrance Threshold & Welcome Mat outside door
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.03, 0.45), graniteMat);
  threshold.position.set(0, 0.015, -0.08);
  const mat = new THREE.Mesh(
    new RoundedBoxGeometry(0.95, 0.025, 0.52, 2, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x47413a, roughness: 0.95 })
  );
  mat.position.set(0, 0.015, -0.52);
  g.add(threshold, mat);

  // Solid Teak Door Frame (Left, Right, Top Architrave)
  [-0.6, 0.6].forEach((fx) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.08, 0.28), teakMat);
    jamb.position.set(fx, 1.04, 0);
    jamb.castShadow = true;
    g.add(jamb);
  });
  const header = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.3), teakMat);
  header.position.set(0, 2.06, 0);
  g.add(header);

  // Hinged Main Door Leaf swung inward (+38 deg) so entrance path is open and inviting
  const pivot = new THREE.Group();
  pivot.position.set(-0.54, 0, 0.06);
  pivot.rotation.y = -0.66;

  const doorLeaf = new THREE.Mesh(new RoundedBoxGeometry(1.08, 2.0, 0.075, 2, 0.015), teakMat);
  doorLeaf.position.set(0.54, 1.0, 0);
  doorLeaf.castShadow = true;

  // Vertical brass inlay & pull handles (both inside & outside)
  const brassInlay = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.85, 0.082), brassMat);
  brassInlay.position.set(0.86, 1.0, 0);
  const handleOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.65, 10), brassMat);
  handleOuter.position.set(0.96, 1.05, -0.065);
  const handleInner = handleOuter.clone();
  handleInner.position.z = 0.065;

  // Smart Digital Door Lock
  const smartLock = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.2, 0.095, 2, 0.01), frameMat);
  smartLock.position.set(0.96, 1.05, 0);

  pivot.add(doorLeaf, brassInlay, handleOuter, handleInner, smartLock);
  g.add(pivot);
  return g;
}

/**
 * Builds the elevated outside world visible from inside the apartment's balcony and windows:
 * society podium garden, turquoise swimming pool, clubhouse, neighboring towers, trees, and city skyline.
 */
function buildApartmentExteriorContext(root) {
  const ext = new THREE.Group();
  ext.name = 'ApartmentOutsideView';
  const groundY = -14.5; // 5th-6th floor view height above society podium

  // Surrounding urban ground & green park base
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    new THREE.MeshStandardMaterial({ color: 0x2c3b2f, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = groundY - 0.5;
  ext.add(ground);

  // Society Landscaped Podium Lawn directly below the South Balcony!
  const podium = new THREE.Mesh(
    new RoundedBoxGeometry(68, 1.2, 54, 2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xc9c1b2, roughness: 0.75 })
  );
  podium.position.set(0, groundY, 34);
  const centralLawn = new THREE.Mesh(
    new RoundedBoxGeometry(34, 0.2, 24, 2, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.9 })
  );
  centralLawn.position.set(6, groundY + 0.65, 34);
  ext.add(podium, centralLawn);

  // Turquoise Infinity Swimming Pool + Teak Deck visible right below the balcony
  const poolDeck = new THREE.Mesh(
    new RoundedBoxGeometry(16, 0.25, 14, 2, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x8f6644, roughness: 0.6 })
  );
  poolDeck.position.set(-16, groundY + 0.65, 28);
  const poolWater = new THREE.Mesh(
    new THREE.BoxGeometry(11, 0.28, 9),
    new THREE.MeshPhysicalMaterial({ color: 0x18a8cc, roughness: 0.08, clearcoat: 1.0 })
  );
  poolWater.position.set(-16, groundY + 0.72, 28);
  ext.add(poolDeck, poolWater);

  // Neighboring Society High-Rise Towers visible outside South/East/West windows
  const towerStone = new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.6 });
  const towerGlass = new THREE.MeshPhysicalMaterial({ color: 0x7ba4c4, roughness: 0.12, metalness: 0.25, clearcoat: 1 });
  [
    [-28, 32, 26],
    [28, 32, 28],
    [-34, -18, 24],
    [34, -18, 24],
  ].forEach(([tx, tz, th]) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(13, th, 12), towerGlass);
    body.position.set(tx, groundY + th / 2, tz);
    ext.add(body);
    for (let fy = 3; fy <= th; fy += 3.0) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.28, 13.2), towerStone);
      slab.position.set(tx, groundY + fy, tz);
      ext.add(slab);
    }
  });

  // Lush Podium Trees visible below
  const treeLeaf = new THREE.MeshStandardMaterial({ color: 0x35693c, roughness: 0.88 });
  const treeTrunk = new THREE.MeshStandardMaterial({ color: 0x543c29, roughness: 0.9 });
  [
    [-6, 22], [8, 22], [18, 26], [-8, 42], [14, 42], [-22, 16], [22, 16],
    [-16, -24], [16, -24], [0, -30],
  ].forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.4, 7), treeTrunk);
    trunk.position.set(tx, groundY + 1.8, tz);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 1), treeLeaf);
    crown.position.set(tx, groundY + 4.1, tz);
    ext.add(trunk, crown);
  });

  // 360° City Skyline & Rolling Green Horizon Hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x36593b, roughness: 0.95 });
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x6b7482, roughness: 0.7 });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const dist = 82 + (i % 3) * 18;
    const h = 14 + ((i * 5) % 22);
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(10 + (i % 3) * 3, h, 10), cityMat);
    bldg.position.set(Math.cos(a) * dist, groundY + h / 2, Math.sin(a) * dist);
    bldg.rotation.y = i * 0.4;
    ext.add(bldg);

    if (i % 2 === 0) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(28, 18, 9), hillMat);
      hill.position.set(Math.cos(a) * 145, groundY + 6, Math.sin(a) * 145);
      hill.scale.set(1.6, 0.75, 1.3);
      ext.add(hill);
    }
  }

  root.add(ext);
}

/**
 * High-detail modular island kitchen with toe-kick plinths, individual drawer/cabinet doors,
 * marble backsplash, built-in oven, 4-burner hob + T-chimney, recessed sink + gooseneck faucet,
 * French-door fridge, waterfall quartz island, and upholstered bar stools.
 */
function buildDesignerKitchen(
  fg,
  {
    halfW,
    halfD,
    splitX,
    oakMat,
    walnutMat,
    quartzMat,
    darkMetalMat,
    brassMat,
    chromeMat,
    smokedGlassMat,
    marbleTex,
    boucleMat,
    addContactShadow,
  }
) {
  const kGroup = new THREE.Group();
  const kitLeft = -halfW + 0.46;
  const kitBack = -halfD + 0.46;
  const fridgeX = -splitX - 0.58;
  const counterStartX = -halfW + 0.12;
  const counterEndX = fridgeX - 0.5; // Ends cleanly before fridge — zero collision!
  const counterW = counterEndX - counterStartX;
  const counterCenterX = (counterStartX + counterEndX) / 2;

  const marbleSplashMat = new THREE.MeshPhysicalMaterial({
    map: marbleTex,
    color: 0xfbf9f5,
    roughness: 0.18,
    clearcoat: 0.7,
  });
  const stainlessMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b535e,
    metalness: 0.82,
    roughness: 0.22,
    clearcoat: 0.5,
  });

  // 1. Back Counter Base + Toe-Kick Plinth + Marble Countertop + Marble Backsplash
  const plinthBack = new THREE.Mesh(new THREE.BoxGeometry(counterW - 0.04, 0.1, 0.62), darkMetalMat);
  plinthBack.position.set(counterCenterX, 0.13, kitBack - 0.03);
  const backCarcass = new THREE.Mesh(new RoundedBoxGeometry(counterW, 0.76, 0.68, 2, 0.015), oakMat);
  backCarcass.position.set(counterCenterX, 0.56, kitBack);
  backCarcass.castShadow = true;
  const backTop = new THREE.Mesh(new RoundedBoxGeometry(counterW + 0.03, 0.055, 0.74, 2, 0.015), marbleSplashMat);
  backTop.position.set(counterCenterX, 0.965, kitBack + 0.02);
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(counterW, 0.58, 0.03), marbleSplashMat);
  backsplash.position.set(counterCenterX, 1.28, -halfD + 0.13);
  kGroup.add(plinthBack, backCarcass, backTop, backsplash);

  // Individual Base Cabinet Doors / Drawers along Back Counter
  const numDoors = 4;
  const doorW = (counterW - 0.1) / numDoors;
  for (let i = 0; i < numDoors; i++) {
    const dx = counterStartX + 0.05 + doorW / 2 + i * doorW;
    if (i === 2) {
      // Built-in Oven under the Induction Hob!
      const ovenFace = new THREE.Mesh(new RoundedBoxGeometry(doorW - 0.04, 0.54, 0.04, 2, 0.01), darkMetalMat);
      ovenFace.position.set(dx, 0.56, kitBack + 0.34);
      const ovenGlass = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.16, 0.3, 0.02), smokedGlassMat);
      ovenGlass.position.set(dx, 0.53, kitBack + 0.36);
      const ovenHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, doorW - 0.14, 8), chromeMat);
      ovenHandle.rotation.z = Math.PI / 2;
      ovenHandle.position.set(dx, 0.74, kitBack + 0.38);
      kGroup.add(ovenFace, ovenGlass, ovenHandle);
    } else {
      // 2-tier drawers + brass pulls
      [0.36, 0.72].forEach((dy) => {
        const dr = new THREE.Mesh(new RoundedBoxGeometry(doorW - 0.03, 0.32, 0.03, 2, 0.008), oakMat);
        dr.position.set(dx, dy, kitBack + 0.34);
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.025), brassMat);
        pull.position.set(dx, dy + 0.08, kitBack + 0.365);
        kGroup.add(dr, pull);
      });
    }
  }

  // 2. Side Counter (along West wall) + Recessed Steel Sink + Curved Gooseneck Faucet
  const sideLen = 2.6;
  const sideZ = kitBack + 0.38 + sideLen / 2;
  const plinthSide = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, sideLen - 0.04), darkMetalMat);
  plinthSide.position.set(kitLeft - 0.03, 0.13, sideZ);
  const sideCarcass = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.76, sideLen, 2, 0.015), oakMat);
  sideCarcass.position.set(kitLeft, 0.56, sideZ);
  sideCarcass.castShadow = true;
  const sideTop = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.055, sideLen + 0.03, 2, 0.015), marbleSplashMat);
  sideTop.position.set(kitLeft + 0.02, 0.965, sideZ);
  kGroup.add(plinthSide, sideCarcass, sideTop);

  // Side Cabinet Doors
  for (let s = 0; s < 3; s++) {
    const sz = kitBack + 0.38 + (sideLen / 3) * (s + 0.5);
    const sDoor = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.7, sideLen / 3 - 0.04, 2, 0.008), oakMat);
    sDoor.position.set(kitLeft + 0.34, 0.56, sz);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.018), brassMat);
    pull.position.set(kitLeft + 0.365, 0.72, sz);
    kGroup.add(sDoor, pull);
  }

  // Recessed Stainless Sink & Gooseneck Arch Faucet
  const sinkZ = sideZ + 0.1;
  const sinkRim = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.02, 0.62, 2, 0.01), chromeMat);
  sinkRim.position.set(kitLeft + 0.02, 0.995, sinkZ);
  const sinkWell = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.54), darkMetalMat);
  sinkWell.position.set(kitLeft + 0.02, 0.998, sinkZ);
  const tapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.04, 12), chromeMat);
  tapBase.position.set(kitLeft - 0.24, 1.01, sinkZ);
  const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 10), chromeMat);
  tapStem.position.set(kitLeft - 0.24, 1.12, sinkZ);
  const tapArch = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.013, 10, 18, Math.PI), chromeMat);
  tapArch.position.set(kitLeft - 0.155, 1.23, sinkZ);
  kGroup.add(sinkRim, sinkWell, tapBase, tapStem, tapArch);

  // 3. Induction Hob (with 4 Ceramic Burners & Kettle) + Non-Overlapping T-Chimney + Smoked Upper Cabinets
  const hobX = counterStartX + 0.05 + doorW * 2.5;
  const hobGlass = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.028, 0.5, 2, 0.008), darkMetalMat);
  hobGlass.position.set(hobX, 1.0, kitBack + 0.02);
  kGroup.add(hobGlass);

  [
    [-0.22, -0.11],
    [0.22, -0.11],
    [-0.22, 0.11],
    [0.22, 0.11],
  ].forEach(([bx, bz]) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.085, 20),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hobX + bx, 1.018, kitBack + 0.02 + bz);
    kGroup.add(ring);
  });

  // Stainless Steel Saucepan on Front-Left Burner
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.12, 18), chromeMat);
  potBody.position.set(hobX - 0.22, 1.08, kitBack + 0.13);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.015, 18), darkMetalMat);
  potLid.position.set(hobX - 0.22, 1.145, kitBack + 0.13);
  kGroup.add(potBody, potLid);

  // T-Shaped Chimney Hood centered cleanly over the Hob
  const hoodCanopy = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.07, 0.52, 2, 0.015), stainlessMat);
  hoodCanopy.position.set(hobX, 1.62, kitBack - 0.05);
  const hoodStack = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.44, 0.28, 2, 0.015), stainlessMat);
  hoodStack.position.set(hobX, 1.86, kitBack - 0.16);
  const hoodLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.02, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffefd2, emissive: 0xffc773, emissiveIntensity: 0.7 })
  );
  hoodLed.position.set(hobX, 1.58, kitBack - 0.05);
  kGroup.add(hoodCanopy, hoodStack, hoodLed);

  // Upper Cabinets ONLY to the LEFT of the Chimney Hood (zero overlap!)
  const upEndX = hobX - 0.52;
  const upW = Math.max(0.9, upEndX - counterStartX);
  const upCenterX = counterStartX + upW / 2;
  const upCarcass = new THREE.Mesh(new RoundedBoxGeometry(upW, 0.6, 0.34, 2, 0.015), walnutMat);
  upCarcass.position.set(upCenterX, 1.72, -halfD + 0.29);
  upCarcass.castShadow = true;
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(upW - 0.08, 0.022, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffebd0, emissive: 0xffc773, emissiveIntensity: 0.65 })
  );
  ledStrip.position.set(upCenterX, 1.41, -halfD + 0.36);
  kGroup.add(upCarcass, ledStrip);

  const upDoors = 3;
  const upDoorW = (upW - 0.08) / upDoors;
  for (let i = 0; i < upDoors; i++) {
    const ux = counterStartX + 0.04 + upDoorW / 2 + i * upDoorW;
    const mat = i === 1 ? smokedGlassMat : walnutMat;
    const uDoor = new THREE.Mesh(new RoundedBoxGeometry(upDoorW - 0.025, 0.56, 0.03, 2, 0.008), mat);
    uDoor.position.set(ux, 1.72, -halfD + 0.465);
    kGroup.add(uDoor);
  }

  // 4. French-Door Stainless Refrigerator (separate alcove, clean handles & water dispenser)
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(fridgeX, 0.08, kitBack + 0.04);
  const fBody = new THREE.Mesh(new RoundedBoxGeometry(0.88, 1.88, 0.74, 3, 0.03), stainlessMat);
  fBody.position.y = 0.94;
  fBody.castShadow = true;
  fridgeGroup.add(fBody);
  [-0.215, 0.215].forEach((fx) => {
    const fDoor = new THREE.Mesh(new RoundedBoxGeometry(0.41, 1.24, 0.04, 2, 0.01), stainlessMat);
    fDoor.position.set(fx, 1.22, 0.37);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), chromeMat);
    handle.position.set(fx < 0 ? -0.05 : 0.05, 1.2, 0.41);
    fridgeGroup.add(fDoor, handle);
  });
  const freezerDrawer = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.52, 0.04, 2, 0.01), stainlessMat);
  freezerDrawer.position.set(0, 0.3, 0.37);
  const freezerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8), chromeMat);
  freezerHandle.rotation.z = Math.PI / 2;
  freezerHandle.position.set(0, 0.46, 0.41);
  const dispenser = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.3, 0.02, 2, 0.006), darkMetalMat);
  dispenser.position.set(-0.22, 1.26, 0.39);
  fridgeGroup.add(freezerDrawer, freezerHandle, dispenser);
  kGroup.add(fridgeGroup);

  // 5. Waterfall Calacatta Marble Island + Fluted Walnut Base + Decorative Bowl + Bar Stools
  const ix = -(halfW + splitX) / 2 + 0.3;
  const iz = -2.0;
  const iW = 2.1;
  const iD = 0.88;

  const islandBase = new THREE.Mesh(new RoundedBoxGeometry(iW - 0.1, 0.82, iD - 0.1, 2, 0.02), walnutMat);
  islandBase.position.set(ix, 0.49, iz);
  islandBase.castShadow = true;
  const islandTop = new THREE.Mesh(new RoundedBoxGeometry(iW + 0.04, 0.06, iD + 0.08, 2, 0.015), marbleSplashMat);
  islandTop.position.set(ix, 0.93, iz);
  islandTop.castShadow = true;
  // Waterfall marble sides dropping to the floor!
  [-iW / 2, iW / 2].forEach((wx) => {
    const wf = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.86, iD + 0.06, 2, 0.012), marbleSplashMat);
    wf.position.set(ix + wx, 0.51, iz);
    wf.castShadow = true;
    kGroup.add(wf);
  });

  // Fluted walnut vertical slats on front face of island
  for (let fx = -0.82; fx <= 0.82; fx += 0.14) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.03), oakMat);
    slat.position.set(ix + fx, 0.5, iz + iD / 2 - 0.04);
    kGroup.add(slat);
  }

  // Ceramic Fruit Bowl on Island
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.1, 0.09, 18),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.4 })
  );
  bowl.position.set(ix + 0.35, 1.0, iz);
  kGroup.add(islandBase, islandTop, bowl);

  // Upholstered Bouclé Bar Stools with Footrests & Backrests
  [-0.55, 0.55].forEach((sx) => {
    const stool = new THREE.Group();
    stool.position.set(ix + sx, 0.08, iz + 0.68);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.08, 0.38, 3, 0.025), boucleMat);
    seat.position.y = 0.62;
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.24, 0.06, 3, 0.02), boucleMat);
    back.position.set(0, 0.76, 0.16);
    [[-0.16, -0.14], [0.16, -0.14], [-0.16, 0.14], [0.16, 0.14]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.6, 8), darkMetalMat);
      leg.position.set(lx, 0.3, lz);
      stool.add(leg);
    });
    const footBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.02), brassMat);
    footBar.position.set(0, 0.22, -0.14);
    stool.add(seat, back, footBar);
    kGroup.add(stool);
  });

  // Two Suspended Brass Pendant Lights over the Island
  [-0.5, 0.5].forEach((px) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 6), darkMetalMat);
    cord.position.set(ix + px, 1.98, iz);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 16), brassMat);
    shade.position.set(ix + px, 1.72, iz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc66e, emissiveIntensity: 0.9 })
    );
    bulb.position.set(ix + px, 1.66, iz);
    kGroup.add(cord, shade, bulb);
  });

  addContactShadow(kGroup, 2.5, 1.3, ix, 0.1, iz, 0.4);
  fg.add(kGroup);
}
