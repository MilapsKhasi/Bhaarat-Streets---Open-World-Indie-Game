import * as THREE from 'three';
import { WORLD_HALF, WORLD_BOUNDS, SEA_LEVEL } from './cityData.js';
import { getTerrainBumpTexture, getTerrainDetailTexture } from './textures.js';
import {
  getIsland2LandMask,
  getIsland2TerrainHeight,
  getIsland2TerrainColor,
  getIsland3LandMask,
  getIsland3TerrainHeight,
  getIsland3TerrainColor
} from './expandedIslandsGeo.js';

/**
 * BHAARAT STREETS — 12.4 km × 12.4 km ORGANIC 3D ISLAND GEOGRAPHY & HEIGHTFIELD ENGINE
 *
 * Single source of truth for:
 *  - Irregular organic coastlines with sheltered small coves, rocky headlands, sandy bays & sea stacks
 *  - Signature Central Winding River & Northern Blue Lagoon / Cove
 *  - Multi-layered 3D terrain elevation (ridge-sculpted Hills & Nature up to +88m, coastal bluffs, terraced valleys)
 *  - Slope-aware multi-biome shading (wet sand -> golden beach -> coastal rock cliffs -> red Deccan soil -> lush forest -> granite ridges -> urban plazas)
 *  - Depth-graded shallow turquoise-to-deep-ocean water mesh with animated coastal shoreline foam!
 *  - Exact bridge deck elevation queries so player & vehicles cross every river/cove bridge seamlessly!
 */

// --- FAST SMOOTH 2D VALUE NOISE (Deterministic, zero external dependencies) ---
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, z, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

// Sharp ridged noise for realistic mountain spines, hill crests & coastal escarpments
function ridgedFbm(x, z, octaves = 4) {
  let val = 0;
  let amp = 0.55;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(smoothNoise(x * freq, z * freq) * 2 - 1);
    n = n * n * weight;
    weight = Math.max(0.2, Math.min(1, n * 1.8));
    val += n * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return val;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Minimum distance from point (px, pz) to a polyline segment array
function distToPolyline(px, pz, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const bx = pts[i + 1][0], bz = pts[i + 1][1];
    const abx = bx - ax, abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 0 ? ((px - ax) * abx + (pz - az) * abz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < best) best = d;
  }
  return best;
}

// Signed distance to a closed 2D polygon (negative = INSIDE island, positive = OUTSIDE in ocean!)
function signedDistToPolygon(px, pz, poly) {
  let inside = false;
  let minDist = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];

    if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi)) {
      inside = !inside;
    }

    const abx = xj - xi, abz = zj - zi;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 0 ? ((px - xi) * abx + (pz - zi) * abz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - (xi + abx * t), pz - (zi + abz * t));
    if (d < minDist) minDist = d;
  }
  return inside ? -minDist : minDist;
}

// --- ORGANIC BHAARAT STREETS ISLAND COASTLINE POLYGON (Preserved shape + sharper coves & headlands!) ---
// Coordinates in meters within [-6200, +6200] (N = -Z, S = +Z, W = -X, E = +X)
export const ISLAND_COAST_POLY = [
  // North — Hills & Nature rugged headlands & small north coves
  [-1720, -5180], [-1280, -5520], [-820, -5690], [-250, -5360], [220, -5490], [880, -5620], [1420, -5510], [1860, -5040],
  // North Neck -> Residency NE indented rocky & sandy coves
  [2180, -4910], [2740, -5490], [3420, -5440], [3980, -5020], [4560, -4560], [5080, -3720],
  [5240, -3050], [5420, -2220], [5050, -1580], [4860, -1080],
  // East River Mouth indent & Iconic Lighthouse Rocky Peninsula + Sheltered Lighthouse South Cove!
  [4540, -780], [5160, -640], [5560, -340], [5440, -110], [4780, -20], [4620, 320],
  // East & Southeast Golden Sandy Beach with curving bay & sheltered cove!
  [4860, 820], [5240, 1520], [5060, 2120], [5220, 2680], [4680, 3220], [4480, 3540],
  // SE Coastal Fort / Temple Headland & Cove
  [4820, 4120], [4380, 4540], [3860, 4220], [3580, 3920], [2820, 4460],
  // South Indented Sandy Coves & Rocky Points
  [2220, 4680], [1840, 5020], [1160, 4880], [620, 5120], [-120, 4960], [-520, 5260],
  [-1180, 4820], [-1520, 4680], [-2120, 4960], [-2640, 4860], [-3380, 4560], [-3720, 4340], [-4260, 3620],
  // SW Airport Coastline & West Rocky Headlands + Coves
  [-4780, 2760], [-4880, 2120], [-4940, 1620], [-5260, 1080], [-5520, 580], [-5240, 40],
  [-5480, -540], [-5120, -1180], [-4840, -1540],
  // NW Port Bay Indent & Concrete Port Area Waterfront!
  [-4550, -2050], [-4950, -2650], [-4850, -3650], [-3650, -3950], [-2650, -4150],
  [-2150, -4750]
];

// Signature Central Winding River (West Bay -> between Sabzi Mandi/Corporate Zone & Retail Shops -> East Ocean)
export const CENTRAL_RIVER_PTS = [
  [-5600, -2100],
  [-4200, -1980],
  [-2850, -1620],
  [-1750, -1080],
  [-920, -420],
  [-150, 180],
  [780, 140],
  [1750, -180],
  [2850, -520],
  [3950, -760],
  [5600, -960]
];

// Northern Blue Lagoon / Cove (between Hills & Nature and Residency, curving west beneath Hills & Nature)
export const NORTH_COVE_PTS = [
  [2080, -5750],
  [2020, -4950],
  [1920, -4220],
  [1250, -3720],
  [420, -3560],
  [-180, -3920]
];

// Sheltered Small Coastal Coves (carved subtly into sandy/rocky shores for realistic coves & anchorages!)
export const COASTAL_COVES = [
  { x: 4840, z: 260, r: 245 },   // Sheltered Lighthouse South Fishing Cove
  { x: 5190, z: 2150, r: 210 },  // East Beach Palm Cove
  { x: 3560, z: 4220, r: 230 },  // SE Fort Bay Cove
  { x: 1180, z: 5040, r: 225 },  // South Golden Cove
  { x: -1520, z: 4860, r: 235 }, // SW Sandy Pocket Cove
  { x: -5350, z: 60, r: 230 },   // West Rocky Cliff Cove
  { x: -240, z: -5560, r: 215 }  // North Hills Rocky Inlet
];

// Small Offshore Rocky Islets & Sea Stacks (matching reference map + coastal character!)
export const OFFSHORE_ISLETS = [
  { x: 3820, z: 4820, r: 295, h: 19 },  // SE rocky island
  { x: 4820, z: 4880, r: 175, h: 13 },  // Far SE islet
  { x: 2620, z: 5380, r: 190, h: 12 },  // South islet
  { x: -1650, z: 5450, r: 215, h: 14 }, // SW offshore rock
  { x: -5720, z: 1250, r: 205, h: 15 }, // West rocky islet
  { x: -3950, z: -4680, r: 215, h: 16 }, // NW bay rock near Port
  { x: 5760, z: -610, r: 135, h: 11 },  // Lighthouse outer sea stack!
  { x: 5620, z: 1180, r: 115, h: 9 },   // East Beach offshore reef islet
  { x: 5580, z: -2920, r: 125, h: 10 }  // NE rocky skerry
];

// Registered 3D bridges, road/ramp surfaces, elevated footpaths & raised ground slabs/plazas (for exact surface-touch grounding!)
const registeredBridges = [];
const registeredFootpaths = [];
const ROAD_HEIGHT_CELL = 44;
const SURFACE_HEIGHT_CELL = 48;
const roadSurfaceGrid = new Map();
const roadPadGrid = new Map();
const groundSurfaceGrid = new Map();
const groundSurfaceById = new Map();
let nextGroundSurfaceId = 1;

function addToSpatialGrid(grid, minX, maxX, minZ, maxZ, item, cellSize = ROAD_HEIGHT_CELL) {
  const cx0 = Math.floor(minX / cellSize);
  const cx1 = Math.floor(maxX / cellSize);
  const cz0 = Math.floor(minZ / cellSize);
  const cz1 = Math.floor(maxZ / cellSize);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) {
      const key = `${cx},${cz}`;
      let list = grid.get(key);
      if (!list) {
        list = [];
        grid.set(key, list);
      }
      list.push(item);
    }
  }
}

export function clearRegisteredBridges() {
  registeredBridges.length = 0;
  registeredFootpaths.length = 0;
  roadSurfaceGrid.clear();
  roadPadGrid.clear();
  groundSurfaceGrid.clear();
  groundSurfaceById.clear();
  nextGroundSurfaceId = 1;
}

/**
 * Registers ANY raised walkable/drivable ground surface (urban block sidewalks, courtyards, lawns,
 * concrete plazas, parks, schools, petrol pump forecourts, airport runways/apron, Sabzi Bazar,
 * lighthouse & coastal fort terraces) into a fast O(1) spatial hash with smooth cubic edge ramps.
 * Returns a unique surface ID so dynamic SmartRender chunks can unregister cleanly on dispose.
 */
export function registerGroundSurface({
  shape = 'box',
  x,
  z,
  halfW = 0,
  halfD = 0,
  radius = 0,
  rotY = 0,
  yMode = 'terrainOffset', // 'terrainOffset' (terrainY + yValue) | 'fixed' (absolute world Y)
  yValue = 0.14,
  rampW = 1.6
}) {
  const id = nextGroundSurfaceId++;
  const cos = Math.cos(-rotY);
  const sin = Math.sin(-rotY);
  let extX, extZ;
  if (shape === 'circle') {
    extX = radius + rampW + 1;
    extZ = radius + rampW + 1;
  } else {
    const absCos = Math.abs(cos);
    const absSin = Math.abs(sin);
    extX = halfW * absCos + halfD * absSin + rampW + 1;
    extZ = halfW * absSin + halfD * absCos + rampW + 1;
  }
  const cx0 = Math.floor((x - extX) / SURFACE_HEIGHT_CELL);
  const cx1 = Math.floor((x + extX) / SURFACE_HEIGHT_CELL);
  const cz0 = Math.floor((z - extZ) / SURFACE_HEIGHT_CELL);
  const cz1 = Math.floor((z + extZ) / SURFACE_HEIGHT_CELL);
  const entry = {
    id, shape, x, z, halfW, halfD, radius, cos, sin,
    yMode, yValue, rampW: Math.max(0.2, rampW),
    cx0, cx1, cz0, cz1
  };
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cz = cz0; cz <= cz1; cz++) {
      const key = `${cx},${cz}`;
      let list = groundSurfaceGrid.get(key);
      if (!list) {
        list = [];
        groundSurfaceGrid.set(key, list);
      }
      list.push(entry);
    }
  }
  groundSurfaceById.set(id, entry);
  return id;
}

export function unregisterGroundSurface(id) {
  const entry = groundSurfaceById.get(id);
  if (!entry) return;
  groundSurfaceById.delete(id);
  for (let cx = entry.cx0; cx <= entry.cx1; cx++) {
    for (let cz = entry.cz0; cz <= entry.cz1; cz++) {
      const key = `${cx},${cz}`;
      const list = groundSurfaceGrid.get(key);
      if (!list) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].id === id) {
          list.splice(i, 1);
          break;
        }
      }
      if (list.length === 0) groundSurfaceGrid.delete(key);
    }
  }
}

export function getRegisteredGroundSurfaceHeight(x, z, terrainY) {
  const list = groundSurfaceGrid.get(`${Math.floor(x / SURFACE_HEIGHT_CELL)},${Math.floor(z / SURFACE_HEIGHT_CELL)}`);
  if (!list || list.length === 0) return -Infinity;
  let bestY = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    let weight = 0;
    if (s.shape === 'circle') {
      const dist = Math.hypot(x - s.x, z - s.z);
      if (dist >= s.radius + s.rampW) continue;
      if (dist <= s.radius) {
        weight = 1;
      } else {
        const t = 1 - (dist - s.radius) / s.rampW;
        weight = t * t * (3 - 2 * t);
      }
    } else {
      const dx = x - s.x;
      const dz = z - s.z;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      const ox = Math.max(0, Math.abs(lx) - s.halfW);
      const oz = Math.max(0, Math.abs(lz) - s.halfD);
      if (ox === 0 && oz === 0) {
        weight = 1;
      } else {
        const dist = Math.hypot(ox, oz);
        if (dist >= s.rampW) continue;
        const t = 1 - dist / s.rampW;
        weight = t * t * (3 - 2 * t);
      }
    }
    const topY = s.yMode === 'terrainOffset' ? (terrainY + s.yValue) : s.yValue;
    if (topY <= terrainY) continue;
    const y = terrainY + (topY - terrainY) * weight;
    if (y > bestY) bestY = y;
  }
  return bestY;
}

export function registerBridgeSegment(ax, ay, az, bx, by, bz, width) {
  registeredBridges.push({ ax, ay, az, bx, by, bz, width });
}

/**
 * Registers a 3D road ribbon segment AND its sloped ground-to-road side entry ramps ("sliders")
 * into a fast O(1) spatial hash so every vehicle & character climbs onto roads smoothly and
 * stays in exact road-touch state with zero tire/foot sinking or teleporting!
 */
export function registerRoadSurfaceSegment(ax, ay, az, bx, by, bz, halfWidth, rampWidth = 3.4, isBridge = false) {
  const seg = { ax, ay, az, bx, by, bz, halfWidth, rampWidth, isBridge };
  const pad = halfWidth + (isBridge ? 1.2 : rampWidth) + 2;
  addToSpatialGrid(
    roadSurfaceGrid,
    Math.min(ax, bx) - pad,
    Math.max(ax, bx) + pad,
    Math.min(az, bz) - pad,
    Math.max(az, bz) + pad,
    seg
  );
}

/**
 * Registers circular intersection / roundabout asphalt pads with sloped outer entry ramps!
 */
export function registerRoadPad(x, z, radius, rampWidth, topY) {
  const padItem = { x, z, radius, rampWidth, topY };
  const ext = radius + rampWidth + 2;
  addToSpatialGrid(roadPadGrid, x - ext, x + ext, z - ext, z + ext, padItem);
}

/**
 * Registers a terrain-hugging raised Footpath strip (with curb bevel + outer grass slider +
 * smooth end-cap grass sliders) so vehicles, player, and NPCs ride/walk cleanly ON TOP of the
 * footpath and glide smoothly down onto the natural ground with ZERO clipping or sharp drops!
 */
export function registerFootpathStrip(strip) {
  registeredFootpaths.push(strip);
}

/**
 * Evaluates exact 1:1 height of a single registered Footpath strip + its natural grass sliders at (x, z).
 * Used by BOTH physics (`getGroundHeight`) and the 3D footpath/grass-slider mesh builder so visuals
 * and collision match millimeter-for-millimeter!
 */
export function evaluateFootpathStripHeight(fp, x, z, terrainY, roadY = -Infinity) {
  const minX = fp.xStart - fp.endSliderLen;
  const maxX = fp.xEnd + fp.endSliderLen;
  if (x < minX || x > maxX) return -Infinity;

  const dOut = (z - fp.zRoadEdge) * fp.side;
  if (dOut < -fp.curbRampW || dOut > fp.pavedWidth + fp.outerSliderW) return -Infinity;

  // Longitudinal smooth cubic blend (1 on main footpath, smooth S-curve grass slider at both ends!)
  let uX = 1;
  if (x < fp.xStart) {
    const t = Math.max(0, Math.min(1, (x - minX) / fp.endSliderLen));
    uX = t * t * (3 - 2 * t);
  } else if (x > fp.xEnd) {
    const t = Math.max(0, Math.min(1, (maxX - x) / fp.endSliderLen));
    uX = t * t * (3 - 2 * t);
  }

  // Lateral smooth cubic blend (curb bevel on road side, flat deck on footpath, organic grass slider on yard side!)
  let uZ = 1;
  if (dOut < 0) {
    const t = Math.max(0, Math.min(1, (dOut + fp.curbRampW) / fp.curbRampW));
    uZ = t * t * (3 - 2 * t);
  } else if (dOut > fp.pavedWidth) {
    const t = Math.max(0, Math.min(1, 1 - (dOut - fp.pavedWidth) / fp.outerSliderW));
    uZ = t * t * (3 - 2 * t);
  }

  const w = uX * uZ;
  if (w <= 0.0001) return -Infinity;

  // Sample precomputed road-hugging footpath deck height along X
  const samples = fp.deckSamples;
  const normX = Math.max(0, Math.min(1, (x - minX) / (maxX - minX)));
  const fIdx = normX * (samples.length - 1);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(samples.length - 1, i0 + 1);
  const deckY = samples[i0] + (samples[i1] - samples[i0]) * (fIdx - i0);

  const baseY = dOut < 0 && roadY > terrainY ? roadY : terrainY;
  const topTarget = deckY > baseY ? deckY : baseY;
  return baseY + (topTarget - baseY) * w;
}

export function getFootpathSurfaceHeight(x, z, terrainY, roadY = -Infinity) {
  let bestY = -Infinity;
  for (let i = 0; i < registeredFootpaths.length; i++) {
    const y = evaluateFootpathStripHeight(registeredFootpaths[i], x, z, terrainY, roadY);
    if (y > bestY) bestY = y;
  }
  return bestY;
}

/**
 * Exact, mathematically continuous (C0) 3D road, bridge, flyover & side-entry slider height at (x, z).
 * Picks the strictly nearest segment projection so adjacent bridge/road segments hand off with
 * ZERO staircase steps or teleport jumps!
 */
export function getRoadSurfaceHeight(x, z, terrainY) {
  const key = `${Math.floor(x / ROAD_HEIGHT_CELL)},${Math.floor(z / ROAD_HEIGHT_CELL)}`;
  let bestRoadY = -Infinity;
  let bestRoadDistSq = Infinity;
  let bestRampY = -Infinity;
  let bestRampExcess = Infinity;

  const segs = roadSurfaceGrid.get(key);
  if (segs) {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const abx = s.bx - s.ax;
      const abz = s.bz - s.az;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 0.25) continue;

      const rawT = ((x - s.ax) * abx + (z - s.az) * abz) / lenSq;
      if (rawT < -0.08 || rawT > 1.08) continue;
      const t = Math.max(0, Math.min(1, rawT));

      const cx = s.ax + abx * t;
      const cz = s.az + abz * t;
      const dx = x - cx;
      const dz = z - cz;
      const distSq = dx * dx + dz * dz;
      const maxReach = s.halfWidth + (s.isBridge ? 1.1 : s.rampWidth);
      if (distSq > maxReach * maxReach) continue;

      const sideDist = Math.sqrt(distSq);
      const roadY = s.ay + (s.by - s.ay) * t;

      if (sideDist <= s.halfWidth + (s.isBridge ? 0.9 : 0.05)) {
        // Strictly ON the road/bridge asphalt! Pick closest segment projection (zero segment-joint jumps!)
        // If two segments are nearly equidistant (at an exact vertex joint or crossing), blend smoothly / prefer higher bridge!
        if (distSq < bestRoadDistSq - 0.05) {
          bestRoadDistSq = distSq;
          bestRoadY = roadY;
        } else if (Math.abs(distSq - bestRoadDistSq) <= 0.05 && roadY > bestRoadY) {
          bestRoadY = roadY;
        }
      } else if (!s.isBridge) {
        // On the sloped ground-to-road side entry slider!
        const excess = sideDist - s.halfWidth;
        const u = Math.max(0, Math.min(1, 1 - excess / s.rampWidth));
        const baseGround = terrainY < roadY ? terrainY : roadY;
        const rampY = baseGround + (roadY - baseGround) * u;
        if (excess < bestRampExcess - 0.05) {
          bestRampExcess = excess;
          bestRampY = rampY;
        } else if (Math.abs(excess - bestRampExcess) <= 0.05 && rampY > bestRampY) {
          bestRampY = rampY;
        }
      }
    }
  }

  let bestY = bestRoadY > -Infinity ? bestRoadY : bestRampY;

  const pads = roadPadGrid.get(key);
  if (pads) {
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      const dist = Math.hypot(x - p.x, z - p.z);
      if (dist > p.radius + p.rampWidth) continue;
      let surfY;
      if (dist <= p.radius) {
        surfY = p.topY;
      } else {
        const u = Math.max(0, Math.min(1, 1 - (dist - p.radius) / p.rampWidth));
        const baseGround = terrainY < p.topY ? terrainY : p.topY;
        surfY = baseGround + (p.topY - baseGround) * u;
      }
      if (surfY > bestY) bestY = surfY;
    }
  }

  return bestY;
}

export function getBridgeDeckHeight(x, z) {
  let bestDeck = -Infinity;
  let bestDistSq = Infinity;
  for (let i = 0; i < registeredBridges.length; i++) {
    const b = registeredBridges[i];
    const abx = b.bx - b.ax;
    const abz = b.bz - b.az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.25) continue;
    const tc = Math.max(0, Math.min(1, ((x - b.ax) * abx + (z - b.az) * abz) / lenSq));
    const cx = b.ax + abx * tc;
    const cz = b.az + abz * tc;
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    const maxR = b.width * 0.56;
    if (dSq <= maxR * maxR) {
      // Exact linear interpolation along bridge slope (ZERO flat staircase steps!)
      const y = b.ay + (b.by - b.ay) * tc;
      if (dSq < bestDistSq - 0.05) {
        bestDistSq = dSq;
        bestDeck = y;
      } else if (Math.abs(dSq - bestDistSq) <= 0.05 && y > bestDeck) {
        bestDeck = y;
      }
    }
  }
  return bestDeck;
}

/**
 * Signed coast/water elevation mask:
 *   > 0 : Dry land (approx distance inward in meters)
 *   < 0 : Ocean, River, Cove, or North Lagoon water!
 */
export function getLandMask(x, z) {
  // Fast island-isolated routing: Island 2 (x ∈ [6100..30500]) & Island 3 (x >= 30500)
  // Island 1 (x < 6100 && |z| < 6250) executes bit-for-bit identical original math!
  if (x >= 30500) return getIsland3LandMask(x, z);
  if (x >= 6100) return Math.max(getIsland2LandMask(x, z), x > 30100 ? getIsland3LandMask(x, z) : -2000);
  if (Math.abs(z) >= 6250) return Math.max(-2000, getIsland2LandMask(x, z));

  // Multi-scale irregular coastal fracture (large bays + medium headlands + fine rocky jaggedness)
  const coastNoise =
    fbm(x * 0.00055 + 3.1, z * 0.00055 - 1.7, 4) * 330 +
    fbm(x * 0.0018 - 5.2, z * 0.0018 + 2.4, 3) * 95 +
    fbm(x * 0.0046 + 8.7, z * 0.0046 - 3.9, 2) * 36;

  // Base island signed distance (positive inside land, negative in ocean)
  let landDist = -signedDistToPolygon(x, z, ISLAND_COAST_POLY) + coastNoise;

  // Carve sheltered small coastal coves softly into the outer coastline
  for (let i = 0; i < COASTAL_COVES.length; i++) {
    const cv = COASTAL_COVES[i];
    const d = Math.hypot(x - cv.x, z - cv.z);
    if (d < cv.r * 1.45) {
      const carve = d - cv.r + coastNoise * 0.14;
      landDist = Math.min(landDist, carve);
    }
  }

  // Keep concrete Port Area waterfront & piers crisp jutting into NW Port Bay!
  if (x > -5350 && x < -2650 && z > -3750 && z < -2150) {
    const portPad = Math.min(
      Math.min(x - (-4720), (-2700) - x),
      Math.min(z - (-3600), (-2280) - z)
    );
    const pier1 = Math.min(Math.min(x - (-5250), (-4100) - x), 185 - Math.abs(z - (-3180)));
    const pier2 = Math.min(Math.min(x - (-5100), (-4100) - x), 160 - Math.abs(z - (-2620)));
    landDist = Math.max(landDist, portPad, pier1, pier2);
  }

  // Keep Lighthouse headland promontory prominent and solid at (5160, -340)
  const lhCap = 245 - Math.hypot((x - 5160) * 0.85, (z + 340) * 1.1) + coastNoise * 0.18;
  if (lhCap > landDist) landDist = lhCap;

  // Keep SE Temple/Fort rocky headland solid at (4320, 4120)
  const fortCap = 260 - Math.hypot((x - 4320) * 0.9, (z - 4120) * 0.9) + coastNoise * 0.2;
  if (fortCap > landDist) landDist = fortCap;

  // Add small offshore rocky islands & sea stacks!
  for (let i = 0; i < OFFSHORE_ISLETS.length; i++) {
    const isl = OFFSHORE_ISLETS[i];
    const d = isl.r + coastNoise * 0.26 - Math.hypot(x - isl.x, z - isl.z);
    if (d > landDist) landDist = d;
  }

  // Carve the signature Central Winding River!
  const riverDist = distToPolyline(x, z, CENTRAL_RIVER_PTS);
  const riverWidth = 148 + smoothstep(2600, 4800, Math.abs(x)) * 95 + Math.sin(x * 0.0012) * 24;
  const riverCarve = riverDist - riverWidth;
  landDist = Math.min(landDist, riverCarve);

  // Carve the Northern Blue Lagoon & Cove
  const coveDist = distToPolyline(x, z, NORTH_COVE_PTS);
  const isInlandLagoon = smoothstep(-4900, -3900, z);
  const coveWidth = 135 + isInlandLagoon * 165 + Math.cos(x * 0.002) * 28;
  const coveCarve = coveDist - coveWidth;
  landDist = Math.min(landDist, coveCarve);

  return landDist;
}

/**
 * Natural 3D Terrain Elevation at any (x, z) across the 12.4 km × 12.4 km island!
 * Returns meters above Sea Level (Y = 0). Negative values are underwater seabed/riverbed.
 */
export function getTerrainHeight(x, z) {
  if (x >= 30500) {
    const ld = getIsland3LandMask(x, z);
    return getIsland3TerrainHeight(x, z, ld);
  }
  if (x >= 6100) {
    const ld2 = getIsland2LandMask(x, z);
    const ld3 = x > 30100 ? getIsland3LandMask(x, z) : -2000;
    return ld3 > ld2 ? getIsland3TerrainHeight(x, z, ld3) : getIsland2TerrainHeight(x, z, ld2);
  }
  if (Math.abs(z) >= 6250) {
    const ld = getIsland2LandMask(x, z);
    return ld > -1900 ? getIsland2TerrainHeight(x, z, ld) : -16;
  }

  const landDist = getLandMask(x, z);

  // Underwater seabed & riverbed slope (gentler shallow shelf near sandy beaches!)
  if (landDist <= 0) {
    const isSandyCoast = (x > 3600 && z > 100) || (z > 3750);
    const shelfRate = isSandyCoast ? 0.036 : 0.062;
    return Math.max(-16, landDist * shelfRate);
  }

  // Smooth continuous weights for sandy beaches vs rocky bluffs (ZERO sudden cliff step discontinuities!)
  const eastBeachW = smoothstep(3550, 4050, x) * smoothstep(50, 450, z) * (1 - smoothstep(3350, 3850, z));
  const southBeachW = smoothstep(3750, 4250, z) * smoothstep(-3200, -2600, x) * (1 - smoothstep(3100, 3700, x));
  const beachWeight = Math.min(1, eastBeachW + southBeachW);

  const lhHeadlandW = 1 - smoothstep(260, 620, Math.hypot(x - 5160, z + 340));
  const westHeadlandW = (1 - smoothstep(-4750, -4250, x)) * smoothstep(-2100, -1650, z) * (1 - smoothstep(1300, 1750, z));
  const northHeadlandW = (1 - smoothstep(-5000, -4450, z)) * smoothstep(-2450, -1950, x) * (1 - smoothstep(1600, 2100, x));
  const fortHeadlandW = 1 - smoothstep(240, 560, Math.hypot(x - 4320, z - 4120));
  const rockyWeight = Math.min(1, lhHeadlandW + westHeadlandW + northHeadlandW + fortHeadlandW);

  const shoreWidth = THREE.MathUtils.lerp(230, 320, beachWeight) * (1 - rockyWeight * 0.42);
  const shoreRise = smoothstep(0, shoreWidth, landDist);

  // Base multi-scale natural ground undulation (valleys, rolling swells, micro-terrace texture)
  const gentleNoise =
    fbm(x * 0.00046 + 11.4, z * 0.00046 + 7.2, 4) * 11.5 +
    fbm(x * 0.00155 - 2.1, z * 0.00155 + 4.3, 3) * 3.4 +
    fbm(x * 0.0042 + 0.8, z * 0.0042 - 1.9, 2) * 0.9;

  let h = (1.15 + rockyWeight * 1.25) + shoreRise * (6.2 + Math.max(-1.2, gentleNoise));

  // Smooth coastal rock bluff lift on rocky headlands (continuous everywhere — no vertical terrain cliffs!)
  if (rockyWeight > 0.001) {
    const cliffBoost = rockyWeight * smoothstep(18, 130, landDist) * (5.2 + ridgedFbm(x * 0.0022, z * 0.0022, 2) * 6.8);
    h += cliffBoost;
  }

  // 1. HILLS & NATURE (North-Center: dramatic ridged green mountains, saddles & valleys up to +90m!)
  const hillsDist = Math.hypot((x - 50) * 0.84, (z + 4550) * 1.12);
  const hillsMask = 1 - smoothstep(420, 2150, hillsDist);
  if (hillsMask > 0) {
    const ridge = ridgedFbm(x * 0.00088 + 1.4, z * 0.00088 - 3.8, 4);
    const valley = fbm(x * 0.00055 - 4.2, z * 0.00055 + 2.1, 3) * 14;
    h += hillsMask * shoreRise * (24 + ridge * 64 + Math.max(-8, valley));
  }

  // 2. Western Green Ridge (far West of Sabzi Mandi — natural terraced hillside)
  const westHillDist = Math.hypot((x + 4720) * 1.12, (z - 120) * 0.72);
  const westHillMask = 1 - smoothstep(320, 1520, westHillDist);
  if (westHillMask > 0) {
    const wridge = ridgedFbm(x * 0.0011 + 2.3, z * 0.0011 - 0.9, 3);
    h += westHillMask * shoreRise * (15 + wridge * 36);
  }

  // 3. Southern Coastal Rolling Hills (below Retail Shops & East of Airport)
  const southHillDist = Math.hypot((x - 1080) * 0.62, (z - 4220) * 1.18);
  const southHillMask = 1 - smoothstep(280, 1500, southHillDist);
  if (southHillMask > 0) {
    const sridge = ridgedFbm(x * 0.0012 + 5.1, z * 0.0012 + 1.3, 3);
    h += southHillMask * shoreRise * (12 + sridge * 29);
  }

  // 4. Residency elevated NE hills & terraced slopes
  const resDist = Math.hypot((x - 3450) * 0.85, (z + 2450) * 0.75);
  const resMask = 1 - smoothstep(600, 1850, resDist);
  if (resMask > 0) {
    h += resMask * shoreRise * (8.5 + fbm(x * 0.0013, z * 0.0013, 2) * 3.8);
  }

  // 5. Eastern Lighthouse Rocky Headland (dramatic elevated cliff promontory with flat top plateau!)
  const lhDist = Math.hypot(x - 5160, z + 340);
  const lhMask = 1 - smoothstep(105, 520, lhDist);
  if (lhMask > 0) {
    h += lhMask * smoothstep(0, 75, landDist) * 12.5;
  }
  const lhTopPad = 1 - smoothstep(38, 105, lhDist);
  if (lhTopPad > 0) {
    h = THREE.MathUtils.lerp(h, 21.5, lhTopPad);
  }

  // 5b. SE Coastal Fort / Temple Headland plateau at (4320, 4120)
  const fortDist = Math.hypot(x - 4320, z - 4120);
  const fortMask = 1 - smoothstep(85, 360, fortDist);
  if (fortMask > 0) {
    h = THREE.MathUtils.lerp(h, 16.5, fortMask * smoothstep(0, 70, landDist));
  }

  // 6. Flatten & Grade AIRPORT Plateau cleanly (SW: x ∈ [-3850..-550], z ∈ [1850..3250] at Y = 6.8m)
  const airDx = Math.max(0, Math.abs(x - (-2150)) - 1450);
  const airDz = Math.max(0, Math.abs(z - 2550) - 580);
  const airBlend = 1 - smoothstep(0, 320, Math.hypot(airDx, airDz));
  if (airBlend > 0) {
    h = THREE.MathUtils.lerp(h, 6.8, airBlend * shoreRise);
  }

  // 7. Flatten & Grade PORT AREA Concrete Docks cleanly (NW: Y = 3.8m)
  const portDx = Math.max(0, Math.abs(x - (-3750)) - 1100);
  const portDz = Math.max(0, Math.abs(z - (-2920)) - 620);
  const portBlend = 1 - smoothstep(0, 260, Math.hypot(portDx, portDz));
  if (portBlend > 0) {
    h = THREE.MathUtils.lerp(h, 3.8, portBlend * smoothstep(0, 55, landDist));
  }

  // 8. Gently level Core Urban Districts (Corporate, Sabzi Mandi, Retail Shops) so dense blocks & spawn sit cleanly
  const corpBlend = 1 - smoothstep(880, 1550, Math.hypot(x - 250, z + 1300));
  if (corpBlend > 0) h = THREE.MathUtils.lerp(h, 8.2, corpBlend * 0.76 * shoreRise);

  const mandiBlend = 1 - smoothstep(920, 1620, Math.hypot(x + 2450, z - 50));
  if (mandiBlend > 0) h = THREE.MathUtils.lerp(h, 7.6, mandiBlend * 0.76 * shoreRise);

  const retailBlend = 1 - smoothstep(820, 1450, Math.hypot(x - 1550, z - 950));
  if (retailBlend > 0) h = THREE.MathUtils.lerp(h, 7.4, retailBlend * 0.76 * shoreRise);

  // Keep player initial spawn plaza around (532, 692) gently graded
  const spawnBlend = 1 - smoothstep(80, 220, Math.hypot(x - 532, z - 692));
  if (spawnBlend > 0) h = THREE.MathUtils.lerp(h, 7.6, spawnBlend * 0.85);

  // 9. Keep Sandy Beach (East/SE) low & gently sloping into the sea!
  const beachDist = Math.hypot((x - 4680) * 1.15, (z - 1750) * 0.52);
  const beachMask = 1 - smoothstep(340, 1080, beachDist);
  if (beachMask > 0) {
    h = THREE.MathUtils.lerp(h, Math.min(h, 1.8 + shoreRise * 2.6), beachMask * 0.88);
  }

  return h;
}

/**
 * Finite-difference terrain slope magnitude (rise / run) for cliff rock shading & object placement!
 */
export function getTerrainSlope(x, z, step = 18) {
  const hx1 = getTerrainHeight(x + step, z);
  const hx0 = getTerrainHeight(x - step, z);
  const hz1 = getTerrainHeight(x, z + step);
  const hz0 = getTerrainHeight(x, z - step);
  const dx = (hx1 - hx0) / (step * 2);
  const dz = (hz1 - hz0) / (step * 2);
  return Math.hypot(dx, dz);
}

// Exact rendered 3D terrain tile & mesh grid spacing (480m tile / 24 segments = 20m triangles!)
export const TERRAIN_TILE_SIZE = 480;
const TERRAIN_MESH_STEP = TERRAIN_TILE_SIZE / 24;

/**
 * Exact piecewise-linear height of the rendered 3D terrain triangle mesh at (x, z).
 * Matches `buildTerrainTile` vertices and `sharedTerrainIndices` (a,c,b / b,c,d diagonal) 1:1
 * so feet and tires NEVER sink into or float above interpolated terrain triangles on slopes/valleys!
 */
export function getTerrainMeshHeight(x, z) {
  const gx = x / TERRAIN_MESH_STEP;
  const gz = z / TERRAIN_MESH_STEP;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const u = gx - ix;
  const v = gz - iz;
  const x0 = ix * TERRAIN_MESH_STEP;
  const z0 = iz * TERRAIN_MESH_STEP;
  if (u === 0 && v === 0) return getTerrainHeight(x0, z0);

  const hb = getTerrainHeight(x0 + TERRAIN_MESH_STEP, z0);
  const hc = getTerrainHeight(x0, z0 + TERRAIN_MESH_STEP);
  if (u + v <= 1) {
    const ha = getTerrainHeight(x0, z0);
    return ha + (hb - ha) * u + (hc - ha) * v;
  } else {
    const hd = getTerrainHeight(x0 + TERRAIN_MESH_STEP, z0 + TERRAIN_MESH_STEP);
    return hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  }
}

/**
 * Playable ground elevation including Exact Rendered Terrain Mesh Triangles, 3D Road Surfaces,
 * Sloped Road-Entry Sliders ("Ramps"), Roundabout/Intersection Pads, Footpaths, Bridges/Flyovers,
 * AND every Registered Raised Ground Surface (urban sidewalks, courtyards, concrete plazas, parks,
 * school grounds, petrol forecourts, airport runways/apron, Sabzi Bazar, lighthouse & fort terraces)!
 */
export function getGroundHeight(x, z) {
  const terrainY = getTerrainMeshHeight(x, z);
  const roadY = getRoadSurfaceHeight(x, z, terrainY);
  const fpY = getFootpathSurfaceHeight(x, z, terrainY, roadY);
  const surfY = getRegisteredGroundSurfaceHeight(x, z, terrainY);
  let y = terrainY;
  if (roadY > y) y = roadY;
  if (fpY > y) y = fpY;
  if (surfY > y) y = surfY;
  return y;
}

export function isWaterAt(x, z) {
  return getTerrainHeight(x, z) <= SEA_LEVEL + 0.05 && getBridgeDeckHeight(x, z) < 0;
}

/**
 * Rich Slope-Aware Multi-Biome Terrain Vertex Color!
 * Completely removes the uniform green appearance using:
 *  - Underwater sandy/turquoise seabed & rocky shallows
 *  - Wet dark sand -> warm golden beach sand -> dune grass transition
 *  - Steep slope exposed sandstone / basalt cliffs & riverbank stone embankments
 *  - Warm Indian Deccan ochre soil, sunlit dry meadow, deep forest hills, and granite ridges
 *  - Distinct district urban concrete/paver/sandstone ground undertones
 */
export function getTerrainColor(x, z, h, landDist, slope = 0) {
  if (x >= 30500) return getIsland3TerrainColor(x, z, h, landDist, slope);
  if (x >= 6100) return getIsland2TerrainColor(x, z, h, landDist, slope);

  // 1. Underwater seabed (warm pale turquoise sand near shore -> deep ocean floor)
  if (h < 0.08) {
    const shallow = smoothstep(-7.5, 0.08, h);
    return [
      THREE.MathUtils.lerp(0.05, 0.82, shallow),
      THREE.MathUtils.lerp(0.20, 0.76, shallow),
      THREE.MathUtils.lerp(0.32, 0.56, shallow)
    ];
  }

  // 2. Port Area weathered industrial concrete docks
  if (x > -5280 && x < -2580 && z > -3720 && z < -2180 && landDist > 8) {
    const wear = fbm(x * 0.008, z * 0.008, 2) * 0.06;
    return [0.52 + wear, 0.54 + wear, 0.56 + wear];
  }

  // 3. Airport graded tarmac & dry grass apron surround
  if (x > -3750 && x < -550 && z > 1800 && z < 3300) {
    const patch = fbm(x * 0.004, z * 0.004, 2) * 0.5 + 0.5;
    return [
      THREE.MathUtils.lerp(0.46, 0.56, patch),
      THREE.MathUtils.lerp(0.48, 0.52, patch),
      THREE.MathUtils.lerp(0.38, 0.41, patch)
    ];
  }

  const macroNoise = fbm(x * 0.0012 + 4.3, z * 0.0012 - 2.7, 3) * 0.5 + 0.5;
  const microNoise = fbm(x * 0.0048 - 1.9, z * 0.0048 + 6.1, 2) * 0.5 + 0.5;

  // River proximity for rocky/sandy riverbanks!
  const riverDist = distToPolyline(x, z, CENTRAL_RIVER_PTS);
  const isRiverBank = riverDist < 260 && landDist < 65;

  // 4. Sandy Beaches, Wet Shoreline & Rocky Coastal Shores!
  const isBeachZone =
    (x > 3650 && z > 80 && z < 3850) ||
    (z > 3720 && x > -3100 && x < 3800) ||
    (x > 4150 && z < -1150);
  const isRockyCoast =
    (x > 4650 && z > -780 && z < 140) ||
    (x < -4450 && z > -1850 && z < 1550) ||
    (z < -4720 && x > -2200 && x < 1850) ||
    Math.hypot(x - 4320, z - 4120) < 420;

  const sandBand = isBeachZone ? 310 : (isRockyCoast ? 72 : 115);

  // Base biome color before cliff/slope blending
  let r, g, b;

  if (landDist < sandBand && h < 8.2 && !isRockyCoast) {
    // Wet tide sand (0.08..1.35m) -> bright warm golden sand -> coastal scrub grass!
    const wetT = smoothstep(0.1, 1.35, h);
    const sandR = THREE.MathUtils.lerp(0.68, 0.92, wetT) - microNoise * 0.05;
    const sandG = THREE.MathUtils.lerp(0.58, 0.83, wetT) - microNoise * 0.05;
    const sandB = THREE.MathUtils.lerp(0.39, 0.58, wetT) - microNoise * 0.04;

    const grassFade = smoothstep(sandBand * 0.52, sandBand, landDist);
    // Warm dune-grass transition
    const duneR = 0.44 + microNoise * 0.10;
    const duneG = 0.54 + microNoise * 0.08;
    const duneB = 0.28 + microNoise * 0.05;

    r = THREE.MathUtils.lerp(sandR, duneR, grassFade);
    g = THREE.MathUtils.lerp(sandG, duneG, grassFade);
    b = THREE.MathUtils.lerp(sandB, duneB, grassFade);
  } else if (isRockyCoast && landDist < 185) {
    // Dark coastal basalt & warm weathered sandstone ledges!
    const rockVar = microNoise * 0.14;
    const coastGrass = smoothstep(75, 185, landDist);
    r = THREE.MathUtils.lerp(0.42 + rockVar, 0.34, coastGrass);
    g = THREE.MathUtils.lerp(0.39 + rockVar * 0.9, 0.48, coastGrass);
    b = THREE.MathUtils.lerp(0.35 + rockVar * 0.8, 0.24, coastGrass);
  } else {
    // Multi-biome natural Indian island palette (NO uniform flat green!)
    // Blend 3 natural tones: Deep lush forest green, warm sunlit olive meadow, & dry Deccan ochre earth!
    const drySoilMask = smoothstep(0.52, 0.82, macroNoise);
    const lushMask = smoothstep(0.18, 0.56, 1 - macroNoise);

    // Rich forest/meadow base
    let natR = THREE.MathUtils.lerp(0.20, 0.40, macroNoise) + (microNoise - 0.5) * 0.07;
    let natG = THREE.MathUtils.lerp(0.42, 0.52, lushMask) + (microNoise - 0.5) * 0.06;
    let natB = THREE.MathUtils.lerp(0.16, 0.24, macroNoise);

    // Warm sunlit Indian red-ochre earth & dry savanna grass patches
    natR = THREE.MathUtils.lerp(natR, 0.58 + microNoise * 0.08, drySoilMask * 0.55);
    natG = THREE.MathUtils.lerp(natG, 0.47 + microNoise * 0.05, drySoilMask * 0.55);
    natB = THREE.MathUtils.lerp(natB, 0.28 + microNoise * 0.04, drySoilMask * 0.55);

    // Lush emerald richness in Hills & Nature valleys
    const hillsMask = 1 - smoothstep(700, 2100, Math.hypot(x - 50, z + 4550));
    if (hillsMask > 0) {
      natR = THREE.MathUtils.lerp(natR, 0.17 + microNoise * 0.08, hillsMask * 0.65);
      natG = THREE.MathUtils.lerp(natG, 0.44 + microNoise * 0.10, hillsMask * 0.65);
      natB = THREE.MathUtils.lerp(natB, 0.16 + microNoise * 0.05, hillsMask * 0.65);
    }

    // High alpine rocky ridges & exposed granite peaks (> 42m)
    if (h > 40) {
      const rockAlt = smoothstep(40, 74, h);
      natR = THREE.MathUtils.lerp(natR, 0.52 + microNoise * 0.08, rockAlt * 0.85);
      natG = THREE.MathUtils.lerp(natG, 0.49 + microNoise * 0.07, rockAlt * 0.85);
      natB = THREE.MathUtils.lerp(natB, 0.43 + microNoise * 0.06, rockAlt * 0.85);
    }

    // Distinct Urban District Ground Surfaces (Corporate cool slate, Retail/Mandi warm sandstone, Residency leafy pavers)
    const corpW = 1 - smoothstep(620, 1400, Math.hypot(x - 250, z + 1300));
    const retailW = 1 - smoothstep(580, 1320, Math.hypot(x - 1600, z - 950));
    const mandiW = 1 - smoothstep(650, 1480, Math.hypot(x + 2450, z - 50));
    const resW = 1 - smoothstep(650, 1550, Math.hypot(x - 3450, z + 2450));

    r = natR; g = natG; b = natB;

    if (corpW > 0) {
      const w = corpW * 0.88;
      r = THREE.MathUtils.lerp(r, 0.50 + microNoise * 0.06, w);
      g = THREE.MathUtils.lerp(g, 0.53 + microNoise * 0.06, w);
      b = THREE.MathUtils.lerp(b, 0.56 + microNoise * 0.06, w);
    }
    if (retailW > 0 || mandiW > 0) {
      const w = Math.min(0.84, retailW * 0.78 + mandiW * 0.80);
      // Warm Indian sandstone / bustling dusty bazaar earth
      r = THREE.MathUtils.lerp(r, 0.62 + microNoise * 0.08, w);
      g = THREE.MathUtils.lerp(g, 0.56 + microNoise * 0.06, w);
      b = THREE.MathUtils.lerp(b, 0.45 + microNoise * 0.06, w);
    }
    if (resW > 0) {
      const w = resW * 0.62;
      // Blend of warm colony concrete & pocket parks
      const parkPatch = smoothstep(0.35, 0.65, microNoise);
      r = THREE.MathUtils.lerp(r, THREE.MathUtils.lerp(0.56, 0.34, parkPatch), w);
      g = THREE.MathUtils.lerp(g, THREE.MathUtils.lerp(0.55, 0.48, parkPatch), w);
      b = THREE.MathUtils.lerp(b, THREE.MathUtils.lerp(0.50, 0.28, parkPatch), w);
    }
  }

  // 5. Riverbank Stone & Silt Embankments along Central River!
  if (isRiverBank && h < 8.5) {
    const bankT = (1 - smoothstep(8, 65, landDist)) * 0.72;
    r = THREE.MathUtils.lerp(r, 0.58 + microNoise * 0.06, bankT);
    g = THREE.MathUtils.lerp(g, 0.54 + microNoise * 0.05, bankT);
    b = THREE.MathUtils.lerp(b, 0.44 + microNoise * 0.05, bankT);
  }

  // 6. REAL SLOPE-BASED CLIFF & ROCK ESCARPMENT SHADING!
  // Steep slopes anywhere on the island automatically reveal weathered sandstone/granite cliff rock!
  if (slope > 0.17) {
    const cliffT = smoothstep(0.17, 0.44, slope);
    const strata = 0.5 + 0.5 * Math.sin(h * 0.65 + microNoise * 3.0);
    const rockR = THREE.MathUtils.lerp(0.41, 0.56, strata);
    const rockG = THREE.MathUtils.lerp(0.38, 0.49, strata);
    const rockB = THREE.MathUtils.lerp(0.34, 0.41, strata);
    r = THREE.MathUtils.lerp(r, rockR, cliffT * 0.92);
    g = THREE.MathUtils.lerp(g, rockG, cliffT * 0.92);
    b = THREE.MathUtils.lerp(b, rockB, cliffT * 0.92);
  }

  return [
    Math.max(0, Math.min(1, r)),
    Math.max(0, Math.min(1, g)),
    Math.max(0, Math.min(1, b))
  ];
}

// High-detail layered organic ground micro-texture (grass blades, earth clods, pebbles, warm grain)
function createTerrainDetailTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 512, 512);

  // Soft blotches for natural soil/grass variation
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 24;
    const v = 195 + Math.floor(Math.random() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp fine earth/pebble/grass speckle
  for (let i = 0; i < 18000; i++) {
    const v = 175 + Math.floor(Math.random() * 78);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + (i % 2), 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(280, 280);
  tex.anisotropy = 8;
  return tex;
}

// Animated Ocean Water Wave-Ripple Normal-like Albedo Shimmer Texture
function createOceanTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4f1fc';
  ctx.fillRect(0, 0, 256, 256);

  // Layered wave crests & troughs (multiplied with depth vertex colors!)
  for (let y = 0; y < 256; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(120, 175, 200, 0.22)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 2400; i++) {
    const bright = i % 3 === 0;
    ctx.fillStyle = bright ? 'rgba(255, 255, 255, 0.24)' : 'rgba(90, 150, 180, 0.16)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 7 + Math.random() * 18, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7); // World-scaled per 480m SmartRender water tile!
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * SMARTRENDER CHUNK-BASED 3D ISLAND TERRAIN & COASTAL WATER ENGINE!
 * Replaces the old monolithic 366,000-triangle full-island terrain/ocean meshes with
 * seamless 480m × 480m streamed terrain & water tiles (20m crisp vertex resolution)
 * using exact shared-border analytic normals so tile seams are 100% invisible!
 * Only tiles inside the camera frustum & view range are ever rendered.
 */
// (TERRAIN_TILE_SIZE exported above alongside TERRAIN_MESH_STEP)

export function buildIslandTerrainAndOcean(scene) {
  const terrainRoot = new THREE.Group();
  terrainRoot.name = 'SmartRenderTerrainRoot';
  scene.add(terrainRoot);

  // Clone/configure world-scale repeat textures ONCE and reuse across all terrain tiles (zero texture duplication!)
  const detailTex = getTerrainDetailTexture().clone();
  detailTex.needsUpdate = true;
  detailTex.wrapS = THREE.RepeatWrapping;
  detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.repeat.set(11, 11);

  const bumpTex = getTerrainBumpTexture().clone();
  bumpTex.needsUpdate = true;
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(11, 11);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    bumpMap: bumpTex,
    bumpScale: 0.22,
    roughness: 0.90,
    metalness: 0.02
  });

  const oceanTex = createOceanTexture();
  const oceanMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: oceanTex,
    roughness: 0.20,
    metalness: 0.22,
    transparent: true,
    opacity: 0.91
  });

  // Lightweight 2-triangle endless Deep Ocean Horizon backdrop (prevents black horizon void beyond active tiles!)
  const deepOceanMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    color: 0x073b6e,
    roughness: 0.24,
    metalness: 0.20
  });
  const deepOceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(28000, 28000), deepOceanMat);
  deepOceanMesh.rotation.x = -Math.PI / 2;
  deepOceanMesh.position.y = SEA_LEVEL - 0.16;
  scene.add(deepOceanMesh);

  const TILE_SIZE = TERRAIN_TILE_SIZE; // 480m × 480m
  const MIN_TILE_X = Math.floor(WORLD_BOUNDS.minX / TILE_SIZE);
  const MAX_TILE_X = Math.ceil(WORLD_BOUNDS.maxX / TILE_SIZE) - 1;
  const MIN_TILE_Z = Math.floor(WORLD_BOUNDS.minZ / TILE_SIZE);
  const MAX_TILE_Z = Math.ceil(WORLD_BOUNDS.maxZ / TILE_SIZE) - 1;
  const MIN_TILE = MIN_TILE_Z;
  const MAX_TILE = MAX_TILE_Z;
  const TERRAIN_SEGS = 24; // 20m crisp terrain spacing!
  const WATER_SEGS = 12;

  // Shared index buffers (reused across every single terrain & water tile for zero index allocation waste!)
  const sharedTerrainIndices = (() => {
    const idx = [];
    const row = TERRAIN_SEGS + 1;
    for (let iz = 0; iz < TERRAIN_SEGS; iz++) {
      for (let ix = 0; ix < TERRAIN_SEGS; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    return idx;
  })();

  const sharedWaterIndices = (() => {
    const idx = [];
    const row = WATER_SEGS + 1;
    for (let iz = 0; iz < WATER_SEGS; iz++) {
      for (let ix = 0; ix < WATER_SEGS; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    return idx;
  })();

  const tiles = new Map();
  let waveClock = 0;
  let currentWaterY = SEA_LEVEL;

  function buildTerrainTile(tx, tz) {
    const key = `${tx},${tz}`;
    const existing = tiles.get(key);
    if (existing) return existing;

    const x0 = tx * TILE_SIZE;
    const z0 = tz * TILE_SIZE;
    const step = TILE_SIZE / TERRAIN_SEGS;
    const row = TERRAIN_SEGS + 1;
    const vertCount = row * row;

    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const colors = new Float32Array(vertCount * 3);

    let minH = Infinity;
    let maxH = -Infinity;

    // Exact analytic finite-difference height & normal per vertex -> 100% seamless zero-crack tile borders!
    for (let iz = 0; iz <= TERRAIN_SEGS; iz++) {
      const wz = z0 + iz * step;
      const v = iz / TERRAIN_SEGS;
      for (let ix = 0; ix <= TERRAIN_SEGS; ix++) {
        const wx = x0 + ix * step;
        const u = ix / TERRAIN_SEGS;
        const i = iz * row + ix;

        const h = getTerrainHeight(wx, wz);
        const lm = getLandMask(wx, wz);
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;

        const hL = getTerrainHeight(wx - step, wz);
        const hR = getTerrainHeight(wx + step, wz);
        const hU = getTerrainHeight(wx, wz - step);
        const hD = getTerrainHeight(wx, wz + step);
        const dhdx = (hR - hL) / (step * 2);
        const dhdz = (hD - hU) / (step * 2);
        const slope = Math.hypot(dhdx, dhdz);

        // Analytic outward normal = normalize(-dhdx, 1, -dhdz)
        const invLen = 1 / Math.hypot(-dhdx, 1, -dhdz);
        positions[i * 3] = wx;
        positions[i * 3 + 1] = h;
        positions[i * 3 + 2] = wz;
        normals[i * 3] = -dhdx * invLen;
        normals[i * 3 + 1] = invLen;
        normals[i * 3 + 2] = -dhdz * invLen;
        uvs[i * 2] = u;
        uvs[i * 2 + 1] = v;

        const col = getTerrainColor(wx, wz, h, lm, slope);
        colors[i * 3] = col[0];
        colors[i * 3 + 1] = col[1];
        colors[i * 3 + 2] = col[2];
      }
    }

    const group = new THREE.Group();
    group.name = `TerrainTile_${key}`;
    group.visible = false; // SmartRender frustum pass reveals only tiles inside camera view!

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.setIndex(sharedTerrainIndices);

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // Only build coastal/river/ocean water geometry for tiles that actually contain water!
    let waterGeo = null;
    let waterMesh = null;
    if (minH < SEA_LEVEL + 1.0) {
      const wRow = WATER_SEGS + 1;
      const wCount = wRow * wRow;
      const wStep = TILE_SIZE / WATER_SEGS;
      const wPos = new Float32Array(wCount * 3);
      const wNorm = new Float32Array(wCount * 3);
      const wUv = new Float32Array(wCount * 2);
      const wCol = new Float32Array(wCount * 3);

      for (let iz = 0; iz <= WATER_SEGS; iz++) {
        const wz = z0 + iz * wStep;
        const v = iz / WATER_SEGS;
        for (let ix = 0; ix <= WATER_SEGS; ix++) {
          const wx = x0 + ix * wStep;
          const u = ix / WATER_SEGS;
          const i = iz * wRow + ix;
          const th = getTerrainHeight(wx, wz);

          const depthT = smoothstep(-13.5, -1.0, th);
          let wr = THREE.MathUtils.lerp(0.03, 0.14, depthT);
          let wg = THREE.MathUtils.lerp(0.24, 0.68, depthT);
          let wb = THREE.MathUtils.lerp(0.44, 0.78, depthT);

          const riverD = distToPolyline(wx, wz, CENTRAL_RIVER_PTS);
          if (riverD < 250 && Math.abs(wx) < 4200) {
            const rt = 1 - smoothstep(140, 250, riverD);
            wr = THREE.MathUtils.lerp(wr, 0.09, rt * 0.45);
            wg = THREE.MathUtils.lerp(wg, 0.49, rt * 0.45);
            wb = THREE.MathUtils.lerp(wb, 0.62, rt * 0.45);
          }

          if (th > -1.35 && th < 0.75) {
            const foamPeak = 1 - Math.abs((th + 0.25) / 1.05);
            const foam = Math.max(0, Math.min(1, foamPeak));
            const f = foam * foam * 0.88;
            wr = THREE.MathUtils.lerp(wr, 0.94, f);
            wg = THREE.MathUtils.lerp(wg, 0.98, f);
            wb = THREE.MathUtils.lerp(wb, 1.0, f);
          }

          wPos[i * 3] = wx;
          wPos[i * 3 + 1] = 0;
          wPos[i * 3 + 2] = wz;
          wNorm[i * 3] = 0;
          wNorm[i * 3 + 1] = 1;
          wNorm[i * 3 + 2] = 0;
          wUv[i * 2] = u;
          wUv[i * 2 + 1] = v;
          wCol[i * 3] = wr;
          wCol[i * 3 + 1] = wg;
          wCol[i * 3 + 2] = wb;
        }
      }

      waterGeo = new THREE.BufferGeometry();
      waterGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
      waterGeo.setAttribute('normal', new THREE.BufferAttribute(wNorm, 3));
      waterGeo.setAttribute('uv', new THREE.BufferAttribute(wUv, 2));
      waterGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
      waterGeo.setIndex(sharedWaterIndices);

      waterMesh = new THREE.Mesh(waterGeo, oceanMat);
      waterMesh.position.y = currentWaterY;
      waterMesh.receiveShadow = true;
      group.add(waterMesh);
    }

    const box = new THREE.Box3(
      new THREE.Vector3(x0, Math.min(minH, SEA_LEVEL) - 4, z0),
      new THREE.Vector3(x0 + TILE_SIZE, Math.max(maxH, SEA_LEVEL) + 4, z0 + TILE_SIZE)
    );
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);

    terrainRoot.add(group);
    const tile = {
      key,
      tx,
      tz,
      cx: x0 + TILE_SIZE * 0.5,
      cz: z0 + TILE_SIZE * 0.5,
      group,
      terrainGeo,
      waterGeo,
      waterMesh,
      box,
      sphere,
      lastUsedTime: performance.now() * 0.001
    };
    tiles.set(key, tile);
    return tile;
  }

  function disposeTile(key) {
    const tile = tiles.get(key);
    if (!tile) return;
    terrainRoot.remove(tile.group);
    // Detach shared index buffers before disposing so WebGL never frees the shared index VBO!
    if (tile.terrainGeo) {
      tile.terrainGeo.setIndex(null);
      tile.terrainGeo.dispose();
    }
    if (tile.waterGeo) {
      tile.waterGeo.setIndex(null);
      tile.waterGeo.dispose();
    }
    tiles.delete(key);
  }

  function prewarmAround(wx, wz, radiusTiles = 2) {
    const pTx = Math.floor(wx / TILE_SIZE);
    const pTz = Math.floor(wz / TILE_SIZE);
    for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
      for (let dz = -radiusTiles; dz <= radiusTiles; dz++) {
        const tx = pTx + dx;
        const tz = pTz + dz;
        if (tx >= MIN_TILE_X && tx <= MAX_TILE_X && tz >= MIN_TILE_Z && tz <= MAX_TILE_Z) {
          buildTerrainTile(tx, tz);
        }
      }
    }
  }

  return {
    terrainRoot,
    tiles,
    tileSize: TILE_SIZE,
    minTile: MIN_TILE,
    maxTile: MAX_TILE,
    minTileX: MIN_TILE_X,
    maxTileX: MAX_TILE_X,
    minTileZ: MIN_TILE_Z,
    maxTileZ: MAX_TILE_Z,
    oceanTex,
    ensureTile: buildTerrainTile,
    hasTile: (tx, tz) => tiles.has(`${tx},${tz}`),
    disposeTile,
    prewarmAround,
    updateOcean(dt, playerPos = null) {
      waveClock += dt;
      oceanTex.offset.x = (oceanTex.offset.x + dt * 0.015) % 1;
      oceanTex.offset.y = (oceanTex.offset.y + dt * 0.010) % 1;
      currentWaterY = SEA_LEVEL + Math.sin(waveClock * 1.15) * 0.07;
      // Follow player across all 51 km snapped to 480m grid so deep ocean horizon NEVER ends or swims!
      if (playerPos) {
        deepOceanMesh.position.x = Math.round(playerPos.x / 480) * 480;
        deepOceanMesh.position.z = Math.round(playerPos.z / 480) * 480;
      }
      for (const tile of tiles.values()) {
        if (tile.waterMesh && tile.group.visible) {
          tile.waterMesh.position.y = currentWaterY;
        }
      }
    }
  };
}
