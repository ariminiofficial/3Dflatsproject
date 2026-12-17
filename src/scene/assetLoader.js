import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export const IS_MOBILE =
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth <= 768 && 'ontouchstart' in window));

const loadListeners = new Set();
let lastProgress = { loaded: 0, total: 0, done: false };

export function onAssetProgress(cb) {
  loadListeners.add(cb);
  cb(lastProgress);
  return () => loadListeners.delete(cb);
}

function notifyProgress(loaded, total, done) {
  lastProgress = { loaded, total, done };
  loadListeners.forEach((cb) => cb(lastProgress));
}

const loadingManager = new THREE.LoadingManager(
  () => notifyProgress(lastProgress.total || 1, lastProgress.total || 1, true),
  (_url, itemsLoaded, itemsTotal) => notifyProgress(itemsLoaded, itemsTotal, itemsLoaded >= itemsTotal)
);

const dracoLoader = new DRACOLoader(loadingManager);
dracoLoader.setDecoderPath('./draco/');
dracoLoader.preload();

const gltfLoader = new GLTFLoader(loadingManager);
gltfLoader.setDRACOLoader(dracoLoader);
const rgbeLoader = new RGBELoader(loadingManager);
const texLoader = new THREE.TextureLoader(loadingManager);

const modelCache = new Map();
const hdriCache = new Map();
const pbrCache = new Map();
const panoCache = new Map();

export function loadHDRI(url) {
  if (hdriCache.has(url)) return hdriCache.get(url);
  const promise = new Promise((resolve, reject) => {
    rgbeLoader.load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
  hdriCache.set(url, promise);
  return promise;
}

export function loadPanoramaTexture(url) {
  if (panoCache.has(url)) return panoCache.get(url);
  const promise = new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
  panoCache.set(url, promise);
  return promise;
}

export function loadPBRTextureSet(slug, repeatX = 4, repeatY = 4) {
  const key = `${slug}:${repeatX}:${repeatY}`;
  if (pbrCache.has(key)) return pbrCache.get(key);

  const loadTex = (path, srgb = false) =>
    new Promise((resolve) => {
      texLoader.load(
        path,
        (t) => {
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(repeatX, repeatY);
          t.anisotropy = IS_MOBILE ? 2 : 4;
          if (srgb) t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });

  const promise = Promise.all([
    loadTex(`./assets/textures/${slug}/diff.jpg`, true),
    loadTex(`./assets/textures/${slug}/nor.jpg`, false),
    IS_MOBILE ? Promise.resolve(null) : loadTex(`./assets/textures/${slug}/rough.jpg`, false),
  ]).then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }));

  pbrCache.set(key, promise);
  return promise;
}

/**
 * Loads an optimized Draco-compressed glTF/GLB model and returns a factory function
 * that clones it normalized to `targetHeight` (meters) with its base resting at y = 0.
 */
export function loadGLTFModel(slug, targetHeight = 1.0, options = {}) {
  const { castShadow = !IS_MOBILE, receiveShadow = true } = options;
  const key = `${slug}:${targetHeight}:${castShadow ? 1 : 0}`;
  if (modelCache.has(key)) return modelCache.get(key);

  const url = `./assets/models/${slug}/${slug}.glb`;
  const promise = new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const template = gltf.scene;
        template.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(template);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const scale = size.y > 0.001 ? targetHeight / size.y : 1;

        const wrapper = new THREE.Group();
        template.scale.setScalar(scale);
        template.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        wrapper.add(template);

        wrapper.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = castShadow;
            obj.receiveShadow = receiveShadow;
          }
        });

        resolve(() => wrapper.clone(true));
      },
      undefined,
      (err) => {
        console.warn(`Failed to load model ${slug}:`, err);
        reject(err);
      }
    );
  });

  modelCache.set(key, promise);
  return promise;
}

/**
 * Loads a Draco-compressed GLB car model normalized to `targetLength` meters resting at y = 0,
 * allowing custom metallic body paint per parked vehicle.
 */
export function loadCarGLB(url = './assets/models/car/ferrari.glb', targetLength = 4.4) {
  const key = `car:${url}:${targetLength}`;
  if (modelCache.has(key)) return modelCache.get(key);

  const promise = new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const template = gltf.scene;
        template.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(template);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxHoriz = Math.max(size.x, size.z);
        const scale = maxHoriz > 0.001 ? targetLength / maxHoriz : 1;

        const wrapper = new THREE.Group();
        template.scale.setScalar(scale);
        template.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        wrapper.add(template);

        wrapper.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = !IS_MOBILE && obj.name === 'body';
            obj.receiveShadow = !IS_MOBILE;
          }
        });

        resolve((paintHex) => {
          const clone = wrapper.clone(true);
          if (paintHex !== undefined) {
            const paintMat = new THREE.MeshPhysicalMaterial({
              color: paintHex,
              metalness: 0.72,
              roughness: 0.16,
              clearcoat: IS_MOBILE ? 0 : 1.0,
              clearcoatRoughness: 0.06,
            });
            clone.traverse((obj) => {
              if (obj.isMesh && obj.name === 'body') {
                obj.material = paintMat;
              }
            });
          }
          return clone;
        });
      },
      undefined,
      (err) => {
        console.warn('Failed to load car GLB:', err);
        reject(err);
      }
    );
  });

  modelCache.set(key, promise);
  return promise;
}
