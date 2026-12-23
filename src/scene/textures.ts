import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  sidewalkAlbedo: THREE.CanvasTexture;
  buildingWindowsWarm: THREE.CanvasTexture;
  buildingWindowsCool: THREE.CanvasTexture;
  buildingWindowsNeon: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  carbonWeave: THREE.CanvasTexture;
  grilleMesh: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  brakeRotor: THREE.CanvasTexture;
  plateVice: THREE.CanvasTexture;
  plateCheetah: THREE.CanvasTexture;
  platePolice: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  palmBark: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  beachSand: THREE.CanvasTexture;
  stuccoFacade: THREE.CanvasTexture;
  neonSigns: Record<string, THREE.CanvasTexture>;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createRoadAlbedo(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(101);

  ctx.fillStyle = '#14121d';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 28000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 16 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Darker tire wear tracks in each lane
  const laneCenters = [w * 0.2, w * 0.4, w * 0.6, w * 0.8];
  laneCenters.forEach((cx) => {
    const grad = ctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, 'rgba(6,5,12,0.52)');
    grad.addColorStop(0.5, 'rgba(18,16,28,0.12)');
    grad.addColorStop(0.72, 'rgba(6,5,12,0.52)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 58, 0, 116, h);
  });

  // Outer edge white lines
  ctx.fillStyle = 'rgba(235, 228, 245, 0.72)';
  ctx.fillRect(28, 0, 10, h);
  ctx.fillRect(w - 38, 0, 10, h);

  // Center double amber line
  ctx.fillStyle = 'rgba(255, 178, 72, 0.85)';
  ctx.fillRect(w / 2 - 12, 0, 8, h);
  ctx.fillRect(w / 2 + 4, 0, 8, h);

  // Dashed lane dividers
  ctx.fillStyle = 'rgba(235, 228, 245, 0.58)';
  for (let y = 24; y < h; y += 128) {
    ctx.fillRect(w * 0.25 - 4, y, 8, 62);
    ctx.fillRect(w * 0.75 - 4, y, 8, 62);
  }

  // Subtle neon reflection streaks baked gently for depth
  for (let i = 0; i < 6; i++) {
    const rx = rand() * w;
    const g = ctx.createLinearGradient(rx - 45, 0, rx + 45, 0);
    const col = i % 2 === 0 ? '255, 46, 136' : '36, 216, 255';
    g.addColorStop(0, `rgba(${col}, 0)`);
    g.addColorStop(0.5, `rgba(${col}, 0.045)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(rx - 45, 0, 90, h);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 1, 14);
}

function createRoadRoughness(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(202);

  // Base semi-wet asphalt roughness (~0.36)
  ctx.fillStyle = 'rgb(96, 96, 96)';
  ctx.fillRect(0, 0, w, h);

  // Glossy rain puddles (dark = smooth mirror!)
  for (let i = 0; i < 42; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 25 + rand() * 95;
    const ry = 40 + rand() * 140;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
    grad.addColorStop(0, 'rgba(14, 14, 14, 0.92)');
    grad.addColorStop(0.65, 'rgba(26, 26, 26, 0.65)');
    grad.addColorStop(1, 'rgba(96, 96, 96, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.translate(-x, -y);
    ctx.fillStyle = grad;
    ctx.fillRect(x - Math.max(rx, ry), y - Math.max(rx, ry), Math.max(rx, ry) * 2, Math.max(rx, ry) * 2);
    ctx.restore();
  }

  // Slight rough patches
  for (let i = 0; i < 80; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 8 + rand() * 26;
    ctx.fillStyle = 'rgba(155, 155, 155, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), false, maxAniso, 1, 14);
}

function createSidewalkAlbedo(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(303);

  ctx.fillStyle = '#262033';
  ctx.fillRect(0, 0, w, h);

  // Paving tiles
  ctx.strokeStyle = 'rgba(12, 9, 20, 0.65)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Pastel Art Deco speckle
  for (let i = 0; i < 4000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const c = rand();
    ctx.fillStyle =
      c > 0.7 ? 'rgba(255, 180, 210, 0.08)' : c > 0.4 ? 'rgba(150, 230, 255, 0.06)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 2, 18);
}

function createWindowAtlas(
  maxAniso: number,
  seed: number,
  palette: string[],
  baseColor: string,
  litChance: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 16;
  const padX = 12;
  const padY = 8;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitBoost = rand() > 0.82 ? 0.35 : 0;
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      if (rand() < litChance + floorLitBoost) {
        const col = palette[Math.floor(rand() * palette.length)];
        const alpha = 0.55 + rand() * 0.45;
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle blind / interior shadow band
        if (rand() > 0.55) {
          ctx.fillStyle = '#120d1f';
          ctx.globalAlpha = 0.35;
          ctx.fillRect(wx, wy, ww, wh * 0.35);
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#0d0919';
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 1, 1);
}

function createCloudPuff(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(777);

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * size * 0.22;
    const cx = size * 0.5 + Math.cos(angle) * dist * 1.4;
    const cy = size * 0.5 + Math.sin(angle) * dist * 0.55;
    const radius = size * (0.14 + rand() * 0.16);

    const g = ctx.createRadialGradient(cx, cy - radius * 0.2, radius * 0.1, cx, cy, radius);
    g.addColorStop(0, 'rgba(255, 198, 178, 0.42)');
    g.addColorStop(0.45, 'rgba(232, 114, 152, 0.22)');
    g.addColorStop(0.8, 'rgba(72, 42, 98, 0.08)');
    g.addColorStop(1, 'rgba(30, 18, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createContactShadow(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createNeonSign(
  maxAniso: number,
  label: string,
  sublabel: string,
  primaryHex: string,
  accentHex: string,
  vertical = false,
): THREE.CanvasTexture {
  const w = vertical ? 256 : 512;
  const h = vertical ? 640 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e071a';
  ctx.fillRect(0, 0, w, h);

  // Outer neon border
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 8;
  ctx.shadowColor = primaryHex;
  ctx.shadowBlur = 24;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Inner trim
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 14;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = label.split('');
    const step = (h - 120) / Math.max(chars.length, 1);
    ctx.font = '900 62px "Big Shoulders Display", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = primaryHex;
    ctx.shadowBlur = 28;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, w / 2, 68 + idx * step + step * 0.4);
    });
  } else {
    ctx.font = '900 96px "Big Shoulders Display", sans-serif';
    ctx.fillStyle = '#fff5fb';
    ctx.shadowColor = primaryHex;
    ctx.shadowBlur = 32;
    ctx.fillText(label, w / 2, sublabel ? h * 0.44 : h * 0.52);

    if (sublabel) {
      ctx.font = '600 28px "Outfit", sans-serif';
      ctx.fillStyle = accentHex;
      ctx.shadowColor = accentHex;
      ctx.shadowBlur = 18;
      ctx.fillText(sublabel, w / 2, h * 0.74);
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createCarbonWeave(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0e0f14';
  ctx.fillRect(0, 0, size, size);
  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const alt = ((x / cell + y / cell) % 2) === 0;
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (alt) {
        g.addColorStop(0, '#121318');
        g.addColorStop(0.5, '#2b2e3a');
        g.addColorStop(1, '#121318');
      } else {
        g.addColorStop(0, '#1e202a');
        g.addColorStop(0.5, '#0b0c10');
        g.addColorStop(1, '#1e202a');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 4, 4);
}

function createGrilleMesh(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#2d3140';
  ctx.lineWidth = 2.5;
  const step = 16;
  for (let y = 0; y <= size + step; y += step) {
    for (let x = 0; x <= size + step; x += step) {
      const ox = (Math.floor(y / step) % 2) * (step * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + ox - 6, y);
      ctx.lineTo(x + ox + 6, y);
      ctx.lineTo(x + ox + 10, y + 6);
      ctx.lineTo(x + ox + 6, y + 12);
      ctx.lineTo(x + ox - 6, y + 12);
      ctx.lineTo(x + ox - 10, y + 6);
      ctx.closePath();
      ctx.stroke();
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 3, 1.5);
}

function createTireTread(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#141519';
  ctx.fillRect(0, 0, w, h);

  // Longitudinal rain channels
  ctx.fillStyle = '#070709';
  [54, 108, 148, 202].forEach((gx) => {
    ctx.fillRect(gx - 5, 0, 10, h);
  });

  // Diagonal chevron sipes
  ctx.strokeStyle = '#08080b';
  ctx.lineWidth = 6;
  for (let y = -32; y < h + 32; y += 28) {
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(128, y + 18);
    ctx.lineTo(248, y);
    ctx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 1, 2);
}

function createBrakeRotor(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#20222a';
  ctx.fillRect(0, 0, size, size);

  // Brushed concentric steel disc rings
  for (let r = 38; r < 118; r += 2) {
    const shade = 112 + Math.floor(Math.sin(r * 0.9) * 28);
    ctx.strokeStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center hat
  ctx.fillStyle = '#232630';
  ctx.beginPath();
  ctx.arc(c, c, 44, 0, Math.PI * 2);
  ctx.fill();

  // Cross-drilled ventilation holes
  ctx.fillStyle = '#0d0e13';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let ring = 0; ring < 3; ring++) {
      const rr = 60 + ring * 20;
      const aa = a + ring * 0.14;
      ctx.beginPath();
      ctx.arc(c + Math.cos(aa) * rr, c + Math.sin(aa) * rr, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createLicensePlate(
  maxAniso: number,
  text: string,
  topText: string,
  bgTop: string,
  bgBottom: string,
  textColor: string,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px "Outfit", sans-serif';
  ctx.fillStyle = '#ff2e88';
  ctx.fillText(topText, w / 2, 26);

  ctx.font = '900 58px "Big Shoulders Display", sans-serif';
  ctx.fillStyle = textColor;
  ctx.fillText(text, w / 2, 76);

  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createRoadBump(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(404);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 36000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 90 + Math.floor(rand() * 82);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Smooth subtle longitudinal tire wear channels
  [size * 0.2, size * 0.4, size * 0.6, size * 0.8].forEach((cx) => {
    const g = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, 'rgba(92,92,92,0.5)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 28, 0, 56, size);
  });
  return configureTexture(new THREE.CanvasTexture(canvas), false, maxAniso, 1, 14);
}

function createPalmBark(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(505);

  ctx.fillStyle = '#4b4037';
  ctx.fillRect(0, 0, w, h);

  // Horizontal growth rings characteristic of Miami royal/coconut palms
  for (let y = 0; y < h; y += 16) {
    const shade = 52 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 4})`;
    ctx.fillRect(0, y, w, 7 + rand() * 5);
    ctx.fillStyle = 'rgba(24, 18, 14, 0.55)';
    ctx.fillRect(0, y + 11, w, 3);
  }
  // Vertical fibrous cracks
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(28, 22, 18, 0.25)' : 'rgba(122, 106, 92, 0.16)';
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 14 + rand() * 24);
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 1, 4);
}

function createPalmFrond(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(606);

  ctx.clearRect(0, 0, w, h);

  // Central woody midrib stem
  const stemGrad = ctx.createLinearGradient(w / 2 - 6, 0, w / 2 + 6, 0);
  stemGrad.addColorStop(0, '#1e2c1a');
  stemGrad.addColorStop(0.5, '#3b4a26');
  stemGrad.addColorStop(1, '#1a2617');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 5, h);
  ctx.lineTo(w / 2 - 1.5, 16);
  ctx.lineTo(w / 2 + 1.5, 16);
  ctx.lineTo(w / 2 + 5, h);
  ctx.closePath();
  ctx.fill();

  // Individual feathered pinnate leaflets radiating outward
  const leafCount = 34;
  for (let i = 0; i < leafCount; i++) {
    const t = i / (leafCount - 1);
    const y = h - 22 - t * (h - 46);
    const span = Math.sin(Math.pow(t, 0.65) * Math.PI) * (w * 0.48) + 12;

    [-1, 1].forEach((side) => {
      const green = 42 + Math.floor(rand() * 22 + t * 14);
      const red = 24 + Math.floor(rand() * 14 + t * 10);
      ctx.fillStyle = `rgb(${red}, ${green}, ${20 + Math.floor(rand() * 10)})`;
      ctx.beginPath();
      ctx.moveTo(w / 2, y);
      const tipX = w / 2 + side * span;
      const tipY = y - 16 - (1 - t) * 18 + (rand() - 0.5) * 10;
      ctx.quadraticCurveTo(w / 2 + side * span * 0.55, y - 12, tipX, tipY);
      ctx.quadraticCurveTo(w / 2 + side * span * 0.45, y + 4, w / 2, y + 7);
      ctx.closePath();
      ctx.fill();
    });
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso);
}

function createBeachSand(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(707);

  // West dry dusk sand -> East dark wet surf sand gradient
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#6d574f');
  grad.addColorStop(0.55, '#594540');
  grad.addColorStop(0.84, '#362b2c');
  grad.addColorStop(1, '#222128');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 24000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 224, 198, 0.06)' : 'rgba(18, 12, 14, 0.1)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle receding surf foam ribbons at eastern shoreline
  ctx.fillStyle = 'rgba(205, 228, 240, 0.22)';
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.ellipse(size - 16 + Math.sin(y * 0.08) * 14, y + 32, 18, 42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 1, 6);
}

function createStuccoFacade(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(808);
  ctx.fillStyle = '#c8c4cc';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const v = 175 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${v},${v - 2},${v + 2},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }
  // Subtle coastal weathering streaks
  for (let x = 0; x < size; x += 18) {
    ctx.fillStyle = `rgba(40,36,48,${rand() * 0.09})`;
    ctx.fillRect(x, 0, 8, size);
  }
  return configureTexture(new THREE.CanvasTexture(canvas), true, maxAniso, 2, 3);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const roadAlbedo = createRoadAlbedo(maxAniso);
  const roadRoughness = createRoadRoughness(maxAniso);
  const roadBump = createRoadBump(maxAniso);
  const sidewalkAlbedo = createSidewalkAlbedo(maxAniso);
  const buildingWindowsWarm = createWindowAtlas(
    maxAniso,
    11,
    ['#ffd08a', '#e8a262', '#fff0d4', '#d99e7e'],
    '#141219',
    0.34,
  );
  const buildingWindowsCool = createWindowAtlas(
    maxAniso,
    22,
    ['#a9cee0', '#eae4dc', '#7ca0b8', '#ffd9a8'],
    '#0e121e',
    0.38,
  );
  const buildingWindowsNeon = createWindowAtlas(
    maxAniso,
    33,
    ['#ffd19b', '#87d4e6', '#d67da6', '#ffe8cf'],
    '#110f19',
    0.32,
  );
  const cloudPuff = createCloudPuff(maxAniso);
  const contactShadow = createContactShadow(maxAniso);
  const carbonWeave = createCarbonWeave(maxAniso);
  const grilleMesh = createGrilleMesh(maxAniso);
  const tireTread = createTireTread(maxAniso);
  const brakeRotor = createBrakeRotor(maxAniso);
  const plateVice = createLicensePlate(maxAniso, 'VICECITY', 'LEONIDA', '#f4ecf5', '#d9d0df', '#12101a');
  const plateCheetah = createLicensePlate(maxAniso, 'CH33TAH', 'VICE BEACH', '#f7f1e8', '#dfd4c4', '#16131c');
  const platePolice = createLicensePlate(maxAniso, 'VCPD 04', 'EXEMPT', '#e8edf7', '#c2cde0', '#0c152e');
  const palmBark = createPalmBark(maxAniso);
  const palmFrond = createPalmFrond(maxAniso);
  const beachSand = createBeachSand(maxAniso);
  const stuccoFacade = createStuccoFacade(maxAniso);

  const neonSigns: Record<string, THREE.CanvasTexture> = {
    oceanView: createNeonSign(maxAniso, 'OCEAN VIEW', 'HOTEL & BAR', '#24d8ff', '#ff2e88', false),
    malibu: createNeonSign(maxAniso, 'MALIBU', 'NIGHTCLUB', '#ff2e88', '#ffb861', false),
    hotelDixon: createNeonSign(maxAniso, 'DIXON', '', '#ffae42', '#ff2e88', true),
    vice: createNeonSign(maxAniso, 'VICE', 'BEACH CLUB', '#ff2e88', '#24d8ff', false),
    boardwalk: createNeonSign(maxAniso, 'BOARDWALK', '', '#24d8ff', '#ffffff', true),
  };

  return {
    roadAlbedo,
    roadRoughness,
    roadBump,
    sidewalkAlbedo,
    buildingWindowsWarm,
    buildingWindowsCool,
    buildingWindowsNeon,
    cloudPuff,
    contactShadow,
    carbonWeave,
    grilleMesh,
    tireTread,
    brakeRotor,
    plateVice,
    plateCheetah,
    platePolice,
    palmBark,
    palmFrond,
    beachSand,
    stuccoFacade,
    neonSigns,
    dispose: () => {
      roadAlbedo.dispose();
      roadRoughness.dispose();
      roadBump.dispose();
      sidewalkAlbedo.dispose();
      buildingWindowsWarm.dispose();
      buildingWindowsCool.dispose();
      buildingWindowsNeon.dispose();
      cloudPuff.dispose();
      contactShadow.dispose();
      carbonWeave.dispose();
      grilleMesh.dispose();
      tireTread.dispose();
      brakeRotor.dispose();
      plateVice.dispose();
      plateCheetah.dispose();
      platePolice.dispose();
      palmBark.dispose();
      palmFrond.dispose();
      beachSand.dispose();
      stuccoFacade.dispose();
      Object.values(neonSigns).forEach((t) => t.dispose());
    },
  };
}
