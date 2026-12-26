import * as THREE from 'three';
import { DecalId, ExpressionId } from './types';

function configureColorTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, anisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth toy-slate road surface
  ctx.fillStyle = '#2B3648';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle speckle grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 36 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 20})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp edge lines
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(14, 0, 12, 512);
  ctx.fillRect(486, 0, 12, 512);

  // Alternating toy kerb accents integrated into outer edge shoulder
  const stripeH = 64;
  for (let y = 0; y < 512; y += stripeH) {
    ctx.fillStyle = (y / stripeH) % 2 === 0 ? '#FF6B00' : '#FFD447';
    ctx.fillRect(0, y, 14, stripeH);
    ctx.fillRect(498, y, 14, stripeH);
  }

  // Dashed center line
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(249, y, 14, 68);
  }

  return configureColorTex(canvas, 1, 24, anisotropy);
}

export function createGroundTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich sunny playroom meadow mat
  ctx.fillStyle = '#38A862';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle checkerboard turf lawn bands
  const tile = 128;
  ctx.fillStyle = '#2F9555';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillRect(c * tile, r * tile, tile, tile);
      }
    }
  }

  // Subtle toy-mat micro dots
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let y = 16; y < 512; y += 32) {
    for (let x = 16; x < 512; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTex(canvas, 18, 18, anisotropy);
}

export function createCheckerTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const size = 32;
  for (let y = 0; y < 128; y += size) {
    for (let x = 0; x < 256; x += size) {
      ctx.fillStyle = ((x / size) + (y / size)) % 2 === 0 ? '#F8FAFC' : '#14213D';
      ctx.fillRect(x, y, size, size);
    }
  }
  return configureColorTex(canvas, 2, 1, anisotropy);
}

export function createBoostPadTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14213D';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#FFD447', '#FF6B00', '#36D9A3'];
  for (let i = 0; i < 3; i++) {
    const yOff = i * 84 + 20;
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(40, yOff + 52);
    ctx.lineTo(128, yOff);
    ctx.lineTo(216, yOff + 52);
    ctx.stroke();
  }

  return configureColorTex(canvas, 1, 1, anisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPowerUpBoxTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#FFD447');
  grad.addColorStop(0.5, '#FF6B00');
  grad.addColorStop(1, '#8358DB');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 18;
  ctx.strokeRect(16, 16, 224, 224);

  // Star emblem
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 148px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 134);

  return configureColorTex(canvas, 1, 1, anisotropy);
}

export function createBannerTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Checkered borders
  const sq = 32;
  for (let x = 0; x < 1024; x += sq) {
    ctx.fillStyle = (x / sq) % 2 === 0 ? '#F8FAFC' : '#14213D';
    ctx.fillRect(x, 0, sq, 28);
    ctx.fillRect(x, 164, sq, 28);
  }

  ctx.fillStyle = fg;
  ctx.font = 'bold 88px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createDecalTexture(decal: DecalId, primary: string, secondary: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = secondary;
  if (decal === 'stripes') {
    ctx.fillRect(78, 0, 38, 256);
    ctx.fillRect(140, 0, 38, 256);
  } else if (decal === 'lightning') {
    ctx.beginPath();
    ctx.moveTo(150, 18);
    ctx.lineTo(80, 130);
    ctx.lineTo(132, 130);
    ctx.lineTo(106, 238);
    ctx.lineTo(182, 114);
    ctx.lineTo(130, 114);
    ctx.closePath();
    ctx.fill();
  } else if (decal === 'stars') {
    const pts = [
      [128, 72, 42],
      [62, 178, 26],
      [194, 178, 26],
    ];
    for (const [cx, cy, r] of pts) {
      drawStar(ctx, cx, cy, 5, r, r * 0.45);
    }
  } else if (decal === 'number_01') {
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14213D';
    ctx.font = 'bold 112px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', 128, 134);
  } else if (decal === 'checker') {
    const sq = 32;
    for (let y = 0; y < 256; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        if (((x / sq) + (y / sq)) % 2 === 0) {
          ctx.fillRect(x, y, sq, sq);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

export function createFaceTexture(expression: ExpressionId, skinTone: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 256, 256);

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
  ctx.beginPath();
  ctx.arc(62, 152, 20, 0, Math.PI * 2);
  ctx.arc(194, 152, 20, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#14213D';
  if (expression === 'chill') {
    ctx.fillRect(66, 108, 40, 12);
    ctx.fillRect(150, 108, 40, 12);
  } else {
    ctx.beginPath();
    ctx.arc(86, 112, 17, 0, Math.PI * 2);
    ctx.arc(170, 112, 17, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(92, 106, 6, 0, Math.PI * 2);
    ctx.arc(176, 106, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows for determined
  if (expression === 'determined') {
    ctx.strokeStyle = '#14213D';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 78);
    ctx.lineTo(108, 90);
    ctx.moveTo(192, 78);
    ctx.lineTo(148, 90);
    ctx.stroke();
  }

  // Mouth
  ctx.strokeStyle = '#14213D';
  ctx.fillStyle = '#14213D';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  if (expression === 'excited') {
    ctx.beginPath();
    ctx.arc(128, 156, 34, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(128, 172, 16, 0, Math.PI);
    ctx.fill();
  } else if (expression === 'determined') {
    ctx.beginPath();
    ctx.moveTo(96, 168);
    ctx.quadraticCurveTo(132, 184, 166, 160);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(128, 152, 28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
