import * as THREE from 'three';
import {
  getTerrainHeight,
  getRoadSurfaceHeight,
  getLandMask,
  getTerrainColor,
  registerFootpathStrip,
  evaluateFootpathStripHeight
} from './islandTerrain.js';
import {
  getPlasterBumpTexture,
  getWeatheredPlasterTexture,
  getWoodGrainTexture,
  getMarbleTileTexture,
  getFootpathTexture,
  getLeatherBumpTexture
} from './textures.js';
import { buildMergedMesh } from './vehicleDetails.js';
import safehouseLayout from './safehouseLayout.json';

// Player Safehouse aligned cleanly on the NORTH side of straight Residency Colony Street (z = -2520)!
// Front wall sits at world z = -2532.5, compound gate at z = -2529.7, leaving a generous 4.2m footpath before road edge (-2525.5)!
export const SAFEHOUSE_POS = { x: 3420, z: -2538.5, rotY: 0 };
export const COLONY_STREET_Z = -2520;

// Canonical Residency Colony Row House Blueprints (Single Source of Truth shared 1:1 with WorldRegistry & 2D Map!)
export const COLONY_HOUSE_BLUEPRINTS = (() => {
  const list = [];
  const northXs = [3332, 3356, 3380, 3399, 3454, 3476, 3498, 3522, 3546, 3570, 3594, 3618, 3642, 3666, 3690];
  const southXs = [3336, 3360, 3384, 3408, 3432, 3456, 3480, 3504, 3528, 3552, 3576, 3600, 3624, 3648, 3672, 3694];
  const floorsArr = [2, 1, 3, 2, 2, 1, 3, 2];

  northXs.forEach((hx, i) => {
    const idx = i;
    const floors = floorsArr[idx % 8];
    const width = 11.5 + (idx % 4) * 1.4;
    const depth = 10.2 + (idx % 3) * 1.1;
    list.push({
      id: `lm_colony_house_n_${String(i + 1).padStart(2, '0')}`,
      x: hx, z: COLONY_STREET_Z - 18.0, rotY: 0, idx, floors, width, depth, height: floors * 3.35 + 1.5
    });
  });

  southXs.forEach((hx, i) => {
    const idx = i + 17;
    const floors = floorsArr[idx % 8];
    const width = 11.5 + (idx % 4) * 1.4;
    const depth = 10.2 + (idx % 3) * 1.1;
    list.push({
      id: `lm_colony_house_s_${String(i + 1).padStart(2, '0')}`,
      x: hx, z: COLONY_STREET_Z + 18.0, rotY: Math.PI, idx, floors, width, depth, height: floors * 3.35 + 1.5
    });
  });

  return list;
})();

const FLOOR0_Y = safehouseLayout.floors.groundY; // 0.08
const FLOOR1_Y = safehouseLayout.floors.firstY;  // 3.68
const ROOF_Y = safehouseLayout.floors.roofY;     // 7.28
const STAIR_STEPS = 15;
const STAIR_Z_START = -0.70;
const STAIR_Z_END = -5.20;
const STAIR_X_CENTER = -0.55;
const STAIR_HALF_W = 0.92;

function makeFloorTileTexture(colorA = '#efeae0', colorB = '#e2dbd0', rep = 8) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);
  ctx.strokeStyle = 'rgba(100,116,139,0.26)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 64, 64);
  ctx.strokeRect(64, 0, 64, 64);
  ctx.strokeRect(0, 64, 64, 64);
  ctx.strokeRect(64, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rep, rep);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePhotoArtTexture(seed = 0) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d');
  const palettes = [
    ['#fb923c', '#fde68a', '#1e3a5f', '#14532d'],
    ['#38bdf8', '#e0f2fe', '#0f766e', '#15803d'],
    ['#f43f5e', '#fecdd3', '#312e81', '#451a03']
  ];
  const p = palettes[seed % palettes.length];
  const g = ctx.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, p[0]);
  g.addColorStop(0.55, p[1]);
  g.addColorStop(1, p[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(92, 26, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(38, 36);
  ctx.lineTo(74, 64);
  ctx.lineTo(104, 42);
  ctx.lineTo(128, 70);
  ctx.lineTo(128, 96);
  ctx.lineTo(0, 96);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: builds an authentic Indian barred Jaali / Grill Window + concrete Chhajja sunshade!
 * Appends geometry pieces into material buckets so static exterior windows merge cleanly.
 */
function pushIndianWindow(buckets, cx, cy, cz, w, h, facingAxis = 'z', faceSign = 1) {
  const isZ = facingAxis === 'z';
  const dOut = faceSign;
  // Glass pane
  buckets.glass.push({
    geo: new THREE.BoxGeometry(isZ ? w : 0.08, h, isZ ? 0.08 : w),
    pos: [cx, cy, cz]
  });
  // Dark wood window frame (top, bottom, left, right, center mullion)
  const ft = 0.07;
  if (isZ) {
    buckets.wood.push(
      { geo: new THREE.BoxGeometry(w + 0.10, ft, 0.16), pos: [cx, cy + h * 0.5, cz] },
      { geo: new THREE.BoxGeometry(w + 0.14, 0.09, 0.22), pos: [cx, cy - h * 0.5, cz + dOut * 0.03] },
      { geo: new THREE.BoxGeometry(ft, h, 0.16), pos: [cx - w * 0.5, cy, cz] },
      { geo: new THREE.BoxGeometry(ft, h, 0.16), pos: [cx + w * 0.5, cy, cz] },
      { geo: new THREE.BoxGeometry(0.05, h, 0.12), pos: [cx, cy, cz] }
    );
    // Iron Jaali / Security Grill bars (3 horizontal + 4 vertical bars!)
    for (let i = -1; i <= 1; i++) {
      buckets.iron.push({
        geo: new THREE.BoxGeometry(w - 0.04, 0.022, 0.022),
        pos: [cx, cy + i * (h * 0.26), cz + dOut * 0.08]
      });
    }
    for (let j = -1.5; j <= 1.5; j += 1) {
      buckets.iron.push({
        geo: new THREE.BoxGeometry(0.020, h - 0.04, 0.020),
        pos: [cx + j * (w * 0.24), cy, cz + dOut * 0.08]
      });
    }
    // Concrete projecting Chhajja (Indian sunshade overhang!)
    buckets.chhajja.push({
      geo: new THREE.BoxGeometry(w + 0.44, 0.10, 0.56),
      pos: [cx, cy + h * 0.5 + 0.11, cz + dOut * 0.28],
      rot: [dOut * 0.10, 0, 0]
    });
  } else {
    buckets.wood.push(
      { geo: new THREE.BoxGeometry(0.16, ft, w + 0.10), pos: [cx, cy + h * 0.5, cz] },
      { geo: new THREE.BoxGeometry(0.22, 0.09, w + 0.14), pos: [cx + dOut * 0.03, cy - h * 0.5, cz] },
      { geo: new THREE.BoxGeometry(0.16, h, ft), pos: [cx, cy, cz - w * 0.5] },
      { geo: new THREE.BoxGeometry(0.16, h, ft), pos: [cx, cy, cz + w * 0.5] },
      { geo: new THREE.BoxGeometry(0.12, h, 0.05), pos: [cx, cy, cz] }
    );
    for (let i = -1; i <= 1; i++) {
      buckets.iron.push({
        geo: new THREE.BoxGeometry(0.022, 0.022, w - 0.04),
        pos: [cx + dOut * 0.08, cy + i * (h * 0.26), cz]
      });
    }
    for (let j = -1.5; j <= 1.5; j += 1) {
      buckets.iron.push({
        geo: new THREE.BoxGeometry(0.020, h - 0.04, 0.020),
        pos: [cx + dOut * 0.08, cy, cz + j * (w * 0.24)]
      });
    }
    buckets.chhajja.push({
      geo: new THREE.BoxGeometry(0.56, 0.10, w + 0.44),
      pos: [cx + dOut * 0.28, cy + h * 0.5 + 0.11, cz],
      rot: [0, 0, -dOut * 0.10]
    });
  }
}

/**
 * Helper: builds an ornamental Indian Iron Balcony Railing with top rail, bottom rail & vertical balusters!
 */
function pushBalconyRailing(buckets, x1, z1, x2, z2, yBase, height = 1.04) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < 0.1) return;
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;
  const isX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
  // Low concrete masonry curb under railing (stops feet/objects cleanly!)
  buckets.chhajja.push({
    geo: new THREE.BoxGeometry(isX ? len : 0.16, 0.22, isX ? 0.16 : len),
    pos: [cx, yBase + 0.11, cz]
  });
  // Top & mid iron handrail bars
  buckets.iron.push(
    { geo: new THREE.BoxGeometry(isX ? len : 0.05, 0.055, isX ? 0.05 : len), pos: [cx, yBase + height, cz] },
    { geo: new THREE.BoxGeometry(isX ? len : 0.035, 0.035, isX ? 0.035 : len), pos: [cx, yBase + height * 0.56, cz] }
  );
  // Vertical iron balusters spaced every ~0.26m
  const count = Math.max(2, Math.floor(len / 0.26));
  const barH = height - 0.22;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    buckets.iron.push({
      geo: new THREE.BoxGeometry(0.024, barH, 0.024),
      pos: [THREE.MathUtils.lerp(x1, x2, t), yBase + 0.22 + barH * 0.5, THREE.MathUtils.lerp(z1, z2, t)]
    });
  }
}

/**
 * Procedural Furniture Factory for the Data-Driven JSON Interior!
 * Every floor-mounted piece is built cleanly with local origin y = 0 at its bottom (auto-snapped via Box3 too!)
 * and ALL interior meshes have castShadow=false & receiveShadow=false for blazing 60 FPS!
 */
function createFurniturePiece(item, mats, artIndex, fansOut) {
  const g = new THREE.Group();
  g.name = item.id || item.type;

  const addBox = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    return m;
  };
  const addCyl = (rt, rb, h, x, y, z, mat, seg = 10) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    return m;
  };

  switch (item.type) {
    case 'sofa': {
      // Wooden legs + base + seat cushion + angled backrest + armrests + 3 warm throw pillows
      [-1.16, 1.16].forEach((lx) => [-0.36, 0.36].forEach((lz) => addCyl(0.032, 0.026, 0.12, lx, 0.06, lz, mats.darkWood, 6)));
      addBox(2.50, 0.26, 0.86, 0, 0.25, 0, mats.sofa);
      addBox(2.26, 0.12, 0.72, 0, 0.44, 0.04, mats.sofaLight);
      addBox(2.50, 0.50, 0.20, 0, 0.65, -0.34, mats.sofa);
      addBox(0.18, 0.44, 0.86, -1.20, 0.48, 0, mats.sofa);
      addBox(0.18, 0.44, 0.86, 1.20, 0.48, 0, mats.sofa);
      [-0.76, 0, 0.76].forEach((cx) => addBox(0.42, 0.32, 0.14, cx, 0.64, -0.17, mats.cushion));
      break;
    }
    case 'center_table': {
      [-0.56, 0.56].forEach((lx) => [-0.28, 0.28].forEach((lz) => addBox(0.06, 0.40, 0.06, lx, 0.20, lz, mats.darkWood)));
      addBox(1.28, 0.05, 0.70, 0, 0.425, 0, mats.wood);
      addBox(1.06, 0.03, 0.50, 0, 0.16, 0, mats.darkWood);
      break;
    }
    case 'tv_unit': {
      // Low console cabinet + wall-mounted slim LED TV right above it!
      [-0.92, 0.92].forEach((lx) => [-0.16, 0.16].forEach((lz) => addBox(0.05, 0.10, 0.05, lx, 0.05, lz, mats.darkWood)));
      addBox(2.04, 0.44, 0.42, 0, 0.32, 0, mats.darkWood);
      addBox(0.62, 0.34, 0.02, -0.64, 0.32, 0.21, mats.wood);
      addBox(0.62, 0.34, 0.02, 0.64, 0.32, 0.21, mats.wood);
      // Set-top box on shelf
      addBox(0.32, 0.05, 0.20, 0, 0.565, 0.02, mats.matteBlack);
      // Slim LED TV + stand neck
      addBox(0.12, 0.24, 0.06, 0, 0.66, -0.06, mats.matteBlack);
      addBox(1.56, 0.88, 0.05, 0, 1.18, -0.05, mats.matteBlack);
      addBox(1.48, 0.80, 0.015, 0, 1.18, -0.018, mats.tvScreen);
      break;
    }
    case 'dining_table': {
      [-0.64, 0.64].forEach((lx) => [-0.36, 0.36].forEach((lz) => addBox(0.065, 0.72, 0.065, lx, 0.36, lz, mats.darkWood)));
      addBox(1.48, 0.06, 0.88, 0, 0.75, 0, mats.wood);
      break;
    }
    case 'balcony_table': {
      addCyl(0.04, 0.04, 0.64, 0, 0.32, 0, mats.iron, 8);
      addCyl(0.28, 0.30, 0.03, 0, 0.015, 0, mats.iron, 12);
      addCyl(0.42, 0.42, 0.04, 0, 0.66, 0, mats.wood, 14);
      break;
    }
    case 'chair': {
      [-0.19, 0.19].forEach((lx) => [-0.19, 0.19].forEach((lz) => addBox(0.042, 0.45, 0.042, lx, 0.225, lz, mats.darkWood)));
      addBox(0.45, 0.05, 0.45, 0, 0.465, 0, mats.wood);
      addBox(0.45, 0.44, 0.05, 0, 0.70, -0.20, mats.darkWood);
      break;
    }
    case 'bed': {
      // Teak frame + legs + headboard + mattress + bedspread + 2 pillows
      [-0.94, 0.94].forEach((lx) => [-0.98, 0.98].forEach((lz) => addBox(0.09, 0.18, 0.09, lx, 0.09, lz, mats.darkWood)));
      addBox(2.02, 0.28, 2.10, 0, 0.32, 0, mats.wood);
      addBox(2.04, 0.86, 0.10, 0, 0.62, -1.02, mats.darkWood); // Tall carved headboard
      addBox(1.90, 0.22, 1.96, 0, 0.57, 0.04, mats.bedSheet);
      addBox(1.92, 0.08, 1.25, 0, 0.69, 0.36, mats.bedBlanket);
      [-0.48, 0.48].forEach((px) => addBox(0.60, 0.14, 0.36, px, 0.74, -0.72, mats.pillow));
      break;
    }
    case 'side_table': {
      addBox(0.50, 0.54, 0.44, 0, 0.27, 0, mats.wood);
      addBox(0.44, 0.16, 0.02, 0, 0.38, 0.22, mats.darkWood);
      addBox(0.44, 0.16, 0.02, 0, 0.16, 0.22, mats.darkWood);
      addCyl(0.04, 0.06, 0.04, 0, 0.56, 0, mats.brass, 8);
      addCyl(0.015, 0.015, 0.16, 0, 0.64, 0, mats.brass, 6);
      addCyl(0.07, 0.12, 0.16, 0, 0.76, 0, mats.lampShade, 10);
      break;
    }
    case 'almari': {
      // Classic Indian Godrej / wooden double-door Almari with brass handles!
      addBox(1.72, 2.16, 0.64, 0, 1.08, 0, mats.darkWood);
      addBox(0.80, 1.96, 0.03, -0.42, 1.08, 0.32, mats.wood);
      addBox(0.80, 1.96, 0.03, 0.42, 1.08, 0.32, mats.wood);
      addBox(0.03, 0.18, 0.04, -0.07, 1.12, 0.35, mats.brass);
      addBox(0.03, 0.18, 0.04, 0.07, 1.12, 0.35, mats.brass);
      break;
    }
    case 'study_desk': {
      addBox(0.06, 0.74, 0.64, -0.70, 0.37, 0, mats.darkWood);
      addBox(0.38, 0.74, 0.64, 0.54, 0.37, 0, mats.darkWood);
      addBox(1.50, 0.05, 0.68, 0, 0.755, 0, mats.wood);
      // Laptop on desk
      addBox(0.36, 0.018, 0.24, -0.15, 0.79, 0.04, mats.metal);
      const lid = addBox(0.36, 0.22, 0.015, -0.15, 0.90, -0.08, mats.matteBlack);
      lid.rotation.x = -0.18;
      break;
    }
    case 'kitchen_counter': {
      addBox(3.38, 0.82, 0.66, 0, 0.41, 0, mats.cabinetWood);
      addBox(3.42, 0.06, 0.70, 0, 0.85, 0.01, mats.granite);
      break;
    }
    case 'gas_stove': {
      // Iconic Indian 2-burner stainless steel LPG gas stove!
      addBox(0.68, 0.08, 0.38, 0, 0.04, 0, mats.metal);
      [-0.18, 0.18].forEach((bx) => {
        addCyl(0.085, 0.095, 0.025, bx, 0.092, 0, mats.matteBlack, 12);
        addCyl(0.045, 0.045, 0.02, bx, 0.105, 0, mats.brass, 10);
        addCyl(0.02, 0.02, 0.03, bx, 0.04, 0.20, mats.matteBlack, 8).rotation.x = Math.PI / 2;
      });
      break;
    }
    case 'sink': {
      // Stainless steel kitchen sink basin + curved chrome goose-neck tap!
      addBox(0.56, 0.04, 0.44, 0, 0.02, 0, mats.metal);
      addBox(0.46, 0.02, 0.34, 0, 0.035, 0, mats.matteBlack);
      addCyl(0.016, 0.018, 0.24, 0, 0.14, -0.18, mats.chrome, 8);
      addBox(0.03, 0.03, 0.14, 0, 0.25, -0.11, mats.chrome);
      break;
    }
    case 'wall_cabinet': {
      addBox(3.20, 0.72, 0.34, 0, 0, 0, mats.cabinetWood);
      [-1.05, 0, 1.05].forEach((cx) => {
        addBox(0.98, 0.64, 0.02, cx, 0, 0.18, mats.wood);
        addBox(0.025, 0.12, 0.03, cx + 0.38, -0.12, 0.20, mats.chrome);
      });
      break;
    }
    case 'fridge': {
      addBox(0.78, 1.90, 0.76, 0, 0.95, 0, mats.fridgeMetal);
      addBox(0.76, 0.02, 0.02, 0, 1.32, 0.385, mats.matteBlack);
      addBox(0.03, 0.26, 0.04, -0.32, 1.56, 0.40, mats.chrome);
      addBox(0.03, 0.34, 0.04, -0.32, 0.98, 0.40, mats.chrome);
      break;
    }
    case 'commode': {
      // White glazed ceramic Western commode + cistern tank!
      addCyl(0.18, 0.14, 0.40, 0, 0.20, 0.08, mats.ceramic, 12);
      addBox(0.42, 0.07, 0.46, 0, 0.42, 0.08, mats.ceramic);
      addBox(0.42, 0.04, 0.42, 0, 0.47, 0.06, mats.ceramicLid);
      addBox(0.44, 0.46, 0.20, 0, 0.64, -0.22, mats.ceramic);
      addCyl(0.025, 0.025, 0.02, 0, 0.88, -0.22, mats.chrome, 8);
      break;
    }
    case 'washbasin': {
      // Pedestal ceramic washbasin + chrome tap
      addCyl(0.09, 0.12, 0.74, 0, 0.37, -0.02, mats.ceramic, 10);
      addBox(0.56, 0.14, 0.44, 0, 0.80, 0, mats.ceramic);
      addBox(0.42, 0.04, 0.28, 0, 0.86, 0.02, mats.ceramicLid);
      addCyl(0.016, 0.018, 0.12, 0, 0.92, -0.14, mats.chrome, 8);
      addBox(0.025, 0.025, 0.10, 0, 0.97, -0.09, mats.chrome);
      break;
    }
    case 'mirror': {
      addBox(0.68, 0.92, 0.035, 0, 0, 0, mats.darkWood);
      addBox(0.58, 0.82, 0.015, 0, 0, 0.02, mats.mirror);
      break;
    }
    case 'curtain': {
      // Brass curtain rod + two pleated fabric curtain panels flanking window!
      addCyl(0.018, 0.018, 1.96, 0, 0.92, 0, mats.brass, 8).rotation.z = Math.PI / 2;
      addBox(0.44, 1.76, 0.07, -0.72, 0.02, 0.02, mats.curtain);
      addBox(0.44, 1.76, 0.07, 0.72, 0.02, 0.02, mats.curtain);
      break;
    }
    case 'photo_frame': {
      addBox(0.86, 0.64, 0.04, 0, 0, 0, mats.darkWood);
      const artMat = new THREE.MeshStandardMaterial({ map: makePhotoArtTexture(artIndex), roughness: 0.5 });
      addBox(0.74, 0.52, 0.012, 0, 0, 0.022, artMat);
      break;
    }
    case 'tube_light': {
      addBox(1.18, 0.06, 0.07, 0, 0, 0, mats.ceramicLid);
      addCyl(0.018, 0.018, 1.12, 0, 0, 0.042, mats.lampGlow, 8).rotation.z = Math.PI / 2;
      break;
    }
    case 'ceiling_fan': {
      // Classic Indian 3-blade ceiling fan (blades spin smoothly ONLY when interior is visible!)
      addCyl(0.02, 0.02, 0.34, 0, -0.17, 0, mats.darkWood, 8);
      const rotor = new THREE.Group();
      rotor.position.y = -0.34;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), mats.darkWood);
      hub.castShadow = false;
      hub.receiveShadow = false;
      rotor.add(hub);
      for (let b = 0; b < 3; b++) {
        const ang = (b / 3) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.58), mats.wood);
        blade.position.set(Math.sin(ang) * 0.34, 0, Math.cos(ang) * 0.34);
        blade.rotation.y = ang;
        blade.castShadow = false;
        blade.receiveShadow = false;
        rotor.add(blade);
      }
      g.add(rotor);
      fansOut.push(rotor);
      break;
    }
    case 'potted_plant': {
      addCyl(0.24, 0.16, 0.38, 0, 0.19, 0, mats.terracotta, 10);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), mats.plant);
      bush.position.set(0, 0.58, 0);
      bush.castShadow = false;
      bush.receiveShadow = false;
      g.add(bush);
      break;
    }
    default:
      addBox(0.6, 0.6, 0.6, 0, 0.3, 0, mats.wood);
  }

  return g;
}

/**
 * Builds the Player's Road-Aligned 2-Floor 2BHK Indian Safehouse + Attached 2-Vehicle Garage
 * + Real Weathered Indian Exterior (NO Signboard!) + Spacious Bug-Free Balconies + JSON-Driven Interior!
 */
export function buildResidencySafehouse(parentGroup) {
  const { x, z } = SAFEHOUSE_POS;
  const baseY = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.name = 'PlayerSafehouse';
  parentGroup.add(group);

  // Exterior & Structural PBR Materials (Weathered Indian Plaster + Bump!)
  const plasterBump = getPlasterBumpTexture();
  const extPlasterTex = getWeatheredPlasterTexture('#f2dfc8', '#c68b59', 1);
  const extWallMat = new THREE.MeshStandardMaterial({
    map: extPlasterTex,
    bumpMap: plasterBump,
    bumpScale: 0.055,
    roughness: 0.86
  });
  const compoundPlasterTex = getWeatheredPlasterTexture('#e8d5bc', '#9c7a56', 4);
  const compoundWallMat = new THREE.MeshStandardMaterial({
    map: compoundPlasterTex,
    bumpMap: plasterBump,
    bumpScale: 0.06,
    roughness: 0.90
  });
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, bumpMap: plasterBump, bumpScale: 0.03, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xa14a22, roughness: 0.72 });
  const chhajjaMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc4, bumpMap: plasterBump, bumpScale: 0.04, roughness: 0.88 });
  const ironGrillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
  const marbleTex = getMarbleTileTexture('#f2ede4', '#e5ded2', 8);
  const floorMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.34, metalness: 0.06 });
  const bathTileTex = getMarbleTileTexture('#e0effe', '#cce2fa', 6);
  const bathFloorMat = new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.28, metalness: 0.08 });
  const garageFloorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, bumpMap: plasterBump, bumpScale: 0.05, roughness: 0.92 });
  const drivewayMat = new THREE.MeshStandardMaterial({ map: getFootpathTexture(), bumpMap: plasterBump, bumpScale: 0.045, roughness: 0.90 });
  const teakTex = getWoodGrainTexture('#854822', '#4a230d');
  const darkTeakTex = getWoodGrainTexture('#52260f', '#281105');
  const leatherBump = getLeatherBumpTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: teakTex, bumpMap: teakTex, bumpScale: 0.02, roughness: 0.56 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkTeakTex, bumpMap: darkTeakTex, bumpScale: 0.022, roughness: 0.52 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0xffc978,
    emissiveIntensity: 0.04,
    roughness: 0.10,
    metalness: 0.28,
    transparent: true,
    opacity: 0.44
  });
  const stairMarbleMat = new THREE.MeshStandardMaterial({ color: 0xe2ddd4, roughness: 0.36 });
  const stairRiserMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.82 });
  const tankBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.62, metalness: 0.12 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe4a8,
    emissiveIntensity: 1.2,
    roughness: 0.2
  });

  const interiorMats = {
    wood: woodMat,
    darkWood: darkWoodMat,
    cabinetWood: new THREE.MeshStandardMaterial({ color: 0x9a5b32, roughness: 0.65 }),
    sofa: new THREE.MeshStandardMaterial({ color: 0x1e3a5f, bumpMap: leatherBump, bumpScale: 0.024, roughness: 0.78 }),
    sofaLight: new THREE.MeshStandardMaterial({ color: 0x2b4c78, bumpMap: leatherBump, bumpScale: 0.024, roughness: 0.78 }),
    cushion: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.82 }),
    bedSheet: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 }),
    bedBlanket: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.86 }),
    pillow: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 }),
    granite: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.22 }),
    matteBlack: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 }),
    tvScreen: new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.14, metalness: 0.4 }),
    metal: metalMat,
    fridgeMetal: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.72 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.10, metalness: 0.94 }),
    brass: brassMat,
    ceramic: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.06 }),
    ceramicLid: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.30 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.96 }),
    curtain: new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.90 }),
    lampShade: new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.4, roughness: 0.7 }),
    lampGlow: lampGlowMat,
    iron: ironGrillMat,
    terracotta: trimMat,
    plant: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
  };

  const wallColliders = [];
  const doors = [];

  function addWallBox(minX, maxX, minZ, maxZ, yBottom, yTop, mat = extWallMat, floor = 0, addCollider = true) {
    const w = maxX - minX;
    const h = yTop - yBottom;
    const d = maxZ - minZ;
    if (w <= 0.01 || h <= 0.01 || d <= 0.01) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((minX + maxX) * 0.5, (yBottom + yTop) * 0.5, (minZ + maxZ) * 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (addCollider) {
      wallColliders.push({ floor, minX, maxX, minZ, maxZ });
    }
    return mesh;
  }

  function addHingedDoor({
    id, label, floor, floorY, axis, hingeX, hingeZ, width = 1.38, height = 2.34, inwardNormal
  }) {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, floorY, hingeZ);
    group.add(pivot);

    const doorTopY = floorY + height;
    const ceilY = floorY + 3.60;
    if (axis === 'x') {
      addWallBox(hingeX, hingeX + width, hingeZ - 0.14, hingeZ + 0.14, doorTopY, ceilY, extWallMat, floor, false);
    } else {
      addWallBox(hingeX - 0.14, hingeX + 0.14, hingeZ, hingeZ + width, doorTopY, ceilY, extWallMat, floor, false);
    }

    const leafThick = 0.08;
    const leafGeo = axis === 'x'
      ? new THREE.BoxGeometry(width - 0.04, height - 0.04, leafThick)
      : new THREE.BoxGeometry(leafThick, height - 0.04, width - 0.04);
    const leaf = new THREE.Mesh(leafGeo, woodMat);
    if (axis === 'x') leaf.position.set(width * 0.5, height * 0.5, 0);
    else leaf.position.set(0, height * 0.5, width * 0.5);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    const panelGeo = axis === 'x'
      ? new THREE.BoxGeometry(width * 0.65, height * 0.34, leafThick + 0.02)
      : new THREE.BoxGeometry(leafThick + 0.02, height * 0.34, width * 0.65);
    [height * 0.28, height * 0.70].forEach((py) => {
      const pMesh = new THREE.Mesh(panelGeo, darkWoodMat);
      if (axis === 'x') pMesh.position.set(width * 0.5, py, 0);
      else pMesh.position.set(0, py, width * 0.5);
      pivot.add(pMesh);
    });

    const handleDist = width - 0.20;
    const handleY = 1.02;
    [-1, 1].forEach((face) => {
      const plate = new THREE.Mesh(
        axis === 'x' ? new THREE.BoxGeometry(0.06, 0.18, 0.018) : new THREE.BoxGeometry(0.018, 0.18, 0.06),
        brassMat
      );
      const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8), brassMat);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), brassMat);
      if (axis === 'x') {
        plate.position.set(handleDist, handleY, face * (leafThick * 0.5 + 0.01));
        neck.rotation.x = Math.PI / 2;
        neck.position.set(handleDist, handleY, face * (leafThick * 0.5 + 0.04));
        lever.rotation.z = Math.PI / 2;
        lever.position.set(handleDist - 0.055, handleY, face * (leafThick * 0.5 + 0.072));
      } else {
        plate.position.set(face * (leafThick * 0.5 + 0.01), handleY, handleDist);
        neck.rotation.z = Math.PI / 2;
        neck.position.set(face * (leafThick * 0.5 + 0.04), handleY, handleDist);
        lever.rotation.x = Math.PI / 2;
        lever.position.set(face * (leafThick * 0.5 + 0.072), handleY, handleDist - 0.055);
      }
      pivot.add(plate, neck, lever);
    });

    const openSign = axis === 'x'
      ? (inwardNormal.z < 0 ? 1 : -1)
      : (inwardNormal.x > 0 ? 1 : -1);

    const centerLocal = axis === 'x'
      ? new THREE.Vector3(hingeX + width * 0.5, floorY, hingeZ)
      : new THREE.Vector3(hingeX, floorY, hingeZ + width * 0.5);

    const doorObj = {
      id,
      label,
      floor,
      floorY,
      axis,
      hingeLocal: new THREE.Vector3(hingeX, floorY, hingeZ),
      centerLocal,
      width,
      handleDist,
      handleY,
      inwardNormal: inwardNormal.clone().normalize(),
      openSign,
      pivot,
      openAngle: 0,
      targetAngle: 0,
      isOpen: false,
      autoCloseTimer: 0,
      getHandleWorld(faceSign = 1, out = new THREE.Vector3()) {
        const ang = pivot.rotation.y;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        let lx, lz;
        if (axis === 'x') {
          const rx = handleDist - 0.04;
          const rz = faceSign * 0.085;
          lx = hingeX + rx * cosA + rz * sinA;
          lz = hingeZ - rx * sinA + rz * cosA;
        } else {
          const rx = faceSign * 0.085;
          const rz = handleDist - 0.04;
          lx = hingeX + rx * cosA + rz * sinA;
          lz = hingeZ - rx * sinA + rz * cosA;
        }
        return out.set(x + lx, baseY + floorY + handleY, z + lz);
      }
    };

    const colBox = axis === 'x'
      ? { floor, minX: hingeX, maxX: hingeX + width, minZ: hingeZ - 0.14, maxZ: hingeZ + 0.14, doorRef: doorObj }
      : { floor, minX: hingeX - 0.14, maxX: hingeX + 0.14, minZ: hingeZ, maxZ: hingeZ + width, doorRef: doorObj };
    wallColliders.push(colBox);
    doors.push(doorObj);
    return doorObj;
  }

  // ===========================================================================
  // 1. COMPOUND APRON, ENTRY STEPS, COMPOUND WALL & IRON GATE (NO SIGNBOARD!)
  // ===========================================================================
  // Clean driveway & yard apron connecting house/garage straight onto Colony Street footpath!
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.14, 7.6), drivewayMat);
  driveway.position.set(3.8, -0.02, 9.2);
  driveway.receiveShadow = true;
  group.add(driveway);

  // Main House Ground Floor Marble Slab (14.2m × 12.2m) + Bathroom Blue Tile Accent
  const gFloorSlab = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.24, 12.2), floorMat);
  gFloorSlab.position.set(0, FLOOR0_Y - 0.12, 0);
  gFloorSlab.receiveShadow = true;
  group.add(gFloorSlab);

  const bathFloorTile = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.02, 2.8), bathFloorMat);
  bathFloorTile.position.set(4.5, FLOOR0_Y + 0.004, 4.5);
  bathFloorTile.receiveShadow = true;
  group.add(bathFloorTile);

  // Front Porch Verandah + 2 Wide Marble Entry Steps (leading smoothly from yard to front door!)
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 2.6), stairMarbleMat);
  porchFloor.position.set(-3.5, FLOOR0_Y - 0.11, 7.3);
  porchFloor.receiveShadow = true;
  group.add(porchFloor);

  const entryStep = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.10, 0.45), stairRiserMat);
  entryStep.position.set(-2.25, FLOOR0_Y - 0.07, 8.80);
  entryStep.receiveShadow = true;
  group.add(entryStep);

  // Decorative Fluted Porch Pillars supporting the spacious Front Balcony above (NO nameplate!)
  [-6.6, -3.5, -0.4].forEach((px) => {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.32, 0.40), trimMat);
    colBase.position.set(px, FLOOR0_Y + 0.16, 8.35);
    group.add(colBase);
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.25, 12), extWallMat);
    pCol.position.set(px, FLOOR0_Y + 1.80, 8.35);
    pCol.castShadow = true;
    pCol.receiveShadow = true;
    group.add(pCol);
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.42), chhajjaMat);
    colCap.position.set(px, FLOOR1_Y - 0.22, 8.35);
    group.add(colCap);
    wallColliders.push({ floor: 0, minX: px - 0.22, maxX: px + 0.22, minZ: 8.12, maxZ: 8.58 });
  });

  // Low Indian Compound Boundary Wall (z = +9.6) with Painted Gate Pillars & Open Driveway/Pedestrian Gate!
  // Leaves wide open entrance for front walkway (x: -3.4..-1.1) and garage driveway (x: +7.4..+14.2)!
  addWallBox(-7.4, -3.5, 9.45, 9.75, 0, 1.32, compoundWallMat, 0);
  addWallBox(-1.0, 7.2, 9.45, 9.75, 0, 1.32, compoundWallMat, 0);
  addWallBox(-7.55, -7.25, -6.15, 9.75, 0, 1.32, compoundWallMat, 0); // West boundary
  // Painted terracotta coping & pillars flanking compound gates
  [[-3.5, 9.6], [-1.0, 9.6], [7.2, 9.6], [14.6, 9.6]].forEach(([gx, gz]) => {
    addWallBox(gx - 0.24, gx + 0.24, gz - 0.24, gz + 0.24, 0, 1.72, compoundWallMat, 0, true);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.58), trimMat);
    cap.position.set(gx, 1.78, gz);
    group.add(cap);
  });
  // Swung-open decorative iron gate leaves tucked neatly beside garage pillars!
  [[7.2, 8.65], [14.6, 8.65]].forEach(([gx, gz]) => {
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, 1.75), ironGrillMat);
    gateLeaf.position.set(gx, 0.76, gz);
    group.add(gateLeaf);
  });

  // Attached Garage Concrete Floor (`x ∈ [7.0, 14.6], z ∈ [-4.6, +4.8]`)
  const garageSlab = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.24, 9.5), garageFloorMat);
  garageSlab.position.set(10.8, FLOOR0_Y - 0.12, 0.1);
  garageSlab.receiveShadow = true;
  group.add(garageSlab);

  // Garage Exterior Walls (Back z=-4.6, Right x=14.6, Front Lintel Beam z=+4.65!)
  addWallBox(7.0, 14.7, -4.75, -4.45, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(14.45, 14.75, -4.6, 4.85, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(7.0, 14.7, 4.52, 4.82, FLOOR0_Y + 2.75, FLOOR1_Y, extWallMat, 0, false);
  const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.34, 0.34), metalMat);
  shutterBox.position.set(10.8, FLOOR0_Y + 2.84, 4.65);
  group.add(shutterBox);

  // Garage Workbench & Ceiling Tube Lights
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.72), darkWoodMat);
  bench.position.set(10.8, FLOOR0_Y + 0.46, -4.05);
  group.add(bench);
  [9.2, 12.4].forEach((gx) => {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.14), lampGlowMat);
    tube.position.set(gx, FLOOR1_Y - 0.22, -0.4);
    group.add(tube);
  });

  // ===========================================================================
  // 2. GROUND FLOOR WALLS (HALL, KITCHEN, BEDROOM 1, BATHROOM 1) & HINGED DOORS
  // ===========================================================================
  addWallBox(-7.15, -6.85, -6.15, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0); // West
  addWallBox(-7.15, 7.15, -6.15, -5.85, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);  // North
  // South Front Wall (z = +6.0) with MAIN ENTRY DOORWAY at x ∈ [-2.95, -1.55]
  addWallBox(-7.15, -2.95, 5.85, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(-1.55, 7.15, 5.85, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  // East Wall (x = +7.0) with INTERNAL GARAGE DOORWAY at z ∈ [+1.50, +2.88]
  addWallBox(6.85, 7.15, -6.15, 1.50, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(6.85, 7.15, 2.88, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);

  // Kitchen South Partition (z = -0.20, open archway x ∈ [-4.8, -2.4]) + East Partition (x = -1.55)
  addWallBox(-6.9, -4.8, -0.32, -0.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(-2.4, -1.55, -0.32, -0.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(-4.8, -2.4, -0.32, -0.08, FLOOR0_Y + 2.45, FLOOR1_Y, intWallMat, 0, false);
  addWallBox(-1.67, -1.45, -6.0, -0.20, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);

  // Bedroom 1 (x ∈ [2.0, 7.0], z ∈ [-6.0, +1.0])
  addWallBox(2.0, 7.0, 0.88, 1.12, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(1.88, 2.12, -6.0, -1.90, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(1.88, 2.12, -0.52, 1.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);

  // Bathroom 1 (x ∈ [2.0, 7.0], z ∈ [+3.10, +6.0]) — leaves clean corridor z ∈ [1.12, 3.00] to Garage Door!
  addWallBox(2.0, 7.0, 3.00, 3.20, FLOOR0_Y, FLOOR1_Y, intWallMat, 0); // North bathroom wall
  addWallBox(1.88, 2.12, 3.00, 3.70, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(1.88, 2.12, 4.90, 6.00, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);

  // Interactive Ground Floor Hinged Doors
  addHingedDoor({
    id: 'door_main', label: 'Main Hall Door', floor: 0, floorY: FLOOR0_Y,
    axis: 'x', hingeX: -2.95, hingeZ: 6.0, width: 1.40, inwardNormal: new THREE.Vector3(0, 0, -1)
  });
  addHingedDoor({
    id: 'door_bhk1', label: 'Bedroom 1 Door', floor: 0, floorY: FLOOR0_Y,
    axis: 'z', hingeX: 2.0, hingeZ: -1.90, width: 1.38, inwardNormal: new THREE.Vector3(1, 0, 0)
  });
  addHingedDoor({
    id: 'door_bath1', label: 'Bathroom Door', floor: 0, floorY: FLOOR0_Y,
    axis: 'z', hingeX: 2.0, hingeZ: 3.70, width: 1.20, inwardNormal: new THREE.Vector3(1, 0, 0)
  });
  addHingedDoor({
    id: 'door_garage', label: 'Garage Door', floor: 0, floorY: FLOOR0_Y,
    axis: 'z', hingeX: 7.0, hingeZ: 1.50, width: 1.38, inwardNormal: new THREE.Vector3(1, 0, 0)
  });

  // ===========================================================================
  // 3. 15-STEP MARBLE STAIRCASE (Ground Hall -> First Floor Landing)
  // ===========================================================================
  const stepRise = (FLOOR1_Y - FLOOR0_Y) / STAIR_STEPS;
  const stepRun = (STAIR_Z_START - STAIR_Z_END) / STAIR_STEPS;
  const stairWidth = STAIR_HALF_W * 2;
  for (let i = 0; i < STAIR_STEPS; i++) {
    const topY = FLOOR0_Y + (i + 1) * stepRise;
    const zFront = STAIR_Z_START - i * stepRun;
    const zBack = zFront - stepRun;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, stepRise, stepRun), stairRiserMat);
    riser.position.set(STAIR_X_CENTER, topY - stepRise * 0.5, (zFront + zBack) * 0.5);
    riser.castShadow = true;
    riser.receiveShadow = true;
    group.add(riser);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth + 0.04, 0.04, stepRun + 0.03), stairMarbleMat);
    tread.position.set(STAIR_X_CENTER, topY - 0.015, (zFront + zBack) * 0.5);
    tread.receiveShadow = true;
    group.add(tread);
  }
  const railLen = Math.hypot(STAIR_Z_START - STAIR_Z_END, FLOOR1_Y - FLOOR0_Y);
  const railAngle = Math.atan2(FLOOR1_Y - FLOOR0_Y, STAIR_Z_START - STAIR_Z_END);
  const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, railLen), darkWoodMat);
  handrail.position.set(STAIR_X_CENTER + STAIR_HALF_W - 0.04, (FLOOR0_Y + FLOOR1_Y) * 0.5 + 0.92, (STAIR_Z_START + STAIR_Z_END) * 0.5);
  handrail.rotation.x = railAngle;
  group.add(handrail);
  for (let p = 0; p <= 5; p++) {
    const t = p / 5;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.94, 8), metalMat);
    post.position.set(
      STAIR_X_CENTER + STAIR_HALF_W - 0.04,
      FLOOR0_Y + t * (FLOOR1_Y - FLOOR0_Y) + 0.47,
      THREE.MathUtils.lerp(STAIR_Z_START, STAIR_Z_END, t)
    );
    group.add(post);
  }
  wallColliders.push({ floor: 0, minX: 0.34, maxX: 0.54, minZ: -5.25, maxZ: -1.10 });

  // ===========================================================================
  // 4. FIRST FLOOR CONTINUOUS SLABS + SPACIOUS BUG-FREE BALCONIES!
  // ===========================================================================
  function addSlabPiece(minX, maxX, minZ, maxZ) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.24, maxZ - minZ), floorMat);
    m.position.set((minX + maxX) * 0.5, FLOOR1_Y - 0.12, (minZ + maxZ) * 0.5);
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  }
  // Main house upper slabs around stairwell cutout (`x ∈ [-1.52, +0.42], z ∈ [-5.20, -0.55]`)
  addSlabPiece(-7.15, -1.52, -6.15, 6.15);
  addSlabPiece(0.42, 7.15, -6.15, 6.15);
  addSlabPiece(-1.52, 0.42, -6.15, -5.20);
  addSlabPiece(-1.52, 0.42, -0.55, 6.15);

  // CONTINUOUS UNBROKEN FRONT BALCONY SLAB (`x ∈ [-6.9, -0.1], z ∈ [+5.85, +8.75]` = 6.8m × 2.9m — overlaps room threshold with ZERO gap!)
  addSlabPiece(-6.90, -0.10, 5.85, 8.75);

  // CONTINUOUS UNBROKEN SIDE TERRACE BALCONY SLAB (`x ∈ [+6.85, +14.75], z ∈ [-4.75, +4.90]` = 7.9m × 9.65m — extends 67cm past doorway z=4.23 with ZERO gap!)
  addSlabPiece(6.85, 14.75, -4.75, 4.90);

  // Top Floor Stairwell Safety Railing
  const railH = 1.02;
  addWallBox(-1.54, 0.44, -0.60, -0.48, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);
  addWallBox(-1.58, -1.46, -5.20, -0.55, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);
  addWallBox(0.36, 0.48, -5.20, -0.55, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);

  // First Floor Exterior Walls
  addWallBox(-7.15, -6.85, -6.15, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1); // West
  addWallBox(-7.15, 7.15, -6.15, -5.85, FLOOR1_Y, ROOF_Y, extWallMat, 1);  // North
  // South Front Wall with FRONT BALCONY DOORWAY at x ∈ [-4.30, -2.92]!
  addWallBox(-7.15, -4.30, 5.85, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1);
  addWallBox(-2.92, 7.15, 5.85, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1);
  // East Wall with SIDE TERRACE BALCONY DOORWAY at z ∈ [+2.85, +4.23]!
  addWallBox(6.85, 7.15, -6.15, 2.85, FLOOR1_Y, ROOF_Y, extWallMat, 1);
  addWallBox(6.85, 7.15, 4.23, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1);

  // First Floor Master Bedroom 2 Partitions (`x ∈ [2.0, 7.0], z ∈ [-6.0, +2.0]`)
  addWallBox(2.0, 7.0, 1.88, 2.12, FLOOR1_Y, ROOF_Y, intWallMat, 1);
  addWallBox(1.88, 2.12, -6.0, -0.20, FLOOR1_Y, ROOF_Y, intWallMat, 1);
  addWallBox(1.88, 2.12, 1.18, 2.08, FLOOR1_Y, ROOF_Y, intWallMat, 1);

  // Interactive First Floor Hinged Doors
  addHingedDoor({
    id: 'door_bhk2', label: 'Master Bedroom Door', floor: 1, floorY: FLOOR1_Y,
    axis: 'z', hingeX: 2.0, hingeZ: -0.20, width: 1.38, inwardNormal: new THREE.Vector3(1, 0, 0)
  });
  addHingedDoor({
    id: 'door_front_balcony', label: 'Front Balcony Door', floor: 1, floorY: FLOOR1_Y,
    axis: 'x', hingeX: -4.30, hingeZ: 6.0, width: 1.38, inwardNormal: new THREE.Vector3(0, 0, 1)
  });
  addHingedDoor({
    id: 'door_balcony', label: 'Terrace Balcony Door', floor: 1, floorY: FLOOR1_Y,
    axis: 'z', hingeX: 7.0, hingeZ: 2.85, width: 1.38, inwardNormal: new THREE.Vector3(1, 0, 0)
  });

  // BALCONY SAFETY RAILING COLLIDERS (Prevents falling off EITHER the Front Balcony OR Side Terrace!)
  // Front Balcony outer perimeter (`x ∈ [-6.85, -0.15], z ∈ [6.0, 8.65]`)
  wallColliders.push({ floor: 1, minX: -6.95, maxX: -6.72, minZ: 6.0, maxZ: 8.75 }); // West rail
  wallColliders.push({ floor: 1, minX: -0.28, maxX: -0.05, minZ: 6.0, maxZ: 8.75 }); // East rail
  wallColliders.push({ floor: 1, minX: -6.95, maxX: -0.05, minZ: 8.52, maxZ: 8.78 }); // South front rail
  // Side Terrace outer perimeter (`x ∈ [7.0, 14.65], z ∈ [-4.65, +4.80]`)
  wallColliders.push({ floor: 1, minX: 7.0, maxX: 14.75, minZ: -4.75, maxZ: -4.45 }); // North parapet
  wallColliders.push({ floor: 1, minX: 14.45, maxX: 14.75, minZ: -4.75, maxZ: 4.85 }); // East parapet
  wallColliders.push({ floor: 1, minX: 7.0, maxX: 14.75, minZ: 4.58, maxZ: 4.88 }); // South parapet

  // ===========================================================================
  // 5. REAL INDIAN EXTERIOR ARCHITECTURAL DETAILS (Merged per material — 60 FPS!)
  //    Jaali Windows + Chhajjas, Ornamental Balcony Railings, Parapet Roof, Water Tank, Cornices!
  // ===========================================================================
  const extBuckets = { glass: [], wood: [], iron: [], chhajja: [], trim: [] };

  // Front South Facade Jaali Windows + Chhajjas (Ground & 1st Floor!)
  pushIndianWindow(extBuckets, -5.1, FLOOR0_Y + 1.68, 6.08, 1.55, 1.32, 'z', 1);
  pushIndianWindow(extBuckets, 0.4, FLOOR0_Y + 1.68, 6.08, 1.45, 1.32, 'z', 1);
  pushIndianWindow(extBuckets, 4.5, FLOOR0_Y + 1.90, 6.08, 0.90, 0.72, 'z', 1); // Bathroom frosted ventilator
  pushIndianWindow(extBuckets, -5.5, FLOOR1_Y + 1.68, 6.08, 1.45, 1.32, 'z', 1);
  pushIndianWindow(extBuckets, 0.5, FLOOR1_Y + 1.68, 6.08, 1.55, 1.32, 'z', 1);
  pushIndianWindow(extBuckets, 4.5, FLOOR1_Y + 1.68, 6.08, 1.65, 1.32, 'z', 1);
  // West & East Side Windows + Chhajjas
  pushIndianWindow(extBuckets, -7.08, FLOOR0_Y + 1.68, 2.2, 1.50, 1.28, 'x', -1);
  pushIndianWindow(extBuckets, -7.08, FLOOR0_Y + 1.68, -3.2, 1.45, 1.20, 'x', -1);
  pushIndianWindow(extBuckets, -7.08, FLOOR1_Y + 1.68, 2.2, 1.50, 1.28, 'x', -1);
  pushIndianWindow(extBuckets, -7.08, FLOOR1_Y + 1.68, -3.2, 1.50, 1.28, 'x', -1);
  pushIndianWindow(extBuckets, 7.08, FLOOR1_Y + 1.68, -2.2, 1.55, 1.28, 'x', 1);

  // Ornamental Iron Railings on Front Balcony (6.6m × 2.6m) & Side Terrace (7.6m × 9.4m)!
  pushBalconyRailing(extBuckets, -6.82, 6.05, -6.82, 8.62, FLOOR1_Y, 1.06);
  pushBalconyRailing(extBuckets, -6.82, 8.62, -0.18, 8.62, FLOOR1_Y, 1.06);
  pushBalconyRailing(extBuckets, -0.18, 8.62, -0.18, 6.05, FLOOR1_Y, 1.06);
  // Side Terrace parapet + decorative iron top rail
  pushBalconyRailing(extBuckets, 7.05, -4.60, 14.58, -4.60, FLOOR1_Y, 1.06);
  pushBalconyRailing(extBuckets, 14.58, -4.60, 14.58, 4.72, FLOOR1_Y, 1.06);
  pushBalconyRailing(extBuckets, 14.58, 4.72, 7.05, 4.72, FLOOR1_Y, 1.06);

  // Decorative Horizontal Architectural Cornice Bands & Ground Plinth Trim (breaks box silhouette!)
  extBuckets.trim.push(
    { geo: new THREE.BoxGeometry(14.55, 0.20, 12.55), pos: [0, FLOOR1_Y - 0.04, 0] },
    { geo: new THREE.BoxGeometry(14.65, 0.24, 12.65), pos: [0, ROOF_Y + 0.06, 0] },
    // Front Balcony decorative roof overhang cornice
    { geo: new THREE.BoxGeometry(7.0, 0.18, 2.9), pos: [-3.5, ROOF_Y + 0.04, 7.3] }
  );
  // 3 Front Balcony decorative vertical pillars up to roof overhang
  [-6.6, -3.5, -0.4].forEach((px) => {
    extBuckets.chhajja.push({
      geo: new THREE.CylinderGeometry(0.12, 0.13, 3.45, 10),
      pos: [px, FLOOR1_Y + 1.75, 8.38]
    });
  });

  // Roof Slab + Open Parapet Wall (4 distinct parapet walls around roof perimeter instead of solid block!)
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.24, 12.4), extWallMat);
  roofSlab.position.set(0, ROOF_Y + 0.12, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  group.add(roofSlab);

  extBuckets.chhajja.push(
    { geo: new THREE.BoxGeometry(14.5, 0.92, 0.24), pos: [0, ROOF_Y + 0.68, 6.08] },
    { geo: new THREE.BoxGeometry(14.5, 0.92, 0.24), pos: [0, ROOF_Y + 0.68, -6.08] },
    { geo: new THREE.BoxGeometry(0.24, 0.92, 12.2), pos: [-7.12, ROOF_Y + 0.68, 0] },
    { geo: new THREE.BoxGeometry(0.24, 0.92, 12.2), pos: [7.12, ROOF_Y + 0.68, 0] }
  );
  extBuckets.trim.push(
    { geo: new THREE.BoxGeometry(14.62, 0.10, 0.34), pos: [0, ROOF_Y + 1.18, 6.08] },
    { geo: new THREE.BoxGeometry(14.62, 0.10, 0.34), pos: [0, ROOF_Y + 1.18, -6.08] },
    { geo: new THREE.BoxGeometry(0.34, 0.10, 12.4), pos: [-7.12, ROOF_Y + 1.18, 0] },
    { geo: new THREE.BoxGeometry(0.34, 0.10, 12.4), pos: [7.12, ROOF_Y + 1.18, 0] }
  );

  // Rooftop Stair Mumty Cabin + Brick Stand + Iconic Black Sintex Water Tank + PVC Pipe!
  const mumty = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 3.4), extWallMat);
  mumty.position.set(-0.6, ROOF_Y + 1.38, -2.8);
  mumty.castShadow = true;
  group.add(mumty);
  const mumtyRoof = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.16, 3.75), trimMat);
  mumtyRoof.position.set(-0.6, ROOF_Y + 2.60, -2.8);
  group.add(mumtyRoof);

  // Rooftop Sintex Water Tank sitting on brick plinth on top of Mumty!
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 1.5), trimMat);
  tankStand.position.set(-0.6, ROOF_Y + 2.86, -2.8);
  group.add(tankStand);
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 1.32, 16), tankBlackMat);
  waterTank.position.set(-0.6, ROOF_Y + 3.68, -2.8);
  waterTank.castShadow = true;
  group.add(waterTank);
  const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.12, 12), tankBlackMat);
  tankLid.position.set(-0.6, ROOF_Y + 4.38, -2.8);
  group.add(tankLid);
  // AC outdoor condenser box mounted cleanly on East exterior wall
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.82), metalMat);
  acUnit.position.set(7.28, FLOOR1_Y + 1.45, -4.2);
  group.add(acUnit);

  // Merge all static exterior architectural detail buckets into just 5 meshes!
  const addBucket = (arr, mat, castSh, name) => {
    const m = buildMergedMesh(arr, mat, { castShadow: castSh, receiveShadow: true, name });
    if (m) group.add(m);
    arr.forEach((p) => p.geo.dispose());
  };
  addBucket(extBuckets.glass, glassMat, false, 'HouseWindowsGlass');
  addBucket(extBuckets.wood, darkWoodMat, false, 'HouseWindowFrames');
  addBucket(extBuckets.iron, ironGrillMat, true, 'HouseJaaliAndRailings');
  addBucket(extBuckets.chhajja, chhajjaMat, true, 'HouseChhajjasAndParapet');
  addBucket(extBuckets.trim, trimMat, false, 'HouseCorniceTrim');

  // ===========================================================================
  // 6. DATA-DRIVEN JSON INTERIOR LOADER + AUTO-GROUNDING + CONSOLE VALIDATOR!
  //    (Loads ONLY when player is inside or within 28m for 60 FPS GPU savings!)
  // ===========================================================================
  const interiorRoot = new THREE.Group();
  interiorRoot.name = 'SafehouseInteriorLOD';
  group.add(interiorRoot);

  // Authentic Warm Indian Home Lighting (Tube Lights + Warm Ceiling PointLights — ONLY active when player is near/inside!)
  const tubeGeo = new THREE.BoxGeometry(1.18, 0.06, 0.09);
  const hallTube = new THREE.Mesh(tubeGeo, lampGlowMat);
  hallTube.position.set(-2.2, FLOOR0_Y + 3.25, 1.8);
  const kitchenTube = new THREE.Mesh(tubeGeo, lampGlowMat);
  kitchenTube.position.set(4.1, FLOOR0_Y + 3.25, -2.4);
  const bedTube = new THREE.Mesh(tubeGeo, lampGlowMat);
  bedTube.position.set(-2.4, FLOOR1_Y + 3.25, 1.4);
  interiorRoot.add(hallTube, kitchenTube, bedTube);

  const hallPointLight = new THREE.PointLight(0xffe1b0, 1.15, 15.5, 1.6);
  hallPointLight.position.set(-1.6, FLOOR0_Y + 2.95, 1.6);
  const upstairsPointLight = new THREE.PointLight(0xffdfb0, 1.0, 14.5, 1.6);
  upstairsPointLight.position.set(-1.8, FLOOR1_Y + 2.95, 1.2);
  const porchWarmLight = new THREE.PointLight(0xffc978, 0.4, 11.0, 1.8);
  porchWarmLight.position.set(-3.4, FLOOR0_Y + 2.85, 6.4);
  interiorRoot.add(hallPointLight, upstairsPointLight, porchWarmLight);

  function setNightLevel(nightAmt = 0) {
    const n = THREE.MathUtils.clamp(nightAmt, 0, 1);
    hallPointLight.intensity = 0.75 + n * 1.55;
    upstairsPointLight.intensity = 0.65 + n * 1.45;
    porchWarmLight.intensity = 0.08 + n * 1.35;
    lampGlowMat.emissiveIntensity = 0.95 + n * 2.1;
    glassMat.emissiveIntensity = 0.04 + n * 0.92;
  }

  const roomGroups = {};
  const roomSpecs = {};
  const ceilingFans = [];
  const interiorObjects = []; // Exposed for Debug Bounding Boxes (B key) & Auto-Validator!

  safehouseLayout.rooms.forEach((r) => {
    const rg = new THREE.Group();
    rg.name = `Room_${r.id}`;
    rg.position.set(r.origin[0], r.origin[1], r.origin[2]);
    interiorRoot.add(rg);
    roomGroups[r.id] = rg;
    roomSpecs[r.id] = r;
  });

  // Update parent matrices once so local Box3 grounding & validation is 100% exact!
  group.updateMatrixWorld(true);

  const tmpBox = new THREE.Box3();
  safehouseLayout.furniture.forEach((item, idx) => {
    const roomGroup = roomGroups[item.room];
    const roomSpec = roomSpecs[item.room];
    if (!roomGroup || !roomSpec) return;

    const obj = createFurniturePiece(item, interiorMats, idx, ceilingFans);
    obj.position.set(item.pos[0], item.pos[1], item.pos[2]);
    obj.rotation.y = item.rotY || 0;
    roomGroup.add(obj);

    // Auto-snap 'floor' & 'surface' objects strictly onto their target Y plane so ZERO floating or floor-sinking ever happens!
    obj.updateMatrixWorld(true);
    tmpBox.setFromObject(obj);
    const localMinY = tmpBox.min.y - (baseY + roomSpec.origin[1]);
    if (item.mount === 'floor') {
      const shiftY = -localMinY;
      if (Math.abs(shiftY) > 0.0005) {
        obj.position.y += shiftY;
        obj.updateMatrixWorld(true);
        tmpBox.setFromObject(obj);
      }
    } else if (item.mount === 'surface') {
      const shiftY = item.pos[1] - localMinY;
      if (Math.abs(shiftY) > 0.0005) {
        obj.position.y += shiftY;
        obj.updateMatrixWorld(true);
        tmpBox.setFromObject(obj);
      }
    }

    // Add furniture floor collider cleanly in safehouse local space!
    if (item.collide) {
      wallColliders.push({
        floor: roomSpec.floor,
        minX: tmpBox.min.x - x - 0.04,
        maxX: tmpBox.max.x - x + 0.04,
        minZ: tmpBox.min.z - z - 0.04,
        maxZ: tmpBox.max.z - z + 0.04
      });
    }

    interiorObjects.push({
      id: item.id,
      room: item.room,
      type: item.type,
      mount: item.mount,
      floor: roomSpec.floor,
      expectedY: item.mount === 'surface' ? item.pos[1] : 0,
      roomFloorWorldY: baseY + roomSpec.origin[1],
      obj
    });
  });

  /**
   * AUTO-CHECK VALIDATOR: Inspects every interior object's Box3 for floating, floor-sinking, or overlap
   * and prints a clear diagnostic report to the browser console!
   */
  function validateSafehouseLayout() {
    group.updateMatrixWorld(true);
    const issues = [];
    const boxesByRoom = {};

    for (let i = 0; i < interiorObjects.length; i++) {
      const it = interiorObjects[i];
      const box = new THREE.Box3().setFromObject(it.obj);
      const bottomOffset = box.min.y - (it.roomFloorWorldY + it.expectedY);

      if ((it.mount === 'floor' || it.mount === 'surface') && Math.abs(bottomOffset) > 0.015) {
        issues.push(`[${bottomOffset > 0 ? 'FLOATING' : 'SUNKEN'}] ${it.id} in ${it.room} (offset ${(bottomOffset * 100).toFixed(1)} cm)`);
      }

      if (it.mount === 'floor') {
        if (!boxesByRoom[it.room]) boxesByRoom[it.room] = [];
        const shrinkBox = box.clone().expandByScalar(-0.02);
        for (const prev of boxesByRoom[it.room]) {
          if (shrinkBox.intersectsBox(prev.box)) {
            issues.push(`[OVERLAP] ${it.id} overlaps ${prev.id} inside ${it.room}`);
          }
        }
        boxesByRoom[it.room].push({ id: it.id, box: shrinkBox });
      }
    }

    if (issues.length === 0) {
      console.log(`[Safehouse Auto-Check] PASS: ${interiorObjects.length} interior objects validated — 0 floating, 0 sunken, 0 overlaps.`);
    } else {
      console.warn(`[Safehouse Auto-Check] Found ${issues.length} issue(s):\n` + issues.join('\n'));
    }
    return issues;
  }
  validateSafehouseLayout();

  // ===========================================================================
  // 7. MULTI-FLOOR HEIGHT, CONTINUOUS BALCONY THRESHOLD & PROXIMITY LOD API
  // ===========================================================================
  function getFloorInfo(wx, wz, currentY) {
    const lx = wx - x;
    const lz = wz - z;
    if (lx < -7.8 || lx > 15.2 || lz < -6.6 || lz > 9.4) return null;

    const curDy = currentY - baseY;

    // 1. Staircase ramp zone (`lx ∈ [-1.52, +0.42]`, `lz ∈ [-5.38, -0.52]`)
    if (lx >= -1.52 && lx <= 0.42 && lz >= STAIR_Z_END - 0.18 && lz <= STAIR_Z_START + 0.18) {
      const t = THREE.MathUtils.clamp((STAIR_Z_START - lz) / (STAIR_Z_START - STAIR_Z_END), 0, 1);
      const stairDy = FLOOR0_Y + t * (FLOOR1_Y - FLOOR0_Y);
      return {
        y: baseY + stairDy,
        onStairs: t > 0.01 && t < 0.99,
        stairT: t,
        stepFloat: t * STAIR_STEPS,
        floor: t > 0.55 ? 1 : 0
      };
    }

    // 2. First Floor + Front Balcony + Side Terrace Balcony (with invisible ±0.20m threshold safety overlap — ZERO gap!)
    const inMainHouse = lx >= -7.15 && lx <= 7.15 && lz >= -6.15 && lz <= 6.15;
    const inFrontBalcony = lx >= -6.95 && lx <= -0.05 && lz >= 5.75 && lz <= 8.75;
    const inSideTerrace = lx >= 6.80 && lx <= 14.75 && lz >= -4.75 && lz <= 4.90;
    if ((inMainHouse || inFrontBalcony || inSideTerrace) && curDy >= 2.05) {
      return {
        y: baseY + FLOOR1_Y,
        onStairs: false,
        stairT: 0,
        stepFloat: 0,
        floor: 1
      };
    }

    // 3. Ground Floor / Attached Garage / Front Porch & Steps
    const inPorch = lx >= -6.95 && lx <= -0.05 && lz >= 5.85 && lz <= 9.10;
    if (inMainHouse || inSideTerrace || inPorch) {
      return {
        y: baseY + FLOOR0_Y,
        onStairs: false,
        stairT: 0,
        stepFloat: 0,
        floor: 0
      };
    }

    return null;
  }

  function resolveInteriorCollisions(pos, radius, skipDoorId = null) {
    const lx = pos.x - x;
    const lz = pos.z - z;
    if (lx < -8.8 || lx > 16.0 || lz < -7.5 || lz > 10.6) return;

    const dy = pos.y - baseY;
    const curFloor = dy >= 2.15 ? 1 : 0;

    for (let i = 0; i < wallColliders.length; i++) {
      const c = wallColliders[i];
      if (c.floor !== curFloor && c.floor !== -1) continue;
      if (c.doorRef) {
        if (c.doorRef.id === skipDoorId) continue;
        if (Math.abs(c.doorRef.openAngle) > 0.55) continue;
      }

      const cx = THREE.MathUtils.clamp(pos.x - x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(pos.z - z, c.minZ, c.maxZ);
      const dx = (pos.x - x) - cx;
      const dz = (pos.z - z) - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          const dL = Math.abs((pos.x - x) - c.minX);
          const dR = Math.abs(c.maxX - (pos.x - x));
          const dT = Math.abs((pos.z - z) - c.minZ);
          const dB = Math.abs(c.maxZ - (pos.z - z));
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) pos.x = x + c.minX - radius;
          else if (m === dR) pos.x = x + c.maxX + radius;
          else if (m === dT) pos.z = z + c.minZ - radius;
          else pos.z = z + c.maxZ + radius;
        }
      }
    }
  }

  function updateDoors(dt, playerWorldPos, activeDoorAnimId = null) {
    // Proximity Interior LOD: only render furniture & spin fans when player is near/inside the house!
    const distHome = Math.hypot(playerWorldPos.x - (x + 2), playerWorldPos.z - z);
    const showInterior = distHome < 30;
    if (interiorRoot.visible !== showInterior) {
      interiorRoot.visible = showInterior;
    }
    if (showInterior) {
      for (let f = 0; f < ceilingFans.length; f++) {
        ceilingFans[f].rotation.y += dt * 4.8;
      }
    }

    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.id === activeDoorAnimId) continue;
      if (d.isOpen) {
        const dwx = x + d.centerLocal.x;
        const dwz = z + d.centerLocal.z;
        const dist = Math.hypot(playerWorldPos.x - dwx, playerWorldPos.z - dwz);
        if (dist > 2.8) {
          d.autoCloseTimer += dt;
          if (d.autoCloseTimer > 2.2) {
            d.isOpen = false;
            d.targetAngle = 0;
            d.autoCloseTimer = 0;
          }
        } else {
          d.autoCloseTimer = 0;
        }
      }
      d.openAngle = THREE.MathUtils.lerp(d.openAngle, d.targetAngle, Math.min(1, dt * 7));
      d.pivot.rotation.y = d.openAngle;
    }
  }

  function findNearestClosedDoor(playerWorldPos, maxDist = 2.10) {
    const dy = playerWorldPos.y - baseY;
    const curFloor = dy >= 2.15 ? 1 : 0;
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.floor !== curFloor || d.isOpen) continue;
      const dwx = x + d.centerLocal.x;
      const dwz = z + d.centerLocal.z;
      const dist = Math.hypot(playerWorldPos.x - dwx, playerWorldPos.z - dwz);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  // Exact Spawn & Respawn Coordinates inside Living Hall + Garage Vehicle Initial Spawns (facing South onto Colony Street!)
  const hallSpawnPos = new THREE.Vector3(x - 2.2, baseY + FLOOR0_Y, z + 2.4);
  const garageBikeSpawn = { x: x + 9.2, y: baseY + FLOOR0_Y, z: z + 0.1, rotY: 0 };
  const garageCarSpawn = { x: x + 12.2, y: baseY + FLOOR0_Y, z: z - 0.2, rotY: 0 };
  const sphere = new THREE.Sphere(new THREE.Vector3(x + 3.5, baseY + 4, z), 26);

  return {
    x,
    z,
    baseY,
    group,
    interiorRoot,
    interiorObjects,
    sphere,
    doors,
    hallSpawnPos,
    garageBikeSpawn,
    garageCarSpawn,
    getFloorInfo,
    resolveInteriorCollisions,
    updateDoors,
    setNightLevel,
    findNearestClosedDoor,
    validateSafehouseLayout
  };
}

/**
 * REAL INDIAN RESIDENTIAL COLONY / GALI BUILDER!
 * Lines BOTH sides of Residency Colony Street (z = -2520) with 24+ varied Indian houses
 * (different heights, weathered pastel/terracotta plaster, balconies, jaali windows, chhajjas,
 * parapet roofs, rooftop black/blue Sintex tanks, compound walls, gates & steps — ZERO road overlap!)
 */
export function buildResidencyColony(parentGroup, collidersOut) {
  const colonyGroup = new THREE.Group();
  colonyGroup.name = 'ResidencyColonyStreet';
  parentGroup.add(colonyGroup);

  const plasterBump = getPlasterBumpTexture();
  const chhajjaMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c7, bumpMap: plasterBump, bumpScale: 0.04, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.70 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffc872,
    emissiveIntensity: 0.02,
    roughness: 0.12,
    metalness: 0.45
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c2e14, roughness: 0.65 });
  const footpathTex = getFootpathTexture();
  footpathTex.repeat.set(1, 1);
  const footpathMat = new THREE.MeshStandardMaterial({
    map: footpathTex,
    bumpMap: plasterBump,
    bumpScale: 0.045,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    bumpMap: plasterBump,
    bumpScale: 0.03,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const grassSliderMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: plasterBump,
    bumpScale: 0.05,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const tankBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.62 });
  const tankBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });

  // Helper: build an exact upward-facing (+Y) 3D surface grid mesh from sorted X & Z coordinates
  function buildSurfacePatch(xVals, zVals, evalFn, mat, { useTerrainColors = false, uvScale = 2.0, xRef = 0, zRef = 0 } = {}) {
    const nx = xVals.length;
    const nz = zVals.length;
    const positions = new Float32Array(nx * nz * 3);
    const uvs = new Float32Array(nx * nz * 2);
    const colors = useTerrainColors ? new Float32Array(nx * nz * 3) : null;
    const indices = [];

    for (let ix = 0; ix < nx; ix++) {
      const wx = xVals[ix];
      for (let iz = 0; iz < nz; iz++) {
        const wz = zVals[iz];
        const wy = evalFn(wx, wz, ix, iz);
        const vi = ix * nz + iz;
        positions[vi * 3] = wx;
        positions[vi * 3 + 1] = wy;
        positions[vi * 3 + 2] = wz;
        uvs[vi * 2] = (wz - zRef) / uvScale;
        uvs[vi * 2 + 1] = (wx - xRef) / uvScale;
        if (colors) {
          const lm = getLandMask(wx, wz);
          const [r, g, b] = getTerrainColor(wx, wz, wy, lm, 0.10);
          colors[vi * 3] = r;
          colors[vi * 3 + 1] = g;
          colors[vi * 3 + 2] = b;
        }
      }
    }

    for (let ix = 0; ix < nx - 1; ix++) {
      for (let iz = 0; iz < nz - 1; iz++) {
        const a = ix * nz + iz;
        const b = (ix + 1) * nz + iz;
        const c = ix * nz + (iz + 1);
        const d = (ix + 1) * nz + (iz + 1);
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Terrain-hugging raised concrete footpaths + naturally sloped grass sliders along BOTH sides of Colony Street!
  // Registered 1:1 in islandTerrain.js so vehicles, player & NPCs ride/walk cleanly ON TOP with ZERO clipping or sharp ends!
  const streetMidX = 3510;
  const xStart = 3318;
  const xEnd = 3704;
  const endSliderLen = 8.0;
  const pavedWidth = 3.25;
  const curbRampW = 0.55;
  const outerSliderW = 3.80;
  const baseStreetY = getTerrainHeight(streetMidX, COLONY_STREET_Z);

  [-1, 1].forEach((side) => {
    const zRoadEdge = COLONY_STREET_Z + side * 5.50;
    const minX = xStart - endSliderLen;
    const maxX = xEnd + endSliderLen;
    const sampleCount = 96;
    const deckSamples = new Float32Array(sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const wx = minX + (i / (sampleCount - 1)) * (maxX - minX);
      const tRoad = getTerrainHeight(wx, COLONY_STREET_Z);
      const rY = getRoadSurfaceHeight(wx, COLONY_STREET_Z, tRoad);
      const roadTop = rY > tRoad ? rY : tRoad + 0.34;
      const tMid = getTerrainHeight(wx, zRoadEdge + side * (pavedWidth * 0.5));
      deckSamples[i] = Math.max(roadTop + 0.14, tMid + 0.14);
    }

    const fpStrip = {
      side,
      xStart,
      xEnd,
      endSliderLen,
      zRoadEdge,
      pavedWidth,
      curbRampW,
      outerSliderW,
      deckSamples
    };
    registerFootpathStrip(fpStrip);

    const evalExactY = (wx, wz) => {
      const tY = getTerrainHeight(wx, wz);
      const rY = getRoadSurfaceHeight(wx, wz, tY);
      const y = evaluateFootpathStripHeight(fpStrip, wx, wz, tY, rY);
      return y > -Infinity ? y : Math.max(tY, rY);
    };

    // 1. Paved Interlocking Tile Footpath Deck (crisp world-scale UVs, hugs road profile smoothly!)
    const deckX = [];
    for (let i = 0; i <= 88; i++) deckX.push(xStart + (i / 88) * (xEnd - xStart));
    const deckOffsets = [0.22, 1.0, 2.1, pavedWidth];
    const deckZ = deckOffsets.map((d) => zRoadEdge + side * d).sort((a, b) => a - b);
    colonyGroup.add(buildSurfacePatch(
      deckX,
      deckZ,
      (wx, wz) => evalExactY(wx, wz),
      footpathMat,
      { uvScale: 2.1, xRef: xStart, zRef: zRoadEdge }
    ));

    // 2. Smooth Beveled Roadside Concrete Curb (lets bikes & cars climb effortlessly from road onto footpath!)
    const curbOffsets = [-0.26, -0.04, 0.04, 0.24];
    const curbZ = curbOffsets.map((d) => zRoadEdge + side * d).sort((a, b) => a - b);
    colonyGroup.add(buildSurfacePatch(
      deckX,
      curbZ,
      (wx, wz) => {
        const dOut = (wz - zRoadEdge) * side;
        const y = evalExactY(wx, wz);
        return dOut < -0.15 ? y - 0.04 : y + 0.012;
      },
      curbMat,
      { uvScale: 2.0, xRef: xStart, zRef: zRoadEdge }
    ));

    // 3. Natural Outer Grass Slider (smooth cubic embankment blending footpath edge seamlessly into grass ground!)
    const outerOffsets = [pavedWidth - 0.06, pavedWidth + 0.65, pavedWidth + 1.55, pavedWidth + 2.65, pavedWidth + outerSliderW, pavedWidth + outerSliderW + 0.35];
    const outerZ = outerOffsets.map((d) => zRoadEdge + side * d).sort((a, b) => a - b);
    colonyGroup.add(buildSurfacePatch(
      deckX,
      outerZ,
      (wx, wz) => {
        const dOut = (wz - zRoadEdge) * side;
        const y = evalExactY(wx, wz);
        if (dOut > pavedWidth + outerSliderW + 0.05) return getTerrainHeight(wx, wz) - 0.32;
        if (dOut >= pavedWidth + outerSliderW - 0.05) return getTerrainHeight(wx, wz) - 0.02;
        return y - 0.004;
      },
      grassSliderMat,
      { useTerrainColors: true, uvScale: 4.0, xRef: xStart, zRef: zRoadEdge }
    ));

    // 4. Natural End-Cap Grass Sliders at BOTH Ending Points (ZERO sharp corner — curves gently into grass ground!)
    const endFullOffsets = [-0.22, 0.22, 1.25, 2.35, pavedWidth, pavedWidth + 1.25, pavedWidth + 2.55, pavedWidth + outerSliderW, pavedWidth + outerSliderW + 0.35];
    const endFullZ = endFullOffsets.map((d) => zRoadEdge + side * d).sort((a, b) => a - b);

    [
      { x0: minX - 0.35, x1: xStart + 0.08, isStart: true },
      { x0: xEnd - 0.08, x1: maxX + 0.35, isStart: false }
    ].forEach(({ x0, x1, isStart }) => {
      const ex = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) ex.push(x0 + (i / steps) * (x1 - x0));
      colonyGroup.add(buildSurfacePatch(
        ex,
        endFullZ,
        (wx, wz) => {
          const dOut = (wz - zRoadEdge) * side;
          const tY = getTerrainHeight(wx, wz);
          const atBuriedEnd = (isStart && wx < minX - 0.05) || (!isStart && wx > maxX + 0.05);
          if (atBuriedEnd || dOut > pavedWidth + outerSliderW + 0.05) return tY - 0.32;
          const atGroundEdge = (isStart && wx <= minX + 0.05) || (!isStart && wx >= maxX - 0.05) || dOut >= pavedWidth + outerSliderW - 0.05;
          if (atGroundEdge) return tY - 0.02;
          return evalExactY(wx, wz) - 0.004;
        },
        grassSliderMat,
        { useTerrainColors: true, uvScale: 4.0, xRef: x0, zRef: zRoadEdge }
      ));
    });
  });

  // Diverse authentic Indian colony paint palettes (zero copy-paste look!)
  const PALETTES = [
    { wall: '#f3e5d0', accent: '#b45309', trim: 0x9a3412 }, // Warm Cream + Terracotta
    { wall: '#e2ede4', accent: '#2f6f4e', trim: 0x166534 }, // Mint Green + Forest Trim
    { wall: '#f6ddd0', accent: '#c2410c', trim: 0x9a3412 }, // Peach Plaster + Rust
    { wall: '#f5ecc8', accent: '#b45309', trim: 0x854d0e }, // Mustard Cream + Ochre
    { wall: '#dde9f4', accent: '#1d4ed8', trim: 0x1e3a8a }, // Sky Pastel + Indigo
    { wall: '#eedce2', accent: '#9f1239', trim: 0x881337 }, // Dusty Rose + Maroon
    { wall: '#ece4d7', accent: '#57534e', trim: 0x44403c }, // Stone Beige + Slate
    { wall: '#f8e6cb', accent: '#d97706', trim: 0xb45309 }  // Marigold Cream + Amber
  ];

  const wallMatCache = PALETTES.map((p, idx) => new THREE.MeshStandardMaterial({
    map: getWeatheredPlasterTexture(p.wall, p.accent, idx + 7),
    bumpMap: plasterBump,
    bumpScale: 0.055,
    roughness: 0.86
  }));
  const trimMatCache = PALETTES.map((p) => new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.72 }));

  const houseSpheres = [];

  COLONY_HOUSE_BLUEPRINTS.forEach(({ id: houseId, x: hx, z: hz, rotY, idx, floors, width: w, depth: d }) => {
    const hGroup = new THREE.Group();
    hGroup.userData.worldObjectId = houseId;
    const hy = getTerrainHeight(hx, hz);
    hGroup.position.set(hx, hy, hz);
    hGroup.rotation.y = rotY;
    colonyGroup.add(hGroup);

    const palIdx = (idx * 3 + 1) % PALETTES.length;
    const wallMat = wallMatCache[palIdx];
    const trimMat = trimMatCache[palIdx];

    // Exact canonical proportions from COLONY_HOUSE_BLUEPRINTS (1:1 match with WorldRegistry & 2D Map!)
    const floorH = 3.35;
    const totalH = floors * floorH;
    const hasBlueTank = idx % 3 === 0;
    const balcShift = (idx % 3 - 1) * (w * 0.14);
    const balcW = w * (0.48 + (idx % 2) * 0.18);

    const bWalls = [];
    const bTrim = [];
    const bChhajja = [];
    const bIron = [];
    const bGlass = [];
    const bWood = [];

    // Main multi-floor body + ground plinth + roof parapet walls + stair mumty
    bWalls.push({ geo: new THREE.BoxGeometry(w, totalH, d), pos: [0, totalH * 0.5, 0] });
    // Parapet walls on roof
    bWalls.push(
      { geo: new THREE.BoxGeometry(w + 0.12, 0.85, 0.22), pos: [0, totalH + 0.42, d * 0.5] },
      { geo: new THREE.BoxGeometry(w + 0.12, 0.85, 0.22), pos: [0, totalH + 0.42, -d * 0.5] },
      { geo: new THREE.BoxGeometry(0.22, 0.85, d), pos: [-w * 0.5, totalH + 0.42, 0] },
      { geo: new THREE.BoxGeometry(0.22, 0.85, d), pos: [w * 0.5, totalH + 0.42, 0] }
    );
    // Rooftop staircase mumty cabin
    bWalls.push({
      geo: new THREE.BoxGeometry(2.6, 2.2, 2.8),
      pos: [(idx % 2 === 0 ? -1 : 1) * (w * 0.22), totalH + 1.1, -d * 0.18]
    });

    // Front Porch / Compound Wall + Gate Pillars + Entry Steps!
    const compZ = d * 0.5 + 3.0;
    bWalls.push(
      { geo: new THREE.BoxGeometry(w * 0.34, 1.25, 0.24), pos: [-w * 0.33, 0.625, compZ] },
      { geo: new THREE.BoxGeometry(w * 0.34, 1.25, 0.24), pos: [w * 0.33, 0.625, compZ] },
      { geo: new THREE.BoxGeometry(0.24, 1.25, 3.1), pos: [-w * 0.5, 0.625, d * 0.5 + 1.55] },
      { geo: new THREE.BoxGeometry(0.24, 1.25, 3.1), pos: [w * 0.5, 0.625, d * 0.5 + 1.55] },
      { geo: new THREE.BoxGeometry(0.42, 1.65, 0.42), pos: [-w * 0.16, 0.825, compZ] },
      { geo: new THREE.BoxGeometry(0.42, 1.65, 0.42), pos: [w * 0.16, 0.825, compZ] }
    );
    bTrim.push(
      { geo: new THREE.BoxGeometry(0.52, 0.10, 0.52), pos: [-w * 0.16, 1.70, compZ] },
      { geo: new THREE.BoxGeometry(0.52, 0.10, 0.52), pos: [w * 0.16, 1.70, compZ] },
      // Entry front steps
      { geo: new THREE.BoxGeometry(2.2, 0.18, 0.9), pos: [0, 0.09, d * 0.5 + 0.45] }
    );
    // Decorative compound iron gate
    bIron.push({ geo: new THREE.BoxGeometry(w * 0.30, 1.28, 0.07), pos: [0, 0.72, compZ] });

    // Front Teak Main Door
    bWood.push({ geo: new THREE.BoxGeometry(1.32, 2.24, 0.12), pos: [0, 1.22, d * 0.5 + 0.04] });

    // Per-floor horizontal trim bands, barred Jaali windows with Chhajjas, and overhanging Balconies!
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * floorH;
      bTrim.push({ geo: new THREE.BoxGeometry(w + 0.24, 0.18, d + 0.24), pos: [0, fy + floorH, 0] });

      // Front windows flanking door / upper balconies
      const winPositions = fl === 0 ? [-w * 0.31, w * 0.31] : [-w * 0.30, 0, w * 0.30];
      winPositions.forEach((wx) => {
        pushIndianWindow(
          { glass: bGlass, wood: bWood, iron: bIron, chhajja: bChhajja },
          wx, fy + 1.65, d * 0.5 + 0.04, 1.38, 1.22, 'z', 1
        );
      });

      // Upper-floor cantilevered Indian Balcony with iron grill railing & pillars!
      if (fl >= 1) {
        const bx1 = balcShift - balcW * 0.5;
        const bx2 = balcShift + balcW * 0.5;
        const bzOut = d * 0.5 + 1.75;
        bChhajja.push({ geo: new THREE.BoxGeometry(balcW + 0.12, 0.18, 1.85), pos: [balcShift, fy - 0.06, d * 0.5 + 0.90] });
        pushBalconyRailing({ chhajja: bChhajja, iron: bIron }, bx1, d * 0.5 + 0.04, bx1, bzOut, fy, 1.0);
        pushBalconyRailing({ chhajja: bChhajja, iron: bIron }, bx1, bzOut, bx2, bzOut, fy, 1.0);
        pushBalconyRailing({ chhajja: bChhajja, iron: bIron }, bx2, bzOut, bx2, d * 0.5 + 0.04, fy, 1.0);
        // Balcony support pillars
        bChhajja.push(
          { geo: new THREE.CylinderGeometry(0.11, 0.12, floorH - 0.2, 8), pos: [bx1 + 0.12, fy + floorH * 0.5, bzOut - 0.12] },
          { geo: new THREE.CylinderGeometry(0.11, 0.12, floorH - 0.2, 8), pos: [bx2 - 0.12, fy + floorH * 0.5, bzOut - 0.12] }
        );
      }
    }

    // Merge all static house geometry by material (just 6 draw calls per detailed colony house!)
    const finishBucket = (arr, mat, castSh) => {
      const m = buildMergedMesh(arr, mat, { castShadow: castSh, receiveShadow: true });
      if (m) hGroup.add(m);
      arr.forEach((p) => p.geo.dispose());
    };
    finishBucket(bWalls, wallMat, true);
    finishBucket(bTrim, trimMat, false);
    finishBucket(bChhajja, chhajjaMat, true);
    finishBucket(bIron, ironMat, false);
    finishBucket(bGlass, glassMat, false);
    finishBucket(bWood, woodMat, false);

    // Rooftop Sintex Water Tank (Black or Blue!)
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.58, 1.20, 12),
      hasBlueTank ? tankBlueMat : tankBlackMat
    );
    tank.position.set((idx % 2 === 0 ? -1 : 1) * (w * 0.22), totalH + 2.82, -d * 0.18);
    hGroup.add(tank);

    // Register clean AABB collider (strictly behind footpath, NEVER touching road!)
    if (collidersOut) {
      collidersOut.push({
        type: 'box',
        minX: hx - w * 0.52,
        maxX: hx + w * 0.52,
        minZ: hz - d * 0.52,
        maxZ: hz + d * 0.52
      });
    }
    houseSpheres.push({ group: hGroup, sphere: new THREE.Sphere(new THREE.Vector3(hx, hy + totalH * 0.5, hz), Math.max(w, d) + 5) });
  });

  return {
    group: colonyGroup,
    houseSpheres,
    glassMat,
    sphere: new THREE.Sphere(new THREE.Vector3(streetMidX, baseStreetY + 8, COLONY_STREET_Z), 230)
  };
}
