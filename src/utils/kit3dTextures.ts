import * as THREE from 'three';
import type { GarmentVisualSpec } from './kit3dLogic';

export type SurfaceTextureSet = {
  cottonNormal: THREE.DataTexture;
  cottonRoughness: THREE.DataTexture;
  dryTechNormal: THREE.DataTexture;
  dryTechRoughness: THREE.DataTexture;
  twillNormal: THREE.DataTexture;
  twillRoughness: THREE.DataTexture;
  soleNormal: THREE.DataTexture;
  soleRoughness: THREE.DataTexture;
  dispose: () => void;
};

/**
 * Computes tangent-space RGB normal bytes from normalized central differences.
 * Exposed as a pure helper for unit-testing normal vector normalization.
 */
export function computeSobelNormalBytes(
  dx: number,
  dy: number,
  strength: number
): [number, number, number] {
  const nx = -dx * strength;
  const ny = -dy * strength;
  const nz = 1.0;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [
    Math.round(((nx / len) * 0.5 + 0.5) * 255),
    Math.round(((ny / len) * 0.5 + 0.5) * 255),
    Math.round(((nz / len) * 0.5 + 0.5) * 255),
  ];
}

function buildNormalAndRoughnessTextures(
  size: number,
  sampleHeight: (x: number, y: number) => number,
  sampleRoughness: (x: number, y: number, h: number) => number,
  normalStrength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const heightField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heightField[y * size + x] = sampleHeight(x, y);
    }
  }

  const normalBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);

  const at = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightField[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 3x3 Sobel gradients for smooth, alias-free tangent normals
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);
      const [nr, ng, nb] = computeSobelNormalBytes(dx, dy, normalStrength);

      const h = heightField[y * size + x];
      const roughVal = Math.max(
        0,
        Math.min(255, Math.round(sampleRoughness(x, y, h) * 255))
      );

      const idx = (y * size + x) * 4;
      normalBytes[idx] = nr;
      normalBytes[idx + 1] = ng;
      normalBytes[idx + 2] = nb;
      normalBytes[idx + 3] = 255;

      roughBytes[idx] = roughVal;
      roughBytes[idx + 1] = roughVal;
      roughBytes[idx + 2] = roughVal;
      roughBytes[idx + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(
    normalBytes,
    size,
    size,
    THREE.RGBAFormat
  );
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.anisotropy = anisotropy;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(
    roughBytes,
    size,
    size,
    THREE.RGBAFormat
  );
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = anisotropy;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

export function createSharedSurfaceTextures(
  anisotropy: number
): SurfaceTextureSet {
  const cotton = buildNormalAndRoughnessTextures(
    128,
    (x, y) => {
      // Smooth combed jersey knit micro-weave (alias-free band-limited trig)
      const u = (x / 128) * Math.PI * 10;
      const v = (y / 128) * Math.PI * 10;
      const wale = Math.sin(u + Math.sin(v) * 0.35) * 0.26;
      const course = Math.cos(v * 2) * 0.18;
      const slub = Math.sin(u * 0.4 + v * 0.2) * 0.08;
      return 0.5 + (wale + course + slub) * 0.38;
    },
    (_x, _y, h) => 0.80 + (1 - h) * 0.14,
    0.75,
    8,
    8,
    anisotropy
  );

  const dryTech = buildNormalAndRoughnessTextures(
    128,
    (x, y) => {
      // Smooth band-limited athletic micro-pique weave (zero stepped moire lines)
      const u = (x / 128) * Math.PI * 12;
      const v = (y / 128) * Math.PI * 12;
      const pique = Math.sin(u) * Math.cos(v) * 0.28;
      const cross = Math.sin((u + v) * 0.5) * 0.12;
      return 0.5 + pique + cross;
    },
    (_x, _y, h) => 0.62 + (1 - h) * 0.18,
    0.72,
    8,
    8,
    anisotropy
  );

  const twill = buildNormalAndRoughnessTextures(
    128,
    (x, y) => {
      // Smooth 45-degree diagonal chino twill ridge
      const diag = ((x + y) / 128) * Math.PI * 12;
      const cross = ((x - y) / 128) * Math.PI * 6;
      return 0.5 + Math.sin(diag) * 0.24 + Math.cos(cross) * 0.06;
    },
    (_x, _y, h) => 0.74 + (1 - h) * 0.12,
    0.85,
    8,
    8,
    anisotropy
  );

  const sole = buildNormalAndRoughnessTextures(
    128,
    (x, y) => {
      // Micro-diamond anti-slip footbed pebble pattern
      const u = Math.abs(((x % 16) / 16) - 0.5) * 2;
      const v = Math.abs(((y % 16) / 16) - 0.5) * 2;
      const diamond = 1 - Math.min(1, u + v);
      return 0.4 + diamond * 0.42;
    },
    (_x, _y, h) => 0.44 + (1 - h) * 0.22,
    1.15,
    4,
    7,
    anisotropy
  );

  return {
    cottonNormal: cotton.normalMap,
    cottonRoughness: cotton.roughnessMap,
    dryTechNormal: dryTech.normalMap,
    dryTechRoughness: dryTech.roughnessMap,
    twillNormal: twill.normalMap,
    twillRoughness: twill.roughnessMap,
    soleNormal: sole.normalMap,
    soleRoughness: sole.roughnessMap,
    dispose: () => {
      cotton.normalMap.dispose();
      cotton.roughnessMap.dispose();
      dryTech.normalMap.dispose();
      dryTech.roughnessMap.dispose();
      twill.normalMap.dispose();
      twill.roughnessMap.dispose();
      sole.normalMap.dispose();
      sole.roughnessMap.dispose();
    },
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 18, 256, 256, 248);
  grad.addColorStop(0, 'rgba(5, 10, 22, 0.76)');
  grad.addColorStop(0.45, 'rgba(5, 10, 22, 0.34)');
  grad.addColorStop(0.78, 'rgba(5, 10, 22, 0.09)');
  grad.addColorStop(1, 'rgba(5, 10, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioFloorTexture(
  isDarkTheme: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const centerHex = isDarkTheme ? '#1a202c' : '#edf2f8';
  const midHex = isDarkTheme ? '#141923' : '#dfe7f1';
  const outerHex = isDarkTheme ? '#0e131b' : '#d2dce9';

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.5
  );
  grad.addColorStop(0, centerHex);
  grad.addColorStop(0.48, midHex);
  grad.addColorStop(1, outerHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural turntable stage ring markings around center
  ctx.strokeStyle = isDarkTheme
    ? 'rgba(148, 163, 184, 0.08)'
    : 'rgba(15, 23, 42, 0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.14, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function drawDashedStitch(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function paintShirtAlbedo(
  canvas: HTMLCanvasElement,
  spec: GarmentVisualSpec
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.baseHex;
  ctx.fillRect(0, 0, w, h);

  // Soft natural underarm/side-seam AO shading (u=0.25 and u=0.75)
  for (const sx of [w * 0.25, w * 0.75]) {
    const grad = ctx.createRadialGradient(sx, h * 0.36, 12, sx, h * 0.36, w * 0.13);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Collarbone & torso drape lighting gradient (y=0 is collar rim, y=h is hem)
  const vertShade = ctx.createLinearGradient(0, 0, 0, h);
  vertShade.addColorStop(0, 'rgba(0, 0, 0, 0.10)');
  vertShade.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
  vertShade.addColorStop(0.75, 'rgba(0, 0, 0, 0.02)');
  vertShade.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = vertShade;
  ctx.fillRect(0, 0, w, h);

  // Tailored torso geometry maps u=0.5 directly to front (+Z) chest center
  const frontCenterX = w * 0.5;
  const stitchColor = spec.isLightColor
    ? 'rgba(15, 23, 42, 0.22)'
    : 'rgba(255, 255, 255, 0.22)';

  // Side seam flatlock stitching & bottom hem twin-needle coverstitch
  drawDashedStitch(ctx, w * 0.25, h * 0.24, w * 0.25, h, stitchColor);
  drawDashedStitch(ctx, w * 0.75, h * 0.24, w * 0.75, h, stitchColor);
  drawDashedStitch(ctx, 0, h - 26, w, h - 26, stitchColor);
  drawDashedStitch(ctx, 0, h - 18, w, h - 18, stitchColor);

  // Tailored shoulder yoke seam lines on back & upper trapezius
  drawDashedStitch(ctx, 0, h * 0.15, w * 0.24, h * 0.15, stitchColor);
  drawDashedStitch(ctx, w * 0.76, h * 0.15, w, h * 0.15, stitchColor);

  // Clean athletic chest accent bar + brand crest (compact centered zone, zero wrapping distortion)
  if (spec.stripeStyle === 'chest_band') {
    ctx.fillStyle = spec.accentHex;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(frontCenterX - 110, h * 0.315, 220, 6);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = spec.trimHex;
    ctx.fillRect(frontCenterX - 80, h * 0.315 + 11, 160, 2);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = spec.accentHex;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(frontCenterX - 96, h * 0.29, 192, 5);
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = spec.trimHex;
    ctx.fillRect(frontCenterX - 66, h * 0.29 + 10, 132, 2);
    ctx.globalAlpha = 1;
  }

  // Crisp centered chest crest + brand mark (positioned cleanly over upper chest)
  ctx.save();
  ctx.fillStyle = spec.accentHex;
  ctx.textAlign = 'center';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('SURF CLUB', frontCenterX, h * 0.278);
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.globalAlpha = 0.9;
  ctx.fillText(spec.brandLabel, frontCenterX, h * 0.365);
  ctx.restore();

  // Subtle woven hem tag on front lower-right
  ctx.save();
  ctx.fillStyle = spec.isLightColor ? '#0f172a' : '#f8fafc';
  ctx.globalAlpha = 0.88;
  ctx.fillRect(frontCenterX + 105, h * 0.89, 52, 26);
  ctx.fillStyle = spec.baseHex;
  ctx.font = '700 10px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SC-PRO', frontCenterX + 131, h * 0.907);
  ctx.restore();
}

export function paintShirtSleeveAlbedo(
  canvas: HTMLCanvasElement,
  spec: GarmentVisualSpec
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle top shoulder highlight -> bottom cuff depth shadow
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.03)');
  shade.addColorStop(0.76, 'rgba(0,0,0,0.03)');
  shade.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  const stitchColor = spec.isLightColor
    ? 'rgba(15, 23, 42, 0.24)'
    : 'rgba(255, 255, 255, 0.24)';
  drawDashedStitch(ctx, 0, h - 22, w, h - 22, stitchColor);
  drawDashedStitch(ctx, 0, h - 14, w, h - 14, stitchColor);

  // Clean athletic sleeve cuff accent line
  ctx.fillStyle = spec.accentHex;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, h - 34, w, 5);
  ctx.globalAlpha = 1;
}

export function paintShortsAlbedo(
  canvas: HTMLCanvasElement,
  spec: GarmentVisualSpec
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle depth shade toward elastic waistband fold & bottom hem
  const vert = ctx.createLinearGradient(0, 0, 0, h);
  vert.addColorStop(0, 'rgba(0,0,0,0.16)');
  vert.addColorStop(0.22, 'rgba(255,255,255,0.03)');
  vert.addColorStop(0.84, 'rgba(0,0,0,0.03)');
  vert.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  const stitchColor = spec.isLightColor
    ? 'rgba(15, 23, 42, 0.24)'
    : 'rgba(255, 255, 255, 0.24)';

  // Elastic waistband double-channel stitching (top 18%)
  drawDashedStitch(ctx, 0, h * 0.11, w, h * 0.11, stitchColor);
  drawDashedStitch(ctx, 0, h * 0.21, w, h * 0.21, stitchColor);

  // Front fly stitch (u = 0.5) & diagonal slash pocket trim
  drawDashedStitch(ctx, w * 0.5, h * 0.24, w * 0.5, h * 0.72, stitchColor);
  drawDashedStitch(ctx, w * 0.34, h * 0.26, w * 0.28, h * 0.68, stitchColor);
  drawDashedStitch(ctx, w * 0.66, h * 0.26, w * 0.72, h * 0.68, stitchColor);

  // Flush outer side athletic piping stripe (u = 0.25 and u = 0.75)
  ctx.fillStyle = spec.accentHex;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(w * 0.244, 0, 14, h);
  ctx.fillRect(w * 0.744, 0, 14, h);
  ctx.globalAlpha = 1;

  drawDashedStitch(ctx, w * 0.24, 0, w * 0.24, h, stitchColor);
  drawDashedStitch(ctx, w * 0.74, 0, w * 0.74, h, stitchColor);
  drawDashedStitch(ctx, 0, h - 22, w, h - 22, stitchColor);

  // Technical brand crest near lower-left leg hem
  ctx.fillStyle = spec.accentHex;
  ctx.globalAlpha = 0.92;
  ctx.textAlign = 'center';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(spec.brandLabel, w * 0.62, h * 0.80);
  ctx.globalAlpha = 1;
}

export function paintSandalFootbedAlbedo(
  canvas: HTMLCanvasElement,
  spec: GarmentVisualSpec
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.baseHex;
  ctx.fillRect(0, 0, w, h);

  // Contoured anatomical heel cup & arch radial shadow
  const archShade = ctx.createRadialGradient(
    w * 0.5,
    h * 0.52,
    w * 0.08,
    w * 0.5,
    h * 0.52,
    w * 0.65
  );
  archShade.addColorStop(0, 'rgba(255,255,255,0.06)');
  archShade.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = archShade;
  ctx.fillRect(0, 0, w, h);

  // Molded water-drainage & grip channels
  ctx.strokeStyle = spec.isLightColor
    ? 'rgba(15, 23, 42, 0.14)'
    : 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 3;
  for (let y = 34; y < h - 34; y += 26) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(w - 40, y);
    ctx.stroke();
  }

  // Heel emblem block
  ctx.fillStyle = spec.accentHex;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(w * 0.24, h * 0.72, w * 0.52, 6);
  ctx.textAlign = 'center';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.fillText(spec.brandLabel, w * 0.5, h * 0.815);
  ctx.globalAlpha = 1;
}
