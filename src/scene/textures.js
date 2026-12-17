import * as THREE from 'three';

const IS_MOBILE =
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

function makeCanvas(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = IS_MOBILE ? 2 : 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

// Simple deterministic pseudo-noise for organic veining & grain
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export function createMarbleTextures(repeat = 4) {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: bumpC, ctx: bump } = makeCanvas(size);

  const img = col.createImageData(size, size);
  const bImg = bump.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 5;
      const ny = (y / size) * 5;
      const n = fbm(nx, ny, 3);
      const vein = Math.abs(Math.sin((nx * 1.4 + ny * 0.9 + n * 3.8) * Math.PI));
      const fineVein = Math.pow(1 - vein, 5.5);
      const goldVein = Math.pow(1 - Math.abs(Math.sin((nx * 0.7 - ny * 1.1 + n * 4.5) * Math.PI)), 9);

      const base = 240 - n * 14 - fineVein * 58;
      const r = Math.min(255, Math.max(0, base + goldVein * 18));
      const g = Math.min(255, Math.max(0, base - 4 + goldVein * 6));
      const b = Math.min(255, Math.max(0, base - 10 - goldVein * 16));

      const idx = (y * size + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;

      const hVal = Math.max(0, 220 - fineVein * 45);
      bImg.data[idx] = hVal;
      bImg.data[idx + 1] = hVal;
      bImg.data[idx + 2] = hVal;
      bImg.data[idx + 3] = 255;
    }
  }
  col.putImageData(img, 0, 0);
  bump.putImageData(bImg, 0, 0);

  // Subtle large-format marble slab joints
  col.strokeStyle = 'rgba(145, 136, 122, 0.28)';
  col.lineWidth = 1.5;
  bump.strokeStyle = 'rgb(110, 110, 110)';
  bump.lineWidth = 1.5;
  const half = size / 2;
  for (let i = 0; i < size; i += half) {
    col.strokeRect(i, 0, half, half);
    col.strokeRect(i, half, half, half);
    bump.strokeRect(i, 0, half, half);
    bump.strokeRect(i, half, half, half);
  }

  return {
    map: toTexture(colC, { repeatX: repeat, repeatY: repeat, srgb: true }),
    bumpMap: toTexture(bumpC, { repeatX: repeat, repeatY: repeat, srgb: false }),
  };
}

export function createWoodTextures(repeatX = 4, repeatY = 4, tint = { r: 158, g: 106, b: 64 }) {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: bumpC, ctx: bump } = makeCanvas(size);

  const img = col.createImageData(size, size);
  const bImg = bump.createImageData(size, size);

  const plankH = 32;
  const planks = size / plankH;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = (hash2(p, 3.1) - 0.5) * 24;

    for (let y = y0; y < y0 + plankH; y++) {
      for (let x = 0; x < size; x++) {
        const grain = fbm((x / size) * 2.5 + p * 7, (y / size) * 28, 3);
        const streak = Math.sin((y * 0.65 + grain * 10) * 0.6) * 0.5 + 0.5;
        const shade = (grain - 0.5) * 26 + (streak - 0.5) * 14 + toneShift;

        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.max(0, tint.r + shade));
        img.data[idx + 1] = Math.min(255, Math.max(0, tint.g + shade * 0.78));
        img.data[idx + 2] = Math.min(255, Math.max(0, tint.b + shade * 0.55));
        img.data[idx + 3] = 255;

        const bVal = Math.floor(170 + (grain - 0.5) * 60);
        bImg.data[idx] = bVal;
        bImg.data[idx + 1] = bVal;
        bImg.data[idx + 2] = bVal;
        bImg.data[idx + 3] = 255;
      }
    }
  }

  col.putImageData(img, 0, 0);
  bump.putImageData(bImg, 0, 0);

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const xSplit = Math.floor(hash2(p, 9.7) * size);
    col.fillStyle = 'rgba(42, 26, 15, 0.55)';
    col.fillRect(0, y0, size, 1.5);
    col.fillRect(xSplit, y0, 1.5, plankH);

    bump.fillStyle = 'rgb(70,70,70)';
    bump.fillRect(0, y0, size, 1.5);
    bump.fillRect(xSplit, y0, 1.5, plankH);
  }

  return {
    map: toTexture(colC, { repeatX, repeatY, srgb: true }),
    bumpMap: toTexture(bumpC, { repeatX, repeatY, srgb: false }),
  };
}

export function createStoneTextures(repeat = 4, base = { r: 196, g: 190, b: 180 }, grid = 2) {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: bumpC, ctx: bump } = makeCanvas(size);

  const img = col.createImageData(size, size);
  const bImg = bump.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 8, (y / size) * 8, 3);
      const grain = (hash2(x, y) - 0.5) * 12;
      const delta = (n - 0.5) * 28 + grain;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, base.r + delta));
      img.data[idx + 1] = Math.min(255, Math.max(0, base.g + delta));
      img.data[idx + 2] = Math.min(255, Math.max(0, base.b + delta));
      img.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, 165 + delta * 1.4));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  col.putImageData(img, 0, 0);
  bump.putImageData(bImg, 0, 0);

  if (grid > 0) {
    const step = size / grid;
    col.strokeStyle = 'rgba(60, 56, 50, 0.25)';
    col.lineWidth = 2;
    bump.strokeStyle = 'rgb(95, 95, 95)';
    bump.lineWidth = 2;
    for (let gx = 0; gx < size; gx += step) {
      for (let gy = 0; gy < size; gy += step) {
        col.strokeRect(gx, gy, step, step);
        bump.strokeRect(gx, gy, step, step);
      }
    }
  }

  return {
    map: toTexture(colC, { repeatX: repeat, repeatY: repeat, srgb: true }),
    bumpMap: toTexture(bumpC, { repeatX: repeat, repeatY: repeat, srgb: false }),
  };
}

export function createFabricTextures(repeat = 6, base = { r: 224, g: 217, b: 205 }) {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: bumpC, ctx: bump } = makeCanvas(size);
  const img = col.createImageData(size, size);
  const bImg = bump.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = (Math.sin(x * 1.5) + Math.sin(y * 1.5)) * 7 + (hash2(x, y) - 0.5) * 10;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, base.r + weave));
      img.data[idx + 1] = Math.min(255, Math.max(0, base.g + weave));
      img.data[idx + 2] = Math.min(255, Math.max(0, base.b + weave));
      img.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, 150 + weave * 3));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  col.putImageData(img, 0, 0);
  bump.putImageData(bImg, 0, 0);

  return {
    map: toTexture(colC, { repeatX: repeat, repeatY: repeat, srgb: true }),
    bumpMap: toTexture(bumpC, { repeatX: repeat, repeatY: repeat, srgb: false }),
  };
}

export function createLawnTextures(repeat = 8) {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: bumpC, ctx: bump } = makeCanvas(size);
  const img = col.createImageData(size, size);
  const bImg = bump.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 7, (y / size) * 7, 3);
      const blade = (hash2(x, y) - 0.5) * 26;
      const stripe = Math.sin((x / size) * Math.PI * 4) * 6;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, 56 + n * 24 + blade * 0.5 + stripe));
      img.data[idx + 1] = Math.min(255, Math.max(0, 108 + n * 38 + blade + stripe));
      img.data[idx + 2] = Math.min(255, Math.max(0, 62 + n * 18 + blade * 0.4));
      img.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, 128 + blade * 2));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  col.putImageData(img, 0, 0);
  bump.putImageData(bImg, 0, 0);

  return {
    map: toTexture(colC, { repeatX: repeat, repeatY: repeat, srgb: true }),
    bumpMap: toTexture(bumpC, { repeatX: repeat, repeatY: repeat, srgb: false }),
  };
}

export function createWaterNormalMap(repeat = 4) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 5 - v * 4) * 0.25 +
        Math.cos(u * 7 + v * 6) * 0.15;
      const dy =
        Math.sin(u * 2 + v * 4) * 0.35 +
        Math.sin(u * 4 - v * 5) * 0.25 +
        Math.sin(u * 6 + v * 8) * 0.15;

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.floor((dx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
      img.data[idx + 2] = 235;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { repeatX: repeat, repeatY: repeat, srgb: false });
}

export function createContactShadowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.52)');
  grad.addColorStop(0.55, 'rgba(10, 12, 16, 0.2)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: false });
}

export function createTowerWindowTextures() {
  const size = 256;
  const { canvas: colC, ctx: col } = makeCanvas(size);
  const { canvas: emC, ctx: em } = makeCanvas(size);

  // Dark tinted reflective curtain-wall base
  const skyGrad = col.createLinearGradient(0, 0, 0, size);
  skyGrad.addColorStop(0, '#5a7894');
  skyGrad.addColorStop(0.5, '#3b536b');
  skyGrad.addColorStop(1, '#263547');
  col.fillStyle = skyGrad;
  col.fillRect(0, 0, size, size);

  em.fillStyle = '#080b10';
  em.fillRect(0, 0, size, size);

  // 4 window bays with drapes & warm interior depth
  const bays = 4;
  const bayW = size / bays;
  for (let b = 0; b < bays; b++) {
    const x = b * bayW;
    const isLit = hash2(b, 4.2) > 0.25;
    if (isLit) {
      const warm = col.createLinearGradient(0, 20, 0, size - 20);
      warm.addColorStop(0, 'rgba(255, 224, 168, 0.55)');
      warm.addColorStop(1, 'rgba(220, 175, 115, 0.35)');
      col.fillStyle = warm;
      col.fillRect(x + 6, 12, bayW - 12, size - 24);

      const emGrad = em.createLinearGradient(0, 20, 0, size - 20);
      emGrad.addColorStop(0, '#ffdca0');
      emGrad.addColorStop(1, '#d9984a');
      em.fillStyle = emGrad;
      em.fillRect(x + 8, 14, bayW - 16, size - 28);
    }

    // Subtle vertical curtain folds
    col.fillStyle = 'rgba(245, 240, 232, 0.22)';
    col.fillRect(x + 6, 10, 11, size - 20);
    em.fillStyle = 'rgba(180, 130, 75, 0.35)';
    em.fillRect(x + 8, 12, 9, size - 24);

    // Dark anodized aluminum mullion frame
    col.fillStyle = '#1b2029';
    col.fillRect(x, 0, 5, size);
    em.fillStyle = '#000000';
    em.fillRect(x, 0, 6, size);
  }
  col.fillStyle = '#1b2029';
  col.fillRect(0, 0, size, 10);
  col.fillRect(0, size - 10, size, 10);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, size, 12);
  em.fillRect(0, size - 12, size, 12);

  return {
    map: toTexture(colC, { repeatX: 1, repeatY: 1, srgb: true }),
    emissiveMap: toTexture(emC, { repeatX: 1, repeatY: 1, srgb: true }),
  };
}

export function createArtworkTexture(variant = 0) {
  const { canvas, ctx } = makeCanvas(256);
  ctx.fillStyle = variant === 0 ? '#ede6da' : '#dfe4e8';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = variant === 0 ? '#c49446' : '#3d586e';
  ctx.beginPath();
  ctx.arc(105, 135, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = variant === 0 ? '#2b3948' : '#b88b4a';
  ctx.fillRect(128, 62, 76, 136);

  ctx.strokeStyle = '#1a1e24';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createGateSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181d26';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#d4a853';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#f2cf7e';
  ctx.font = 'bold 78px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AURELIA HEIGHTS', 512, 106);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 26px sans-serif';
  ctx.fillText('LUXURY SKY RESIDENCES  ·  3 & 4 BHK', 512, 184);

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createTowerSignTexture(title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181e28';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4a853';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#f2cf7e';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(subtitle, 256, 92);

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}
