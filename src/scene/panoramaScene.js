import * as THREE from 'three';
import { PANORAMA_SCENES } from '../data/projectData.js';
import { loadPanoramaTexture } from './assetLoader.js';

export function createPanoramaScene() {
  const group = new THREE.Group();
  group.name = 'Panorama360';

  const sphereGeo = new THREE.SphereGeometry(50, 64, 48);
  sphereGeo.scale(-1, 1, 1);

  const sphereMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });

  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  group.add(sphereMesh);

  let currentScene = PANORAMA_SCENES[0];

  async function setPanorama(panoId) {
    const found = PANORAMA_SCENES.find((p) => p.id === panoId) || PANORAMA_SCENES[0];
    currentScene = found;
    try {
      const tex = await loadPanoramaTexture(found.url);
      sphereMat.map = tex;
      sphereMat.needsUpdate = true;
    } catch (err) {
      console.warn('Could not load panorama:', found.url, err);
    }
    return currentScene;
  }

  function getHotspotAnchors() {
    return (currentScene.hotspots || []).map((h) => {
      const r = 35;
      const x = -r * Math.sin(h.yaw) * Math.cos(h.pitch);
      const y = r * Math.sin(h.pitch);
      const z = -r * Math.cos(h.yaw) * Math.cos(h.pitch);
      return {
        ...h,
        pos: new THREE.Vector3(x, y, z),
      };
    });
  }

  setPanorama(PANORAMA_SCENES[0].id);

  return {
    group,
    setPanorama,
    getHotspotAnchors,
    getCurrentScene: () => currentScene,
  };
}
