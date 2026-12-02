import * as THREE from 'three';

export function createSnowBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle crystalline snow sparkle & groomed corduroy ridges
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 3);
  }

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(100 + Math.random() * 145);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 96);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodGrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b97843';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const x = i * 4;
    const shade = 140 + Math.floor(Math.sin(i * 0.7) * 28 + Math.random() * 18);
    ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.63)}, ${Math.floor(shade * 0.34)})`;
    ctx.fillRect(x, 0, 3, 256);
  }

  ctx.strokeStyle = 'rgba(65, 34, 12, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFinishBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const sq = 16;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = dark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(x, y, sq, sq);
    }
  }

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(96, 22, 320, 84);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(100, 26, 312, 76);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 24, 48, 0.55)');
  grad.addColorStop(0.55, 'rgba(12, 24, 48, 0.22)');
  grad.addColorStop(1, 'rgba(12, 24, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Twin parallel sled runner grooves with feathered vertical & horizontal alpha
  for (const cx of [18, 46]) {
    const grad = ctx.createLinearGradient(cx - 8, 0, cx + 8, 0);
    grad.addColorStop(0, 'rgba(148, 197, 255, 0)');
    grad.addColorStop(0.35, 'rgba(100, 155, 225, 0.55)');
    grad.addColorStop(0.5, 'rgba(71, 128, 205, 0.72)');
    grad.addColorStop(0.65, 'rgba(100, 155, 225, 0.55)');
    grad.addColorStop(1, 'rgba(148, 197, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 8, 0, 16, 64);
  }

  // Feather top and bottom edges so stamped segments blend seamlessly
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 64);
  vGrad.addColorStop(0, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.25, 'rgba(255,255,255,1)');
  vGrad.addColorStop(0.75, 'rgba(255,255,255,1)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(240, 249, 255, 0.8)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
