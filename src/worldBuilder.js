import * as THREE from 'three';
import { WORLD_HALF, CHUNK_SIZE, SEA_LEVEL, INDIAN_SHOPS, getDistrictAt } from './cityData.js';
import {
  getLandMask,
  getTerrainHeight,
  getTerrainSlope,
  buildIslandTerrainAndOcean
} from './islandTerrain.js';
import {
  buildCurvedRoadNetwork,
  isNearRoad
} from './roadNetwork.js';
import {
  getBuildingFacadeTexture,
  getCorporateFacadeTexture,
  getShopSignTexture,
  getTarpaulinTexture,
  getPlasterBumpTexture
} from './textures.js';
import {
  createIndianShopUnit,
  createIndianThela,
  buildSabziBazar
} from './shopsAndMarket.js';
import {
  spawnPetrolPumps,
  PETROL_PUMP_LOCATIONS
} from './petrolPump.js';
import {
  buildResidencySafehouse,
  buildResidencyColony,
  SAFEHOUSE_POS
} from './safehouse.js';

// Authentic Indian building palettes
const BUILDING_PALETTES = [
  { base: '#f3d5b5', accent: '#b45309' },
  { base: '#f8d7da', accent: '#9d174d' },
  { base: '#fef0c7', accent: '#ca8a04' },
  { base: '#d1fae5', accent: '#047857' },
  { base: '#dbeafe', accent: '#1d4ed8' },
  { base: '#fde68a', accent: '#92400e' },
  { base: '#e2e8f0', accent: '#475569' },
  { base: '#fed7aa', accent: '#c2410c' }
];

// Shared Corporate Skyscraper Materials (with crisp curtain-wall window grid textures!)
const CORP_FACADE_MATS = [
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#1e3a5f', '#cbd5e1'), roughness: 0.20, metalness: 0.58 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#2b4661', '#94a3b8'), roughness: 0.22, metalness: 0.52 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#1f3b4d', '#cbd5e1'), roughness: 0.18, metalness: 0.62 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#334155', '#e2e8f0'), roughness: 0.25, metalness: 0.48 })
];
const CORP_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.42 });
const CORP_PLAZA_MAT = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84 });
const PLINTH_MAT = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
const TANK_MAT = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 });
const IRON_MAT = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
const PLASTER_BUMP_TEX = getPlasterBumpTexture();
const COMPOUND_WALL_MAT = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.06, roughness: 0.88 });
const SHED_ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.45 });

// --- SHARED INSTANCED NATURE GEOMETRIES & MATERIALS (Lush Multi-Cluster Organic Trees, Tiny Draw Calls!) ---
function mergeRawGeos(list) {
  const positions = [];
  const normals = [];
  const indices = [];
  let vOff = 0;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const idx = g.index;
    for (let k = 0; k < pos.count; k++) {
      positions.push(pos.getX(k), pos.getY(k), pos.getZ(k));
      normals.push(norm.getX(k), norm.getY(k), norm.getZ(k));
    }
    if (idx) {
      for (let k = 0; k < idx.count; k++) indices.push(idx.getX(k) + vOff);
    } else {
      for (let k = 0; k < pos.count; k++) indices.push(k + vOff);
    }
    vOff += pos.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

// Organic forked Indian Neem/Peepal/Banyan tree trunk with 3 spreading upper boughs (1 draw call!)
const treeTrunkGeo = (() => {
  const main = new THREE.CylinderGeometry(0.28, 0.48, 4.6, 7);
  main.translate(0, 2.3, 0);
  const b1 = new THREE.CylinderGeometry(0.11, 0.22, 2.8, 6);
  b1.rotateZ(0.48);
  b1.translate(-0.75, 4.6, 0.2);
  const b2 = new THREE.CylinderGeometry(0.11, 0.21, 2.6, 6);
  b2.rotateZ(-0.44);
  b2.rotateY(0.6);
  b2.translate(0.72, 4.5, -0.35);
  const b3 = new THREE.CylinderGeometry(0.10, 0.19, 2.5, 6);
  b3.rotateX(0.42);
  b3.translate(0.1, 4.6, 0.72);
  return mergeRawGeos([main, b1, b2, b3]);
})();

// Lush 7-Cluster Organic Leafy Indian Roadside Tree Canopy (replaces simple lollipop sphere!)
const treeCrownGeo = (() => {
  const clusters = [
    { r: 2.35, sx: 1.22, sy: 0.85, sz: 1.18, x: 0.0, y: 6.45, z: 0.0 },
    { r: 1.95, sx: 1.18, sy: 0.82, sz: 1.10, x: -1.65, y: 5.45, z: 0.55 },
    { r: 1.90, sx: 1.15, sy: 0.84, sz: 1.12, x: 1.68, y: 5.55, z: -0.45 },
    { r: 1.85, sx: 1.10, sy: 0.80, sz: 1.18, x: 0.25, y: 5.35, z: 1.65 },
    { r: 1.80, sx: 1.12, sy: 0.82, sz: 1.14, x: -0.45, y: 5.45, z: -1.58 },
    { r: 1.65, sx: 1.16, sy: 0.92, sz: 1.12, x: -0.55, y: 7.45, z: 0.35 },
    { r: 1.55, sx: 1.14, sy: 0.90, sz: 1.10, x: 0.65, y: 7.35, z: -0.35 }
  ];
  const geos = clusters.map((c) => {
    const g = new THREE.DodecahedronGeometry(c.r, 1);
    g.scale(c.sx, c.sy, c.sz);
    g.translate(c.x, c.y, c.z);
    return g;
  });
  return mergeRawGeos(geos);
})();

const pineTrunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4.6, 6);
pineTrunkGeo.translate(0, 2.3, 0);
const pineConeLowGeo = new THREE.ConeGeometry(2.45, 5.4, 7);
pineConeLowGeo.translate(0, 5.6, 0);
const pineConeTopGeo = new THREE.ConeGeometry(1.65, 4.4, 7);
pineConeTopGeo.translate(0, 8.2, 0);

const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 8.4, 6);
palmTrunkGeo.translate(0, 4.2, 0);
palmTrunkGeo.rotateX(0.12);
// Pre-merged single 6-frond star canopy geometry for 1-draw-call instanced palm crowns!
const palmCrownGeo = (() => {
  const fronds = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.BoxGeometry(0.62, 0.14, 3.8);
    frond.rotateX(0.38);
    frond.translate(0, 0, 1.8);
    frond.rotateY(a);
    frond.translate(0, 8.05, 0.95);
    fronds.push(frond);
  }
  return mergeRawGeos(fronds);
})();

// Multi-lobe organic Indian roadside shrub bush!
const bushGeo = (() => {
  const b1 = new THREE.DodecahedronGeometry(1.15, 1);
  b1.scale(1.25, 0.72, 1.15);
  b1.translate(0, 0.56, 0);
  const b2 = new THREE.DodecahedronGeometry(0.85, 1);
  b2.scale(1.1, 0.78, 1.05);
  b2.translate(0.75, 0.45, 0.35);
  const b3 = new THREE.DodecahedronGeometry(0.80, 1);
  b3.scale(1.05, 0.74, 1.12);
  b3.translate(-0.70, 0.42, -0.25);
  return mergeRawGeos([b1, b2, b3]);
})();

const rockGeo = new THREE.DodecahedronGeometry(2.6, 1);
rockGeo.scale(1.32, 0.68, 1.12);

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d26, roughness: 0.95 });
const pineBarkMat = new THREE.MeshStandardMaterial({ color: 0x4a311e, roughness: 0.95 });
const palmBarkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3d, roughness: 0.95 });
const treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
const pineFoliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90 });
const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.82 });
const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });

// Beach & Boat shared materials
const shackWoodMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.88 });
const thatchMat = new THREE.MeshStandardMaterial({ color: 0xc8a165, roughness: 0.96 });
const boatHullMats = [
  new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 }),
  new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }),
  new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 }),
  new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
];
const umbrellaMats = [
  new THREE.MeshStandardMaterial({ map: getTarpaulinTexture('#dc2626', '#ffffff'), roughness: 0.75 }),
  new THREE.MeshStandardMaterial({ map: getTarpaulinTexture('#0284c7', '#fef08a'), roughness: 0.75 }),
  new THREE.MeshStandardMaterial({ map: getTarpaulinTexture('#16a34a', '#ffffff'), roughness: 0.75 }),
  new THREE.MeshStandardMaterial({ map: getTarpaulinTexture('#f97316', '#ffffff'), roughness: 0.75 })
];
const whiteChairMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

// --- SHARED INSTANCED URBAN / PORT / MANDI / AIRPORT / HILLS STREET PROPS (1 draw call per prop type!) ---
const benchSeatGeo = new THREE.BoxGeometry(2.1, 0.14, 0.62);
benchSeatGeo.translate(0, 0.52, 0);
const benchBackGeo = new THREE.BoxGeometry(2.1, 0.48, 0.10);
benchBackGeo.translate(0, 0.84, -0.26);
const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.85 });

const dustbinGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.86, 8);
dustbinGeo.translate(0, 0.43, 0);
const dustbinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
const DUSTBIN_COLORS = [0x16a34a, 0x2563eb]; // Iconic Swachh Bharat Green & Blue bins

const planterBoxGeo = new THREE.BoxGeometry(2.4, 0.62, 1.15);
planterBoxGeo.translate(0, 0.31, 0);
const planterShrubGeo = new THREE.BoxGeometry(2.1, 0.48, 0.88);
planterShrubGeo.translate(0, 0.82, 0);
const planterConcreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.05, roughness: 0.88 });
const planterLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7a34, roughness: 0.90 });

const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.92, 6);
bollardGeo.translate(0, 0.46, 0);
const bollardMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });

const busShelterRoofGeo = new THREE.BoxGeometry(4.6, 0.18, 2.0);
busShelterRoofGeo.translate(0, 2.65, 0);
const busShelterFrameGeo = new THREE.BoxGeometry(4.4, 2.55, 0.14);
busShelterFrameGeo.translate(0, 1.28, -0.88);
const busShelterMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.35 });
const busShelterBackMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.4 });

const elecPoleGeo = new THREE.CylinderGeometry(0.13, 0.19, 8.8, 6);
elecPoleGeo.translate(0, 4.4, 0);
const elecCrossGeo = new THREE.BoxGeometry(2.1, 0.14, 0.14);
elecCrossGeo.translate(0, 8.2, 0);
const elecPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78, metalness: 0.25 });

const containerGeo = new THREE.BoxGeometry(11.6, 2.75, 2.55);
containerGeo.translate(0, 1.375, 0);
const containerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.35 });
const CONTAINER_COLORS = [0x1d4ed8, 0xb91c1c, 0xea580c, 0x15803d, 0x0f766e, 0x334155];

const crateGeo = new THREE.BoxGeometry(1.45, 1.05, 1.25);
crateGeo.translate(0, 0.525, 0);
const crateMat = new THREE.MeshStandardMaterial({ color: 0xb07d48, roughness: 0.92 });

const sackGeo = new THREE.DodecahedronGeometry(0.58, 1);
sackGeo.scale(1.25, 0.72, 0.92);
sackGeo.translate(0, 0.38, 0);
const sackMat = new THREE.MeshStandardMaterial({ color: 0xc2a273, roughness: 0.96 });

const fuelTankGeo = new THREE.CylinderGeometry(3.8, 3.8, 6.2, 16);
fuelTankGeo.translate(0, 3.1, 0);
const fuelTankMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.35 });

const plazaPadGeo = new THREE.BoxGeometry(26, 2.6, 26);
plazaPadGeo.translate(0, -1.16, 0);
const plazaPadMat = new THREE.MeshStandardMaterial({ color: 0xb8bec7, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.04, roughness: 0.90 });

const warehouseWallMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.68, metalness: 0.32 });
const warehouseStripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
const shutterDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.45 });
const hangarWallMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.52, metalness: 0.38 });
const hangarRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.45 });
const hillStoneMat = new THREE.MeshStandardMaterial({ color: 0x7c7469, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.12, roughness: 0.94 });
const hillRoofMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 });
const hillWallMat = new THREE.MeshStandardMaterial({ color: 0xf5ead8, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.07, roughness: 0.88 });
const warmWinMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.32, roughness: 0.3 });
const lifeguardRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
const blueShowroomGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x1e4e79,
  roughness: 0.10,
  metalness: 0.55,
  clearcoat: 1.0,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.55
});
const acBoxMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.62, metalness: 0.22 });
const rawConcreteMat = new THREE.MeshStandardMaterial({ color: 0xa8a6a1, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.08, roughness: 0.92 });

function chunkHash(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) || 1;
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Helper to create an InstancedMesh cleanly with optional per-instance tinting + shadows!
function makeInstanced(geo, mat, items, colorPalette = null, castSh = true) {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.castShadow = castSh;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (colorPalette) {
      col.setHex(colorPalette[it.cIdx % colorPalette.length]);
      mesh.setColorAt(i, col);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// --- HIGH-RISE CORPORATE SKYSCRAPER (Varied Stepped / Glass / Cylindrical Architecture!) ---
function createCorporateTower({ x, z, width, depth, height, matIdx, style = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Solid granite foundation plinth + landscaped base podium (never floats on slopes!)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 3.6, 6.5, depth + 3.6), CORP_PLAZA_MAT);
  plinth.position.y = -2.85;
  g.add(plinth);

  const glassMat = CORP_FACADE_MATS[Math.abs(matIdx) % CORP_FACADE_MATS.length];

  if (style === 2) {
    // Sleek Cylindrical Corporate IT Tower!
    const rad = Math.min(width, depth) * 0.48;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.04, height, 18), glassMat);
    cyl.position.y = height * 0.5;
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    g.add(cyl);

    const ringTop = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, 1.8, 18), CORP_TRIM_MAT);
    ringTop.position.y = height;
    g.add(ringTop);
  } else {
    // Podium lobby + Main Skyscraper shaft + optional architectural setback tier!
    const podiumH = 5.5;
    const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 2.0, podiumH, depth + 2.0), CORP_TRIM_MAT);
    podium.position.y = podiumH * 0.5;
    g.add(podium);

    const lowerH = style === 1 ? height * 0.64 : height;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, depth), glassMat);
    tower.position.y = lowerH * 0.5;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    if (style === 1) {
      // Stepped upper setback tier (authentic modern Indian metropolitan skyscraper!)
      const upperH = height * 0.36;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, upperH, depth * 0.72), glassMat);
      upper.position.y = lowerH + upperH * 0.5;
      upper.castShadow = true;
      g.add(upper);
    }

    // Architectural rooftop mechanical crown & antenna spire
    const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 3.0, depth * 0.56), CORP_TRIM_MAT);
    crown.position.y = height + 1.5;
    g.add(crown);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 11, 6), CORP_TRIM_MAT);
    spire.position.y = height + 8.0;
    g.add(spire);
  }

  collidersOut.push({
    type: 'box',
    minX: x - width * 0.52, maxX: x + width * 0.52,
    minZ: z - depth * 0.52, maxZ: z + depth * 0.52
  });
  return g;
}

// --- WHOLESALE SABZI MANDI COVERED LOADING SHED (Corrugated roof + stacked produce crates!) ---
function createMandiWholesaleShed({ x, z, rotY = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Raised concrete loading platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(20, 4.0, 11), PLINTH_MAT);
  deck.position.y = -1.55;
  g.add(deck);

  // Steel pillars & pitched corrugated tin roof
  [-8.8, 0, 8.8].forEach((px) => {
    [-4.6, 4.6].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 5.2, 6), IRON_MAT);
      col.position.set(px, 3.0, pz);
      g.add(col);
    });
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.35, 12.2), SHED_ROOF_MAT);
  roof.position.y = 5.65;
  roof.castShadow = true;
  g.add(roof);

  // Colorful stacked wholesale crates (tomatoes, onions, mangoes, greens!)
  const crateColors = [0xdc2626, 0xf59e0b, 0x16a34a, 0x9333ea, 0xea580c];
  for (let i = 0; i < 6; i++) {
    const cr = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.1 + (i % 2) * 0.65, 1.6),
      new THREE.MeshStandardMaterial({ color: crateColors[i % crateColors.length], roughness: 0.85 })
    );
    cr.position.set(-6.5 + i * 2.6, 1.15, (i % 2 === 0 ? -1.8 : 1.8));
    g.add(cr);
  }

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const hw = swap ? 5.8 : 10.2;
  const hd = swap ? 10.2 : 5.8;
  collidersOut.push({ type: 'box', minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  return g;
}

// --- BEACHFRONT WOODEN SHACK + UMBRELLAS + MOORED FISHING BOAT ---
function createBeachShack(x, z, rotY, collidersOut) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Timber deck on stilts
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 6.8), shackWoodMat);
  deck.position.y = 0.85;
  g.add(deck);
  [-4.1, 4.1].forEach((px) => {
    [-3.0, 3.0].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 6), shackWoodMat);
      post.position.set(px, 1.7, pz);
      g.add(post);
    });
  });

  // Back bar counter & thatched roof
  const bar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 1.2), shackWoodMat);
  bar.position.set(0, 1.75, -1.8);
  g.add(bar);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.6, 4), thatchMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.1;
  roof.castShadow = true;
  g.add(roof);

  collidersOut.push({ x, z, radius: 4.5 });
  return g;
}

function createBeachUmbrellaSet(x, z, idx) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), shackWoodMat);
  pole.position.y = 1.35;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.95, 0.65, 8),
    umbrellaMats[Math.abs(idx) % umbrellaMats.length]
  );
  canopy.position.y = 2.65;
  g.add(canopy);

  // Pair of beach sun-loungers beside the umbrella!
  [-1.15, 1.15].forEach((lx) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 2.0), whiteChairMat);
    bed.position.set(lx, 0.35, 0.5);
    g.add(bed);
  });
  return g;
}

function createFishingBoat(x, z, rotY, colorIdx = 0) {
  const g = new THREE.Group();
  g.position.set(x, SEA_LEVEL + 0.15, z);
  g.rotation.y = rotY;

  const hullMat = boatHullMats[Math.abs(colorIdx) % boatHullMats.length];
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.05, 8.2), hullMat);
  hull.position.y = 0.25;
  g.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.35, 5.4);
  g.add(bow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 2.4), whiteChairMat);
  cabin.position.set(0, 1.35, -1.2);
  g.add(cabin);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), shackWoodMat);
  mast.position.set(0, 2.8, 1.2);
  g.add(mast);

  return g;
}

// --- MULTI-STORY INDIAN RESIDENTIAL / RETAIL BUILDING (with deep sloped-ground plinth!) ---
function createIndianBuilding({
  x,
  z,
  width,
  depth,
  floors,
  rotY = 0,
  withShops = false,
  withCompoundWall = false,
  shopStartIndex = 0,
  paletteIndex = 0,
  seed = 1,
  vendorsOut,
  interactablesOut,
  collidersOut
}) {
  const y = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Deep foundation plinth so buildings never float on natural sloped terrain!
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, 6.2, depth + 0.7), PLINTH_MAT);
  plinth.position.y = -3.05;
  group.add(plinth);

  const pal = BUILDING_PALETTES[Math.abs(paletteIndex) % BUILDING_PALETTES.length];
  const groundH = withShops ? 3.8 : 3.2;
  const upperFloors = Math.max(1, floors - 1);
  const upperH = upperFloors * 3.15;
  const totalH = groundH + upperH;

  const facadeTex = getBuildingFacadeTexture(pal.base, pal.accent, upperFloors);
  const upperMat = new THREE.MeshStandardMaterial({ map: facadeTex, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.055, roughness: 0.84 });
  const solidWallMat = new THREE.MeshStandardMaterial({ color: pal.base, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.055, roughness: 0.87 });
  const accentMat = new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.78 });

  if (withShops) {
    const numShops = Math.max(1, Math.floor(width / 5.4));
    const shopW = width / numShops;
    const shopDepth = Math.min(4.4, depth * 0.45);
    const rearDepth = depth - shopDepth;
    if (rearDepth > 0.5) {
      const rearBlock = new THREE.Mesh(new THREE.BoxGeometry(width, groundH, rearDepth), solidWallMat);
      rearBlock.position.set(0, groundH * 0.5, -shopDepth * 0.5);
      rearBlock.castShadow = true;
      group.add(rearBlock);
    }

    for (let i = 0; i < numShops; i++) {
      const localX = -width * 0.5 + shopW * (i + 0.5);
      const localZ = depth * 0.5 - shopDepth * 0.5;
      const worldOff = new THREE.Vector3(localX, 0, localZ).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);

      const shopUnit = createIndianShopUnit({
        shopIndex: shopStartIndex + i,
        width: shopW,
        height: groundH - 0.15,
        depth: shopDepth,
        worldX: x + worldOff.x,
        worldZ: z + worldOff.z,
        rotY,
        seed: seed + i * 7,
        vendorsOut,
        interactablesOut
      });
      shopUnit.position.set(localX, 0, localZ);
      group.add(shopUnit);
    }
  } else {
    const groundMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, groundH, depth),
      new THREE.MeshStandardMaterial({ map: getBuildingFacadeTexture(pal.base, pal.accent, 1), roughness: 0.86 })
    );
    groundMesh.position.y = groundH * 0.5;
    groundMesh.castShadow = true;
    groundMesh.receiveShadow = true;
    group.add(groundMesh);
  }

  const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, depth), upperMat);
  upperMesh.position.y = groundH + upperH * 0.5;
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  group.add(upperMesh);

  // Authentic Indian High-Street Commercial Details (reflective blue glass stairwell bay, bold upper hoarding signboard & AC units!)
  if (withShops) {
    // 1. Reflective Blue-Glass Architectural Showroom / Stairwell Feature Bay (just like modern Indian commercial blocks!)
    if (seed % 2 === 0 && width >= 15) {
      const bayW = Math.min(4.8, width * 0.28);
      const bayH = upperH + 0.6;
      const bayX = (seed % 4 === 0 ? 1 : -1) * (width * 0.5 - bayW * 0.5 - 0.6);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.55, bayH + 0.5, 0.42), rawConcreteMat);
      frame.position.set(bayX, groundH + upperH * 0.5 + 0.15, depth * 0.5 + 0.12);
      group.add(frame);
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(bayW, bayH - 0.2, 0.12), blueShowroomGlassMat);
      glassPane.position.set(bayX, groundH + upperH * 0.5 + 0.15, depth * 0.5 + 0.32);
      group.add(glassPane);
    }

    // 2. Bold Upper-Floor Commercial Hoarding / Flex Signboard (e.g. AMAN ELECTRICALS / STYLE BAZAR / SHARDA MEDICALS!)
    const boardShop = INDIAN_SHOPS[(shopStartIndex + 2) % INDIAN_SHOPS.length];
    const boardTex = getShopSignTexture({
      title: boardShop.title,
      hindi: boardShop.hindi,
      subtitle: boardShop.subtitle,
      bg: boardShop.bg,
      accent: boardShop.accent
    });
    const boardW = Math.min(width * 0.44, 6.8);
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(boardW, 1.38, 0.14),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.42, metalness: 0.12 })
    );
    const boardX = (seed % 4 === 0 ? -1 : 1) * (width * 0.22);
    boardMesh.position.set(boardX, groundH + 0.92, depth * 0.5 + 0.18);
    group.add(boardMesh);
  }

  // Rooftop parapet trim + stair mumty cabin + balconies + AC condenser units + iconic Indian black Sintex water tank!
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.85, depth + 0.4), accentMat);
  parapet.position.y = totalH + 0.40;
  group.add(parapet);

  const mumty = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 3.2), rawConcreteMat);
  mumty.position.set(width * 0.22, totalH + 1.45, -depth * 0.18);
  mumty.castShadow = true;
  group.add(mumty);

  for (let f = 0; f < Math.min(upperFloors, 3); f++) {
    const by = groundH + f * 3.15 + 0.1;
    const balSlab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.65, 0.18, 1.15), accentMat);
    balSlab.position.set(0, by, depth * 0.5 + 0.52);
    group.add(balSlab);

    const balRail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.65, 0.82, 0.08), IRON_MAT);
    balRail.position.set(0, by + 0.48, depth * 0.5 + 1.05);
    group.add(balRail);

    // Wall-mounted Split AC Outdoor Condenser Unit!
    if (f === 0) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.54, 0.34), acBoxMat);
      ac.position.set(-width * 0.36, by + 1.25, depth * 0.5 + 0.22);
      group.add(ac);
    }
  }

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 1.45, 10), TANK_MAT);
  tank.position.set(-width * 0.22, totalH + 1.15, -depth * 0.18);
  group.add(tank);

  // Rooftop DTH Satellite Dish Antenna (subtle unmistakable Indian rooftop silhouette!)
  if (seed % 2 === 1) {
    const dishPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), IRON_MAT);
    dishPole.position.set(width * 0.34, totalH + 1.25, depth * 0.25);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.08, 0.18, 10), acBoxMat);
    dish.rotation.x = 0.95;
    dish.position.set(width * 0.34, totalH + 1.72, depth * 0.25);
    group.add(dishPole, dish);
  }

  // Authentic Indian residential colony low compound wall + gate pillars
  if (withCompoundWall) {
    const cw = width + 5.0;
    const cd = depth + 4.4;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.65, cd), COMPOUND_WALL_MAT);
    leftWall.position.set(-cw * 0.5, 0.8, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.65, cd), COMPOUND_WALL_MAT);
    rightWall.position.set(cw * 0.5, 0.8, 0);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(cw, 1.65, 0.38), COMPOUND_WALL_MAT);
    backWall.position.set(0, 0.8, -cd * 0.5);
    group.add(leftWall, rightWall, backWall);
  }

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const halfW = (swap ? depth : width) * 0.5;
  const halfD = (swap ? width : depth) * 0.5;
  collidersOut.push({
    type: 'box',
    minX: x - halfW, maxX: x + halfW,
    minZ: z - halfD, maxZ: z + halfD
  });

  return group;
}

// --- ALIGNED PORT AREA LOGISTICS WAREHOUSE ---
function createPortWarehouse({ x, z, width = 22, depth = 14, rotY = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 5.2, depth + 2.4), PLINTH_MAT);
  plinth.position.y = -2.45;
  plinth.receiveShadow = true;
  g.add(plinth);

  const h = 7.4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), warehouseWallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 1.1, 0.9, depth + 1.1), SHED_ROOF_MAT);
  roof.position.y = h + 0.45;
  roof.castShadow = true;
  g.add(roof);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.55, depth + 0.16), warehouseStripeMat);
  stripe.position.y = h - 0.85;
  g.add(stripe);

  // 3 Aligned Loading Bay Roller Shutters on front face
  for (let b = -1; b <= 1; b++) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.2, 0.18), shutterDarkMat);
    bay.position.set(b * (width * 0.29), 2.1, depth * 0.5 + 0.08);
    g.add(bay);
  }

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const halfW = (swap ? depth : width) * 0.5;
  const halfD = (swap ? width : depth) * 0.5;
  collidersOut.push({ type: 'box', minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
  return g;
}

// --- ALIGNED AIRPORT PERIMETER HANGAR / CARGO TERMINAL ---
function createAirportHangar({ x, z, width = 24, depth = 16, rotY = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const pad = new THREE.Mesh(new THREE.BoxGeometry(width + 3.2, 4.8, depth + 3.2), CORP_PLAZA_MAT);
  pad.position.y = -2.25;
  pad.receiveShadow = true;
  g.add(pad);

  const h = 8.4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), hangarWallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Curved steel arch roof
  const arch = new THREE.Mesh(
    new THREE.CylinderGeometry(depth * 0.52, depth * 0.52, width + 0.6, 12, 1, false, 0, Math.PI),
    hangarRoofMat
  );
  arch.rotation.z = Math.PI / 2;
  arch.position.y = h - 0.1;
  arch.castShadow = true;
  g.add(arch);

  const door = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 6.0, 0.22), shutterDarkMat);
  door.position.set(0, 3.0, depth * 0.5 + 0.08);
  g.add(door);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.5, depth + 0.16), busShelterMat);
  trim.position.y = h - 0.45;
  g.add(trim);

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const halfW = (swap ? depth : width) * 0.5;
  const halfD = (swap ? width : depth) * 0.5;
  collidersOut.push({ type: 'box', minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
  return g;
}

// --- ALIGNED PAHADI HILLSIDE COTTAGE (Deep stone plinth so ZERO floating on hills!) ---
function createHillCottage({ x, z, rotY = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const w = 10.5;
  const d = 8.2;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 7.5, d + 2.4), hillStoneMat);
  plinth.position.set(0, -3.55, 0.4);
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, 4.2, d), hillWallMat);
  body.position.y = 2.3;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Pitched Himalayan / Pahadi terracotta gable roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.2, 4), hillRoofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.95;
  roof.castShadow = true;
  g.add(roof);

  // Front timber verandah + warm glowing windows
  for (let px = -4.2; px <= 4.2; px += 2.8) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 6), benchWoodMat);
    post.position.set(px, 1.8, d * 0.5 + 1.1);
    g.add(post);
  }
  const vRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.22, 1.8), hillRoofMat);
  vRoof.position.set(0, 3.45, d * 0.5 + 0.8);
  vRoof.rotation.x = 0.2;
  g.add(vRoof);

  [-2.6, 2.6].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 0.14), warmWinMat);
    win.position.set(wx, 2.4, d * 0.5 + 0.04);
    g.add(win);
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.14), benchWoodMat);
  door.position.set(0, 1.35, d * 0.5 + 0.04);
  g.add(door);

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const halfW = (swap ? d : w) * 0.52;
  const halfD = (swap ? w : d) * 0.52;
  collidersOut.push({ type: 'box', minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
  return g;
}

// --- ALIGNED HIGHWAY HILLSIDE CHAI DHABA ---
function createHillDhaba({ x, z, rotY = 0, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.2, 6.5, 9.4), hillStoneMat);
  plinth.position.y = -3.1;
  g.add(plinth);

  const kitchen = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.6, 4.4), hillWallMat);
  kitchen.position.set(0, 1.95, -1.8);
  kitchen.castShadow = true;
  kitchen.receiveShadow = true;
  g.add(kitchen);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.22, 4.6), warehouseStripeMat);
  awning.position.set(0, 3.55, 1.8);
  awning.rotation.x = 0.14;
  awning.castShadow = true;
  g.add(awning);

  [-5.4, 0, 5.4].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.4, 6), IRON_MAT);
    post.position.set(px, 1.8, 3.8);
    g.add(post);
  });

  // Two tidy seating benches under the dhaba canopy
  [-3.0, 3.0].forEach((bx) => {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.2), benchWoodMat);
    tbl.position.set(bx, 0.55, 2.0);
    g.add(tbl);
  });

  const swap = Math.abs(Math.sin(rotY)) > 0.7;
  const halfW = swap ? 4.6 : 6.4;
  const halfD = swap ? 6.4 : 4.6;
  collidersOut.push({ type: 'box', minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
  return g;
}

// --- ALIGNED COASTAL BEACH LIFEGUARD WATCHTOWER ---
function createLifeguardTower({ x, z, rotY = -Math.PI / 2, collidersOut }) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(([px, pz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.8, 6), shackWoodMat);
    leg.position.set(px, 1.8, pz);
    leg.castShadow = true;
    g.add(leg);
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 3.4), shackWoodMat);
  deck.position.y = 3.2;
  g.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 2.6), whiteChairMat);
  cabin.position.y = 4.35;
  cabin.castShadow = true;
  g.add(cabin);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.35, 4), lifeguardRedMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 6.0;
  g.add(roof);

  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 6, 12), lifeguardRedMat);
  buoy.position.set(0, 4.2, 1.38);
  g.add(buoy);

  collidersOut.push({ type: 'box', minX: x - 1.8, maxX: x + 1.8, minZ: z - 1.8, maxZ: z + 1.8 });
  return g;
}

// =========================================================================
// HERO DISTRICT LANDMARKS (AIRPORT, PORT + CARGO SHIP, LIGHTHOUSE HEADLAND, SE SEA FORT, SABZI BAZAR)
// =========================================================================

// 1. BHAARAT INTERNATIONAL AIRPORT (SW Plateau: x=-2150, z=2550, Y=6.8m)
function buildAirportLandmark(collidersOut) {
  const g = new THREE.Group();
  const baseY = 6.95;
  const cx = -2150;
  const cz = 2550;

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.88 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x525a66, roughness: 0.86 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#1e3a5f', '#cbd5e1'), roughness: 0.18, metalness: 0.65 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xff9933, roughness: 0.45 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x138808, roughness: 0.45 });
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6, metalness: 0.45 });
  const edgeLightMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.6 });

  // Main E-W Runway (2250m × 52m) + Secondary Runway + Concrete Terminal Apron!
  const mainRunway = new THREE.Mesh(new THREE.BoxGeometry(2250, 0.25, 52), asphaltMat);
  mainRunway.position.set(cx, baseY, cz + 140);
  mainRunway.rotation.y = -0.14;
  mainRunway.receiveShadow = true;
  g.add(mainRunway);

  const diagRunway = new THREE.Mesh(new THREE.BoxGeometry(1650, 0.22, 42), asphaltMat);
  diagRunway.position.set(cx + 120, baseY - 0.02, cz - 140);
  diagRunway.rotation.y = -0.14;
  diagRunway.receiveShadow = true;
  g.add(diagRunway);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(620, 0.18, 220), apronMat);
  apron.position.set(cx + 120, baseY - 0.04, cz - 280);
  apron.receiveShadow = true;
  g.add(apron);

  // Connecting Taxiways
  [-520, 0, 540].forEach((ox) => {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(36, 0.2, 320), asphaltMat);
    tw.position.set(cx + ox, baseY - 0.03, cz);
    tw.rotation.y = 0.25;
    g.add(tw);
  });

  // Runway Centerline Dashes, Threshold Zebra Bars & Blue Edge Lights!
  const cos = Math.cos(0.14), sin = Math.sin(0.14);
  for (let dx = -1020; dx <= 1020; dx += 85) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 2.6), whiteMat);
    dash.position.set(cx + dx * cos, baseY + 0.14, cz + 140 + dx * sin);
    dash.rotation.y = -0.14;
    g.add(dash);
  }
  [-1080, 1080].forEach((endX) => {
    for (let s = -3; s <= 3; s++) {
      if (s === 0) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 2.8), whiteMat);
      const lx = endX * cos - (s * 5.8) * sin;
      const lz = endX * sin + (s * 5.8) * cos;
      bar.position.set(cx + lx, baseY + 0.14, cz + 140 + lz);
      bar.rotation.y = -0.14;
      g.add(bar);
    }
  });
  for (let dx = -1000; dx <= 1000; dx += 200) {
    [-28, 28].forEach((sideZ) => {
      const lx = dx * cos - sideZ * sin;
      const lz = dx * sin + sideZ * cos;
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 6), edgeLightMat);
      lg.position.set(cx + lx, baseY + 0.55, cz + 140 + lz);
      g.add(lg);
    });
  }

  // Airport Terminal Concourse Building + Jet Boarding Bridges!
  const termX = cx + 180;
  const termZ = cz - 390;
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(235, 17, 50), glassMat);
  terminal.position.set(termX, baseY + 8.5, termZ);
  terminal.castShadow = true;
  g.add(terminal);

  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(252, 2.4, 66), whiteMat);
  termRoof.position.set(termX, baseY + 18, termZ);
  g.add(termRoof);

  // 3 Glass Jet Boarding Bridges extending from Terminal 1!
  [-75, 0, 75].forEach((bx) => {
    const jb = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.4, 34), CORP_TRIM_MAT);
    jb.position.set(termX + bx, baseY + 7.2, termZ + 40);
    g.add(jb);
  });

  // Twin Curved-Roof Aviation Hangars West of Terminal!
  [-480, -340].forEach((hx) => {
    const hangX = cx + hx;
    const hangZ = cz - 365;
    const body = new THREE.Mesh(new THREE.BoxGeometry(68, 16, 52), hangarMat);
    body.position.set(hangX, baseY + 8, hangZ);
    g.add(body);
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 68, 12, 1, false, 0, Math.PI), whiteMat);
    vault.rotation.z = Math.PI / 2;
    vault.position.set(hangX, baseY + 16, hangZ);
    g.add(vault);
    collidersOut.push({ type: 'box', minX: hangX - 34, maxX: hangX + 34, minZ: hangZ - 26, maxZ: hangZ + 26 });
  });

  const airSign = new THREE.Mesh(
    new THREE.BoxGeometry(78, 6.4, 1.2),
    new THREE.MeshStandardMaterial({
      map: getShopSignTexture({
        title: 'BHAARAT INTL AIRPORT',
        hindi: 'भारत अंतर्राष्ट्रीय हवाई अड्डा',
        subtitle: 'Terminal 1 • Domestic & International Arrivals',
        bg: '#1e3a8a', accent: '#1d4ed8'
      })
    })
  );
  airSign.position.set(termX, baseY + 22, termZ + 26);
  g.add(airSign);

  collidersOut.push({ type: 'box', minX: termX - 118, maxX: termX + 118, minZ: termZ - 26, maxZ: termZ + 26 });

  // Tall Air Traffic Control (ATC) Tower
  const atcX = termX - 175;
  const atcZ = termZ - 12;
  const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7.8, 44, 10), whiteMat);
  atcShaft.position.set(atcX, baseY + 22, atcZ);
  g.add(atcShaft);
  const atcCab = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 7.6, 7.2, 12), glassMat);
  atcCab.position.set(atcX, baseY + 46, atcZ);
  g.add(atcCab);
  const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 11.6, 1.8, 12), saffronMat);
  atcRoof.position.set(atcX, baseY + 50.4, atcZ);
  g.add(atcRoof);
  collidersOut.push({ x: atcX, z: atcZ, radius: 9.5 });

  // Detailed 3D Parked Airliners on the Apron
  function buildAirliner(px, pz, rotY) {
    const pl = new THREE.Group();
    pl.position.set(px, baseY + 4.4, pz);
    pl.rotation.y = rotY;

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 44, 14), whiteMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    pl.add(fuselage);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), whiteMat);
    nose.scale.set(1, 1, 2.1);
    nose.position.z = 22;
    pl.add(nose);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(42, 0.7, 7.5), whiteMat);
    wing.position.set(0, -0.4, 2);
    pl.add(wing);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(15, 0.5, 4.2), whiteMat);
    hTail.position.set(0, 0.4, -19.5);
    pl.add(hTail);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.5, 7.2), saffronMat);
    vTail.position.set(0, 5.2, -18.5);
    pl.add(vTail);
    const vTailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 3.0, 6.8), greenMat);
    vTailStripe.position.set(0, 3.0, -18.5);
    pl.add(vTailStripe);

    [-9.5, 9.5].forEach((ex) => {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.8, 10), CORP_TRIM_MAT);
      eng.rotation.x = Math.PI / 2;
      eng.position.set(ex, -1.7, 3.5);
      pl.add(eng);
    });

    [[0, 16], [-5, -2], [5, -2]].forEach(([gx, gz]) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4.2, 6), IRON_MAT);
      strut.position.set(gx, -2.3, gz);
      pl.add(strut);
    });

    collidersOut.push({ x: px, z: pz, radius: 14 });
    return pl;
  }

  g.add(buildAirliner(cx - 580, cz + 20, 0.35));
  g.add(buildAirliner(cx - 120, cz - 80, 0.14));
  g.add(buildAirliner(cx + 215, cz - 265, 2.95));

  return { group: g, sphere: new THREE.Sphere(new THREE.Vector3(cx, baseY + 15, cz), 1400) };
}

// 2. PORT AREA (NW Docks: Gantry Cranes, Stacked Containers, Warehouses, Fuel Silos & Docked Cargo Ship!)
function buildPortLandmark(collidersOut) {
  const g = new THREE.Group();
  const baseY = 3.9;
  const px = -3950;
  const pz = -2920;

  const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.4 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const wareMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.35 });
  const shipRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 });
  const shipHullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const containerColors = [0xdc2626, 0x1d4ed8, 0x15803d, 0xd97706, 0x0f766e, 0x7c3aed];
  const contGeo = new THREE.BoxGeometry(12, 3.4, 3.2);

  // 4 Tall Yellow-Orange Port Gantry Cranes overlooking the NW shipping piers!
  [[-4950, -3180], [-4620, -3180], [-4820, -2620], [-4420, -2620]].forEach(([cx, cz]) => {
    const cr = new THREE.Group();
    cr.position.set(cx, baseY, cz);
    [-6, 6].forEach((lx) => {
      [-5, 5].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 30, 1.15), craneMat);
        leg.position.set(lx, 15, lz);
        cr.add(leg);
      });
    });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(50, 2.3, 4.6), yellowMat);
    boom.position.set(-8, 30, 0);
    cr.add(boom);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.4, 5.6), craneMat);
    cab.position.set(0, 26, 0);
    cr.add(cab);
    g.add(cr);
    collidersOut.push({ x: cx, z: cz, radius: 7.2 });
  });

  // LARGE DOCKED INDIAN CARGO CONTAINER SHIP moored alongside Pier 1 in deep Port Bay water!
  const ship = new THREE.Group();
  ship.position.set(-5315, SEA_LEVEL + 0.5, -3180);
  ship.rotation.y = Math.PI / 2;
  const hullLower = new THREE.Mesh(new THREE.BoxGeometry(132, 6, 26), shipRedMat);
  hullLower.position.y = 2.0;
  ship.add(hullLower);
  const hullUpper = new THREE.Mesh(new THREE.BoxGeometry(136, 7.5, 27), shipHullMat);
  hullUpper.position.y = 8.4;
  ship.add(hullUpper);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(16, 26, 4), shipHullMat);
  bow.rotation.z = Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(-79, 8.2, 0);
  ship.add(bow);
  // White Navigation Bridge Superstructure + Smokestack
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(20, 22, 24), siloMat);
  bridge.position.set(44, 22, 0);
  ship.add(bridge);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 9, 10), craneMat);
  funnel.position.set(48, 35, 0);
  ship.add(funnel);
  // Stacked deck containers aboard the cargo ship!
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const st = 2 + ((row + col) % 2);
      for (let h = 0; h < st; h++) {
        const cm = new THREE.Mesh(
          contGeo,
          new THREE.MeshStandardMaterial({ color: containerColors[(row * 3 + col + h) % containerColors.length], roughness: 0.72 })
        );
        cm.position.set(-46 + row * 16, 13.8 + h * 3.45, -7.5 + col * 5.0);
        ship.add(cm);
      }
    }
  }
  g.add(ship);

  // Colorful Stacked Shipping Containers across the Port Yards!
  let cIdx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = -4520 + col * 38;
      const cz = -3420 + row * 28;
      const stackH = 1 + ((row + col) % 3);
      for (let h = 0; h < stackH; h++) {
        const cMesh = new THREE.Mesh(
          contGeo,
          new THREE.MeshStandardMaterial({ color: containerColors[(cIdx++) % containerColors.length], roughness: 0.72 })
        );
        cMesh.position.set(cx, baseY + 1.7 + h * 3.45, cz);
        cMesh.castShadow = true;
        g.add(cMesh);
      }
      collidersOut.push({ type: 'box', minX: cx - 6, maxX: cx + 6, minZ: cz - 1.6, maxZ: cz + 1.6 });
    }
  }

  // Port Cargo Warehouses + Cylindrical Marine Fuel Storage Silos!
  [[-3550, -3350], [-3350, -2520], [-3750, -2420]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.BoxGeometry(68, 12, 30), wareMat);
    wh.position.set(wx, baseY + 6, wz);
    wh.castShadow = true;
    g.add(wh);
    collidersOut.push({ type: 'box', minX: wx - 34, maxX: wx + 34, minZ: wz - 15, maxZ: wz + 15 });
  });
  [[-3180, -3420], [-3180, -3370], [-3120, -3420]].forEach(([sx, sz]) => {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 15, 16), siloMat);
    silo.position.set(sx, baseY + 7.5, sz);
    g.add(silo);
    collidersOut.push({ x: sx, z: sz, radius: 11.5 });
  });

  return { group: g, sphere: new THREE.Sphere(new THREE.Vector3(px, baseY + 20, pz), 1450) };
}

// 3. ICONIC EASTERN LIGHTHOUSE & ROCKY HEADLAND SURROUNDINGS (x=5160, z=-340!)
function buildLighthouseLandmark(collidersOut) {
  const lx = 5160;
  const lz = -340;
  const baseY = getTerrainHeight(lx, lz);
  const g = new THREE.Group();
  g.position.set(lx, baseY, lz);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const stoneWallMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 });
  const cliffRockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.96 });
  const windowGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.8 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 3.5
  });

  // Circular Stone Courtyard Terrace & Retaining Seawall!
  const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 4.5, 20), stoneWallMat);
  courtyard.position.y = -1.6;
  courtyard.receiveShadow = true;
  g.add(courtyard);

  // Scenic Coastal Lookout Stone Parapet Ring (leaving opening on West side for stairs!)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.cos(a) < -0.75) continue; // West entrance stairway gap!
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 1.1), stoneWallMat);
    post.position.set(Math.cos(a) * 26.8, 1.3, Math.sin(a) * 26.8);
    g.add(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 10.6), shackWoodMat);
    rail.position.set(Math.cos(a) * 26.8, 1.65, Math.sin(a) * 26.8);
    rail.rotation.y = -a;
    g.add(rail);
  }

  // Stone Approach Steps descending West toward Lighthouse Coastal Spur!
  for (let s = 0; s < 8; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 8.2), stoneWallMat);
    step.position.set(-28 - s * 2.1, 0.4 - s * 0.45, 0);
    g.add(step);
  }

  // Stone foundation plinth + Iconic Red-and-White Striped Tapered Lighthouse Tower (35m tall!)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.4, 5.5, 14), PLINTH_MAT);
  base.position.y = 2.0;
  g.add(base);

  for (let i = 0; i < 6; i++) {
    const rBot = 4.7 - i * 0.36;
    const rTop = 4.7 - (i + 1) * 0.36;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 5.4, 16),
      i % 2 === 0 ? whiteMat : redMat
    );
    seg.position.y = 6.5 + i * 5.4;
    seg.castShadow = true;
    g.add(seg);
  }

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 3.8, 1.3, 16), redMat);
  gallery.position.y = 36.8;
  g.add(gallery);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.2, 14), beaconMat);
  lantern.position.y = 39.5;
  g.add(lantern);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(3.3, 3.8, 14), redMat);
  dome.position.y = 43.4;
  g.add(dome);

  // Rotating volumetric lighthouse searchlight beam!
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 39.5;
  const beamGeo = new THREE.ConeGeometry(10, 115, 14, 1, true);
  beamGeo.translate(0, -57.5, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const b1 = new THREE.Mesh(beamGeo, beamMat);
  const b2 = new THREE.Mesh(beamGeo, beamMat);
  b2.rotation.y = Math.PI;
  beamGroup.add(b1, b2);
  g.add(beamGroup);

  // LIGHTHOUSE KEEPER'S COTTAGE (Whitewashed Indian coastal cottage with Mangalore tiled roof!)
  const cottage = new THREE.Group();
  cottage.position.set(-14, 0.7, 13);
  cottage.rotation.y = 0.45;
  const cotBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 7.6), whiteMat);
  cotBody.position.y = 2.2;
  cotBody.castShadow = true;
  cottage.add(cotBody);
  const cotRoof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 3.2, 4), roofTileMat);
  cotRoof.rotation.y = Math.PI / 4;
  cotRoof.position.y = 5.95;
  cottage.add(cotRoof);
  // Warm lit cottage windows
  [-2.8, 2.8].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.2), windowGlowMat);
    win.position.set(wx, 2.4, 3.85);
    cottage.add(win);
  });
  g.add(cottage);
  collidersOut.push({ x: lx - 14, z: lz + 13, radius: 6.2 });

  // Ring of Dramatic Jagged Coastal Cliff Boulders around the Headland & Waterline!
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const dist = 36 + (i % 4) * 26;
    const rx = lx + Math.cos(a) * dist;
    const rz = lz + Math.sin(a) * dist;
    const ry = getTerrainHeight(rx, rz);
    const sc = 1.6 + (i % 3) * 1.35;
    const boulder = new THREE.Mesh(rockGeo, cliffRockMat);
    boulder.position.set(rx - lx, Math.max(SEA_LEVEL - 0.5, ry) - baseY + sc * 0.4, rz - lz);
    boulder.rotation.set(i * 0.4, i * 1.1, i * 0.25);
    boulder.scale.set(sc * 1.4, sc * 0.9, sc * 1.2);
    g.add(boulder);
  }

  // Sheltered Lighthouse South Fishing Cove: Wooden Jetty anchored to shore & 2 Moored Indian Fishing Boats!
  const jetty = new THREE.Group();
  const jx = 4958 - lx;
  const jz = -32 - lz;
  jetty.position.set(jx, SEA_LEVEL + 1.15 - baseY, jz);
  jetty.rotation.y = -0.45;
  const jPlank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 42), shackWoodMat);
  jetty.add(jPlank);
  for (let p = -18; p <= 18; p += 6) {
    [-1.7, 1.7].forEach((sx) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 6.2, 6), shackWoodMat);
      pile.position.set(sx, -2.6, p);
      jetty.add(pile);
    });
  }
  g.add(jetty);

  const boat1 = createFishingBoat(4945 - lx, 38 - lz, 0.85, 0);
  boat1.position.y -= baseY;
  const boat2 = createFishingBoat(4885 - lx, 85 - lz, 1.35, 1);
  boat2.position.y -= baseY;
  g.add(boat1, boat2);

  collidersOut.push({ x: lx, z: lz, radius: 8.2 });
  return {
    group: g,
    beamGroup,
    sphere: new THREE.Sphere(new THREE.Vector3(lx, baseY + 20, lz), 280)
  };
}

// 4. SE COASTAL SEA FORT & SHIKHARA MANDIR LANDMARK (x=4320, z=4120 — matching SE headland on reference map!)
function buildCoastalFortLandmark(collidersOut) {
  const fx = 4320;
  const fz = 4120;
  const baseY = getTerrainHeight(fx, fz);
  const g = new THREE.Group();
  g.position.set(fx, baseY, fz);

  const fortStoneMat = new THREE.MeshStandardMaterial({ color: 0xc29b70, roughness: 0.88 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.92 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.75 });

  // Raised Sea Fort Bastion Terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(64, 9.5, 64), darkStoneMat);
  terrace.position.y = -2.2;
  terrace.receiveShadow = true;
  g.add(terrace);

  // 4 Corner Fort Watchtower Bastions
  [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(([bx, bz]) => {
    const bast = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 12.5, 10), fortStoneMat);
    bast.position.set(bx, 3.8, bz);
    bast.castShadow = true;
    g.add(bast);
    collidersOut.push({ x: fx + bx, z: fz + bz, radius: 8.0 });
  });

  // Fort Perimeter Crenellated Curtain Walls (South, East, West — open North approach!)
  const southW = new THREE.Mesh(new THREE.BoxGeometry(56, 6.2, 2.4), fortStoneMat);
  southW.position.set(0, 4.6, 30);
  const eastW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 56), fortStoneMat);
  eastW.position.set(30, 4.6, 0);
  const westW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 56), fortStoneMat);
  westW.position.set(-30, 4.6, 0);
  g.add(southW, eastW, westW);

  // Iconic Stepped Sandstone Shikhara Mandir in the Fort Courtyard!
  const mandirBase = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 16), fortStoneMat);
  mandirBase.position.y = 4.6;
  g.add(mandirBase);
  for (let tier = 0; tier < 5; tier++) {
    const w = 12 - tier * 1.8;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(w, 3.1, w), fortStoneMat);
    sh.position.y = 8.2 + tier * 2.9;
    sh.castShadow = true;
    g.add(sh);
  }
  const kalash = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 10), goldMat);
  kalash.position.y = 22.8;
  g.add(kalash);
  const dhwajaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.5, 6), goldMat);
  dhwajaPole.position.set(0, 26.2, 0);
  g.add(dhwajaPole);
  const dhwajaFlag = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.8, 3), saffronMat);
  dhwajaFlag.rotation.z = -Math.PI / 2;
  dhwajaFlag.position.set(1.9, 28.4, 0);
  g.add(dhwajaFlag);

  collidersOut.push({ type: 'box', minX: fx - 9, maxX: fx + 9, minZ: fz - 9, maxZ: fz + 9 });
  return {
    group: g,
    sphere: new THREE.Sphere(new THREE.Vector3(fx, baseY + 18, fz), 140)
  };
}

/**
 * MASTER 12.4 KM × 12.4 KM BHAARAT STREETS ISLAND WORLD BUILDER + RENDER-MASTER ENGINE!
 */
export function buildIndianCityWorld(scene) {
  const worldRoot = new THREE.Group();
  scene.add(worldRoot);

  // 1. Continuous High-Resolution 3D Island Terrain + Depth-Graded Ocean & Shoreline Foam!
  const terrainSystem = buildIslandTerrainAndOcean(scene);

  // 2. Curved 3D Road Network + Cable-Stayed & Arched Bridges + Roundabouts + Instanced Street Lamps!
  const roadSystem = buildCurvedRoadNetwork(scene);

  // 3. Static Major Landmarks (managed by Render-Master frustum + distance visibility!)
  const landmarkColliders = [];
  const landmarkVendors = [];
  const landmarkInteractables = [];

  const airportLM = buildAirportLandmark(landmarkColliders);
  worldRoot.add(airportLM.group);

  const portLM = buildPortLandmark(landmarkColliders);
  worldRoot.add(portLM.group);

  const lighthouseLM = buildLighthouseLandmark(landmarkColliders);
  worldRoot.add(lighthouseLM.group);

  const coastalFortLM = buildCoastalFortLandmark(landmarkColliders);
  worldRoot.add(coastalFortLM.group);

  // Hero AZADPUR SABZI BAZAR courtyard placed right inside SABZI MANDI (`x=-2150, z=180`)!
  const mandiY = getTerrainHeight(-2150, 180);
  const sabziBazarGroup = buildSabziBazar({
    originX: -2150,
    originZ: 180,
    baseY: mandiY,
    vendorsOut: landmarkVendors,
    interactablesOut: landmarkInteractables,
    collidersOut: landmarkColliders,
    thelaLocations: []
  });
  const sabziSphere = new THREE.Sphere(new THREE.Vector3(-2150, mandiY + 8, 180), 95);
  worldRoot.add(sabziBazarGroup);

  // 3.5. Iconic Indian Petrol Pumps (Bhaarat Petroleum stations with live meters, hoses & attendants!)
  const petrolStations = spawnPetrolPumps(worldRoot, landmarkColliders);

  // 3.6. Player's Road-Aligned 2-Floor 2BHK Residency Safehouse + Attached 2-Vehicle Garage + Indian Colony Street!
  const safehouse = buildResidencySafehouse(worldRoot);
  const colony = buildResidencyColony(worldRoot, landmarkColliders);

  // 4. Streamable 240m × 240m District Content Chunks (Render-Master!)
  const chunks = new Map();
  const MIN_IDX = -Math.floor(WORLD_HALF / CHUNK_SIZE);
  const MAX_IDX = Math.floor(WORLD_HALF / CHUNK_SIZE) - 1;

  const state = {
    viewRange: 420,
    loadRadiusChunks: 2,
    unloadRadiusChunks: 4,
    visibleChunks: 0,
    loadedChunks: 0,
    visibleVehicles: 0,
    visibleNpcs: 0
  };

  // Safe teleport & initial player spawn exclusion zones (so buildings/trees NEVER spawn on player or showcase vehicles!)
  const SAFE_ZONES = [
    { x: 532, z: 692, r: 58 },      // Player spawn & showcase Indian vehicles
    { x: 220, z: -850, r: 34 },     // Corporate TP
    { x: 1220, z: 760, r: 34 },     // Retail TP
    { x: -2150, z: 180, r: 80 },    // Sabzi Bazar courtyard & TP
    { x: 120, z: -4680, r: 34 },    // Hills TP
    { x: -3100, z: -2700, r: 34 },  // Port TP
    { x: 3250, z: -2350, r: 34 },   // Residency TP
    { x: -1650, z: 2200, r: 38 },   // Airport TP
    { x: 4520, z: 1350, r: 34 },    // Beach TP
    { x: 5160, z: -340, r: 72 },    // Lighthouse headland courtyard
    { x: 4320, z: 4120, r: 64 },    // SE Sea Fort headland
    { x: SAFEHOUSE_POS.x + 3, z: SAFEHOUSE_POS.z + 2, r: 34 }, // Clear compound around 2BHK Residency Safehouse & Garage!
    ...PETROL_PUMP_LOCATIONS.map((p) => ({ x: p.x, z: p.z, r: 28 })) // Clear forecourt around every Petrol Pump!
  ];

  function inProtectedZone(px, pz) {
    if (px > -3680 && px < -620 && pz > 1880 && pz < 3220) return true; // Airport tarmac
    if (px > -5250 && px < -2820 && pz > -3680 && pz < -2220) return true; // Port yards
    if (px > 3290 && px < 3740 && pz > -2575 && pz < -2465) return true; // Residency Colony Street & Row Houses!
    for (let i = 0; i < SAFE_ZONES.length; i++) {
      const sz = SAFE_ZONES[i];
      if (Math.hypot(px - sz.x, pz - sz.z) < sz.r) return true;
    }
    return false;
  }

  // Foliage color palettes for rich natural multi-tone canopy variation (ZERO uniform green!)
  const BROADLEAF_COLORS = [0x2d6a30, 0x3b7a35, 0x225426, 0x4d7c30, 0x35682d, 0x5c7c2f];
  const PINE_COLORS = [0x1c4b27, 0x245930, 0x173e20, 0x2a6134];
  const BUSH_COLORS = [0x3d7232, 0x4d7c2e, 0x2f5e28, 0x677c32, 0x557530];
  const ROCK_COLORS = [0x6e6a64, 0x7c7469, 0x5c5852, 0x857b6e];

  function generateChunk(ix, iz) {
    const key = `${ix},${iz}`;
    const x0 = ix * CHUNK_SIZE;
    const z0 = iz * CHUNK_SIZE;
    const cx = x0 + CHUNK_SIZE * 0.5;
    const cz = z0 + CHUNK_SIZE * 0.5;

    const group = new THREE.Group();
    const vendors = [];
    const interactables = [];
    const colliders = [];

    const landAtCenter = getLandMask(cx, cz);
    if (landAtCenter < -150) {
      const emptyChunk = {
        key, ix, iz, cx, cz, group,
        sphere: new THREE.Sphere(new THREE.Vector3(cx, 5, cz), 150),
        vendors, interactables, colliders
      };
      chunks.set(key, emptyChunk);
      return emptyChunk;
    }

    const seed = chunkHash(ix, iz);
    const rand = seededRandom(seed);
    const district = getDistrictAt(cx, cz);
    const shopBase = Math.abs(ix * 7 + iz * 13);

    // Track placed building boxes in this chunk so dense buildings NEVER overlap!
    const placedFootprints = [];
    function overlapsPlaced(px, pz, r) {
      for (let i = 0; i < placedFootprints.length; i++) {
        const fp = placedFootprints[i];
        if (Math.hypot(px - fp.x, pz - fp.z) < r + fp.r) return true;
      }
      return false;
    }

    function canPlaceBuilding(px, pz, minClear = 18) {
      if (getLandMask(px, pz) < 38) return false;
      if (isNearRoad(px, pz)) return false;
      if (inProtectedZone(px, pz)) return false;
      if (overlapsPlaced(px, pz, minClear)) return false;
      const h0 = getTerrainHeight(px, pz);
      if (h0 < 2.3) return false;
      const slope = getTerrainSlope(px, pz, 12);
      if (slope > 0.28) return false;
      return true;
    }

    // Instanced district street & logistics prop arrays (batched at chunk end for ultra-fast 60 FPS!)
    const benchItems = [];
    const dustbinItems = [];
    const planterItems = [];
    const bollardItems = [];
    const busShelterItems = [];
    const elecPoleItems = [];
    const containerItems = [];
    const crateItems = [];
    const sackItems = [];
    const fuelTankItems = [];
    const plazaPadItems = [];

    function canPlaceProp(px, pz, minClear = 2.4) {
      if (getLandMask(px, pz) < 26) return false;
      if (isNearRoad(px, pz)) return false;
      if (inProtectedZone(px, pz)) return false;
      if (overlapsPlaced(px, pz, minClear)) return false;
      const h0 = getTerrainHeight(px, pz);
      if (h0 < 1.8) return false;
      if (getTerrainSlope(px, pz, 8) > 0.34) return false;
      return true;
    }

    // Helper: add aligned street furniture (bench + bin + planter + optional electric pole) along a block edge!
    function addAlignedStreetFurniture(px, pz, rotY, includePole = false, includeShelter = false) {
      if (!canPlaceProp(px, pz, 2.2)) return;
      const py = getTerrainHeight(px, pz);
      const fwdX = Math.sin(rotY);
      const fwdZ = Math.cos(rotY);
      const rightX = Math.cos(rotY);
      const rightZ = -Math.sin(rotY);

      if (includeShelter && canPlaceProp(px, pz, 3.4)) {
        busShelterItems.push({ x: px, y: py, z: pz, ry: rotY });
        placedFootprints.push({ x: px, z: pz, r: 2.8 });
      } else {
        benchItems.push({ x: px, y: py, z: pz, ry: rotY });
        placedFootprints.push({ x: px, z: pz, r: 1.4 });
      }
      const binX = px + rightX * 1.9;
      const binZ = pz + rightZ * 1.9;
      if (canPlaceProp(binX, binZ, 0.8)) {
        dustbinItems.push({ x: binX, y: getTerrainHeight(binX, binZ), z: binZ, ry: rotY, cIdx: Math.floor(rand() * 2) });
      }
      const plX = px - rightX * 2.4;
      const plZ = pz - rightZ * 2.4;
      if (canPlaceProp(plX, plZ, 1.3)) {
        planterItems.push({ x: plX, y: getTerrainHeight(plX, plZ), z: plZ, ry: rotY });
      }
      if (includePole) {
        const epX = px + rightX * 3.4 - fwdX * 0.4;
        const epZ = pz + rightZ * 3.4 - fwdZ * 0.4;
        if (canPlaceProp(epX, epZ, 1.0)) {
          elecPoleItems.push({ x: epX, y: getTerrainHeight(epX, epZ), z: epZ, ry: rotY });
        }
      }
    }

    // =========================================================================
    // DISTRICT-SPECIFIC ALIGNED BUILDING DENSITY, HOUSES & PROPS (ZERO BLANK SPACES!)
    // Every structure sits on crisp, even parallel street rows & grid axes!
    // =========================================================================
    if (district.id === 'corporate_zone') {
      // DENSE ALIGNED METROPOLITAN CORPORATE SKYLINE (4×3 ordered grid of up to 12 glass towers + landscaped plazas!)
      const cols = [-84, -28, 28, 84];
      const rows = [-80, 0, 80];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r];
          idx++;
          if (!canPlaceBuilding(bx, bz, 17)) continue;
          const w = 22 + (idx % 3) * 4;
          const d = 20 + ((idx + 1) % 3) * 3;
          const h = 42 + rand() * 70;
          const style = idx % 3;
          placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.56 });
          const by = getTerrainHeight(bx, bz);
          plazaPadItems.push({ x: bx, y: by, z: bz, ry: 0, sx: 1.35, sy: 1, sz: 1.35 });
          group.add(createCorporateTower({
            x: bx, z: bz, width: w, depth: d, height: h,
            matIdx: seed + idx, style, collidersOut: colliders
          }));

          // Strictly aligned corporate plaza bollards, planters & benches along front promenade!
          const frontZ = bz + (r === 2 ? -d * 0.5 - 4.2 : d * 0.5 + 4.2);
          const faceRot = r === 2 ? Math.PI : 0;
          addAlignedStreetFurniture(bx, frontZ, faceRot, c % 2 === 0, c === 1 && r === 0);
          for (let bo = -8; bo <= 8; bo += 4) {
            const lx = bx + bo;
            const lz = frontZ + (r === 2 ? -2.2 : 2.2);
            if (canPlaceProp(lx, lz, 0.7)) {
              bollardItems.push({ x: lx, y: getTerrainHeight(lx, lz), z: lz, ry: 0 });
            }
          }
        }
      }
    } else if (district.id === 'retail_shops' || district.id === 'sabzi_mandi') {
      // BUSTLING ALIGNED INDIAN HIGH-STREET RETAIL / WHOLESALE MANDI BLOCKS (4×4 clean street grid!)
      const isRetail = district.id === 'retail_shops';
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -84, rot: 0 },
        { oz: -28, rot: Math.PI },
        { oz: 28, rot: 0 },
        { oz: 84, rot: Math.PI }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          const rot = rows[r].rot;
          idx++;
          if (!canPlaceBuilding(bx, bz, 13)) continue;

          // Paved concrete bazaar ground pad so zero awkward grass gaps between market shops!
          plazaPadItems.push({ x: bx, y: getTerrainHeight(bx, bz), z: bz, ry: 0, sx: 1.15, sy: 1, sz: 1.05 });

          // In Sabzi Mandi, alternate wholesale covered tin loading sheds & wholesale shop buildings cleanly!
          if (!isRetail && (r === 1 || r === 2) && c % 2 === 1) {
            placedFootprints.push({ x: bx, z: bz, r: 13.5 });
            group.add(createMandiWholesaleShed({ x: bx, z: bz, rotY: rot, collidersOut: colliders }));
            // Neatly aligned wooden produce crates & burlap gunny sacks right beside loading shed!
            const sideZ = bz + (rot === 0 ? 7.6 : -7.6);
            for (let k = -6; k <= 6; k += 3) {
              const px = bx + k;
              if (canPlaceProp(px, sideZ, 1.0)) {
                const py = getTerrainHeight(px, sideZ);
                if (Math.abs(k) % 6 === 0) crateItems.push({ x: px, y: py, z: sideZ, ry: rot });
                else sackItems.push({ x: px, y: py, z: sideZ, ry: rot });
              }
            }
            continue;
          }

          const w = 18.5 + (idx % 3) * 2.0;
          const d = 13.2 + (idx % 2) * 1.6;
          placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.54 });
          group.add(createIndianBuilding({
            x: bx, z: bz,
            width: w,
            depth: d,
            floors: 2 + (idx % 3),
            rotY: rot,
            withShops: isRetail ? true : idx % 3 !== 0,
            shopStartIndex: shopBase + idx * 3,
            paletteIndex: (seed + idx) % BUILDING_PALETTES.length,
            seed: seed + idx * 19,
            vendorsOut: vendors,
            interactablesOut: interactables,
            collidersOut: colliders
          }));

          // Aligned shop-front furniture & poles along facing shopping aisle
          const edgeZ = bz + (rot === 0 ? d * 0.5 + 3.8 : -d * 0.5 - 3.8);
          if (c % 2 === 0) {
            addAlignedStreetFurniture(bx - 5.0, edgeZ, rot, true, isRetail && r === 0 && c === 0);
          }
        }
      }

      // Strictly Aligned Street Thelas lined evenly along the central bazaar aisles (NEVER crooked!)
      const thelaSpots = [
        [-56, -56, 0], [0, -56, 0], [56, -56, Math.PI],
        [-56, 56, 0], [0, 56, Math.PI], [56, 56, Math.PI]
      ];
      let placedThelas = 0;
      const maxThelas = isRetail ? 4 : 6;
      for (let t = 0; t < thelaSpots.length && placedThelas < maxThelas; t++) {
        const tx = cx + thelaSpots[t][0];
        const tz = cz + thelaSpots[t][1];
        const tRot = thelaSpots[t][2];
        if (canPlaceBuilding(tx, tz, 6.5)) {
          placedFootprints.push({ x: tx, z: tz, r: 4.5 });
          group.add(createIndianThela({
            x: tx, y: getTerrainHeight(tx, tz), z: tz,
            rotY: tRot,
            typeIndex: shopBase + t,
            seed: seed + 100 + t * 23,
            vendorsOut: vendors,
            interactablesOut: interactables,
            collidersOut: colliders
          }));
          placedThelas++;
        }
      }
    } else if (district.id === 'residency') {
      // DENSE ALIGNED INDIAN RESIDENTIAL COLONY ROWS (4×4 even parallel sector houses & flats!)
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -84, rot: 0 },
        { oz: -28, rot: Math.PI },
        { oz: 28, rot: 0 },
        { oz: 84, rot: Math.PI }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          const rot = rows[r].rot;
          idx++;
          if (!canPlaceBuilding(bx, bz, 13.5)) continue;
          const w = 17.5 + (idx % 3) * 2.2;
          const d = 12.8 + (idx % 2) * 1.8;
          placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.56 });
          group.add(createIndianBuilding({
            x: bx, z: bz,
            width: w,
            depth: d,
            floors: 1 + (idx % 4), // Authentic Indian colony variety: 1 to 4 floors!
            rotY: rot,
            withShops: (c === 0 || c === 3) && (r === 0 || r === 3), // Corner kirana / dairy shops!
            withCompoundWall: idx % 2 === 1,
            shopStartIndex: shopBase + idx * 2,
            paletteIndex: (seed + idx * 3) % BUILDING_PALETTES.length,
            seed: seed + idx * 31,
            vendorsOut: vendors,
            interactablesOut: interactables,
            collidersOut: colliders
          }));

          // Aligned neighborhood benches, planters, dustbins & utility poles along colony lanes!
          const laneZ = bz + (rot === 0 ? d * 0.5 + 4.4 : -d * 0.5 - 4.4);
          if ((r + c) % 2 === 0) {
            addAlignedStreetFurniture(bx, laneZ, rot, c % 2 === 0, r === 0 && c === 1);
          }
        }
      }
    } else if (district.id === 'port_area') {
      // ALIGNED PORT AREA LOGISTICS BLOCKS (Warehouses + Stacked Shipping Container Rows + Cargo Crates!)
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -78, rot: 0, kind: 'warehouse' },
        { oz: 0, rot: 0, kind: 'containers' },
        { oz: 78, rot: Math.PI, kind: 'warehouse' }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          idx++;
          if (!canPlaceBuilding(bx, bz, 15)) continue;
          const by = getTerrainHeight(bx, bz);
          plazaPadItems.push({ x: bx, y: by, z: bz, ry: 0, sx: 1.32, sy: 1, sz: 1.25 });

          if (rows[r].kind === 'warehouse' || c % 2 === 0) {
            placedFootprints.push({ x: bx, z: bz, r: 14 });
            group.add(createPortWarehouse({ x: bx, z: bz, width: 22, depth: 14, rotY: rows[r].rot, collidersOut: colliders }));
            // Cargo crate stacks & bollards lined cleanly beside loading dock
            const dockZ = bz + (rows[r].rot === 0 ? 9.2 : -9.2);
            for (let k = -6; k <= 6; k += 4) {
              if (canPlaceProp(bx + k, dockZ, 1.0)) {
                crateItems.push({ x: bx + k, y: getTerrainHeight(bx + k, dockZ), z: dockZ, ry: 0 });
              }
            }
          } else {
            // Strictly parallel Shipping Container Yard Rows (2 rows × 2 stacked tiers!)
            placedFootprints.push({ x: bx, z: bz, r: 12.5 });
            colliders.push({ type: 'box', minX: bx - 7.5, maxX: bx + 7.5, minZ: bz - 5.5, maxZ: bz + 5.5 });
            [-3.4, 3.4].forEach((czOff, rowI) => {
              const wy = getTerrainHeight(bx, bz + czOff);
              containerItems.push({ x: bx, y: wy, z: bz + czOff, ry: 0, cIdx: (seed + idx + rowI) % CONTAINER_COLORS.length });
              if ((idx + rowI) % 2 === 0) {
                containerItems.push({ x: bx, y: wy + 2.76, z: bz + czOff, ry: 0, cIdx: (seed + idx + rowI + 3) % CONTAINER_COLORS.length });
              }
            });
            if (canPlaceProp(bx + 9.2, bz, 0.8)) {
              elecPoleItems.push({ x: bx + 9.2, y: getTerrainHeight(bx + 9.2, bz), z: bz, ry: 0 });
            }
          }
        }
      }
    } else if (district.id === 'airport') {
      // ALIGNED AIRPORT PERIMETER INFRASTRUCTURE (Maintenance Hangars, Fuel Depot Tanks & Cargo Yards!)
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -78, rot: 0 },
        { oz: 0, rot: 0 },
        { oz: 78, rot: Math.PI }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          idx++;
          if (!canPlaceBuilding(bx, bz, 16)) continue;
          const by = getTerrainHeight(bx, bz);
          plazaPadItems.push({ x: bx, y: by, z: bz, ry: 0, sx: 1.35, sy: 1, sz: 1.25 });

          if ((r + c) % 3 === 0) {
            // Paired Aviation Fuel Storage Tanks + safety bollards
            placedFootprints.push({ x: bx, z: bz, r: 11.5 });
            colliders.push({ type: 'box', minX: bx - 9, maxX: bx + 9, minZ: bz - 5, maxZ: bz + 5 });
            fuelTankItems.push({ x: bx - 4.8, y: getTerrainHeight(bx - 4.8, bz), z: bz, ry: 0 });
            fuelTankItems.push({ x: bx + 4.8, y: getTerrainHeight(bx + 4.8, bz), z: bz, ry: 0 });
            addAlignedStreetFurniture(bx, bz + 7.2, 0, true, false);
          } else {
            placedFootprints.push({ x: bx, z: bz, r: 15.5 });
            group.add(createAirportHangar({ x: bx, z: bz, width: 24, depth: 15, rotY: rows[r].rot, collidersOut: colliders }));
            addAlignedStreetFurniture(bx, bz + (rows[r].rot === 0 ? 10.2 : -10.2), rows[r].rot, true, c === 1 && r === 0);
          }
        }
      }
    } else if (district.id === 'hills_nature') {
      // ALIGNED PAHADI HILLSIDE COTTAGES, SCENIC HIGHWAY DHABAS & TRAIL REST BENCHES!
      const cols = [-76, 0, 76];
      const rows = [-76, 0, 76];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r];
          idx++;
          if (getLandMask(bx, bz) < 42 || isNearRoad(bx, bz) || inProtectedZone(bx, bz) || overlapsPlaced(bx, bz, 12)) continue;
          const h0 = getTerrainHeight(bx, bz);
          const slope = getTerrainSlope(bx, bz, 12);
          if (h0 < 4.5 || slope > 0.25) continue;

          const rot = r === 2 ? Math.PI : 0;
          placedFootprints.push({ x: bx, z: bz, r: 9.5 });
          if (idx % 3 === 0) {
            group.add(createHillDhaba({ x: bx, z: bz, rotY: rot, collidersOut: colliders }));
          } else {
            group.add(createHillCottage({ x: bx, z: bz, rotY: rot, collidersOut: colliders }));
          }
          addAlignedStreetFurniture(bx, bz + (rot === 0 ? 6.8 : -6.8), rot, false, false);
        }
      }
    } else if (district.id === 'beach') {
      // ORGANIZED GOLDEN BEACH PROMENADE: Aligned Beach Shacks, Lifeguard Towers, Parallel Umbrella Rows & Boats!
      const shackZOffsets = [-76, 0, 76];
      const shackXOffsets = [-64, 0, 64];
      let shackIdx = 0;
      for (let r = 0; r < shackZOffsets.length; r++) {
        for (let c = 0; c < shackXOffsets.length; c++) {
          const sx = cx + shackXOffsets[c];
          const sz = cz + shackZOffsets[r];
          shackIdx++;
          const lm = getLandMask(sx, sz);
          if (lm > 36 && lm < 240 && canPlaceBuilding(sx, sz, 11)) {
            placedFootprints.push({ x: sx, z: sz, r: 8.5 });
            if (shackIdx % 4 === 0) {
              group.add(createLifeguardTower({ x: sx, z: sz, rotY: -Math.PI / 2, collidersOut: colliders }));
            } else {
              group.add(createBeachShack(sx, sz, -Math.PI / 2, colliders));
            }
            addAlignedStreetFurniture(sx - 6.5, sz, -Math.PI / 2, false, false);
          }
        }
      }

      // Parallel, evenly-spaced rows of colorful beach umbrellas & sun loungers along golden sand!
      const uCols = [-80, -40, 0, 40, 80];
      const uRows = [-84, -42, 0, 42, 84];
      let uIdx = 0;
      for (let r = 0; r < uRows.length; r++) {
        for (let c = 0; c < uCols.length; c++) {
          const ux = cx + uCols[c];
          const uz = cz + uRows[r];
          uIdx++;
          const lm = getLandMask(ux, uz);
          if (lm > 16 && lm < 135 && !isNearRoad(ux, uz) && !inProtectedZone(ux, uz) && !overlapsPlaced(ux, uz, 5.2)) {
            const uy = getTerrainHeight(ux, uz);
            if (uy > 0.7 && uy < 5.8) {
              placedFootprints.push({ x: ux, z: uz, r: 3.4 });
              group.add(createBeachUmbrellaSet(ux, uz, seed + uIdx));
            }
          }
        }
      }

      // Moored Indian Fishing Boats floating neatly in shallow turquoise coastal coves!
      [-60, 0, 60].forEach((bzOff, b) => {
        const bx = cx + 45;
        const bz = cz + bzOff;
        const lm = getLandMask(bx, bz);
        if (lm < -28 && lm > -135) {
          group.add(createFishingBoat(bx, bz, Math.PI * 0.5, seed + b));
        }
      });

      // Aligned Beachfront Nariyal Pani / Chaat Thelas along promenade!
      [-48, 48].forEach((tzOff, ti) => {
        const tx = cx - 28;
        const tz = cz + tzOff;
        if (getLandMask(tx, tz) > 35 && canPlaceBuilding(tx, tz, 8.5)) {
          placedFootprints.push({ x: tx, z: tz, r: 5 });
          group.add(createIndianThela({
            x: tx, y: getTerrainHeight(tx, tz), z: tz,
            rotY: -Math.PI / 2,
            typeIndex: ti === 0 ? 3 : 2,
            seed: seed + 88 + ti * 13,
            vendorsOut: vendors,
            interactablesOut: interactables,
            collidersOut: colliders
          }));
        }
      });
    }

    // =========================================================================
    // INSTANCED LUSH VEGETATION (HILLS PINES, NEEM/BANYAN, PALMS, BUSHES & ROCKS!)
    // Eliminates any blank green expanses at ultra-fast FPS!
    // =========================================================================
    const broadleafItems = [];
    const pineItems = [];
    const palmItems = [];
    const bushItems = [];
    const rockItems = [];

    const isHills = district.id === 'hills_nature';
    const isBeach = district.id === 'beach';
    const isUrbanDense = district.id === 'corporate_zone' || district.id === 'retail_shops' || district.id === 'sabzi_mandi';

    // Neat Avenue / Block-Edge Trees in Urban & Residency Districts so tree lines look structured & planned!
    if (isUrbanDense || district.id === 'residency') {
      const avenueCoords = [-108, -56, 0, 56, 108];
      for (let r = 0; r < avenueCoords.length; r++) {
        for (let c = 0; c < avenueCoords.length; c++) {
          if ((r + c) % 2 !== 0) continue;
          const tx = cx + avenueCoords[c];
          const tz = cz + avenueCoords[r];
          if (getLandMask(tx, tz) < 28 || isNearRoad(tx, tz) || inProtectedZone(tx, tz) || overlapsPlaced(tx, tz, 4.8)) continue;
          const ty = getTerrainHeight(tx, tz);
          if (ty < 1.8 || getTerrainSlope(tx, tz, 10) > 0.35) continue;
          broadleafItems.push({ x: tx, y: ty - 0.35, z: tz, ry: (r + c) * 0.9, s: 0.92 + ((r * 3 + c) % 3) * 0.14, cIdx: (r + c) % 6 });
        }
      }
    }

    const treeAttempts = isHills ? 78 : (isBeach ? 36 : (isUrbanDense ? 14 : 32));
    for (let t = 0; t < treeAttempts; t++) {
      const tx = cx + (rand() - 0.5) * 224;
      const tz = cz + (rand() - 0.5) * 224;
      const lm = getLandMask(tx, tz);
      if (lm < 16 || isNearRoad(tx, tz) || inProtectedZone(tx, tz)) continue;
      if (overlapsPlaced(tx, tz, 5.2)) continue;
      const ty = getTerrainHeight(tx, tz);
      if (ty < 1.3) continue;
      const slope = getTerrainSlope(tx, tz, 14);
      if (slope > 0.55) continue;

      const ry = rand() * Math.PI * 2;
      const sc = 0.85 + rand() * 0.72;
      const cIdx = Math.floor(rand() * 12);

      if (isBeach || (lm < 130 && (tx > 3500 || tz > 3500) && ty < 9.5)) {
        palmItems.push({ x: tx, y: ty - 0.35, z: tz, ry, s: 0.85 + rand() * 0.5 });
      } else if ((isHills && ty > 18 && rand() < 0.72) || ty > 34) {
        pineItems.push({ x: tx, y: ty - 0.4, z: tz, ry, s: sc * 1.18, cIdx });
      } else {
        broadleafItems.push({ x: tx, y: ty - 0.35, z: tz, ry, s: sc, cIdx });
      }
    }

    // Ground-level Tropical Shrubs & Forest Understory Bushes (fills remaining open ground cleanly!)
    const bushAttempts = isHills ? 64 : (isBeach ? 24 : (isUrbanDense ? 14 : 28));
    for (let b = 0; b < bushAttempts; b++) {
      const bx = cx + (rand() - 0.5) * 226;
      const bz = cz + (rand() - 0.5) * 226;
      const lm = getLandMask(bx, bz);
      if (lm < 20 || isNearRoad(bx, bz) || inProtectedZone(bx, bz) || overlapsPlaced(bx, bz, 3.0)) continue;
      const by = getTerrainHeight(bx, bz);
      if (by < 1.8) continue;
      bushItems.push({
        x: bx, y: by - 0.15, z: bz,
        ry: rand() * Math.PI * 2,
        sx: 0.75 + rand() * 1.25,
        sy: 0.65 + rand() * 0.9,
        sz: 0.75 + rand() * 1.25,
        cIdx: Math.floor(rand() * 10)
      });
    }

    // Natural Coastal Boulders, Cove Rocks & Mountain Hillside Outcrops!
    const rockAttempts = isHills ? 28 : 18;
    for (let r = 0; r < rockAttempts; r++) {
      const rx = cx + (rand() - 0.5) * 224;
      const rz = cz + (rand() - 0.5) * 224;
      const lm = getLandMask(rx, rz);
      if (isNearRoad(rx, rz) || inProtectedZone(rx, rz) || overlapsPlaced(rx, rz, 4.0)) continue;
      const ry = getTerrainHeight(rx, rz);
      const slope = getTerrainSlope(rx, rz, 14);
      const isShoreRock = lm > -22 && lm < 68;
      const isHillOutcrop = slope > 0.22 && ry > 14;
      if (isShoreRock || isHillOutcrop) {
        const sc = 0.7 + rand() * 1.95;
        rockItems.push({
          x: rx, y: Math.max(SEA_LEVEL - 0.55, ry) + sc * 0.22, z: rz,
          rx: rand() * 0.4, ry: rand() * Math.PI * 2, rz: rand() * 0.3,
          sx: sc * (0.9 + rand() * 0.5),
          sy: sc * (0.6 + rand() * 0.55),
          sz: sc * (0.9 + rand() * 0.5),
          cIdx: Math.floor(rand() * 8)
        });
      }
    }

    // Add all instanced vegetation, rock & aligned district prop batches to this chunk!
    const instList = [
      makeInstanced(plazaPadGeo, plazaPadMat, plazaPadItems, null, false),
      makeInstanced(benchSeatGeo, benchWoodMat, benchItems, null, false),
      makeInstanced(benchBackGeo, benchWoodMat, benchItems, null, false),
      makeInstanced(dustbinGeo, dustbinMat, dustbinItems, DUSTBIN_COLORS, false),
      makeInstanced(planterBoxGeo, planterConcreteMat, planterItems, null, false),
      makeInstanced(planterShrubGeo, planterLeafMat, planterItems, null, false),
      makeInstanced(bollardGeo, bollardMat, bollardItems, null, false),
      makeInstanced(busShelterRoofGeo, busShelterMat, busShelterItems, null, true),
      makeInstanced(busShelterFrameGeo, busShelterBackMat, busShelterItems, null, false),
      makeInstanced(elecPoleGeo, elecPoleMat, elecPoleItems, null, false),
      makeInstanced(elecCrossGeo, elecPoleMat, elecPoleItems, null, false),
      makeInstanced(containerGeo, containerMat, containerItems, CONTAINER_COLORS, true),
      makeInstanced(crateGeo, crateMat, crateItems, null, false),
      makeInstanced(sackGeo, sackMat, sackItems, null, false),
      makeInstanced(fuelTankGeo, fuelTankMat, fuelTankItems, null, true),
      makeInstanced(treeTrunkGeo, trunkMat, broadleafItems),
      makeInstanced(treeCrownGeo, treeFoliageMat, broadleafItems, BROADLEAF_COLORS),
      makeInstanced(pineTrunkGeo, pineBarkMat, pineItems),
      makeInstanced(pineConeLowGeo, pineFoliageMat, pineItems, PINE_COLORS),
      makeInstanced(pineConeTopGeo, pineFoliageMat, pineItems, PINE_COLORS),
      makeInstanced(palmTrunkGeo, palmBarkMat, palmItems),
      makeInstanced(palmCrownGeo, palmLeafMat, palmItems),
      makeInstanced(bushGeo, bushMat, bushItems, BUSH_COLORS, false),
      makeInstanced(rockGeo, rockMat, rockItems, ROCK_COLORS, true)
    ];
    for (let i = 0; i < instList.length; i++) {
      if (instList[i]) group.add(instList[i]);
    }

    worldRoot.add(group);
    const chY = Math.max(8, getTerrainHeight(cx, cz) + 12);
    const chunk = {
      key, ix, iz, cx, cz, group,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, chY, cz), 185),
      vendors, interactables, colliders
    };
    chunks.set(key, chunk);
    return chunk;
  }

  function disposeChunk(chunk) {
    worldRoot.remove(chunk.group);
    chunks.delete(chunk.key);
  }

  function prewarmAround(x, z) {
    const pIx = Math.floor(x / CHUNK_SIZE);
    const pIz = Math.floor(z / CHUNK_SIZE);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const ix = pIx + dx;
        const iz = pIz + dz;
        if (ix >= MIN_IDX && ix <= MAX_IDX && iz >= MIN_IDX && iz <= MAX_IDX) {
          const key = `${ix},${iz}`;
          if (!chunks.has(key)) generateChunk(ix, iz);
        }
      }
    }
  }

  // Pre-warm initial spawn area around Retail Shops / Central Cable-Stayed Bridge (`x=520, z=680`)!
  prewarmAround(520, 680);

  const frustum = new THREE.Frustum();
  const projScreenMatrix = new THREE.Matrix4();
  const tempSphere = new THREE.Sphere(new THREE.Vector3(), 6);

  function updateRenderMaster(playerPos, camera, vehicles = [], walkers = [], dt = 0.016) {
    terrainSystem.updateOcean(dt);
    if (lighthouseLM.beamGroup) {
      lighthouseLM.beamGroup.rotation.y += dt * 0.65;
    }

    const pIx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pIz = Math.floor(playerPos.z / CHUNK_SIZE);

    // Stream missing chunks around player (max 2 builds/frame for smooth 60 FPS!)
    let built = 0;
    const rad = state.loadRadiusChunks;
    for (let ring = 0; ring <= rad && built < 2; ring++) {
      for (let dx = -ring; dx <= ring && built < 2; dx++) {
        for (let dz = -ring; dz <= ring && built < 2; dz++) {
          if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
          const ix = pIx + dx;
          const iz = pIz + dz;
          if (ix < MIN_IDX || ix > MAX_IDX || iz < MIN_IDX || iz > MAX_IDX) continue;
          if (!chunks.has(`${ix},${iz}`)) {
            generateChunk(ix, iz);
            built++;
          }
        }
      }
    }

    for (const chunk of chunks.values()) {
      if (Math.abs(chunk.ix - pIx) > state.unloadRadiusChunks || Math.abs(chunk.iz - pIz) > state.unloadRadiusChunks) {
        disposeChunk(chunk);
      }
    }

    camera.updateMatrixWorld();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    const viewRange = state.viewRange;
    const chunkRangeSq = (viewRange + 170) * (viewRange + 170);
    const entityRangeSq = viewRange * viewRange;

    let visChunks = 0;
    for (const chunk of chunks.values()) {
      const dx = chunk.cx - playerPos.x;
      const dz = chunk.cz - playerPos.z;
      const dSq = dx * dx + dz * dz;
      const isImmediate = dSq < 230 * 230;
      const visible = isImmediate || (dSq <= chunkRangeSq && frustum.intersectsSphere(chunk.sphere));
      chunk.group.visible = visible;
      if (visible) visChunks++;
    }

    // Frustum + distance visibility on hero landmarks (Airport, Port, Lighthouse, SE Sea Fort, Sabzi Bazar)
    const lmRangeSq = (viewRange + 1500) * (viewRange + 1500);
    airportLM.group.visible =
      airportLM.sphere.center.distanceToSquared(playerPos) < lmRangeSq && frustum.intersectsSphere(airportLM.sphere);
    portLM.group.visible =
      portLM.sphere.center.distanceToSquared(playerPos) < lmRangeSq && frustum.intersectsSphere(portLM.sphere);
    lighthouseLM.group.visible =
      lighthouseLM.sphere.center.distanceToSquared(playerPos) < (viewRange + 1100) ** 2 && frustum.intersectsSphere(lighthouseLM.sphere);
    coastalFortLM.group.visible =
      coastalFortLM.sphere.center.distanceToSquared(playerPos) < (viewRange + 1000) ** 2 && frustum.intersectsSphere(coastalFortLM.sphere);
    sabziBazarGroup.visible =
      sabziSphere.center.distanceToSquared(playerPos) < chunkRangeSq && frustum.intersectsSphere(sabziSphere);

    for (let i = 0; i < petrolStations.length; i++) {
      const st = petrolStations[i];
      const dSq = st.sphere.center.distanceToSquared(playerPos);
      st.group.visible = dSq < 140 * 140 || (dSq < chunkRangeSq && frustum.intersectsSphere(st.sphere));
    }
    const shDistSq = safehouse.sphere.center.distanceToSquared(playerPos);
    safehouse.group.visible = shDistSq < 160 * 160 || (shDistSq < chunkRangeSq && frustum.intersectsSphere(safehouse.sphere));

    const colDistSq = colony.sphere.center.distanceToSquared(playerPos);
    const colVis = colDistSq < (viewRange + 260) ** 2 && (colDistSq < 260 * 260 || frustum.intersectsSphere(colony.sphere));
    colony.group.visible = colVis;
    if (colVis) {
      for (let i = 0; i < colony.houseSpheres.length; i++) {
        const hs = colony.houseSpheres[i];
        const hdSq = hs.sphere.center.distanceToSquared(playerPos);
        hs.group.visible = hdSq < 130 * 130 || (hdSq < chunkRangeSq && frustum.intersectsSphere(hs.sphere));
      }
    }

    // Vehicles Render-Master culling
    let visVeh = 0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.drivenByPlayer) {
        v.group.visible = true;
        visVeh++;
        continue;
      }
      const pos = v.group.position;
      const dSq = (pos.x - playerPos.x) ** 2 + (pos.z - playerPos.z) ** 2;
      let vis = false;
      if (dSq <= entityRangeSq) {
        tempSphere.center.set(pos.x, pos.y + 1.5, pos.z);
        tempSphere.radius = v.category === 'truck' ? 5.5 : 3.4;
        vis = dSq < 30 * 30 || frustum.intersectsSphere(tempSphere);
      }
      v.group.visible = vis;
      if (vis) visVeh++;
    }

    // Pedestrians Render-Master culling (always keep active/pillion friend visible!)
    let visNpc = 0;
    const npcRangeSq = Math.min(entityRangeSq, 190 * 190);
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.friendState && w.friendState !== 'roam') {
        w.npc.group.visible = true;
        visNpc++;
        continue;
      }
      const pos = w.npc.group.position;
      const dSq = (pos.x - playerPos.x) ** 2 + (pos.z - playerPos.z) ** 2;
      let vis = false;
      if (dSq <= npcRangeSq) {
        tempSphere.center.set(pos.x, pos.y + 1.0, pos.z);
        tempSphere.radius = 1.6;
        vis = dSq < 20 * 20 || frustum.intersectsSphere(tempSphere);
      }
      w.npc.group.visible = vis;
      if (vis) visNpc++;
    }

    state.visibleChunks = visChunks;
    state.loadedChunks = chunks.size;
    state.visibleVehicles = visVeh;
    state.visibleNpcs = visNpc;
  }

  function forNearbyChunks(x, z, fn) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = chunks.get(`${cx + dx},${cz + dz}`);
        if (ch) fn(ch);
      }
    }
  }

  function getCollidersNear(x, z) {
    const list = [];
    forNearbyChunks(x, z, (ch) => {
      for (let i = 0; i < ch.colliders.length; i++) list.push(ch.colliders[i]);
    });
    for (let i = 0; i < landmarkColliders.length; i++) {
      const c = landmarkColliders[i];
      const cx = c.type === 'box' ? (c.minX + c.maxX) * 0.5 : c.x;
      const cz = c.type === 'box' ? (c.minZ + c.maxZ) * 0.5 : c.z;
      if (Math.abs(cx - x) < 165 && Math.abs(cz - z) < 165) list.push(c);
    }
    return list;
  }

  function getInteractablesNear(x, z) {
    const list = [];
    forNearbyChunks(x, z, (ch) => {
      for (let i = 0; i < ch.interactables.length; i++) list.push(ch.interactables[i]);
    });
    for (let i = 0; i < landmarkInteractables.length; i++) {
      const it = landmarkInteractables[i];
      if (Math.abs(it.x - x) < 90 && Math.abs(it.z - z) < 90) list.push(it);
    }
    return list;
  }

  function animateVisibleVendors(playerPos, dt) {
    forNearbyChunks(playerPos.x, playerPos.z, (ch) => {
      if (!ch.group.visible) return;
      for (let i = 0; i < ch.vendors.length; i++) {
        const v = ch.vendors[i];
        if ((v.x - playerPos.x) ** 2 + (v.z - playerPos.z) ** 2 < 85 * 85) {
          v.npc.animate(dt, 'vendor', 0);
        }
      }
    });
    if (sabziBazarGroup.visible) {
      for (let i = 0; i < landmarkVendors.length; i++) {
        const v = landmarkVendors[i];
        if ((v.x - playerPos.x) ** 2 + (v.z - playerPos.z) ** 2 < 85 * 85) {
          v.npc.animate(dt, 'vendor', 0);
        }
      }
    }
  }

  return {
    worldRoot,
    petrolStations,
    safehouse,
    streetLights: roadSystem.streetLightMats || [],
    flagGroup: null,
    trafficRoutes: roadSystem.trafficRoutes,
    mapRoadPolylines: roadSystem.mapRoadPolylines,
    renderMasterState: state,
    updateRenderMaster,
    getCollidersNear,
    getInteractablesNear,
    animateVisibleVendors,
    prewarmAround
  };
}
