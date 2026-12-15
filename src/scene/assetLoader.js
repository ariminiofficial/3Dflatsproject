import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
const rgbeLoader = new RGBELoader();
const texLoader = new THREE.TextureLoader();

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
          t.anisotropy = 8;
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
    loadTex(`./assets/textures/${slug}/rough.jpg`, false),
  ]).then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }));

  pbrCache.set(key, promise);
  return promise;
}

/**
 * Loads a Poly Haven glTF model and returns a factory function that clones it
 * normalized to `targetHeight` (meters) with its base resting at y = 0.
 */
export function loadGLTFModel(slug, targetHeight = 1.0) {
  const key = `${slug}:${targetHeight}`;
  if (modelCache.has(key)) return modelCache.get(key);

  const url = `./assets/models/${slug}/${slug}_1k.gltf`;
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
            obj.castShadow = true;
            obj.receiveShadow = true;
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
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        resolve((paintHex) => {
          const clone = wrapper.clone(true);
          if (paintHex !== undefined) {
            const paintMat = new THREE.MeshPhysicalMaterial({
              color: paintHex,
              metalness: 0.72,
              roughness: 0.16,
              clearcoat: 1.0,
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
