import * as THREE from 'three';

// Procedural high-detail texture library for authentic Indian open world
const textureCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 1. Road Asphalt with Indian road markings
export function getRoadTexture() {
  if (textureCache.has('road')) return textureCache.get('road');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain & dust near edges
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 35 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Dusty Indian roadside edges
  const leftDust = ctx.createLinearGradient(0, 0, 42, 0);
  leftDust.addColorStop(0, 'rgba(155, 134, 102, 0.45)');
  leftDust.addColorStop(1, 'rgba(155, 134, 102, 0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 42, 512);

  const rightDust = ctx.createLinearGradient(512, 0, 470, 0);
  rightDust.addColorStop(0, 'rgba(155, 134, 102, 0.45)');
  rightDust.addColorStop(1, 'rgba(155, 134, 102, 0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(470, 0, 42, 512);

  // White edge lines
  ctx.fillStyle = 'rgba(240, 240, 235, 0.85)';
  ctx.fillRect(20, 0, 6, 512);
  ctx.fillRect(486, 0, 6, 512);

  // Dashed yellow center divider lines
  ctx.fillStyle = '#facc15';
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(251, y, 10, 52);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set('road', tex);
  return tex;
}

// 1b. Tileable Asphalt Micro-Grain Bump Map (for realistic road light specular & surface grit)
export function getAsphaltBumpTexture() {
  if (textureCache.has('asphalt_bump')) return textureCache.get('asphalt_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 90 + Math.floor(Math.random() * 76);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 2, srgb: false, anisotropy: 4 });
  textureCache.set('asphalt_bump', tex);
  return tex;
}

// 1c. Tileable Indian Brick & Weathered Plaster Wall Bump Map (for buildings & safehouse)
export function getPlasterBumpTexture() {
  if (textureCache.has('plaster_bump')) return textureCache.get('plaster_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle brick courses underneath plaster
  ctx.strokeStyle = 'rgba(95, 95, 95, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const off = (y / 24) % 2 === 0 ? 0 : 24;
    for (let x = off; x < 256; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 24);
      ctx.stroke();
    }
  }
  // Fine stucco sand grain
  for (let i = 0; i < 4200; i++) {
    const v = 105 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 3, repeatY: 3, srgb: false, anisotropy: 4 });
  textureCache.set('plaster_bump', tex);
  return tex;
}

// 1d. Tileable Rubber Tyre Tread Bump Texture (for bikes, cars, autos & trucks)
export function getTireTreadTexture() {
  if (textureCache.has('tire_tread')) return textureCache.get('tire_tread');
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 5;
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(64, y + 10);
    ctx.lineTo(120, y);
    ctx.stroke();
  }
  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 6, srgb: false, anisotropy: 4 });
  textureCache.set('tire_tread', tex);
  return tex;
}

// 1e. Tileable Mitti/Grass Soil Relief Bump Map (for island terrain PBR depth)
export function getTerrainBumpTexture() {
  if (textureCache.has('terrain_bump')) return textureCache.get('terrain_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 86 + Math.floor(Math.random() * 88);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 160, repeatY: 160, srgb: false, anisotropy: 4 });
  textureCache.set('terrain_bump', tex);
  return tex;
}

// 2. Indian Yellow-Black Painted Curb Texture
export function getCurbTexture() {
  if (textureCache.has('curb')) return textureCache.get('curb');
  const { canvas, ctx } = makeCanvas(256, 64);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#18181b';
    ctx.fillRect(i * 64, 0, 64, 64);
  }
  // Light wear
  ctx.fillStyle = 'rgba(180,160,130,0.16)';
  ctx.fillRect(0, 44, 256, 20);
  const tex = finalizeTexture(canvas, { repeatX: 8, repeatY: 1 });
  textureCache.set('curb', tex);
  return tex;
}

// 3. Interlocking Footpath Paver Tiles (classic Indian hexagonal/brick tiles)
export function getFootpathTexture() {
  if (textureCache.has('footpath')) return textureCache.get('footpath');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#9e9589';
  ctx.fillRect(0, 0, 256, 256);
  const tile = 32;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      const alt = ((x / tile) + (y / tile)) % 2 === 0;
      ctx.fillStyle = alt ? '#b3a392' : '#9b8d7e';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(60,52,44,0.35)';
      ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }
  const tex = finalizeTexture(canvas, { repeatX: 6, repeatY: 6 });
  textureCache.set('footpath', tex);
  return tex;
}

// 4. Warm Indian Earth / Grass Ground Texture
export function getGroundTexture() {
  if (textureCache.has('ground')) return textureCache.get('ground');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#8b7e62';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random();
    if (r < 0.45) ctx.fillStyle = 'rgba(112, 128, 72, 0.35)';
    else if (r < 0.8) ctx.fillStyle = 'rgba(162, 141, 106, 0.32)';
    else ctx.fillStyle = 'rgba(92, 80, 62, 0.25)';
    ctx.fillRect(x, y, 4, 4);
  }
  const tex = finalizeTexture(canvas, { repeatX: 65, repeatY: 65 });
  textureCache.set('ground', tex);
  return tex;
}

// 5. Lush Park Grass Texture
export function getGrassTexture() {
  if (textureCache.has('grass')) return textureCache.get('grass');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#4f7c3c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? '#5c8f44' : '#3f6a2f';
    ctx.fillRect(x, y, 2, 4);
  }
  const tex = finalizeTexture(canvas, { repeatX: 16, repeatY: 16 });
  textureCache.set('grass', tex);
  return tex;
}

// 6. Player White Hoodie Cotton Fabric Texture (with subtle knit grain & seam shading)
export function getWhiteHoodieTexture() {
  if (textureCache.has('white_hoodie')) return textureCache.get('white_hoodie');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#f4f6f9';
  ctx.fillRect(0, 0, 256, 256);
  // Fine cotton fleece weave
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(215, 222, 232, 0.25)' : 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = 'rgba(180, 190, 205, 0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Subtle vertical stitching lines & kangaroo pocket outline
  ctx.strokeStyle = 'rgba(165, 175, 190, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 240, 240);
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set('white_hoodie', tex);
  return tex;
}

// 7. Player Blue Jeans Authentic Denim Texture (diagonal twill + subtle fade + orange topstitch)
export function getBlueJeansTexture() {
  if (textureCache.has('blue_jeans')) return textureCache.get('blue_jeans');
  const { canvas, ctx } = makeCanvas(256, 256);
  // Base indigo denim gradient (lighter fade along front thigh center)
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#1e3a5f');
  grad.addColorStop(0.35, '#2b5486');
  grad.addColorStop(0.5, '#34639c');
  grad.addColorStop(0.65, '#2b5486');
  grad.addColorStop(1, '#1d3659');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal denim twill weave
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = -256; i < 512; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  // Subtle denim grain
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(10,20,40,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
  }
  // Classic golden-orange denim side seam stitching
  ctx.strokeStyle = 'rgba(217, 146, 59, 0.72)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(10, 256);
  ctx.moveTo(246, 0);
  ctx.lineTo(246, 256);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set('blue_jeans', tex);
  return tex;
}

// 8. Indian Building Facade Texture (weathered plaster, windows with chajjas/grilles, trim)
export function getBuildingFacadeTexture(baseColor, accentColor, floors = 3) {
  const key = `facade_${baseColor}_${accentColor}_${floors}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);

  // Base painted plaster
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Monsoon weathering streaks & plaster grain
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 6);
  }
  // Roofline damp stain
  const stain = ctx.createLinearGradient(0, 0, 0, 48);
  stain.addColorStop(0, 'rgba(45, 38, 30, 0.35)');
  stain.addColorStop(1, 'rgba(45, 38, 30, 0)');
  ctx.fillStyle = stain;
  ctx.fillRect(0, 0, 512, 48);

  // Floor ledges & windows
  const floorH = 512 / floors;
  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Accent horizontal band
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, fy, 512, 12);

    // 4 windows per floor
    for (let w = 0; w < 4; w++) {
      const wx = 34 + w * 120;
      const wy = fy + floorH * 0.24;
      const ww = 74;
      const wh = floorH * 0.52;

      // Chajja (sunshade) shadow above window
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(wx - 8, wy - 6, ww + 16, 10);
      ctx.fillStyle = accentColor;
      ctx.fillRect(wx - 8, wy - 12, ww + 16, 7);

      // Window frame
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(wx, wy, ww, wh);
      // Window glass (warm interior tint or sky reflection)
      const lit = (f + w) % 3 === 0;
      ctx.fillStyle = lit ? '#4b5b6b' : '#263442';
      ctx.fillRect(wx + 5, wy + 5, ww - 10, wh - 10);

      // Classic Indian iron window grille bars
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      for (let gx = wx + 18; gx < wx + ww - 8; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, wy + 4);
        ctx.lineTo(gx, wy + wh - 4);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + wh * 0.5);
      ctx.lineTo(wx + ww - 4, wy + wh * 0.5);
      ctx.stroke();
    }
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set(key, tex);
  return tex;
}

// 9. Vibrant Indian Shop Signboard Texture (Hindi + English authentic board!)
export function getShopSignTexture({ title, hindi, subtitle, bg, fg, accent }) {
  const key = `sign_${title}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 160);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, accent || bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Decorative Indian double border
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 15, 482, 130);

  // Corner marigold motifs
  ctx.fillStyle = '#fde047';
  [[24, 24], [488, 24], [24, 136], [488, 136]].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Hindi/Devanagari top line
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(hindi, 256, 48);

  // Main English shop name
  ctx.fillStyle = fg || '#ffffff';
  ctx.font = '900 38px "Segoe UI", Impact, sans-serif';
  ctx.fillText(title, 256, 98);

  // Tagline / phone
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 18px "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 256, 132);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set(key, tex);
  return tex;
}

// 10. Striped Indian Market Tarpaulin Canopy (Tirpal)
export function getTarpaulinTexture(colorA, colorB) {
  const key = `tarp_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = ((x / stripeW) % 2 === 0) ? colorA : colorB;
    ctx.fillRect(x, 0, stripeW, 256);
  }
  // Subtle woven plastic sheen
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 2 });
  textureCache.set(key, tex);
  return tex;
}

// 11. Indian Truck Rear "HORN OK PLEASE" Folk Art Panel!
export function getTruckRearTexture() {
  if (textureCache.has('truck_rear')) return textureCache.get('truck_rear');
  const { canvas, ctx } = makeCanvas(512, 384);

  // Base vibrant saffron-orange wooden panel
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(0, 0, 512, 384);

  // Decorative bright yellow & green frame
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 484, 356);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, 460, 332);

  // Lotus / floral corner circles
  const drawFlower = (cx, cy) => {
    ctx.fillStyle = '#f43f5e';
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
  };
  drawFlower(66, 66);
  drawFlower(446, 66);
  drawFlower(66, 318);
  drawFlower(446, 318);

  // Top banner
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(108, 42, 296, 44);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALL INDIA PERMIT', 256, 72);

  // Iconic HORN OK PLEASE
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Impact, "Segoe UI", sans-serif';
  ctx.fillText('HORN', 135, 165);
  ctx.fillText('PLEASE', 378, 165);

  // Big bright OK emblem in center
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(256, 150, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Impact, sans-serif';
  ctx.fillText('OK', 256, 166);

  // Bottom Indian truck slogan
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(60, 224, 392, 46);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 25px "Segoe UI", sans-serif';
  ctx.fillText('USE DIPPER AT NIGHT', 256, 256);

  ctx.fillStyle = '#fef9c3';
  ctx.font = 'italic bold 22px "Segoe UI", sans-serif';
  ctx.fillText('★ Mera Bharat Mahan ★', 256, 322);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set('truck_rear', tex);
  return tex;
}

// 12. Indian Truck Side Painted Wooden Body
export function getTruckSideTexture(primary = '#d97706') {
  const key = `truck_side_${primary}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 256);

  // Wooden planks & steel ribs
  for (let y = 0; y < 256; y += 32) {
    ctx.strokeStyle = 'rgba(40, 20, 5, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // Decorative tricolor & diamond motifs
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 196, 512, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 176, 512, 20);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 156, 512, 20);

  // Vertical posts
  ctx.fillStyle = '#1e293b';
  for (let x = 24; x < 512; x += 84) {
    ctx.fillRect(x, 0, 10, 256);
  }

  // Painted text
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 32px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BHARAT ROADLINES • GOODS CARRIER', 256, 98);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set(key, tex);
  return tex;
}

// 13. Indian License Plate Texture (IND)
export function getLicensePlateTexture(code = 'DL 01 AB 4721', commercial = false) {
  const key = `plate_${code}_${commercial}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 64);
  ctx.fillStyle = commercial ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 58);

  // Blue IND strip
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 6, 34, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 23, 44);

  ctx.fillStyle = '#111827';
  ctx.font = '900 28px monospace';
  ctx.fillText(code, 148, 43);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set(key, tex);
  return tex;
}

// 14. Rolling Shutter Texture (partially open Indian shop shutter)
export function getShutterTexture() {
  if (textureCache.has('shutter')) return textureCache.get('shutter');
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 10) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y, 128, 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y + 7, 128, 3);
  }
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set('shutter', tex);
  return tex;
}

// 15. Shop Interior Shelf Texture (colorful Indian retail shelves)
export function getShopInteriorTexture(theme = 'kirana') {
  const key = `interior_${theme}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#e7dfd3';
  ctx.fillRect(0, 0, 256, 256);

  const palette = theme === 'saree'
    ? ['#e11d48', '#f59e0b', '#7c3aed', '#0d9488', '#ec4899', '#eab308']
    : theme === 'medical'
    ? ['#ffffff', '#38bdf8', '#22c55e', '#f43f5e', '#e2e8f0']
    : ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#a855f7'];

  for (let row = 0; row < 5; row++) {
    const sy = 20 + row * 46;
    // Wooden/metal shelf plank
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, sy + 32, 240, 7);
    // Colorful boxes/jars/folded fabrics
    let x = 14;
    while (x < 236) {
      const w = 14 + Math.floor(Math.random() * 18);
      const h = 18 + Math.floor(Math.random() * 14);
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillRect(x, sy + 32 - h, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.strokeRect(x, sy + 32 - h, w, h);
      x += w + 4;
    }
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
  textureCache.set(key, tex);
  return tex;
}


// 16. Modern Corporate Glass Curtain-Wall Facade Texture (skyline reflections + lit office windows!)
export function getCorporateFacadeTexture(tint = '#1e3a5f', mullion = '#94a3b8') {
  const key = `corp_facade_${tint}_${mullion}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);

  // Subtle reflective vertical sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, tint);
  grad.addColorStop(0.55, '#2b4c72');
  grad.addColorStop(1, '#16263d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Glass office window bays (8 cols × 10 floors per tile)
  const cols = 8;
  const rows = 10;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const litSeed = ((r * 17 + c * 31) % 11);
      if (litSeed === 0 || litSeed === 3) {
        ctx.fillStyle = 'rgba(254, 240, 180, 0.28)';
      } else if (litSeed === 5 || litSeed === 8) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      }
      ctx.fillRect(c * cw + 4, r * rh + 6, cw - 8, rh - 14);
    }
    // Horizontal spandrel floor slab band
    ctx.fillStyle = mullion;
    ctx.fillRect(0, r * rh, 512, 6);
  }

  // Vertical aluminum mullions
  ctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
  for (let c = 0; c < cols; c++) {
    ctx.fillRect(c * cw, 0, 3, 512);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 2 });
  textureCache.set(key, tex);
  return tex;
}


// 17. Realistic Soft-Feathered Headlight Road Projection Pool Texture (NO harsh polygon edges!)
// dual = true paints a natural twin-lamp low-beam throw (cars/taxis/trucks); dual = false paints a focused single beam (bikes/autos)
export function getHeadlightPoolTexture(dual = true) {
  const key = `headlight_pool_${dual ? 'dual' : 'single'}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  function drawLobe(cx, topY, rx, ry, peakAlpha) {
    ctx.save();
    ctx.translate(cx, topY);
    ctx.scale(rx, ry);
    const grad = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1);
    grad.addColorStop(0.0, `rgba(255, 247, 224, ${peakAlpha})`);
    grad.addColorStop(0.28, `rgba(255, 242, 206, ${peakAlpha * 0.72})`);
    grad.addColorStop(0.58, `rgba(255, 236, 190, ${peakAlpha * 0.28})`);
    grad.addColorStop(0.84, `rgba(255, 230, 178, ${peakAlpha * 0.06})`);
    grad.addColorStop(1.0, 'rgba(255, 228, 170, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // UV v=1 (top of canvas y=0) is near the vehicle bumper; UV v=0 (bottom y=256) is far ahead on the road!
  // Wait: PlaneGeometry mapped flat on ground has canvas y=256 at one end and y=0 at the other.
  // Let's keep the beam smoothly centered so ALL four borders have 0% alpha (zero visible quad seam ever!).
  if (dual) {
    // Dual forward low-beam lobes (softly overlapping in center, tapering gracefully with distance!)
    drawLobe(96, 138, 66, 108, 0.62);
    drawLobe(160, 138, 66, 108, 0.62);
    // Warm near-bumper hot-spots right in front of each lamp
    drawLobe(92, 208, 36, 36, 0.52);
    drawLobe(164, 208, 36, 36, 0.52);
  } else {
    // Focused single motorcycle / auto-rickshaw beam lobe
    drawLobe(128, 140, 74, 108, 0.72);
    drawLobe(128, 208, 40, 36, 0.55);
  }

  // Softly mask bottom bumper edge (y > 236) and top far edge (y < 14) to absolute 0 alpha so NO polygon border ever shows!
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createLinearGradient(0, 0, 0, 256);
  maskGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  maskGrad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  maskGrad.addColorStop(0.55, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(0.88, 'rgba(255,255,255,0.92)');
  maskGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 4 });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

// 18. Soft Radial Lens Corona Glow Texture (for crisp headlights, red tail/brake lights & amber indicators)
export function getSoftGlowTexture(r = 255, g = 245, b = 215) {
  const key = `soft_glow_${r}_${g}_${b}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, `rgba(${r},${g},${b},0.92)`);
  grad.addColorStop(0.24, `rgba(${r},${g},${b},0.52)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.16)`);
  grad.addColorStop(0.82, `rgba(${r},${g},${b},0.03)`);
  grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 1 });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

// 19. Lightweight Baked Vehicle Dashboard & Meter Cluster Texture (256x128 — zero extra geometry!)
export function getDashboardTexture() {
  if (textureCache.has('veh_dash_color')) return textureCache.get('veh_dash_color');
  const { canvas, ctx } = makeCanvas(256, 128);

  // Dark textured matte-plastic dashboard face
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 256, 128);

  // Top & bottom subtle plastic molding lines
  ctx.fillStyle = '#242a33';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 118, 256, 10);

  // Left-side Meter Cluster Binnacle (RHD Driver Side!)
  ctx.fillStyle = '#090c10';
  ctx.fillRect(10, 18, 114, 90);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 18, 114, 90);

  // Helper to draw crisp analog gauge dial (Speedo & Tachometer)
  const drawDial = (cx, cy, r, accent, label) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Tick marks around dial
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
      const rIn = i % 2 === 0 ? r - 7 : r - 4;
      ctx.strokeStyle = i >= 8 ? '#ef4444' : '#e2e8f0';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    // Center hub cap
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 16);
  };

  drawDial(40, 62, 24, '#ef4444', 'KM/H');
  drawDial(94, 62, 24, '#f59e0b', 'RPM');

  // Center Console: Twin AC Vents + Car Stereo / Infotainment Screen + Knobs
  ctx.fillStyle = '#0f1318';
  ctx.fillRect(134, 22, 54, 26);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  for (let y = 26; y <= 44; y += 5) {
    ctx.beginPath();
    ctx.moveTo(137, y);
    ctx.lineTo(185, y);
    ctx.stroke();
  }

  // Mini glowing car audio display
  ctx.fillStyle = '#0c233c';
  ctx.fillRect(136, 56, 50, 24);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FM 98.3', 161, 71);

  // 3 Climate control dials
  [142, 161, 180].forEach((kx) => {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(kx, 96, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Passenger-side glovebox + vent
  ctx.fillStyle = '#0f1318';
  ctx.fillRect(202, 24, 42, 22);
  ctx.strokeStyle = '#2d3542';
  ctx.strokeRect(198, 58, 48, 46);
  ctx.fillStyle = '#475569';
  ctx.fillRect(214, 64, 16, 5);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 2 });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set('veh_dash_color', tex);
  return tex;
}

// 20. Lightweight Baked Dashboard Bump/Normal Relief Map (256x128 — creates 3D vent/bezel depth without polygons!)
export function getDashboardBumpTexture() {
  if (textureCache.has('veh_dash_bump')) return textureCache.get('veh_dash_bump');
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 128);

  // Recessed gauge cluster & raised chrome rings
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(10, 18, 114, 90);
  ctx.strokeStyle = '#f0f0f0';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(40, 62, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(94, 62, 24, 0, Math.PI * 2); ctx.stroke();

  // Recessed AC vents & raised knobs
  ctx.fillStyle = '#303030';
  ctx.fillRect(134, 22, 54, 26);
  ctx.fillRect(202, 24, 42, 22);
  ctx.fillStyle = '#dcdcdc';
  for (let y = 26; y <= 44; y += 5) ctx.fillRect(137, y, 48, 2);
  [142, 161, 180].forEach((kx) => {
    ctx.beginPath();
    ctx.arc(kx, 96, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 2;
  ctx.strokeRect(198, 58, 48, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  textureCache.set('veh_dash_bump', tex);
  return tex;
}

// 21. Weathered Indian Residential Plaster Wall Texture (subtle color patches, rain streaks & bottom dust!)
export function getWeatheredPlasterTexture(baseHex = '#f1dec9', accentHex = '#d8bfa4', variant = 0) {
  const key = `weathered_plaster_${baseHex}_${accentHex}_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  let s = (variant + 1) * 1337 + baseHex.charCodeAt(1) * 31;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Subtle sun-faded & re-plastered tonal patches
  for (let i = 0; i < 24; i++) {
    const px = rnd() * 256;
    const py = rnd() * 220;
    const rx = 18 + rnd() * 48;
    const ry = 14 + rnd() * 34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(92,68,46,0.055)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vertical monsoon water streaks near top cornice & sills
  for (let i = 0; i < 18; i++) {
    const sx = rnd() * 256;
    const sy = rnd() * 140;
    const sw = 2 + rnd() * 6;
    const sh = 24 + rnd() * 75;
    const grad = ctx.createLinearGradient(0, sy, 0, sy + sh);
    grad.addColorStop(0, 'rgba(72,58,44,0.12)');
    grad.addColorStop(1, 'rgba(72,58,44,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, sw, sh);
  }

  // Fine sand-plaster speckles
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,32,24,0.08)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }

  // Bottom dust & monsoon splash gradient near ground plinth
  const dustGrad = ctx.createLinearGradient(0, 188, 0, 256);
  dustGrad.addColorStop(0, 'rgba(96,76,54,0)');
  dustGrad.addColorStop(0.55, 'rgba(96,76,54,0.14)');
  dustGrad.addColorStop(1, 'rgba(72,56,38,0.32)');
  ctx.fillStyle = dustGrad;
  ctx.fillRect(0, 188, 256, 68);

  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(0, 236, 256, 20);
  ctx.globalAlpha = 1.0;

  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy: 4 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

// 22. Subtle Fabric & Hoodie Cloth-Fold Bump Map (gives character clothing realistic crease depth!)
export function getClothFoldBumpTexture() {
  if (textureCache.has('cloth_fold_bump')) return textureCache.get('cloth_fold_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 16; i++) {
    const y0 = (i / 16) * 256;
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + 22);
    grad.addColorStop(0, 'rgba(205,205,205,0.22)');
    grad.addColorStop(0.5, 'rgba(60,60,60,0.24)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(128, y0 + (i % 2 === 0 ? 16 : -14), 256, y0 + 4);
    ctx.lineTo(256, y0 + 24);
    ctx.quadraticCurveTo(128, y0 + (i % 2 === 0 ? 34 : 6), 0, y0 + 20);
    ctx.closePath();
    ctx.fill();
  }

  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  textureCache.set('cloth_fold_bump', tex);
  return tex;
}
