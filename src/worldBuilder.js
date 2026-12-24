import * as THREE from 'three';
import { WORLD_HALF, WORLD_BOUNDS, CHUNK_SIZE, SEA_LEVEL, INDIAN_SHOPS, getDistrictAt } from './cityData.js';
import {
  getLandMask,
  getTerrainHeight,
  getTerrainMeshHeight,
  getGroundHeight,
  getTerrainSlope,
  registerGroundSurface,
  unregisterGroundSurface,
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
import { assetManager } from './assets/assetManager.js';
import {
  spawnPetrolPumps,
  PETROL_PUMP_LOCATIONS
} from './petrolPump.js';
import {
  buildResidencySafehouse,
  buildResidencyColony,
  SAFEHOUSE_POS
} from './safehouse.js';
import { createSmartRender } from './smartRender.js';
import { batchGroupByMaterial } from './renderOptimizer.js';
import {
  clearPhysicsWorld,
  registerDynamicProp,
  unregisterDynamicProps
} from './physicsEngine.js';
import {
  buildWorldRegistry,
  inProtectedZone,
  chunkHash,
  seededRandom
} from './worldRegistry.js';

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

// Shared Corporate Skyscraper Materials (with crisp curtain-wall window grid textures + warm night glow!)
const CORP_FACADE_MATS = [
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#1e3a5f', '#cbd5e1'), emissive: 0xffd599, emissiveIntensity: 0.0, roughness: 0.20, metalness: 0.58 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#2b4661', '#94a3b8'), emissive: 0xffe4b5, emissiveIntensity: 0.0, roughness: 0.22, metalness: 0.52 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#1f3b4d', '#cbd5e1'), emissive: 0xfde68a, emissiveIntensity: 0.0, roughness: 0.18, metalness: 0.62 }),
  new THREE.MeshStandardMaterial({ map: getCorporateFacadeTexture('#334155', '#e2e8f0'), emissive: 0xffd8a8, emissiveIntensity: 0.0, roughness: 0.25, metalness: 0.48 })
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

// --- PLANNED URBAN STREETSCAPE SHARED GEOMETRIES & MATERIALS (60 FPS Instancing!) ---
const urbanSidewalkMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.04, roughness: 0.88 });
const urbanCurbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
const urbanCourtyardMat = new THREE.MeshStandardMaterial({ color: 0x9b9487, roughness: 0.92 });
const urbanParkLawnMat = new THREE.MeshStandardMaterial({ color: 0x3a7d34, roughness: 0.92 });
const urbanParkPathMat = new THREE.MeshStandardMaterial({ color: 0xd4c3a3, roughness: 0.88 });
const urbanWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.05, roughness: 0.88 });
const urbanWallCapMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78 });
const urbanSchoolCreamMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd6, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.04, roughness: 0.84 });
const urbanSchoolAccentMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
const urbanCourtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 });

const roadSignPoleGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.1, 6);
roadSignPoleGeo.translate(0, 1.55, 0);
const roadSignBoardGeo = new THREE.BoxGeometry(1.55, 0.62, 0.08);
roadSignBoardGeo.translate(0, 2.85, 0);
const roadSignBoardMat = new THREE.MeshStandardMaterial({
  map: getShopSignTexture({
    title: 'RESIDENCY SECTOR',
    hindi: 'रेजिडेंसी सेक्टर मार्ग',
    subtitle: '20 KM/H • NO HORN',
    bg: '#1e40af',
    accent: '#ffffff'
  }),
  roughness: 0.42,
  metalness: 0.18
});

const drainGrateGeo = new THREE.BoxGeometry(1.15, 0.06, 0.62);
drainGrateGeo.translate(0, 0.03, 0);
const drainGrateMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.55, metalness: 0.72 });

const parkingBayGeo = new THREE.BoxGeometry(9.6, 0.05, 4.2);
parkingBayGeo.translate(0, 0.025, 0);
const parkingBayMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86 });

/**
 * Helper: builds a terrain-hugging subdivided BufferGeometry quad spanning (w × d) centered at (cx, cz)
 * with every vertex snapped cleanly to `getTerrainMeshHeight(wx, wz) + yOffset` (matches rendered 20m terrain
 * triangles AND registered ground surface physics 1:1 — ZERO terrain z-fighting & ZERO player/tire sinking!)
 */
function buildTerrainConformingPadGeo(cx, cz, w, d, yOffset = 0.14, segsX = 8, segsZ = 8, baseOffsetY = 0) {
  const row = segsX + 1;
  const vertCount = (segsX + 1) * (segsZ + 1);
  const pos = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  for (let iz = 0; iz <= segsZ; iz++) {
    const v = iz / segsZ;
    const lz = (v - 0.5) * d;
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const lx = (u - 0.5) * w;
      const i = iz * row + ix;
      pos[i * 3] = lx;
      pos[i * 3 + 1] = getTerrainMeshHeight(cx + lx, cz + lz) + yOffset - baseOffsetY;
      pos[i * 3 + 2] = lz;
      uvs[i * 2] = u * (w / 6);
      uvs[i * 2 + 1] = v * (d / 6);
    }
  }
  const idx = [];
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const dIdx = c + 1;
      idx.push(a, c, b, b, c, dIdx);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a terrain-conforming Urban Block ground surface (interlocking concrete sidewalk rim,
 * paved residential courtyard apron & lush inner garden strip) AND registers every layer into
 * the global Ground Surface Registry so player feet, NPCs & vehicle tires NEVER sink through!
 */
function createUrbanBlockFoundation(block, surfaceIdsOut = null) {
  const g = new THREE.Group();
  g.position.set(block.x, 0, block.z);

  const w = block.width;
  const d = block.depth;
  const slab = new THREE.Mesh(buildTerrainConformingPadGeo(block.x, block.z, w, d, 0.14, 10, 10), urbanSidewalkMat);
  slab.receiveShadow = true;
  g.add(slab);
  const sId = registerGroundSurface({
    shape: 'box', x: block.x, z: block.z, halfW: w * 0.5, halfD: d * 0.5,
    yMode: 'terrainOffset', yValue: 0.14, rampW: 1.8
  });
  if (surfaceIdsOut) surfaceIdsOut.push(sId);

  if (block.blockType === 'residential' || block.blockType === 'market') {
    const innerPad = new THREE.Mesh(
      buildTerrainConformingPadGeo(block.x, block.z, w - 6.0, d - 6.0, 0.18, 8, 8),
      urbanCourtyardMat
    );
    innerPad.receiveShadow = true;
    g.add(innerPad);
    const cId = registerGroundSurface({
      shape: 'box', x: block.x, z: block.z, halfW: (w - 6.0) * 0.5, halfD: (d - 6.0) * 0.5,
      yMode: 'terrainOffset', yValue: 0.18, rampW: 1.4
    });
    if (surfaceIdsOut) surfaceIdsOut.push(cId);

    if (block.blockType === 'residential' && w > 64 && d > 62) {
      const greenW = Math.max(14, w - 46);
      const greenD = Math.max(12, d - 46);
      const lawn = new THREE.Mesh(
        buildTerrainConformingPadGeo(block.x, block.z, greenW, greenD, 0.22, 6, 6),
        urbanParkLawnMat
      );
      lawn.receiveShadow = true;
      g.add(lawn);
      const lId = registerGroundSurface({
        shape: 'box', x: block.x, z: block.z, halfW: greenW * 0.5, halfD: greenD * 0.5,
        yMode: 'terrainOffset', yValue: 0.22, rampW: 1.2
      });
      if (surfaceIdsOut) surfaceIdsOut.push(lId);
    }
  }
  return g;
}

/**
 * Builds an authentic terrain-hugging Indian Neighbourhood Sector Park (boundary wall with 4 gated entries,
 * paved jogging track loop, lush lawn, central octagonal stone gazebo/fountain & shade trees!)
 */
function createNeighbourhoodPark({ x, z, width, depth, collidersOut, surfaceIdsOut = null }) {
  const g = new THREE.Group();
  const baseY = getTerrainMeshHeight(x, z);
  g.position.set(x, 0, z);

  const w = Math.max(40, width);
  const d = Math.max(40, depth);

  // Terrain-conforming manicured green park turf (zero clipping!)
  const turf = new THREE.Mesh(buildTerrainConformingPadGeo(x, z, w - 2.4, d - 2.4, 0.20, 8, 8), urbanParkLawnMat);
  turf.receiveShadow = true;
  g.add(turf);

  // Terrain-conforming paved cross walkways & jogging paths
  const crossX = new THREE.Mesh(buildTerrainConformingPadGeo(x, z, w - 4, 3.0, 0.24, 8, 2), urbanParkPathMat);
  const crossZ = new THREE.Mesh(buildTerrainConformingPadGeo(x, z, 3.0, d - 4, 0.24, 2, 8), urbanParkPathMat);
  g.add(crossX, crossZ);

  if (surfaceIdsOut) {
    surfaceIdsOut.push(
      registerGroundSurface({ shape: 'box', x, z, halfW: (w - 2.4) * 0.5, halfD: (d - 2.4) * 0.5, yMode: 'terrainOffset', yValue: 0.20, rampW: 1.4 }),
      registerGroundSurface({ shape: 'box', x, z, halfW: (w - 4) * 0.5, halfD: 1.5, yMode: 'terrainOffset', yValue: 0.24, rampW: 0.8 }),
      registerGroundSurface({ shape: 'box', x, z, halfW: 1.5, halfD: (d - 4) * 0.5, yMode: 'terrainOffset', yValue: 0.24, rampW: 0.8 }),
      registerGroundSurface({ shape: 'circle', x, z, radius: 8.6, yMode: 'fixed', yValue: baseY + 0.515, rampW: 1.4 })
    );
  }

  // Central octagonal stone Indian park pavilion/gazebo + fountain basin
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.55, 8), urbanParkPathMat);
  plaza.position.y = baseY + 0.24;
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.85, 10), urbanWallMat);
  basin.position.y = baseY + 0.72;
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.25 })
  );
  water.position.y = baseY + 1.08;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 2.6, 8), urbanWallCapMat);
  spire.position.y = baseY + 1.85;
  g.add(plaza, basin, water, spire);
  collidersOut.push({ x, z, radius: 4.8 });

  // Terrain-following low perimeter park wall segments with open walk-in gates on all 4 sides!
  const wallH = 1.25;
  const segW = Math.max(8, w * 0.5 - 5.5);
  const segD = Math.max(8, d * 0.5 - 5.5);
  [-1, 1].forEach((side) => {
    [-1, 1].forEach((half) => {
      const lxNS = half * (w * 0.5 - segW * 0.5);
      const lzNS = side * (d * 0.5 - 0.6);
      const wyNS = getTerrainHeight(x + lxNS, z + lzNS);
      const wNS = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH + 0.6, 0.45), urbanWallMat);
      wNS.position.set(lxNS, wyNS + wallH * 0.5 - 0.15, lzNS);
      const cNS = new THREE.Mesh(new THREE.BoxGeometry(segW + 0.2, 0.16, 0.62), urbanWallCapMat);
      cNS.position.set(lxNS, wyNS + wallH + 0.22, lzNS);
      g.add(wNS, cNS);
      collidersOut.push({
        type: 'box', material: 'stone',
        minX: x + lxNS - segW * 0.5, maxX: x + lxNS + segW * 0.5,
        minZ: z + lzNS - 0.35, maxZ: z + lzNS + 0.35
      });

      const lxEW = side * (w * 0.5 - 0.6);
      const lzEW = half * (d * 0.5 - segD * 0.5);
      const wyEW = getTerrainHeight(x + lxEW, z + lzEW);
      const wEW = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH + 0.6, segD), urbanWallMat);
      wEW.position.set(lxEW, wyEW + wallH * 0.5 - 0.15, lzEW);
      const cEW = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, segD + 0.2), urbanWallCapMat);
      cEW.position.set(lxEW, wyEW + wallH + 0.22, lzEW);
      g.add(wEW, cEW);
      collidersOut.push({
        type: 'box', material: 'stone',
        minX: x + lxEW - 0.35, maxX: x + lxEW + 0.35,
        minZ: z + lzEW - segD * 0.5, maxZ: z + lzEW + segD * 0.5
      });
    });
  });

  // 4 shaded park corner groves grounded to exact local terrain height
  const corners = [
    [-w * 0.27, -d * 0.27], [w * 0.27, -d * 0.27],
    [-w * 0.27, d * 0.27], [w * 0.27, d * 0.27]
  ];
  corners.forEach(([cxOff, czOff]) => {
    const ty = getTerrainHeight(x + cxOff, z + czOff);
    const tr = new THREE.Mesh(treeTrunkGeo, trunkMat);
    tr.position.set(cxOff, ty + 0.1, czOff);
    const cr = new THREE.Mesh(treeCrownGeo, new THREE.MeshStandardMaterial({ color: 0x2d6a30, roughness: 0.88 }));
    cr.position.set(cxOff, ty + 0.1, czOff);
    cr.castShadow = true;
    g.add(tr, cr);
  });

  return g;
}

/**
 * Builds an authentic Indian Neighbourhood Public School Block
 * (U-shaped 2-story academic wings, entrance portico & signboard, assembly ground, Tricolour flag & sports court!)
 */
function createNeighbourhoodSchool({ x, z, width, depth, collidersOut, surfaceIdsOut = null }) {
  const g = new THREE.Group();
  const baseY = getTerrainMeshHeight(x, z);
  g.position.set(x, baseY, z);

  const w = Math.max(60, width);
  const d = Math.max(60, depth);

  // Terrain-conforming paved school campus ground (matches terrain slope 1:1 — zero sinking!)
  const campus = new THREE.Mesh(
    buildTerrainConformingPadGeo(x, z, w - 2, d - 2, 0.20, 8, 8, baseY),
    urbanCourtyardMat
  );
  campus.receiveShadow = true;
  g.add(campus);
  if (surfaceIdsOut) {
    surfaceIdsOut.push(
      registerGroundSurface({ shape: 'box', x, z, halfW: (w - 2) * 0.5, halfD: (d - 2) * 0.5, yMode: 'terrainOffset', yValue: 0.20, rampW: 1.6 })
    );
  }

  // Main North 2-story Academic Wing + West & East Classroom Wings (U-shape around assembly courtyard!)
  const mainW = Math.min(48, w - 18);
  const mainH = 8.4;
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, 12.5), urbanSchoolCreamMat);
  mainWing.position.set(0, mainH * 0.5 + 0.2, -d * 0.26);
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  g.add(mainWing);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(mainW + 1.2, 0.75, 13.5), urbanSchoolAccentMat);
  roofTrim.position.set(0, mainH + 0.55, -d * 0.26);
  g.add(roofTrim);

  // School Name Signboard on front parapet
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 2.2, 0.4),
    new THREE.MeshStandardMaterial({
      map: getShopSignTexture({
        title: 'BHAARAT PUBLIC SCHOOL',
        hindi: 'भारत पब्लिक स्कूल • रेजिडेंसी सेक्टर',
        subtitle: 'Primary & Senior Secondary • Playground & Library',
        bg: '#1e3a8a',
        accent: '#f59e0b'
      }),
      roughness: 0.45
    })
  );
  sign.position.set(0, mainH + 1.85, -d * 0.26 + 6.4);
  g.add(sign);

  // Side Academic Wings
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 7.6, 22), urbanSchoolCreamMat);
    wing.position.set(side * (mainW * 0.5 - 5.25), 4.0, -d * 0.26 + 16);
    wing.castShadow = true;
    g.add(wing);
    const wTrim = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.65, 22.8), urbanSchoolAccentMat);
    wTrim.position.set(wing.position.x, 8.1, wing.position.z);
    g.add(wTrim);
  });

  // Indian Tricolour Flagpole in Assembly Courtyard
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 9.5, 8), CORP_TRIM_MAT);
  pole.position.set(0, 4.95, 2.5);
  const fS = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: 0xff9933 }));
  fS.position.set(1.25, 9.25, 2.5);
  const fW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  fW.position.set(1.25, 8.77, 2.5);
  const fG = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: 0x138808 }));
  fG.position.set(1.25, 8.29, 2.5);
  g.add(pole, fS, fW, fG);

  // Terrain-conforming Marked Sports Basketball/Volleyball Court in South Campus!
  const courtZ = d * 0.22;
  const court = new THREE.Mesh(
    buildTerrainConformingPadGeo(x, z + courtZ, 26, 15, 0.25, 6, 4, baseY),
    urbanCourtMat
  );
  court.position.set(0, 0, courtZ);
  court.receiveShadow = true;
  g.add(court);
  if (surfaceIdsOut) {
    surfaceIdsOut.push(
      registerGroundSurface({ shape: 'box', x, z: z + courtZ, halfW: 13, halfD: 7.5, yMode: 'terrainOffset', yValue: 0.25, rampW: 0.8 })
    );
  }

  // School Perimeter Compound Wall (open South gate!)
  const wallH = 1.9;
  const backW = new THREE.Mesh(new THREE.BoxGeometry(w - 2, wallH, 0.45), urbanWallMat);
  backW.position.set(0, wallH * 0.5 + 0.15, -d * 0.5 + 1);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH, d - 2), urbanWallMat);
  leftW.position.set(-w * 0.5 + 1, wallH * 0.5 + 0.15, 0);
  const rightW = leftW.clone();
  rightW.position.x = w * 0.5 - 1;
  g.add(backW, leftW, rightW);

  collidersOut.push(
    {
      type: 'box', material: 'stone',
      minX: x - mainW * 0.5, maxX: x + mainW * 0.5,
      minZ: z - d * 0.26 - 6.5, maxZ: z - d * 0.26 + 6.5
    },
    { type: 'box', material: 'stone', minX: x - w * 0.5 + 1, maxX: x + w * 0.5 - 1, minZ: z - d * 0.5 + 0.65, maxZ: z - d * 0.5 + 1.35 },
    { type: 'box', material: 'stone', minX: x - w * 0.5 + 0.65, maxX: x - w * 0.5 + 1.35, minZ: z - d * 0.5 + 1, maxZ: z + d * 0.5 - 1 },
    { type: 'box', material: 'stone', minX: x + w * 0.5 - 1.35, maxX: x + w * 0.5 - 0.65, minZ: z - d * 0.5 + 1, maxZ: z + d * 0.5 - 1 }
  );

  return g;
}
plazaPadGeo.translate(0, -1.16, 0);
const plazaPadMat = new THREE.MeshStandardMaterial({ color: 0xb8bec7, bumpMap: PLASTER_BUMP_TEX, bumpScale: 0.04, roughness: 0.90 });

// Protect all module-level shared geometries from ever being disposed during SmartRender chunk unloading
const SHARED_GEOS = new Set([
  treeTrunkGeo, treeCrownGeo, pineTrunkGeo, pineConeLowGeo, pineConeTopGeo,
  palmTrunkGeo, palmCrownGeo, bushGeo, rockGeo,
  benchSeatGeo, benchBackGeo, dustbinGeo, planterBoxGeo, planterShrubGeo,
  bollardGeo, busShelterRoofGeo, busShelterFrameGeo, elecPoleGeo, elecCrossGeo,
  containerGeo, crateGeo, sackGeo, fuelTankGeo, plazaPadGeo
]);
SHARED_GEOS.forEach((g) => { g.userData.shared = true; });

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

    // Architectural rooftop mechanical crown, glowing crown accent & antenna spire
    const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 3.0, depth * 0.56), CORP_TRIM_MAT);
    crown.position.y = height + 1.5;
    g.add(crown);

    if (height > 92) {
      // Mega City Skyscraper Rooftop Helipad + Red Aviation Beacon!
      const heliPad = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(width, depth) * 0.28, Math.min(width, depth) * 0.30, 0.5, 16),
        CORP_PLAZA_MAT
      );
      heliPad.position.y = height + 3.25;
      g.add(heliPad);
      const heliRing = new THREE.Mesh(
        new THREE.TorusGeometry(Math.min(width, depth) * 0.20, 0.24, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      heliRing.rotation.x = Math.PI / 2;
      heliRing.position.y = height + 3.55;
      g.add(heliRing);
    }

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.26, height > 92 ? 18 : 11, 6), CORP_TRIM_MAT);
    spire.position.y = height + (height > 92 ? 12.0 : 8.0);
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

// Cached shared materials for Indian residential & commercial buildings (zero per-building material leaks + enables 95% draw-call batching!)
const _bldgUpperMatCache = new Map();
const _bldgGroundMatCache = new Map();
const _bldgSolidMatCache = new Map();
const _bldgAccentMatCache = new Map();
const _bldgBoardMatCache = new Map();

function getCachedBldgMaterials(paletteIndex, upperFloors) {
  const pIdx = Math.abs(paletteIndex) % BUILDING_PALETTES.length;
  const pal = BUILDING_PALETTES[pIdx];
  const uKey = `${pIdx}|${upperFloors}`;
  let upperMat = _bldgUpperMatCache.get(uKey);
  if (!upperMat) {
    upperMat = new THREE.MeshStandardMaterial({
      map: getBuildingFacadeTexture(pal.base, pal.accent, upperFloors),
      bumpMap: PLASTER_BUMP_TEX,
      bumpScale: 0.055,
      roughness: 0.84
    });
    _bldgUpperMatCache.set(uKey, upperMat);
  }
  let groundMat = _bldgGroundMatCache.get(pIdx);
  if (!groundMat) {
    groundMat = new THREE.MeshStandardMaterial({
      map: getBuildingFacadeTexture(pal.base, pal.accent, 1),
      roughness: 0.86
    });
    _bldgGroundMatCache.set(pIdx, groundMat);
  }
  let solidWallMat = _bldgSolidMatCache.get(pIdx);
  if (!solidWallMat) {
    solidWallMat = new THREE.MeshStandardMaterial({
      color: pal.base,
      bumpMap: PLASTER_BUMP_TEX,
      bumpScale: 0.055,
      roughness: 0.87
    });
    _bldgSolidMatCache.set(pIdx, solidWallMat);
  }
  let accentMat = _bldgAccentMatCache.get(pIdx);
  if (!accentMat) {
    accentMat = new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.78 });
    _bldgAccentMatCache.set(pIdx, accentMat);
  }
  return { upperMat, groundMat, solidWallMat, accentMat };
}

function getCachedHoardingMat(shopIdx) {
  const key = Math.abs(shopIdx) % INDIAN_SHOPS.length;
  let m = _bldgBoardMatCache.get(key);
  if (!m) {
    const boardShop = INDIAN_SHOPS[key];
    m = new THREE.MeshStandardMaterial({
      map: getShopSignTexture({
        title: boardShop.title,
        hindi: boardShop.hindi,
        subtitle: boardShop.subtitle,
        bg: boardShop.bg,
        accent: boardShop.accent
      }),
      roughness: 0.42,
      metalness: 0.12
    });
    _bldgBoardMatCache.set(key, m);
  }
  return m;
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
  const y = getTerrainMeshHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Deep foundation plinth so buildings never float on natural sloped terrain!
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, 6.2, depth + 0.7), PLINTH_MAT);
  plinth.position.y = -3.05;
  group.add(plinth);

  const groundH = withShops ? 3.8 : 3.2;
  const upperFloors = Math.max(1, floors - 1);
  const upperH = upperFloors * 3.15;
  const totalH = groundH + upperH;

  const { upperMat, groundMat, solidWallMat, accentMat } = getCachedBldgMaterials(paletteIndex, upperFloors);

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
    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(width, groundH, depth), groundMat);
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

    // 2. Bold Upper-Floor Commercial Hoarding / Flex Signboard (shared cached material!)
    const boardW = Math.min(width * 0.44, 6.8);
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(boardW, 1.38, 0.14),
      getCachedHoardingMat(shopStartIndex + 2)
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

  // Authentic Indian residential colony low compound wall + gate pillars (with real solid hitboxes!)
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

    // Axis-aligned wall segment hitboxes matching building orientation (rotY is 0, PI/2, PI, or -PI/2!)
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const pushLocalWallBox = (lx, lz, wLoc, dLoc) => {
      const wx = x + lx * cosR + lz * sinR;
      const wz = z - lx * sinR + lz * cosR;
      const sw = Math.abs(sinR) > 0.7;
      const hw = (sw ? dLoc : wLoc) * 0.5;
      const hd = (sw ? wLoc : dLoc) * 0.5;
      collidersOut.push({ type: 'box', material: 'stone', minX: wx - hw, maxX: wx + hw, minZ: wz - hd, maxZ: wz + hd });
    };
    pushLocalWallBox(-cw * 0.5, 0, 0.48, cd);
    pushLocalWallBox(cw * 0.5, 0, 0.48, cd);
    pushLocalWallBox(0, -cd * 0.5, cw, 0.48);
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
  registerGroundSurface({ shape: 'box', x: cx, z: cz + 140, halfW: 1125, halfD: 26, rotY: -0.14, yMode: 'fixed', yValue: baseY + 0.125, rampW: 3.0 });

  const diagRunway = new THREE.Mesh(new THREE.BoxGeometry(1650, 0.22, 42), asphaltMat);
  diagRunway.position.set(cx + 120, baseY - 0.02, cz - 140);
  diagRunway.rotation.y = -0.14;
  diagRunway.receiveShadow = true;
  g.add(diagRunway);
  registerGroundSurface({ shape: 'box', x: cx + 120, z: cz - 140, halfW: 825, halfD: 21, rotY: -0.14, yMode: 'fixed', yValue: baseY + 0.09, rampW: 3.0 });

  const apron = new THREE.Mesh(new THREE.BoxGeometry(620, 0.18, 220), apronMat);
  apron.position.set(cx + 120, baseY - 0.04, cz - 280);
  apron.receiveShadow = true;
  g.add(apron);
  registerGroundSurface({ shape: 'box', x: cx + 120, z: cz - 280, halfW: 310, halfD: 110, yMode: 'fixed', yValue: baseY + 0.05, rampW: 3.0 });

  // Connecting Taxiways
  [-520, 0, 540].forEach((ox) => {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(36, 0.2, 320), asphaltMat);
    tw.position.set(cx + ox, baseY - 0.03, cz);
    tw.rotation.y = 0.25;
    g.add(tw);
    registerGroundSurface({ shape: 'box', x: cx + ox, z: cz, halfW: 18, halfD: 160, rotY: 0.25, yMode: 'fixed', yValue: baseY + 0.07, rampW: 2.5 });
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
  registerGroundSurface({ shape: 'circle', x: lx, z: lz, radius: 28, yMode: 'fixed', yValue: baseY + 0.65, rampW: 4.5 });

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
  registerGroundSurface({ shape: 'box', x: fx, z: fz, halfW: 32, halfD: 32, yMode: 'fixed', yValue: baseY + 2.55, rampW: 6.5 });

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
  clearPhysicsWorld();
  const worldRoot = new THREE.Group();
  scene.add(worldRoot);

  // 1. Continuous High-Resolution 3D Island Terrain + Depth-Graded Ocean & Shoreline Foam!
  const terrainSystem = buildIslandTerrainAndOcean(scene);

  // 2. Curved 3D Road Network + Cable-Stayed & Arched Bridges + Roundabouts + Instanced Street Lamps!
  const roadSystem = buildCurvedRoadNetwork(scene);

  // 2.5. UNIFIED WORLD REGISTRY (Single Source of Truth for 12.4 km × 12.4 km 2D Map & 3D World!)
  const worldRegistry = buildWorldRegistry(roadSystem);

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

  // 3.7. Island 2 & Island 3 Signature Hero Landmarks (strictly frustum-culled by SmartRender!)
  const extraLandmarks = [];
  const addExtraLM = (group, cx, cy, cz, radius) => {
    group.visible = false;
    worldRoot.add(group);
    extraLandmarks.push({ group, sphere: new THREE.Sphere(new THREE.Vector3(cx, cy, cz), radius) });
  };

  // Island 2: Maha Bhaarat Iconic Sky Tower (185m Glass Spire in Mega City Center!)
  {
    const x = 18400, z = -1200, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(86, 14, 86), CORP_PLAZA_MAT);
    podium.position.y = 4;
    const baseT = new THREE.Mesh(new THREE.BoxGeometry(52, 85, 52), CORP_FACADE_MATS[0]);
    baseT.position.y = 48;
    const midT = new THREE.Mesh(new THREE.BoxGeometry(36, 65, 36), CORP_FACADE_MATS[2]);
    midT.position.y = 115;
    const topT = new THREE.Mesh(new THREE.CylinderGeometry(8, 16, 42, 8), CORP_FACADE_MATS[0]);
    topT.position.y = 162;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 32, 8), CORP_TRIM_MAT);
    spire.position.y = 196;
    g.add(podium, baseT, midT, topT, spire);
    landmarkColliders.push({ type: 'box', minX: x - 44, maxX: x + 44, minZ: z - 44, maxZ: z + 44 });
    addExtraLM(g, x, y + 90, z, 260);
  }

  // Island 2: Emerald Caldera Star Monument (17400, -6800)
  {
    const x = 17400, z = -6800, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.72 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(48, 56, 8, 12), stoneMat);
    base.position.y = 2;
    g.add(base);
    registerGroundSurface({ shape: 'circle', x, z, radius: 50, yMode: 'fixed', yValue: y + 6.0, rampW: 5.5 });
    for (let k = 0; k < 6; k++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(110, 4.5, 14), goldMat);
      arm.position.y = 7.5;
      arm.rotation.y = (k / 6) * Math.PI;
      g.add(arm);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), goldMat);
    dome.position.y = 9.5;
    g.add(dome);
    addExtraLM(g, x, y + 20, z, 220);
  }

  // Island 2: National University Sports Stadium (13200, 3600)
  {
    const x = 13200, z = 3600, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = 0.35;
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    const fieldMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92 });
    const bowl = new THREE.Mesh(new THREE.TorusGeometry(68, 18, 10, 28), bowlMat);
    bowl.rotation.x = Math.PI / 2;
    bowl.scale.set(1.35, 1.0, 0.85);
    bowl.position.y = 14;
    const field = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 1.2, 24), fieldMat);
    field.scale.set(1.35, 1, 0.95);
    field.position.y = 1.2;
    g.add(bowl, field);
    registerGroundSurface({ shape: 'circle', x, z, radius: 56, yMode: 'fixed', yValue: y + 1.8, rampW: 2.5 });
    addExtraLM(g, x, y + 18, z, 240);
  }

  // Island 3: Purva Island SW Lighthouse Islet (35600, 5750)
  {
    const x = 35600, z = 5750, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const wMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const rMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 3.0 });
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(4.8 - (i + 1) * 0.35, 4.8 - i * 0.35, 6.2, 14), i % 2 === 0 ? wMat : rMat);
      seg.position.y = 4 + i * 6.2;
      g.add(seg);
    }
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 4.5, 12), glowMat);
    lantern.position.y = 42;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.0, 12), rMat);
    cap.position.y = 46;
    g.add(lantern, cap);
    landmarkColliders.push({ x, z, radius: 7.5 });
    addExtraLM(g, x, y + 24, z, 240);
  }

  // Island 3: Tourist Zone Coastal Amphitheatre (38800, 4600)
  {
    const x = 38800, z = 4600, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.85 });
    for (let t = 0; t < 4; t++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(32 + t * 8, 3.2, 8, 28), sandMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2 + t * 2.8;
      g.add(ring);
    }
    addExtraLM(g, x, y + 10, z, 180);
  }

  // Island 2: Central Park Lakeside Indian Chhatri Pavilion (18400, 5400)
  {
    const x = 18400, z = 5400, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6c89c, roughness: 0.82 });
    const domeGold = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.55 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 4.2, 8), sandMat);
    plinth.position.y = 0.8;
    g.add(plinth);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 9.5, 8), sandMat);
      col.position.set(Math.cos(a) * 18, 7.2, Math.sin(a) * 18);
      g.add(col);
    }
    const chhatri = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), domeGold);
    chhatri.position.y = 11.8;
    g.add(chhatri);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.2, 5.5, 8), domeGold);
    finial.position.y = 30.8;
    g.add(finial);
    landmarkColliders.push({ x, z, radius: 26 });
    addExtraLM(g, x, y + 16, z, 220);
  }

  // Island 2: Trade Zone 3 Deep-Water Gantry Cranes & Ocean Container Vessel (29100..30150, 4900..7500)
  {
    const craneOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5, metalness: 0.45 });
    const craneYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.35 });
    [
      [29100, 4900],
      [29200, 6200],
      [29050, 7500]
    ].forEach(([cx, cz]) => {
      const cy = Math.max(4.2, getTerrainHeight(cx, cz));
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      [[-7, -11], [7, -11], [-7, 11], [7, 11]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 34, 1.8), craneOrange);
        leg.position.set(lx, 17, lz);
        cg.add(leg);
      });
      const boom = new THREE.Mesh(new THREE.BoxGeometry(74, 3.2, 6.2), craneOrange);
      boom.position.set(16, 33, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 6), craneYellow);
      cab.position.set(22, 28, 0);
      cg.add(boom, cab);
      landmarkColliders.push({ type: 'box', minX: cx - 10, maxX: cx + 10, minZ: cz - 14, maxZ: cz + 14 });
      addExtraLM(cg, cx, cy + 20, cz, 190);
    });

    // 210m Ocean Container Ship berthed beside Central Trade Pier!
    const sx = 30150, sz = 6200;
    const ship = new THREE.Group();
    ship.position.set(sx, SEA_LEVEL + 0.5, sz);
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
    const redLineMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 15, 204), hullMat);
    hull.position.y = 5.5;
    const redBand = new THREE.Mesh(new THREE.BoxGeometry(34.6, 3.4, 206), redLineMat);
    redBand.position.y = 1.2;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(30, 28, 22), bridgeMat);
    bridge.position.set(0, 24, -68);
    ship.add(hull, redBand, bridge);
    const cColors = [0x1d4ed8, 0xdc2626, 0x16a34a, 0xea580c, 0x0284c7];
    for (let row = 0; row < 8; row++) {
      for (let col = -1; col <= 1; col++) {
        const stack = new THREE.Mesh(
          new THREE.BoxGeometry(9.2, 9.5 + ((row + col + 4) % 3) * 3.2, 16),
          new THREE.MeshStandardMaterial({ color: cColors[(row * 3 + col + 6) % cColors.length], roughness: 0.65 })
        );
        stack.position.set(col * 10.2, 17, -42 + row * 18.5);
        ship.add(stack);
      }
    }
    addExtraLM(ship, sx, 22, sz, 260);
  }

  // Island 3: Nature Valley Highland Overlook Lodge (37200, -2100)
  {
    const x = 37200, z = -2100, y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(54, 7, 38), hillStoneMat);
    plinth.position.y = -2.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(44, 9.5, 24), hillWallMat);
    body.position.y = 5.4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(30, 8.5, 4), hillRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 14.2;
    g.add(plinth, body, roof);
    landmarkColliders.push({ type: 'box', minX: x - 24, maxX: x + 24, minZ: z - 14, maxZ: z + 14 });
    addExtraLM(g, x, y + 10, z, 180);
  }

  // Island 3: Fisherman's Village Main Harbour Pier & Moored Boat Cluster (43750, -200)
  {
    const x = 43750, z = -200;
    const g = new THREE.Group();
    g.position.set(x, SEA_LEVEL + 1.3, z);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(142, 0.7, 10.5), shackWoodMat);
    g.add(deck);
    for (let px = -66; px <= 66; px += 12) {
      [-4.2, 4.2].forEach((pz) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.0, 6), shackWoodMat);
        pile.position.set(px, -3.6, pz);
        g.add(pile);
      });
    }
    for (let b = 0; b < 5; b++) {
      const boat = createFishingBoat(-42 + b * 24, (b % 2 === 0 ? 1 : -1) * 14, b % 2 === 0 ? 0.15 : Math.PI - 0.15, b);
      boat.position.y = -1.1;
      g.add(boat);
    }
    addExtraLM(g, x, 6, z, 210);
  }

  // 4. Streamable 240m × 240m District Content Chunks across ALL 3 Islands (51 km × 24 km SmartRender!)
  const chunks = new Map();
  const MIN_CHUNK_X = Math.floor(WORLD_BOUNDS.minX / CHUNK_SIZE);
  const MAX_CHUNK_X = Math.floor(WORLD_BOUNDS.maxX / CHUNK_SIZE) - 1;
  const MIN_CHUNK_Z = Math.floor(WORLD_BOUNDS.minZ / CHUNK_SIZE);
  const MAX_CHUNK_Z = Math.floor(WORLD_BOUNDS.maxZ / CHUNK_SIZE) - 1;
  const MIN_IDX = MIN_CHUNK_Z;
  const MAX_IDX = MAX_CHUNK_Z;

  const state = {
    viewRange: 420,
    loadRadiusChunks: 2,
    unloadRadiusChunks: 4,
    visibleTerrainTiles: 0,
    loadedTerrainTiles: 0,
    visibleRoadChunks: 0,
    totalRoadChunks: roadSystem.roadChunks ? roadSystem.roadChunks.size : 0,
    visibleChunks: 0,
    loadedChunks: 0,
    visibleVehicles: 0,
    visibleNpcs: 0
  };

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
    group.visible = false; // SmartRender frustum pass reveals only chunks inside camera view!
    const coreGroup = new THREE.Group();
    coreGroup.userData.keepGroup = true;
    const detailGroup = new THREE.Group();
    detailGroup.userData.keepGroup = true;
    group.add(coreGroup, detailGroup);
    const vendors = [];
    const interactables = [];
    const colliders = [];

    const landAtCenter = getLandMask(cx, cz);
    if (landAtCenter < -150) {
      const emptyChunk = {
        key, ix, iz, cx, cz, group, coreGroup, detailGroup, shadowMeshes: [],
        shadowsActive: false, lodTier: 'near',
        sphere: new THREE.Sphere(new THREE.Vector3(cx, 5, cz), 150),
        vendors, interactables, colliders
      };
      chunks.set(key, emptyChunk);
      return emptyChunk;
    }

    const seed = chunkHash(ix, iz);
    const rand = seededRandom(seed);
    const district = getDistrictAt(cx, cz);

    // Copy canonical placed footprints from WorldRegistry so props & trees NEVER overlap buildings!
    const placedFootprints = worldRegistry.getChunkFootprints(key).map((fp) => ({ ...fp }));
    function overlapsPlaced(px, pz, r) {
      for (let i = 0; i < placedFootprints.length; i++) {
        const fp = placedFootprints[i];
        if (Math.hypot(px - fp.x, pz - fp.z) < r + fp.r) return true;
      }
      return false;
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
    const roadSignItems = [];
    const drainGrateItems = [];
    const parkingBayItems = [];
    const surfaceIds = [];

    function pushPlazaPad(item) {
      const baseY = getTerrainMeshHeight(item.x, item.z);
      const pad = { ...item, y: baseY };
      plazaPadItems.push(pad);
      surfaceIds.push(registerGroundSurface({
        shape: 'box',
        x: pad.x,
        z: pad.z,
        halfW: 13 * (pad.sx || 1),
        halfD: 13 * (pad.sz || 1),
        rotY: pad.ry || 0,
        yMode: 'fixed',
        yValue: pad.y + 0.14,
        rampW: 2.0
      }));
    }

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
      const py = getGroundHeight(px, pz);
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
        dustbinItems.push({ x: binX, y: getGroundHeight(binX, binZ), z: binZ, ry: rotY, cIdx: Math.floor(rand() * 2) });
      }
      const plX = px - rightX * 2.4;
      const plZ = pz - rightZ * 2.4;
      if (canPlaceProp(plX, plZ, 1.3)) {
        planterItems.push({ x: plX, y: getGroundHeight(plX, plZ), z: plZ, ry: rotY });
      }
      if (includePole) {
        const epX = px + rightX * 3.4 - fwdX * 0.4;
        const epZ = pz + rightZ * 3.4 - fwdZ * 0.4;
        if (canPlaceProp(epX, epZ, 1.0)) {
          elecPoleItems.push({ x: epX, y: getGroundHeight(epX, epZ), z: epZ, ry: rotY });
        }
      }
    }

    // =========================================================================
    // 0.5. PLANNED URBAN BLOCK FOUNDATIONS (SIDEWALKS, CURBS & COURTYARD APRONS)
    // =========================================================================
    const chunkUrbanBlocks = worldRegistry.getChunkUrbanBlocks ? worldRegistry.getChunkUrbanBlocks(key) : [];
    for (let u = 0; u < chunkUrbanBlocks.length; u++) {
      coreGroup.add(createUrbanBlockFoundation(chunkUrbanBlocks[u], surfaceIds));
    }

    // =========================================================================
    // 1:1 HYDRATION FROM UNIFIED WORLD REGISTRY (EXACT MATCH WITH 2D MAP!)
    // Every building's ID, coordinates, rotation, width, depth, height & style
    // come directly from worldRegistry.getChunkBuildings(key)!
    // =========================================================================
    const chunkBuildings = worldRegistry.getChunkBuildings(key);
    for (let bi = 0; bi < chunkBuildings.length; bi++) {
      const b = chunkBuildings[bi];
      const p = b.params || {};
      let meshGroup = null;

      if (b.subType === 'corporate_tower') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.35, sy: 1, sz: 1.35 });
        meshGroup = createCorporateTower({
          x: b.x, z: b.z, width: b.width, depth: b.depth, height: b.height,
          matIdx: p.matIdx || seed + bi, style: p.style || 0, collidersOut: colliders
        });
        const frontZ = b.z + (p.row === 2 ? -b.depth * 0.5 - 4.2 : b.depth * 0.5 + 4.2);
        const faceRot = p.row === 2 ? Math.PI : 0;
        addAlignedStreetFurniture(b.x, frontZ, faceRot, (p.col || 0) % 2 === 0, p.col === 1 && p.row === 0);
        for (let bo = -8; bo <= 8; bo += 4) {
          const lx = b.x + bo;
          const lz = frontZ + (p.row === 2 ? -2.2 : 2.2);
          if (canPlaceProp(lx, lz, 0.7)) {
            bollardItems.push({ x: lx, y: getGroundHeight(lx, lz), z: lz, ry: 0 });
          }
        }
      } else if (b.subType === 'mandi_shed') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.15, sy: 1, sz: 1.05 });
        meshGroup = createMandiWholesaleShed({ x: b.x, z: b.z, rotY: b.rotY, collidersOut: colliders });
        const sideZ = b.z + (b.rotY === 0 ? 7.6 : -7.6);
        for (let k = -6; k <= 6; k += 3) {
          const px = b.x + k;
          if (canPlaceProp(px, sideZ, 1.0)) {
            const py = getGroundHeight(px, sideZ);
            if (Math.abs(k) % 6 === 0) crateItems.push({ x: px, y: py, z: sideZ, ry: b.rotY });
            else sackItems.push({ x: px, y: py, z: sideZ, ry: b.rotY });
          }
        }
      } else if (b.subType === 'urban_park') {
        meshGroup = createNeighbourhoodPark({
          x: b.x, z: b.z,
          width: p.innerW || b.width,
          depth: p.innerD || b.depth,
          collidersOut: colliders,
          surfaceIdsOut: surfaceIds
        });
      } else if (b.subType === 'urban_school') {
        meshGroup = createNeighbourhoodSchool({
          x: b.x, z: b.z,
          width: p.innerW || b.width,
          depth: p.innerD || b.depth,
          collidersOut: colliders,
          surfaceIdsOut: surfaceIds
        });
      } else if (b.subType === 'retail_building' || b.subType === 'mandi_building' || b.subType === 'residency_building') {
        if (b.subType !== 'residency_building') {
          pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.15, sy: 1, sz: 1.05 });
        }
        meshGroup = createIndianBuilding({
          x: b.x, z: b.z,
          width: b.width,
          depth: b.depth,
          floors: p.floors || 2,
          rotY: b.rotY,
          withShops: !!p.withShops,
          withCompoundWall: !!p.withCompoundWall,
          shopStartIndex: p.shopStartIndex || bi,
          paletteIndex: (p.paletteIndex || 0) % BUILDING_PALETTES.length,
          seed: p.seed || (seed + bi * 19),
          vendorsOut: vendors,
          interactablesOut: interactables,
          collidersOut: colliders
        });
        if (b.subType === 'residency_building') {
          const laneZ = b.z + (b.rotY === 0 ? b.depth * 0.5 + 4.4 : -b.depth * 0.5 - 4.4);
          if (((p.row || 0) + (p.col || 0)) % 2 === 0) {
            addAlignedStreetFurniture(b.x, laneZ, b.rotY, (p.col || 0) % 2 === 0, p.row === 0 && p.col === 1);
          }
        } else {
          const edgeZ = b.z + (b.rotY === 0 ? b.depth * 0.5 + 3.8 : -b.depth * 0.5 - 3.8);
          if ((p.col || 0) % 2 === 0) {
            addAlignedStreetFurniture(b.x - 5.0, edgeZ, b.rotY, true, !!p.isRetail && p.row === 0 && p.col === 0);
          }
        }
      } else if (b.subType === 'street_thela') {
        meshGroup = createIndianThela({
          x: b.x, y: getGroundHeight(b.x, b.z), z: b.z,
          rotY: b.rotY,
          typeIndex: p.typeIndex || 0,
          seed: p.seed || (seed + 88 + bi * 13),
          vendorsOut: vendors,
          interactablesOut: interactables,
          collidersOut: colliders
        });
      } else if (b.subType === 'port_warehouse') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.32, sy: 1, sz: 1.25 });
        meshGroup = createPortWarehouse({ x: b.x, z: b.z, width: b.width, depth: b.depth, rotY: b.rotY, collidersOut: colliders });
        const dockZ = b.z + (b.rotY === 0 ? 9.2 : -9.2);
        for (let k = -6; k <= 6; k += 4) {
          if (canPlaceProp(b.x + k, dockZ, 1.0)) {
            crateItems.push({ x: b.x + k, y: getGroundHeight(b.x + k, dockZ), z: dockZ, ry: 0 });
          }
        }
      } else if (b.subType === 'port_containers') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.32, sy: 1, sz: 1.25 });
        colliders.push({ type: 'box', minX: b.x - 7.5, maxX: b.x + 7.5, minZ: b.z - 5.5, maxZ: b.z + 5.5 });
        [-3.4, 3.4].forEach((czOff, rowI) => {
          const wy = getGroundHeight(b.x, b.z + czOff);
          containerItems.push({ x: b.x, y: wy, z: b.z + czOff, ry: 0, cIdx: ((p.seedIdx || seed) + rowI) % CONTAINER_COLORS.length });
          if (((p.idx || bi) + rowI) % 2 === 0) {
            containerItems.push({ x: b.x, y: wy + 2.76, z: b.z + czOff, ry: 0, cIdx: ((p.seedIdx || seed) + rowI + 3) % CONTAINER_COLORS.length });
          }
        });
        if (canPlaceProp(b.x + 9.2, b.z, 0.8)) {
          elecPoleItems.push({ x: b.x + 9.2, y: getGroundHeight(b.x + 9.2, b.z), z: b.z, ry: 0 });
        }
      } else if (b.subType === 'fuel_depot') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.35, sy: 1, sz: 1.25 });
        colliders.push({ type: 'box', minX: b.x - 9, maxX: b.x + 9, minZ: b.z - 5, maxZ: b.z + 5 });
        fuelTankItems.push({ x: b.x - 4.8, y: getGroundHeight(b.x - 4.8, b.z), z: b.z, ry: 0 });
        fuelTankItems.push({ x: b.x + 4.8, y: getGroundHeight(b.x + 4.8, b.z), z: b.z, ry: 0 });
        addAlignedStreetFurniture(b.x, b.z + 7.2, 0, true, false);
      } else if (b.subType === 'airport_hangar') {
        pushPlazaPad({ x: b.x, y: b.y, z: b.z, ry: 0, sx: 1.35, sy: 1, sz: 1.25 });
        meshGroup = createAirportHangar({ x: b.x, z: b.z, width: b.width, depth: b.depth, rotY: b.rotY, collidersOut: colliders });
        addAlignedStreetFurniture(b.x, b.z + (b.rotY === 0 ? 10.2 : -10.2), b.rotY, true, p.col === 1 && p.row === 0);
      } else if (b.subType === 'hill_dhaba') {
        meshGroup = createHillDhaba({ x: b.x, z: b.z, rotY: b.rotY, collidersOut: colliders });
        addAlignedStreetFurniture(b.x, b.z + (b.rotY === 0 ? 6.8 : -6.8), b.rotY, false, false);
      } else if (b.subType === 'hill_cottage') {
        meshGroup = createHillCottage({ x: b.x, z: b.z, rotY: b.rotY, collidersOut: colliders });
        addAlignedStreetFurniture(b.x, b.z + (b.rotY === 0 ? 6.8 : -6.8), b.rotY, false, false);
      } else if (b.subType === 'lifeguard_tower') {
        meshGroup = createLifeguardTower({ x: b.x, z: b.z, rotY: b.rotY, collidersOut: colliders });
        addAlignedStreetFurniture(b.x - 6.5, b.z, b.rotY, false, false);
      } else if (b.subType === 'beach_shack') {
        meshGroup = createBeachShack(b.x, b.z, b.rotY, colliders);
        addAlignedStreetFurniture(b.x - 6.5, b.z, b.rotY, false, false);
      } else if (b.subType === 'beach_umbrella') {
        meshGroup = createBeachUmbrellaSet(b.x, b.z, p.seed || (seed + bi));
      } else if (b.subType === 'fishing_boat') {
        meshGroup = createFishingBoat(b.x, b.z, b.rotY, p.seed || (seed + bi));
      }

      if (meshGroup) {
        meshGroup.userData.worldObjectId = b.id;
        coreGroup.add(meshGroup);
      }
    }
    worldRegistry.setChunkRenderedState(key, true);

    // =========================================================================
    // INSTANCED LUSH VEGETATION (HILLS PINES, NEEM/BANYAN, PALMS, BUSHES & ROCKS!)
    // Eliminates any blank green expanses at ultra-fast FPS!
    // =========================================================================
    const broadleafItems = [];
    const pineItems = [];
    const palmItems = [];
    const bushItems = [];
    const rockItems = [];

    const isHills = district.id === 'hills_nature' || district.id === 'i2_mountains' || district.id === 'i3_nature_valley' || district.id === 'i2_central_park';
    const isBeach = district.id === 'beach' || district.id === 'i3_tourist' || district.id === 'i3_fisherman';
    const isUrbanDense =
      district.id === 'corporate_zone' || district.id === 'retail_shops' || district.id === 'sabzi_mandi' ||
      district.id === 'i2_megacity' || district.id === 'i2_business' || district.id === 'i2_industrial' || district.id === 'i2_trade';

    // Planned Residency Streetscape Props (Sidewalk Avenue Trees, Road Signs, Drainage Grates, Parking Bays & Bus Stops!)
    const plannedProps = worldRegistry.getChunkStreetProps ? worldRegistry.getChunkStreetProps(key) : [];
    for (let pi = 0; pi < plannedProps.length; pi++) {
      const pr = plannedProps[pi];
      const py = getGroundHeight(pr.x, pr.z);
      if (pr.kind === 'avenue_tree' || pr.kind === 'courtyard_tree') {
        broadleafItems.push({ x: pr.x, y: py - 0.15, z: pr.z, ry: pi * 0.85, s: pr.kind === 'courtyard_tree' ? 1.05 : 0.88, cIdx: pi % 6 });
      } else if (pr.kind === 'road_sign') {
        roadSignItems.push({ x: pr.x, y: py, z: pr.z, ry: pr.rotY || 0 });
      } else if (pr.kind === 'drain_grate') {
        drainGrateItems.push({ x: pr.x, y: py - 0.01, z: pr.z, ry: pr.rotY || 0 });
      } else if (pr.kind === 'parking_bay') {
        parkingBayItems.push({ x: pr.x, y: py - 0.01, z: pr.z, ry: pr.rotY || 0 });
      } else if (pr.kind === 'bus_stop') {
        busShelterItems.push({ x: pr.x, y: py, z: pr.z, ry: pr.rotY || 0 });
      }
    }

    // Neat Avenue / Block-Edge Trees in Urban Districts (Residency already uses planned sidewalk avenue trees!)
    if (isUrbanDense) {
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

    const treeAttempts = isHills ? 78 : (isBeach ? 36 : (district.id === 'residency' ? 6 : (isUrbanDense ? 14 : 32)));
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

    // Split macro instanced assets (coreGroup: visible NEAR+MEDIUM+FAR) vs fine street furniture/bushes (detailGroup: NEAR only!)
    const plazaMesh = makeInstanced(plazaPadGeo, plazaPadMat, plazaPadItems, null, false);
    const containerMesh = makeInstanced(containerGeo, containerMat, containerItems, CONTAINER_COLORS, true);
    const fuelTankMesh = makeInstanced(fuelTankGeo, fuelTankMat, fuelTankItems, null, true);
    const broadleafTrunkMesh = makeInstanced(treeTrunkGeo, trunkMat, broadleafItems, null, true);
    const broadleafCrownMesh = makeInstanced(treeCrownGeo, treeFoliageMat, broadleafItems, BROADLEAF_COLORS, true);
    const pineTrunkMesh = makeInstanced(pineTrunkGeo, pineBarkMat, pineItems, null, true);
    const pineLowMesh = makeInstanced(pineConeLowGeo, pineFoliageMat, pineItems, PINE_COLORS, true);
    const pineTopMesh = makeInstanced(pineConeTopGeo, pineFoliageMat, pineItems, PINE_COLORS, false);
    const palmTrunkMesh = makeInstanced(palmTrunkGeo, palmBarkMat, palmItems, null, false);
    const palmCrownMesh = makeInstanced(palmCrownGeo, palmLeafMat, palmItems, null, false);

    const coreInstList = [
      plazaMesh, containerMesh, fuelTankMesh,
      broadleafTrunkMesh, broadleafCrownMesh,
      pineTrunkMesh, pineLowMesh, pineTopMesh,
      palmTrunkMesh, palmCrownMesh
    ];
    for (let i = 0; i < coreInstList.length; i++) {
      if (coreInstList[i]) coreGroup.add(coreInstList[i]);
    }

    const benchSeatMesh = makeInstanced(benchSeatGeo, benchWoodMat, benchItems, null, false);
    const benchBackMesh = makeInstanced(benchBackGeo, benchWoodMat, benchItems, null, false);
    const dustbinMesh = makeInstanced(dustbinGeo, dustbinMat, dustbinItems, DUSTBIN_COLORS, false);
    const planterBoxMesh = makeInstanced(planterBoxGeo, planterConcreteMat, planterItems, null, false);
    const planterShrubMesh = makeInstanced(planterShrubGeo, planterLeafMat, planterItems, null, false);
    const bollardMesh = makeInstanced(bollardGeo, bollardMat, bollardItems, null, false);
    const busShelterRoofMesh = makeInstanced(busShelterRoofGeo, busShelterMat, busShelterItems, null, false);
    const busShelterFrameMesh = makeInstanced(busShelterFrameGeo, busShelterBackMat, busShelterItems, null, false);
    const elecPoleMesh = makeInstanced(elecPoleGeo, elecPoleMat, elecPoleItems, null, false);
    const elecCrossMesh = makeInstanced(elecCrossGeo, elecPoleMat, elecPoleItems, null, false);
    const crateMesh = makeInstanced(crateGeo, crateMat, crateItems, null, false);
    const sackMesh = makeInstanced(sackGeo, sackMat, sackItems, null, false);
    const roadSignPoleMesh = makeInstanced(roadSignPoleGeo, elecPoleMat, roadSignItems, null, false);
    const roadSignBoardMesh = makeInstanced(roadSignBoardGeo, roadSignBoardMat, roadSignItems, null, false);
    const drainGrateMesh = makeInstanced(drainGrateGeo, drainGrateMat, drainGrateItems, null, false);
    const parkingBayMesh = makeInstanced(parkingBayGeo, parkingBayMat, parkingBayItems, null, false);
    const bushMesh = makeInstanced(bushGeo, bushMat, bushItems, BUSH_COLORS, false);
    const rockMesh = makeInstanced(rockGeo, rockMat, rockItems, ROCK_COLORS, false);

    const detailInstList = [
      benchSeatMesh, benchBackMesh, dustbinMesh,
      planterBoxMesh, planterShrubMesh, bollardMesh,
      busShelterRoofMesh, busShelterFrameMesh,
      elecPoleMesh, elecCrossMesh, crateMesh, sackMesh,
      roadSignPoleMesh, roadSignBoardMesh, drainGrateMesh,
      parkingBayMesh, bushMesh, rockMesh
    ];
    for (let i = 0; i < detailInstList.length; i++) {
      if (detailInstList[i]) detailGroup.add(detailInstList[i]);
    }

    // REGISTER EVERY LITTLE-TO-BIG INSTANCED COMPONENT INTO THE UNIFIED HITBOX & PHYSICS ENGINE!
    const propIds = [];
    const regBatch = (kind, items, meshes, radiusFn = null) => {
      if (!items.length || !meshes[0]) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const sx = it.sx || it.s || 1;
        const sy = it.sy || it.s || 1;
        const sz = it.sz || it.s || 1;
        propIds.push(registerDynamicProp({
          kind,
          x: it.x, y: it.y, z: it.z,
          rx: it.rx || 0, ry: it.ry || 0, rz: it.rz || 0,
          sx, sy, sz,
          radius: radiusFn ? radiusFn(it, sx, sz) : null,
          meshes,
          instanceIndex: i
        }));
      }
    };
    regBatch('dustbin', dustbinItems, [dustbinMesh]);
    regBatch('crate', crateItems, [crateMesh]);
    regBatch('sack', sackItems, [sackMesh]);
    regBatch('bench', benchItems, [benchSeatMesh, benchBackMesh]);
    regBatch('bollard', bollardItems, [bollardMesh]);
    regBatch('road_sign', roadSignItems, [roadSignPoleMesh, roadSignBoardMesh]);
    regBatch('planter', planterItems, [planterBoxMesh, planterShrubMesh]);
    regBatch('bus_shelter', busShelterItems, [busShelterRoofMesh, busShelterFrameMesh]);
    regBatch('elec_pole', elecPoleItems, [elecPoleMesh, elecCrossMesh]);
    regBatch('bush', bushItems, [bushMesh]);
    regBatch('tree', broadleafItems, [broadleafTrunkMesh, broadleafCrownMesh], (_it, sx) => 0.56 * Math.min(1.35, sx));
    regBatch('tree', pineItems, [pineTrunkMesh, pineLowMesh, pineTopMesh], (_it, sx) => 0.54 * Math.min(1.35, sx));
    regBatch('palm', palmItems, [palmTrunkMesh, palmCrownMesh], (_it, sx) => 0.46 * Math.min(1.3, sx));
    regBatch('rock', rockItems, [rockMesh], (_it, sx, sz) => Math.max(1.1, ((sx + sz) * 0.5) * 1.45));

    // MERGE ALL STATIC BUILDING / BLOCK / PARK / SCHOOL MESHES BY SHARED MATERIAL (~95% fewer draw calls!)
    const batchStats = batchGroupByMaterial(coreGroup);

    // Pre-cache shadow casters so SmartRender toggles selective chunk shadows in O(k) with zero scene traversal!
    const shadowMeshes = [];
    coreGroup.traverse((obj) => {
      if (obj.isMesh && obj.castShadow) {
        obj.userData.defaultCastShadow = true;
        shadowMeshes.push(obj);
      }
    });

    worldRoot.add(group);
    const chY = Math.max(8, getTerrainHeight(cx, cz) + 12);
    const chunk = {
      key, ix, iz, cx, cz, group, coreGroup, detailGroup, shadowMeshes, surfaceIds, propIds,
      shadowsActive: true, lodTier: 'near', batchStats,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, chY, cz), 185),
      vendors, interactables, colliders
    };
    chunks.set(key, chunk);
    return chunk;
  }

  function disposeChunk(chunk) {
    worldRoot.remove(chunk.group);
    if (chunk.propIds && chunk.propIds.length) {
      unregisterDynamicProps(chunk.propIds);
      chunk.propIds.length = 0;
    }
    // Unregister dynamic ground surfaces for this chunk so spatial grid stays O(loaded chunks)!
    if (chunk.surfaceIds && chunk.surfaceIds.length) {
      for (let i = 0; i < chunk.surfaceIds.length; i++) {
        unregisterGroundSurface(chunk.surfaceIds[i]);
      }
      chunk.surfaceIds.length = 0;
    }
    // Mark 3D state unloaded WITHOUT removing underlying geographical data from WorldRegistry!
    worldRegistry.setChunkRenderedState(chunk.key, false);
    // Safely free per-chunk GPU geometry & InstancedMesh buffers without touching shared geometries or cached materials/textures
    chunk.group.traverse((obj) => {
      if (typeof obj.userData?.releaseAsset === 'function') {
        obj.userData.releaseAsset();
      }
      if (obj.isInstancedMesh) {
        obj.dispose();
      } else if (obj.isMesh && obj.geometry && !SHARED_GEOS.has(obj.geometry) && !obj.geometry.userData?.shared) {
        obj.geometry.dispose();
      }
    });
    assetManager.disposeUnusedAssets(35000);
    chunks.delete(chunk.key);
  }

  // Unified SmartRender Engine (replaces legacy full-world rendering with dynamic camera frustum culling + streaming!)
  const smartRender = createSmartRender({
    terrainSystem,
    roadSystem,
    contentChunks: chunks,
    chunkSize: CHUNK_SIZE,
    minChunkX: MIN_CHUNK_X,
    maxChunkX: MAX_CHUNK_X,
    minChunkZ: MIN_CHUNK_Z,
    maxChunkZ: MAX_CHUNK_Z,
    minChunkIdx: MIN_IDX,
    maxChunkIdx: MAX_IDX,
    generateContentChunk: generateChunk,
    disposeContentChunk: disposeChunk,
    landmarks: {
      airport: airportLM,
      port: portLM,
      lighthouse: lighthouseLM,
      coastalFort: coastalFortLM,
      sabziBazarGroup,
      sabziSphere,
      extra: extraLandmarks
    },
    petrolStations,
    safehouse,
    colony,
    state
  });

  function prewarmAround(x, z) {
    smartRender.prewarmAt(x, z);
  }

  function updateRenderMaster(playerPos, camera, vehicles = [], walkers = [], dt = 0.016, streamAnchor = null, opts = null) {
    smartRender.update(playerPos, camera, vehicles, walkers, dt, streamAnchor, opts);
  }

  // Pre-warm Residency Safehouse initial spawn area immediately so frame 1 has zero popping or ground gaps!
  prewarmAround(SAFEHOUSE_POS.x, SAFEHOUSE_POS.z);

  // Run automated World Synchronization & District-Wise Completeness Validation Audit!
  const worldAuditReport = worldRegistry.runValidationAudit();
  if (typeof window !== 'undefined') {
    window.__BHAARAT_WORLD_AUDIT__ = worldAuditReport;
    window.__BHAARAT_WORLD_REGISTRY__ = worldRegistry;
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
    // Distance-tiered vendor animation: full rate < 32m, throttled 15Hz 32..62m, hidden/paused > 62m!
    const nearSq = 32 * 32;
    const medSq = 62 * 62;
    const stepVendor = (v) => {
      const dSq = (v.x - playerPos.x) ** 2 + (v.z - playerPos.z) ** 2;
      if (dSq > medSq) {
        if (v.npc.group.visible) v.npc.group.visible = false;
        return;
      }
      if (!v.npc.group.visible) v.npc.group.visible = true;
      if (dSq <= nearSq) {
        v.npc.animate(dt, 'vendor', 0);
      } else {
        v._animAcc = (v._animAcc || 0) + dt;
        if (v._animAcc >= 0.066) {
          v.npc.animate(v._animAcc, 'vendor', 0);
          v._animAcc = 0;
        }
      }
    };
    forNearbyChunks(playerPos.x, playerPos.z, (ch) => {
      if (!ch.group.visible) return;
      for (let i = 0; i < ch.vendors.length; i++) stepVendor(ch.vendors[i]);
    });
    if (sabziBazarGroup.visible) {
      for (let i = 0; i < landmarkVendors.length; i++) stepVendor(landmarkVendors[i]);
    }
  }

  return {
    worldRoot,
    petrolStations,
    safehouse,
    streetLights: roadSystem.streetLightMats || [],
    signalMats: roadSystem.signalMats || null,
    nightWindowMats: [...CORP_FACADE_MATS, warmWinMat],
    colonyGlassMat: colony.glassMat || null,
    flagGroup: null,
    trafficRoutes: roadSystem.trafficRoutes,
    mapRoadPolylines: roadSystem.mapRoadPolylines,
    worldRegistry,
    worldAuditReport,
    renderMasterState: state,
    smartRender,
    updateRenderMaster,
    getCollidersNear,
    getInteractablesNear,
    animateVisibleVendors,
    prewarmAround
  };
}
