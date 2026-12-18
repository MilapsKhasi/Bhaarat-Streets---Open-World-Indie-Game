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

// 1. Ultra-Detailed Sunlit Indian Arterial Asphalt (realistic weathered charcoal-grey tarmac, dual tire tracks, white dashed lane lines & roadside grit!)
export function getRoadTexture() {
  if (textureCache.has('road')) return textureCache.get('road');
  const { canvas, ctx } = makeCanvas(1024, 1024);

  // Authentic sunlit Indian highway charcoal-grey bitumen (matches real daylight Indian tarmac!)
  ctx.fillStyle = '#4e535b';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle macro tonal variation (sun bleaching, resurfacing patches & bitumen weathering)
  for (let i = 0; i < 55; i++) {
    const px = Math.random() * 1024;
    const py = Math.random() * 1024;
    const rw = 55 + Math.random() * 170;
    const rh = 75 + Math.random() * 230;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 46, 52, 0.16)' : 'rgba(116, 122, 132, 0.13)';
    ctx.fillRect(px, py, rw, rh);
  }

  // Polished darker dual wheel-track lanes on BOTH carriageways
  [180, 336, 688, 844].forEach((tx) => {
    const trk = ctx.createLinearGradient(tx - 58, 0, tx + 58, 0);
    trk.addColorStop(0, 'rgba(30, 34, 40, 0)');
    trk.addColorStop(0.5, 'rgba(30, 34, 40, 0.28)');
    trk.addColorStop(1, 'rgba(30, 34, 40, 0)');
    ctx.fillStyle = trk;
    ctx.fillRect(tx - 58, 0, 116, 1024);
  });

  // Fine multi-scale crushed stone aggregate (realistic granular sunlit tarmac look!)
  for (let i = 0; i < 28000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = Math.random();
    if (r < 0.14) {
      const v = 122 + Math.floor(Math.random() * 42);
      ctx.fillStyle = `rgba(${v},${v},${v - 2},0.55)`;
      ctx.fillRect(x, y, 2, 2);
    } else {
      const v = 54 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, r > 0.72 ? 3 : 2, 2);
    }
  }

  // Subtle hairline tar-sealed cracks
  ctx.strokeStyle = 'rgba(28, 30, 35, 0.55)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 8; c++) {
    let cx = 80 + Math.random() * 860;
    let cy = Math.random() * 1024;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 45;
      cy += 18 + Math.random() * 38;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Realistic sunlit warm sandy Indian roadside dust & gutter grit along both edges
  const leftDust = ctx.createLinearGradient(0, 0, 96, 0);
  leftDust.addColorStop(0, 'rgba(182, 164, 134, 0.62)');
  leftDust.addColorStop(0.45, 'rgba(168, 152, 124, 0.24)');
  leftDust.addColorStop(1, 'rgba(168, 152, 124, 0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 96, 1024);

  const rightDust = ctx.createLinearGradient(1024, 0, 928, 0);
  rightDust.addColorStop(0, 'rgba(182, 164, 134, 0.62)');
  rightDust.addColorStop(0.45, 'rgba(168, 152, 124, 0.24)');
  rightDust.addColorStop(1, 'rgba(168, 152, 124, 0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(928, 0, 96, 1024);

  // Crisp white solid outer edge lines (signature Indian NH/SH highway markings!)
  ctx.fillStyle = 'rgba(246, 248, 250, 0.90)';
  ctx.fillRect(46, 0, 14, 1024);
  ctx.fillRect(964, 0, 14, 1024);

  // White dashed sub-lane dividers on BOTH left & right carriageways (just like Indian 4-lane roads!)
  ctx.fillStyle = 'rgba(242, 245, 248, 0.72)';
  for (let y = 24; y < 1024; y += 170) {
    ctx.fillRect(262, y, 10, 82);
    ctx.fillRect(752, y, 10, 82);
  }

  // Center yellow/white divider line (covered by planted B&W median on divided arteries, visible on 2-lane streets!)
  ctx.fillStyle = '#f8d047';
  for (let y = 32; y < 1024; y += 192) {
    ctx.fillRect(503, y, 18, 104);
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = 'rgba(72, 76, 84, 0.42)';
    ctx.fillRect(500 + Math.random() * 24, Math.random() * 1024, 2, 2);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 16 });
  textureCache.set('road', tex);
  return tex;
}

// 1a1. Crisp 2-Lane Indian Internal City / Colony Street Asphalt Texture (512x512)
export function getLocalStreetTexture() {
  if (textureCache.has('local_street')) return textureCache.get('local_street');
  const { canvas, ctx } = makeCanvas(512, 512);

  // Sun-weathered medium-grey Indian urban tarmac
  ctx.fillStyle = '#535861';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(38, 42, 48, 0.14)' : 'rgba(118, 124, 134, 0.12)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 34 + Math.random() * 90, 44 + Math.random() * 120);
  }

  // Subtle 2-lane wheel tracks
  [148, 364].forEach((tx) => {
    const trk = ctx.createLinearGradient(tx - 40, 0, tx + 40, 0);
    trk.addColorStop(0, 'rgba(28, 32, 38, 0)');
    trk.addColorStop(0.5, 'rgba(28, 32, 38, 0.22)');
    trk.addColorStop(1, 'rgba(28, 32, 38, 0)');
    ctx.fillStyle = trk;
    ctx.fillRect(tx - 40, 0, 80, 512);
  });

  // Crushed stone grit
  for (let i = 0; i < 9500; i++) {
    const v = 58 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Warm roadside dust edges
  const lDust = ctx.createLinearGradient(0, 0, 52, 0);
  lDust.addColorStop(0, 'rgba(176, 158, 130, 0.56)');
  lDust.addColorStop(1, 'rgba(176, 158, 130, 0)');
  ctx.fillStyle = lDust;
  ctx.fillRect(0, 0, 52, 512);
  const rDust = ctx.createLinearGradient(512, 0, 460, 0);
  rDust.addColorStop(0, 'rgba(176, 158, 130, 0.56)');
  rDust.addColorStop(1, 'rgba(176, 158, 130, 0)');
  ctx.fillStyle = rDust;
  ctx.fillRect(460, 0, 52, 512);

  // Subtle white shoulder lines & thin dashed center stripe
  ctx.fillStyle = 'rgba(238, 240, 244, 0.78)';
  ctx.fillRect(24, 0, 7, 512);
  ctx.fillRect(481, 0, 7, 512);
  ctx.fillStyle = 'rgba(244, 244, 238, 0.58)';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(253, y, 6, 54);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 12 });
  textureCache.set('local_street', tex);
  return tex;
}

// 1a2. Crisp Black-and-White Painted Indian Highway Curb & Median Kerb Texture!
export function getBWCurbTexture() {
  if (textureCache.has('bw_curb')) return textureCache.get('bw_curb');
  const { canvas, ctx } = makeCanvas(512, 128);
  const segW = 64;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#edeff2' : '#262930';
    ctx.fillRect(i * segW, 0, segW, 128);
    // Subtle concrete mortar seam & lower dust weathering
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(i * segW, 0, 2, 128);
  }
  // Subtle dusty bottom edge where kerb meets tarmac
  const dust = ctx.createLinearGradient(0, 90, 0, 128);
  dust.addColorStop(0, 'rgba(140, 126, 104, 0)');
  dust.addColorStop(1, 'rgba(130, 116, 94, 0.48)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 90, 512, 38);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(Math.random() * 512, Math.random() * 128, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy: 8 });
  textureCache.set('bw_curb', tex);
  return tex;
}

// 1b. Ultra-Crisp Tileable Asphalt Aggregate Bump Map (512x512)
export function getAsphaltBumpTexture() {
  if (textureCache.has('asphalt_bump')) return textureCache.get('asphalt_bump');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  // Medium bitumen bumps
  for (let i = 0; i < 4000; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  // Sharp fine crushed-stone grit
  for (let i = 0; i < 18000; i++) {
    const v = 64 + Math.floor(Math.random() * 128);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 3, repeatY: 3, srgb: false, anisotropy: 8 });
  textureCache.set('asphalt_bump', tex);
  return tex;
}

// 1b2. Road Asphalt Roughness Map (tire tracks subtly glossier, dusty shoulders bone-dry matte!)
export function getAsphaltRoughnessTexture() {
  if (textureCache.has('asphalt_rough')) return textureCache.get('asphalt_rough');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#d4d4d4'; // ~0.83 base roughness
  ctx.fillRect(0, 0, 512, 512);
  // Slightly smoother polished tire tracks (~0.64 roughness catches subtle sky/headlight sheen!)
  [92, 170, 342, 420].forEach((tx) => {
    const g = ctx.createLinearGradient(tx - 28, 0, tx + 28, 0);
    g.addColorStop(0, 'rgba(155,155,155,0)');
    g.addColorStop(0.5, 'rgba(155,155,155,0.85)');
    g.addColorStop(1, 'rgba(155,155,155,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 28, 0, 56, 512);
  });
  // Dry dusty edges (~0.96 roughness)
  ctx.fillStyle = '#f5f5f5';
  ctx.fillRect(0, 0, 38, 512);
  ctx.fillRect(474, 0, 38, 512);
  for (let i = 0; i < 5000; i++) {
    const v = 180 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: false, anisotropy: 4 });
  textureCache.set('asphalt_rough', tex);
  return tex;
}

// 1c. Ultra-Detailed Tileable Brick & Stucco Plaster Wall Bump Map (512x512)
export function getPlasterBumpTexture() {
  if (textureCache.has('plaster_bump')) return textureCache.get('plaster_bump');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#868686';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle trowel sweep bands
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(210,210,210,0.12)' : 'rgba(65,65,65,0.12)';
    ctx.lineWidth = 6 + Math.random() * 14;
    ctx.beginPath();
    ctx.arc(x, y, 22 + Math.random() * 40, 0, Math.PI * 0.85);
    ctx.stroke();
  }
  // Subtle brick courses showing slightly under lime plaster
  ctx.strokeStyle = 'rgba(82, 82, 82, 0.36)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }
  // Fine sand-stucco grain
  for (let i = 0; i < 14000; i++) {
    const v = 92 + Math.floor(Math.random() * 78);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 3, repeatY: 3, srgb: false, anisotropy: 8 });
  textureCache.set('plaster_bump', tex);
  return tex;
}

// 1d. Ultra-Crisp Multi-Ribbed Rubber Tyre Tread Bump Texture (256x256 with sipes & shoulder lugs!)
export function getTireTreadTexture() {
  if (textureCache.has('tire_tread')) return textureCache.get('tire_tread');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#383838'; // Deep water grooves
  ctx.fillRect(0, 0, 256, 256);

  // Raised rubber tread blocks + directional chevron sipes
  ctx.fillStyle = '#d8d8d8';
  for (let y = 0; y < 256; y += 24) {
    // Center directional blocks
    ctx.beginPath();
    ctx.moveTo(64, y + 3);
    ctx.lineTo(120, y + 12);
    ctx.lineTo(120, y + 22);
    ctx.lineTo(64, y + 14);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(192, y + 3);
    ctx.lineTo(136, y + 12);
    ctx.lineTo(136, y + 22);
    ctx.lineTo(192, y + 14);
    ctx.closePath();
    ctx.fill();

    // Heavy shoulder lugs
    ctx.fillRect(8, y + 2, 44, 16);
    ctx.fillRect(204, y + 2, 44, 16);
  }
  // Longitudinal water drainage channels
  ctx.fillStyle = '#242424';
  ctx.fillRect(54, 0, 8, 256);
  ctx.fillRect(123, 0, 10, 256);
  ctx.fillRect(194, 0, 8, 256);

  // Rubber micro-texture
  for (let i = 0; i < 3000; i++) {
    const v = 95 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 8, srgb: false, anisotropy: 8 });
  textureCache.set('tire_tread', tex);
  return tex;
}

// 1e. Ultra-Detailed Organic Mitti / Grass / Rock Relief Bump Map (512x512)
export function getTerrainBumpTexture() {
  if (textureCache.has('terrain_bump')) return textureCache.get('terrain_bump');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  // Organic earth clumps & grass tuft clusters
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const bright = i % 2 === 0;
    g.addColorStop(0, bright ? 'rgba(200,200,200,0.28)' : 'rgba(55,55,55,0.28)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine soil pebbles & grass blade grain
  for (let i = 0; i < 18000; i++) {
    const v = 72 + Math.floor(Math.random() * 112);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
  }
  const tex = finalizeTexture(canvas, { repeatX: 190, repeatY: 190, srgb: false, anisotropy: 8 });
  textureCache.set('terrain_bump', tex);
  return tex;
}

// 1f. Neutral High-Frequency Terrain Micro-Detail Albedo Overlay (multiplies cleanly with vertex colors!)
export function getTerrainDetailTexture() {
  if (textureCache.has('terrain_detail')) return textureCache.get('terrain_detail');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#e8e8e4';
  ctx.fillRect(0, 0, 512, 512);
  // Natural patchy ground mottling (stays near neutral white so vertex-colored grass/sand/rock keep true hue!)
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 14 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,252,0.22)' : 'rgba(150,145,134,0.22)');
    g.addColorStop(1, 'rgba(232,232,228,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp grass-blade & sand-grain speckles
  for (let i = 0; i < 20000; i++) {
    const v = 192 + Math.floor(Math.random() * 62);
    ctx.fillStyle = `rgb(${v},${v},${Math.max(185, v - 4)})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
  }
  const tex = finalizeTexture(canvas, { repeatX: 190, repeatY: 190, anisotropy: 8 });
  textureCache.set('terrain_detail', tex);
  return tex;
}

// 2. Refined Weathered Indian Yellow-Black Concrete Curb Texture (512x128)
export function getCurbTexture() {
  if (textureCache.has('curb')) return textureCache.get('curb');
  const { canvas, ctx } = makeCanvas(512, 128);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e5b20d' : '#1b1d22';
    ctx.fillRect(i * 128, 0, 128, 128);
    // Concrete block vertical joint shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(i * 128, 0, 3, 128);
  }
  // Concrete pores, paint chips & tire rub marks
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(25,22,18,0.14)';
    ctx.fillRect(Math.random() * 512, Math.random() * 128, 3, 2);
  }
  // Ground-level roadside dust splash
  const dust = ctx.createLinearGradient(0, 74, 0, 128);
  dust.addColorStop(0, 'rgba(164, 144, 114, 0)');
  dust.addColorStop(1, 'rgba(148, 128, 98, 0.42)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 74, 512, 54);

  const tex = finalizeTexture(canvas, { repeatX: 8, repeatY: 1, anisotropy: 8 });
  textureCache.set('curb', tex);
  return tex;
}

// 3. Ultra-Detailed Interlocking Indian Footpath Paver Blocks (512x512 with beveled joints & subtle sand!)
export function getFootpathTexture() {
  if (textureCache.has('footpath')) return textureCache.get('footpath');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#756d63'; // Sandy joint mortar
  ctx.fillRect(0, 0, 512, 512);
  const w = 64, h = 32;
  const tones = ['#b5a594', '#a79888', '#ba9986', '#9d9184', '#b0a292'];
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * (w * 0.5);
    for (let col = -1; col <= 8; col++) {
      const x = col * w + off;
      const y = row * h;
      const idx = Math.abs((row * 7 + col * 13)) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      // Top-left bevel highlight & bottom-right bevel shadow
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      ctx.fillRect(x + 2, y + 2, 2, h - 4);
      ctx.fillStyle = 'rgba(30,25,20,0.22)';
      ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
      ctx.fillRect(x + w - 4, y + 2, 2, h - 4);
    }
  }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(35,30,24,0.09)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = finalizeTexture(canvas, { repeatX: 6, repeatY: 6, anisotropy: 8 });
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

// 6. Player White Hoodie Heavy Cotton Fleece Texture (512x512 knit weave, double-stitching & soft drapery depth!)
export function getWhiteHoodieTexture() {
  if (textureCache.has('white_hoodie')) return textureCache.get('white_hoodie');
  const { canvas, ctx } = makeCanvas(512, 512);
  const base = ctx.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, '#f7f8fa');
  base.addColorStop(0.55, '#eef1f5');
  base.addColorStop(1, '#e5e9ef');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle French-terry knit horizontal ribbing & micro cotton slub
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(202, 210, 222, 0.24)' : 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = 'rgba(188, 198, 212, 0.10)';
    ctx.fillRect(x, 0, 1, 512);
  }
  // Soft fabric crease shadows
  for (let i = 0; i < 12; i++) {
    const gy = 30 + i * 40;
    const g = ctx.createLinearGradient(0, gy, 0, gy + 24);
    g.addColorStop(0, 'rgba(150, 162, 178, 0.10)');
    g.addColorStop(1, 'rgba(150, 162, 178, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, gy, 512, 24);
  }
  // Fine double-needle hem & seam topstitching
  ctx.strokeStyle = 'rgba(152, 164, 180, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(14, 14, 484, 484);
  ctx.strokeRect(20, 20, 472, 472);
  ctx.setLineDash([]);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
  textureCache.set('white_hoodie', tex);
  return tex;
}

// 7. Player Blue Jeans Authentic Indigo Selvedge Denim Texture (512x512 twill yarns, thigh fade & golden topstitch!)
export function getBlueJeansTexture() {
  if (textureCache.has('blue_jeans')) return textureCache.get('blue_jeans');
  const { canvas, ctx } = makeCanvas(512, 512);
  // Base indigo denim with natural worn thigh fade
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#193152');
  grad.addColorStop(0.28, '#264b78');
  grad.addColorStop(0.50, '#36679f');
  grad.addColorStop(0.72, '#264b78');
  grad.addColorStop(1, '#182f4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal stonewash whiskers near hip/knee
  for (let w = 0; w < 10; w++) {
    const wy = 40 + w * 46;
    const wg = ctx.createLinearGradient(110, wy, 400, wy + 16);
    wg.addColorStop(0, 'rgba(180,210,245,0)');
    wg.addColorStop(0.5, 'rgba(180,210,245,0.10)');
    wg.addColorStop(1, 'rgba(180,210,245,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(110, wy, 290, 12);
  }

  // Crisp 3x1 diagonal indigo twill weave
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.085)';
  ctx.lineWidth = 1.2;
  for (let i = -512; i < 1024; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }
  // Micro slub indigo/white cotton warp-weft threads
  for (let i = 0; i < 11000; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(225,238,255,0.08)' : 'rgba(8,18,36,0.12)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 1);
  }
  // Authentic double golden-orange denim outseam topstitching
  ctx.strokeStyle = 'rgba(224, 152, 58, 0.82)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 4]);
  [18, 26, 486, 494].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 512);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
  textureCache.set('blue_jeans', tex);
  return tex;
}

// 8. Ultra-Detailed Indian Building Facade Texture (512x512 weathered plaster, chajja shadows, jaali grilles, sky glass!)
export function getBuildingFacadeTexture(baseColor, accentColor, floors = 3) {
  const key = `facade_${baseColor}_${accentColor}_${floors}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle limewash mottling + monsoon streaks + fine plaster grit
  for (let i = 0; i < 36; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 24 + Math.random() * 56;
    const mg = ctx.createRadialGradient(px, py, 2, px, py, rad);
    mg.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(65,52,38,0.07)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.045)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 5);
  }
  // Roofline damp stain & ground dust plinth
  const stain = ctx.createLinearGradient(0, 0, 0, 54);
  stain.addColorStop(0, 'rgba(42, 35, 28, 0.40)');
  stain.addColorStop(1, 'rgba(42, 35, 28, 0)');
  ctx.fillStyle = stain;
  ctx.fillRect(0, 0, 512, 54);

  const dust = ctx.createLinearGradient(0, 452, 0, 512);
  dust.addColorStop(0, 'rgba(84, 68, 50, 0)');
  dust.addColorStop(1, 'rgba(72, 56, 40, 0.34)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 452, 512, 60);

  const floorH = 512 / floors;
  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Molded horizontal cornice band + drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, fy + 12, 512, 8);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, fy, 512, 13);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, fy, 512, 3);

    for (let w = 0; w < 4; w++) {
      const wx = 34 + w * 120;
      const wy = fy + floorH * 0.24;
      const ww = 74;
      const wh = floorH * 0.52;

      // Chajja (sunshade) + deep cast shadow under sunshade
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(wx - 9, wy - 5, ww + 18, 12);
      ctx.fillStyle = accentColor;
      ctx.fillRect(wx - 9, wy - 13, ww + 18, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(wx - 9, wy - 13, ww + 18, 2);

      // Subtle rain drip under window sill
      ctx.fillStyle = 'rgba(50,42,34,0.14)';
      ctx.fillRect(wx - 2, wy + wh + 4, 8, 16);
      ctx.fillRect(wx + ww - 6, wy + wh + 4, 8, 16);

      // Teak window frame + stone sill
      ctx.fillStyle = '#3b241d';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#c8bfb2';
      ctx.fillRect(wx - 5, wy + wh, ww + 10, 6);

      // Realistic glass pane with diagonal sky reflection & warm interior glow
      const lit = (f + w) % 3 === 0;
      const gGlass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (lit) {
        gGlass.addColorStop(0, '#6a7c8c');
        gGlass.addColorStop(0.5, '#525f6c');
        gGlass.addColorStop(1, '#786c52');
      } else {
        gGlass.addColorStop(0, '#364b60');
        gGlass.addColorStop(0.55, '#1e2c3a');
        gGlass.addColorStop(1, '#121b26');
      }
      ctx.fillStyle = gGlass;
      ctx.fillRect(wx + 5, wy + 5, ww - 10, wh - 10);

      // Crisp diagonal glass specular reflection streak
      ctx.fillStyle = 'rgba(215, 236, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(wx + 7, wy + 6);
      ctx.lineTo(wx + 28, wy + 6);
      ctx.lineTo(wx + 12, wy + wh - 6);
      ctx.lineTo(wx + 7, wy + wh - 6);
      ctx.closePath();
      ctx.fill();

      // Classic Indian iron jaali security bars
      ctx.strokeStyle = '#18212e';
      ctx.lineWidth = 2.2;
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

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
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


// 16. Ultra-Detailed Corporate Glass Curtain-Wall Facade (sky reflections, blinds, office depth & brushed mullions!)
export function getCorporateFacadeTexture(tint = '#1e3a5f', mullion = '#94a3b8') {
  const key = `corp_facade_${tint}_${mullion}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, tint);
  grad.addColorStop(0.5, '#2b4f78');
  grad.addColorStop(1, '#132238');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal architectural sky-cloud sheen sweeping across curtain wall
  const sheen = ctx.createLinearGradient(0, 0, 512, 420);
  sheen.addColorStop(0, 'rgba(210, 236, 255, 0.22)');
  sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(0.65, 'rgba(180, 220, 255, 0.16)');
  sheen.addColorStop(1, 'rgba(10, 20, 35, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 10;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const litSeed = ((r * 17 + c * 31) % 11);
      const x0 = c * cw + 4;
      const y0 = r * rh + 7;
      const bw = cw - 8;
      const bh = rh - 14;
      if (litSeed === 0 || litSeed === 3) {
        ctx.fillStyle = 'rgba(254, 240, 185, 0.32)';
      } else if (litSeed === 5 || litSeed === 8) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      } else {
        ctx.fillStyle = 'rgba(10, 18, 32, 0.30)';
      }
      ctx.fillRect(x0, y0, bw, bh);

      // Subtle interior Venetian blinds on upper third of select bays
      if ((r + c) % 3 === 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.18)';
        for (let by = y0 + 2; by < y0 + bh * 0.45; by += 4) {
          ctx.fillRect(x0 + 2, by, bw - 4, 1.5);
        }
      }
      // Subtle top window reveal shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x0, y0, bw, 3);
    }
    // Horizontal spandrel slab band + highlight bevel
    ctx.fillStyle = mullion;
    ctx.fillRect(0, r * rh, 512, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, r * rh, 512, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, r * rh + 6, 512, 2);
  }

  // Brushed aluminum vertical mullions
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = 'rgba(220, 228, 238, 0.52)';
    ctx.fillRect(c * cw, 0, 3, 512);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.fillRect(c * cw + 3, 0, 1.5, 512);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 2, anisotropy: 8 });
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

// 23. Realistic Indian Teakwood Plank Grain Texture (for safehouse doors, furniture, beds & almaris!)
export function getWoodGrainTexture(baseHex = '#7c4421', grainHex = '#4a240e') {
  const key = `wood_grain_${baseHex}_${grainHex}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle plank bands with tonal variation
  for (let p = 0; p < 4; p++) {
    const px = p * 128;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(28,12,4,0.07)';
    ctx.fillRect(px, 0, 128, 512);
    ctx.fillStyle = 'rgba(22,10,4,0.38)';
    ctx.fillRect(px, 0, 2, 512);
  }

  // Organic flowing wood grain fibers & knots
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 140; i++) {
    const x0 = (i / 140) * 512;
    ctx.globalAlpha = 0.14 + (i % 5) * 0.04;
    ctx.lineWidth = 1 + (i % 3) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    for (let y = 0; y <= 512; y += 32) {
      const wave = Math.sin(y * 0.018 + i * 0.45) * 4.5 + Math.cos(y * 0.042 + i * 0.9) * 2;
      ctx.lineTo(x0 + wave, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;

  // Fine wood pores
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = 'rgba(30,14,4,0.12)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 6);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
  textureCache.set(key, tex);
  return tex;
}

// 24. Veined Indian Makrana Marble Floor Tile Texture (512x512 realistic mineral veins & beveled grout!)
export function getMarbleTileTexture(colorA = '#f2ede4', colorB = '#e5ded2', rep = 8) {
  const key = `marble_tile_${colorA}_${colorB}_${rep}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 512);

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillRect(256, 256, 256, 256);

  // Organic mineral marble veining across tiles
  for (let v = 0; v < 26; v++) {
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(154, 138, 114, 0.18)' : 'rgba(120, 128, 138, 0.16)';
    ctx.lineWidth = 1.2 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (Math.random() - 0.35) * 48;
      y += (Math.random() - 0.35) * 48;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Crisp beveled grout lines between 2x2 tiles
  ctx.strokeStyle = 'rgba(100, 108, 118, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeRect(258, 2, 252, 252);
  ctx.strokeRect(2, 258, 252, 252);
  ctx.strokeRect(258, 258, 252, 252);

  // Subtle glossy highlight along tile bevel edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, 246, 246);
  ctx.strokeRect(261, 5, 246, 246);
  ctx.strokeRect(5, 261, 246, 246);
  ctx.strokeRect(261, 261, 246, 246);

  const tex = finalizeTexture(canvas, { repeatX: rep, repeatY: rep, anisotropy: 8 });
  textureCache.set(key, tex);
  return tex;
}

// 25. Pebbled Leather Grain Bump Map (for bike/car seats, sofas, belts & leather trim!)
export function getLeatherBumpTexture() {
  if (textureCache.has('leather_bump')) return textureCache.get('leather_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1.2 + Math.random() * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(190,190,190,0.45)' : 'rgba(55,55,55,0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finalizeTexture(canvas, { repeatX: 3, repeatY: 3, srgb: false, anisotropy: 4 });
  textureCache.set('leather_bump', tex);
  return tex;
}

// 26. Fine Brushed Metal Bump Map (for vehicle engine blocks, rims, appliances & steel trim!)
export function getBrushedMetalBumpTexture() {
  if (textureCache.has('brushed_metal_bump')) return textureCache.get('brushed_metal_bump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 108 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1.5);
  }
  const tex = finalizeTexture(canvas, { repeatX: 2, repeatY: 2, srgb: false, anisotropy: 4 });
  textureCache.set('brushed_metal_bump', tex);
  return tex;
}

// 27. Iconic Indian Commuter Bike Livery & Side Panel Decal Textures (Hero Splendor+ & Honda CB Shine 125!)
export function getBikeDecalTexture(kind, baseHex = 0x111827, accentHex = 0xdc2626) {
  const key = `bike_decal_${kind}_${baseHex.toString(16)}_${accentHex.toString(16)}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(512, 256);

  const baseCss = '#' + baseHex.toString(16).padStart(6, '0');
  const accCss = '#' + accentHex.toString(16).padStart(6, '0');

  // Glossy painted base with subtle curved metallic sheen
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, baseCss);
  bg.addColorStop(0.35, baseCss);
  bg.addColorStop(1, '#090b0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 14, 512, 34);

  if (kind === 'splendor_tank') {
    // Classic Hero Splendor+ iconic dual parallel silver + crimson/gold speed stripes along tank flank!
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(28, 178);
    ctx.lineTo(476, 84);
    ctx.lineTo(486, 108);
    ctx.lineTo(38, 198);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accCss;
    ctx.beginPath();
    ctx.moveTo(42, 204);
    ctx.lineTo(484, 118);
    ctx.lineTo(490, 142);
    ctx.lineTo(52, 224);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(64, 228);
    ctx.lineTo(476, 152);
    ctx.lineTo(478, 162);
    ctx.lineTo(68, 236);
    ctx.closePath();
    ctx.fill();

    // Crisp red Hero H-emblem + white bold "Hero" wordmark
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(102, 54, 12, 42);
    ctx.fillRect(128, 54, 12, 42);
    ctx.fillRect(102, 70, 38, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px Arial, sans-serif';
    ctx.fillText('Hero', 152, 90);
  } else if (kind === 'splendor_panel') {
    // Iconic Splendor+ triangular side utility panel stripes + badge
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(24, 148);
    ctx.lineTo(482, 58);
    ctx.lineTo(488, 86);
    ctx.lineTo(30, 174);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accCss;
    ctx.beginPath();
    ctx.moveTo(34, 180);
    ctx.lineTo(488, 96);
    ctx.lineTo(492, 118);
    ctx.lineTo(38, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic bold 44px Arial, sans-serif';
    ctx.fillText('Splendor+', 110, 118);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('i3S  •  POWER START', 124, 212);
  } else if (kind === 'shine_tank') {
    // Honda CB Shine 125 aerodynamic sweeping metallic wing-chevron decal + bold HONDA chrome script!
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(24, 198);
    ctx.quadraticCurveTo(220, 138, 492, 62);
    ctx.lineTo(496, 98);
    ctx.quadraticCurveTo(235, 166, 36, 222);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accCss;
    ctx.beginPath();
    ctx.moveTo(46, 224);
    ctx.quadraticCurveTo(245, 170, 494, 108);
    ctx.lineTo(496, 136);
    ctx.quadraticCurveTo(255, 194, 58, 240);
    ctx.closePath();
    ctx.fill();

    // Classic Honda Wing emblem silhouette + clean metallic HONDA text
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(82, 92);
    ctx.lineTo(138, 52);
    ctx.lineTo(126, 74);
    ctx.lineTo(150, 68);
    ctx.lineTo(118, 96);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText('HONDA', 164, 92);
  } else if (kind === 'shine_panel') {
    // Honda CB Shine 125 executive side panel with sculpted chrome-red stripe + "SHINE" emblem!
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(18, 174);
    ctx.quadraticCurveTo(230, 124, 492, 62);
    ctx.lineTo(494, 92);
    ctx.quadraticCurveTo(235, 152, 24, 196);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accCss;
    ctx.beginPath();
    ctx.moveTo(30, 200);
    ctx.quadraticCurveTo(245, 156, 492, 102);
    ctx.lineTo(494, 124);
    ctx.quadraticCurveTo(250, 178, 38, 218);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic bold 52px Arial, sans-serif';
    ctx.fillText('SHINE', 120, 114);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('125  •  eSP', 298, 114);
  }

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
  textureCache.set(key, tex);
  return tex;
}

// 28. Realistic Twin-Pod Commuter Bike Meter Console Texture (Splendor+ & Honda Shine!)
export function getBikeMeterTexture(variant = 'splendor') {
  const key = `bike_meter_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const { canvas, ctx } = makeCanvas(256, 128);

  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, 256, 128);

  // Left Speedometer Dial + Right Fuel & Indicator Pod
  const drawDial = (cx, cy, r, isSpeedo) => {
    ctx.fillStyle = '#1e2430';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = variant === 'shine' ? '#cbd5e1' : '#64748b';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Tick marks
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.stroke();
    }
    // Economy green band (classic Hero Splendor / Honda Shine 40-60 km/h eco zone!)
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 9, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();

    // Needle
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - r * 0.55, cy + r * 0.35);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    if (isSpeedo) {
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(cx - 20, cy + 12, 40, 13);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('04821', cx - 16, cy + 22);
    }
  };

  drawDial(72, 66, 46, true);
  drawDial(186, 66, 40, false);

  // Neutral Green & High-Beam Blue telltale LEDs
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(132, 32, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3b82f6';
  ctx.beginPath();
  ctx.arc(132, 52, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(132, 72, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 4 });
  textureCache.set(key, tex);
  return tex;
}
