import { CHUNK_SIZE, getDistrictAt } from './cityData.js';
import { getLandMask, getTerrainHeight, getTerrainSlope } from './islandTerrain.js';
import { SAFEHOUSE_POS } from './safehouse.js';
import { PETROL_PUMP_LOCATIONS } from './petrolPump.js';

/**
 * BHAARAT STREETS — DETERMINISTIC ROAD-FIRST URBAN DEVELOPMENT SYSTEM
 *
 * Replaces random building scattering on open green grass with true urban planning:
 *   1. Road-First Hierarchy: Arterial avenues -> Sector collectors -> Local colony streets
 *   2. City Block Generation: Enclosed blocks carved strictly between streets
 *   3. Plot Subdivision: Road-frontage plots with setbacks, compound walls, gates, driveways & sidewalks
 *   4. District Zoning & Natural Density Gradients: Core -> Mid -> Outskirts
 *   5. Civic & Commercial Fabric: Neighbourhood Parks, Schools, Sector Markets, Parking Bays & Bus Stops
 *
 * Pilot District Active: RESIDENCY (Island 1) — built cleanly around existing highways,
 * Residency Colony Street, and the player's 2BHK Safehouse + Attached Garage.
 */

// Reusable District Zoning Rules (ready for phased rollout across all 19 districts after pilot verification!)
export const URBAN_ZONING_RULES = {
  residency: {
    id: 'residency',
    blockSizeX: 112,
    blockSizeZ: 104,
    localStreetWidth: 8.6,
    sidewalkWidth: 2.6,
    plotSetback: 4.0,
    coreCenter: { x: 3480, z: -2680 },
    coreRadius: 1550,
    minFloors: 1,
    maxFloors: 4,
    parkRatio: 0.12,
    marketRatio: 0.11,
    schoolCount: 2
  },
  i2_megacity: {
    id: 'i2_megacity',
    blockSizeX: 120, blockSizeZ: 120, localStreetWidth: 11.5, sidewalkWidth: 3.6,
    plotSetback: 5.5, coreCenter: { x: 18400, z: -600 }, coreRadius: 3400,
    minFloors: 10, maxFloors: 28, parkRatio: 0.08, marketRatio: 0.25, schoolCount: 0
  },
  i2_residential: {
    id: 'i2_residential',
    blockSizeX: 108, blockSizeZ: 98, localStreetWidth: 8.5, sidewalkWidth: 2.5,
    plotSetback: 3.8, coreCenter: { x: 24400, z: -600 }, coreRadius: 3200,
    minFloors: 2, maxFloors: 5, parkRatio: 0.14, marketRatio: 0.10, schoolCount: 3
  },
  i2_business: {
    id: 'i2_business',
    blockSizeX: 118, blockSizeZ: 110, localStreetWidth: 10.5, sidewalkWidth: 3.2,
    plotSetback: 5.0, coreCenter: { x: 12200, z: -1200 }, coreRadius: 3200,
    minFloors: 6, maxFloors: 16, parkRatio: 0.10, marketRatio: 0.22, schoolCount: 0
  },
  i2_industrial: {
    id: 'i2_industrial',
    blockSizeX: 145, blockSizeZ: 130, localStreetWidth: 11.5, sidewalkWidth: 2.2,
    plotSetback: 6.5, coreCenter: { x: 24200, z: -6200 }, coreRadius: 3400,
    minFloors: 1, maxFloors: 2, parkRatio: 0.04, marketRatio: 0.05, schoolCount: 0
  },
  i2_university: {
    id: 'i2_university',
    blockSizeX: 135, blockSizeZ: 125, localStreetWidth: 9.0, sidewalkWidth: 3.2,
    plotSetback: 7.0, coreCenter: { x: 12400, z: 4800 }, coreRadius: 3200,
    minFloors: 2, maxFloors: 4, parkRatio: 0.30, marketRatio: 0.06, schoolCount: 4
  },
  i2_central_park: {
    id: 'i2_central_park',
    blockSizeX: 160, blockSizeZ: 160, localStreetWidth: 7.5, sidewalkWidth: 3.0,
    plotSetback: 10.0, coreCenter: { x: 18400, z: 6200 }, coreRadius: 3600,
    minFloors: 1, maxFloors: 1, parkRatio: 0.85, marketRatio: 0.03, schoolCount: 0
  },
  i2_trade: {
    id: 'i2_trade',
    blockSizeX: 140, blockSizeZ: 125, localStreetWidth: 11.5, sidewalkWidth: 2.4,
    plotSetback: 6.0, coreCenter: { x: 24400, z: 5800 }, coreRadius: 3600,
    minFloors: 1, maxFloors: 3, parkRatio: 0.04, marketRatio: 0.18, schoolCount: 0
  }
};

function hashInt(a, b, c = 17) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// =============================================================================
// RESIDENCY PILOT DISTRICT — ROAD-FIRST SECTOR GRID & LOCAL ACCESS STREETS
//
// Aligns seamlessly to existing Residency major streets in roadNetwork.js:
//   Existing N-S avenues: x = 2640, 2980, (3340 spine), 3760, 4120, 4440
//   Existing E-W avenues: z = -4180, -3860, -3560, (-3240 crescent), -2880, -2520 (Colony St), -1780, -1460
//
// Subdivides every giant 350m × 350m meadow into realistic ~112m × 106m planned Indian urban blocks
// bounded on all 4 sides by connected local neighbourhood streets!
// =============================================================================
const RESIDENCY_GRID_XS = [
  2410, 2525, 2640,
  2754, 2867, 2980,
  3100, 3220, 3340,
  3480, 3620, 3760,
  3880, 4000, 4120,
  4228, 4334, 4440,
  4560, 4680
];

const RESIDENCY_GRID_ZS = [
  -4360, -4270, -4180,
  -4073, -3966, -3860,
  -3760, -3660, -3560,
  -3455, -3350, -3245,
  -3123, -3002, -2880,
  -2760, -2640, -2520,
  -2396, -2273, -2150,
  -2026, -1903, -1780,
  -1673, -1566, -1460,
  -1350
];

// Existing major Residency grid coordinates that already have roads in roadNetwork.js (avoid duplicating them!)
const EXISTING_X_LINES = new Set([2640, 2980, 3760, 4120, 4440]);
const EXISTING_Z_LINES = new Set([-4180, -3860, -3560, -2880, -2520, -1780, -1460]);

// Protected Safehouse & Residency Colony Street zone (NEVER touch or overwrite!)
function inResidencyProtectedZone(x, z, pad = 16) {
  // Residency Colony Street & Row Houses + Player 2BHK Safehouse + Garage
  if (x > 3275 - pad && x < 3755 + pad && z > -2585 - pad && z < -2455 + pad) return true;
  if (Math.hypot(x - SAFEHOUSE_POS.x, z - SAFEHOUSE_POS.z) < 42 + pad) return true;
  // Teleport points & Petrol pumps
  if (Math.hypot(x - 3250, z - (-2350)) < 36 + pad) return true;
  for (let i = 0; i < PETROL_PUMP_LOCATIONS.length; i++) {
    const p = PETROL_PUMP_LOCATIONS[i];
    if (Math.hypot(x - p.x, z - p.z) < 34 + pad) return true;
  }
  return false;
}

function isValidUrbanLand(x, z, minMask = 58, maxSlope = 0.25) {
  if (getDistrictAt(x, z).id !== 'residency') return false;
  if (getLandMask(x, z) < minMask) return false;
  const h = getTerrainHeight(x, z);
  if (h < 2.4 || h > 36) return false;
  if (getTerrainSlope(x, z, 12) > maxSlope) return false;
  return true;
}

function getResidencyDensity(x, z) {
  const rule = URBAN_ZONING_RULES.residency;
  const dist = Math.hypot(x - rule.coreCenter.x, z - rule.coreCenter.z);
  const radial = Math.max(0, Math.min(1, 1 - dist / rule.coreRadius));
  // Boost slightly near the main Spine (x=3340) and Colony Ave (z=-2520) for authentic Indian commercial/residential corridors!
  const corridorBoost =
    Math.max(0, 1 - Math.abs(x - 3340) / 420) * 0.18 +
    Math.max(0, 1 - Math.abs(z + 2520) / 360) * 0.16;
  return Math.max(0.18, Math.min(1.0, radial * 0.86 + corridorBoost + 0.12));
}

/**
 * Generates the connected local neighbourhood streets for RESIDENCY so every urban block
 * is framed by real drivable streets with sidewalks, curbs, crosswalks & streetlamps!
 */
export function buildResidencyUrbanStreets() {
  const streets = [];
  let seq = 0;

  // 1. Local East–West Neighbourhood Streets connecting N-S sector avenues cleanly!
  for (let zi = 0; zi < RESIDENCY_GRID_ZS.length; zi++) {
    const z = RESIDENCY_GRID_ZS[zi];
    if (EXISTING_Z_LINES.has(z)) continue;
    let run = [];

    const flushRun = () => {
      if (run.length >= 2) {
        seq++;
        const isCollector = zi % 3 === 0;
        streets.push({
          name: `Residency Sector Lane E-${seq}`,
          width: isCollector ? 9.2 : 8.2,
          closed: false,
          traffic: isCollector,
          lamps: true,
          isInternal: true,
          isUrbanLocal: true,
          districtId: 'residency',
          points: run
        });
      }
      run = [];
    };

    for (let xi = 0; xi < RESIDENCY_GRID_XS.length; xi++) {
      const x = RESIDENCY_GRID_XS[xi];
      const valid = isValidUrbanLand(x, z, 52, 0.27) && !inResidencyProtectedZone(x, z, 12);
      if (valid) {
        // Also verify midpoint from previous node stays on valid land & outside protected zone
        if (run.length > 0) {
          const prevX = run[run.length - 1][0];
          const midX = (prevX + x) * 0.5;
          if (!isValidUrbanLand(midX, z, 48, 0.28) || inResidencyProtectedZone(midX, z, 10)) {
            flushRun();
          }
        }
        run.push([x, z]);
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  // 2. Local North–South Residential Access Streets connecting E-W sector lanes!
  for (let xi = 0; xi < RESIDENCY_GRID_XS.length; xi++) {
    const x = RESIDENCY_GRID_XS[xi];
    if (EXISTING_X_LINES.has(x)) continue;
    let run = [];

    const flushRun = () => {
      if (run.length >= 2) {
        seq++;
        const isCollector = xi % 3 === 0;
        streets.push({
          name: `Residency Colony Cross N-${seq}`,
          width: isCollector ? 9.2 : 8.2,
          closed: false,
          traffic: isCollector,
          lamps: true,
          isInternal: true,
          isUrbanLocal: true,
          districtId: 'residency',
          points: run
        });
      }
      run = [];
    };

    for (let zi = 0; zi < RESIDENCY_GRID_ZS.length; zi++) {
      const z = RESIDENCY_GRID_ZS[zi];
      const valid = isValidUrbanLand(x, z, 52, 0.27) && !inResidencyProtectedZone(x, z, 12);
      if (valid) {
        if (run.length > 0) {
          const prevZ = run[run.length - 1][1];
          const midZ = (prevZ + z) * 0.5;
          if (!isValidUrbanLand(x, midZ, 48, 0.28) || inResidencyProtectedZone(x, midZ, 10)) {
            flushRun();
          }
        }
        run.push([x, z]);
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  return streets;
}

/**
 * Generates clean 4-way crosswalk intersections for the planned Residency local street grid
 * (skipping existing major intersections, roundabouts & protected Safehouse/Colony Street).
 */
export function buildResidencyIntersections() {
  const list = [];
  const skipPts = [
    [2640, -3560], [3760, -3560], [2980, -3560], [3760, -2880]
  ];
  for (let xi = 0; xi < RESIDENCY_GRID_XS.length; xi++) {
    const x = RESIDENCY_GRID_XS[xi];
    for (let zi = 0; zi < RESIDENCY_GRID_ZS.length; zi++) {
      const z = RESIDENCY_GRID_ZS[zi];
      if (!isValidUrbanLand(x, z, 56, 0.25)) continue;
      if (inResidencyProtectedZone(x, z, 14)) continue;
      // Avoid duplicating existing major junctions/roundabouts
      if (skipPts.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 28)) continue;
      const onMajor = EXISTING_X_LINES.has(x) || EXISTING_Z_LINES.has(z);
      list.push({
        x,
        z,
        r: onMajor ? 8.6 : 7.2,
        isUrbanLocal: true
      });
    }
  }
  return list;
}

// Memoized Residency Urban Plan (single source of truth for worldRegistry, worldBuilder & worldAtlas3D!)
let cachedResidencyPlan = null;

/**
 * Generates the complete deterministic Road-First Urban Block & Plot Plan for RESIDENCY.
 * Must be called AFTER roadNetwork has initialized `isNearRoad(x, z)` so every single plot
 * guarantees zero road overlap and exact road-frontage alignment!
 */
export function buildResidencyUrbanPlan(isNearRoadFn) {
  if (cachedResidencyPlan) return cachedResidencyPlan;

  const blocks = [];
  const buildings = [];
  const blockGroundsByChunk = new Map();
  const buildingsByChunk = new Map();
  const footprintsByChunk = new Map();
  const streetPropsByChunk = new Map();

  const pushToChunkMap = (map, key, item) => {
    let arr = map.get(key);
    if (!arr) {
      arr = [];
      map.set(key, arr);
    }
    arr.push(item);
  };

  let blockSeq = 0;
  let bldgSeq = 0;
  let schoolsPlaced = 0;

  // Deterministic School target coordinates inside mid-core Residency
  const schoolCenters = [
    { x: 3160, z: -2940 },
    { x: 3940, z: -2210 }
  ];

  // Iterate over EVERY enclosed city block formed by the Residency road grid!
  for (let xi = 0; xi < RESIDENCY_GRID_XS.length - 1; xi++) {
    const x0 = RESIDENCY_GRID_XS[xi];
    const x1 = RESIDENCY_GRID_XS[xi + 1];
    const bw = x1 - x0;

    for (let zi = 0; zi < RESIDENCY_GRID_ZS.length - 1; zi++) {
      const z0 = RESIDENCY_GRID_ZS[zi];
      const z1 = RESIDENCY_GRID_ZS[zi + 1];
      const bd = z1 - z0;

      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;

      // Skip blocks outside Residency, in water/coast, on steep slopes, or overlapping Safehouse/Colony Street!
      if (!isValidUrbanLand(cx, cz, 62, 0.23)) continue;
      if (inResidencyProtectedZone(cx, cz, Math.max(bw, bd) * 0.48)) continue;

      // Verify all 4 inner corners sit on dry developable land
      const halfRoad = 5.4;
      const ix0 = x0 + halfRoad;
      const ix1 = x1 - halfRoad;
      const iz0 = z0 + halfRoad;
      const iz1 = z1 - halfRoad;
      const innerW = ix1 - ix0;
      const innerD = iz1 - iz0;
      if (innerW < 58 || innerD < 56) continue;

      if (
        getLandMask(ix0 + 8, iz0 + 8) < 42 ||
        getLandMask(ix1 - 8, iz0 + 8) < 42 ||
        getLandMask(ix0 + 8, iz1 - 8) < 42 ||
        getLandMask(ix1 - 8, iz1 - 8) < 42
      ) {
        continue;
      }

      blockSeq++;
      const density = getResidencyDensity(cx, cz);
      const rRoll = hashInt(xi, zi, 101);
      const rStyle = hashInt(xi, zi, 307);

      // Determine Urban Land Use for this Block!
      let blockType = 'residential';
      const nearSchool = schoolCenters.some((sc) => Math.hypot(cx - sc.x, cz - sc.z) < 95);
      if (nearSchool && schoolsPlaced < 2 && innerW >= 80 && innerD >= 78) {
        blockType = 'school';
        schoolsPlaced++;
      } else if (rRoll < 0.13) {
        blockType = 'park';
      } else if (
        (EXISTING_X_LINES.has(x0) || EXISTING_X_LINES.has(x1) || EXISTING_Z_LINES.has(z0) || EXISTING_Z_LINES.has(z1)) &&
        density > 0.48 &&
        rRoll >= 0.13 &&
        rRoll < 0.26
      ) {
        blockType = 'market';
      }

      const blockY = getTerrainHeight(cx, cz);
      const chunkKey = `${Math.floor(cx / CHUNK_SIZE)},${Math.floor(cz / CHUNK_SIZE)}`;

      const blockRec = {
        id: `blk_res_${String(blockSeq).padStart(4, '0')}`,
        districtId: 'residency',
        blockType,
        density,
        x: cx,
        y: blockY,
        z: cz,
        x0: ix0,
        x1: ix1,
        z0: iz0,
        z1: iz1,
        width: innerW,
        depth: innerD,
        chunkKey,
        seed: Math.floor(rStyle * 10000)
      };
      blocks.push(blockRec);

      // Register block ground / sidewalk apron into its owning chunk (and any overlapped neighbor chunk!)
      const cIx0 = Math.floor(ix0 / CHUNK_SIZE);
      const cIx1 = Math.floor(ix1 / CHUNK_SIZE);
      const cIz0 = Math.floor(iz0 / CHUNK_SIZE);
      const cIz1 = Math.floor(iz1 / CHUNK_SIZE);
      // Only attach the visual block mesh to its center chunk so it's NEVER duplicated!
      pushToChunkMap(blockGroundsByChunk, chunkKey, blockRec);

      const blockPlots = [];
      const overlapsPlot = (px, pz, r) => {
        for (let i = 0; i < blockPlots.length; i++) {
          const p = blockPlots[i];
          if (Math.hypot(px - p.x, pz - p.z) < r + p.r) return true;
        }
        return false;
      };

      const addPlotBuilding = (spec) => {
        const bx = spec.x;
        const bz = spec.z;
        const bKey = `${Math.floor(bx / CHUNK_SIZE)},${Math.floor(bz / CHUNK_SIZE)}`;
        bldgSeq++;
        const rec = {
          id: `bldg_res_plan_${String(bldgSeq).padStart(5, '0')}`,
          name: spec.name || `Residency ${spec.subType}`,
          category: 'building',
          subType: spec.subType,
          districtId: 'residency',
          blockId: blockRec.id,
          x: bx,
          y: getTerrainHeight(bx, bz),
          z: bz,
          rotY: spec.rotY,
          width: spec.width,
          depth: spec.depth,
          height: spec.height,
          chunkKey: bKey,
          assetRef: spec.assetRef,
          interactive: !!spec.interactive,
          params: spec.params || {},
          mapped2D: true,
          rendered3D: false
        };
        buildings.push(rec);
        pushToChunkMap(buildingsByChunk, bKey, rec);
        const fpR = Math.max(spec.width, spec.depth) * 0.55;
        blockPlots.push({ x: bx, z: bz, r: fpR });
        pushToChunkMap(footprintsByChunk, bKey, { x: bx, z: bz, r: fpR });
        return rec;
      };

      // Reserve whole Park / School block footprint so stray random props never spawn inside them!
      if (blockType === 'park') {
        addPlotBuilding({
          subType: 'urban_park',
          assetRef: 'createNeighbourhoodPark',
          name: `Residency Sector Park #${blockSeq}`,
          x: cx,
          z: cz,
          rotY: 0,
          width: innerW - 4,
          depth: innerD - 4,
          height: 5.5,
          params: { seed: blockRec.seed, innerW: innerW - 4, innerD: innerD - 4 }
        });
        // Park covers full block footprint across any overlapping chunks
        for (let cix = cIx0; cix <= cIx1; cix++) {
          for (let ciz = cIz0; ciz <= cIz1; ciz++) {
            pushToChunkMap(footprintsByChunk, `${cix},${ciz}`, { x: cx, z: cz, r: Math.hypot(innerW, innerD) * 0.48 });
          }
        }
        continue;
      }

      if (blockType === 'school') {
        addPlotBuilding({
          subType: 'urban_school',
          assetRef: 'createNeighbourhoodSchool',
          name: `Bhaarat Public School (Sector ${blockSeq})`,
          x: cx,
          z: cz,
          rotY: 0,
          width: innerW - 4,
          depth: innerD - 4,
          height: 9.5,
          params: { seed: blockRec.seed, innerW: innerW - 4, innerD: innerD - 4 }
        });
        for (let cix = cIx0; cix <= cIx1; cix++) {
          for (let ciz = cIz0; ciz <= cIz1; ciz++) {
            pushToChunkMap(footprintsByChunk, `${cix},${ciz}`, { x: cx, z: cz, r: Math.hypot(innerW, innerD) * 0.48 });
          }
        }
        continue;
      }

      // ---------------------------------------------------------------------
      // PERIMETER ROAD-FRONTAGE PLOT SUBDIVISION (Residential & Local Market!)
      // Every building aligns flush to its fronting street (North, South, East, West)
      // with setback sidewalk, compound wall, driveway & realistic urban density gradient!
      // ---------------------------------------------------------------------
      const isMarket = blockType === 'market';
      const sidewalkPad = 4.2; // Sidewalk + curb + front boundary setback
      const plotDepth = isMarket ? 15.0 : (density > 0.62 ? 14.5 : 13.5);
      const plotPitch = isMarket ? 21.5 : (density > 0.68 ? 20.5 : (density > 0.42 ? 23.5 : 27.5));

      const tryPlaceFrontagePlot = (px, pz, rotY, slotIdx, isCorner = false) => {
        if (inResidencyProtectedZone(px, pz, 10)) return;
        if (isNearRoadFn && isNearRoadFn(px, pz)) return;
        if (getLandMask(px, pz) < 38) return;
        if (getTerrainSlope(px, pz, 10) > 0.25) return;

        // Natural outskirts density taper: low-density fringes leave selective garden plots open
        const pRand = hashInt(Math.round(px), Math.round(pz), slotIdx + 19);
        if (!isMarket && density < 0.36 && pRand > 0.68) return;

        const w = isMarket
          ? (17.5 + (slotIdx % 2) * 2.0)
          : (density > 0.65 ? (15.5 + (slotIdx % 3) * 1.4) : (13.2 + (slotIdx % 3) * 1.5));
        const d = isMarket ? 12.6 : (11.2 + (slotIdx % 2) * 1.4);

        const clearR = Math.max(w, d) * 0.56;
        if (overlapsPlot(px, pz, clearR)) return;

        // Height gradient: Core = 3–4 floors, Mid = 2–3 floors, Outskirts = 1–2 floors!
        let floors;
        if (isMarket) {
          floors = 2 + (slotIdx % 2);
        } else if (density > 0.72) {
          floors = 3 + (slotIdx % 2); // Dense planned Indian apartments!
        } else if (density > 0.44) {
          floors = 2 + (slotIdx % 2); // Organised 2-3 story colony flats & kothis!
        } else {
          floors = 1 + (slotIdx % 2); // Quiet 1-2 story suburban villas!
        }

        const withShops = isMarket || (isCorner && density > 0.55 && pRand < 0.65);
        addPlotBuilding({
          subType: isMarket ? 'retail_building' : 'residency_building',
          assetRef: 'createIndianBuilding',
          name: isMarket ? `Residency Sector Market #${slotIdx}` : `Residency Plot #${slotIdx}`,
          x: px,
          z: pz,
          rotY,
          width: w,
          depth: d,
          height: floors * 3.5 + 1.5,
          interactive: withShops,
          params: {
            floors,
            withShops,
            withCompoundWall: !withShops,
            shopStartIndex: (blockSeq * 7 + slotIdx * 3) % 24,
            paletteIndex: (blockSeq + slotIdx * 3) % 8,
            seed: blockRec.seed + slotIdx * 29,
            row: 0,
            col: slotIdx,
            isPlannedPlot: true,
            isRetail: isMarket
          }
        });
      };

      // North frontage (faces North street z = z0 -> rotY = Math.PI so front door points -Z!)
      const northZ = iz0 + sidewalkPad + plotDepth * 0.5;
      const southZ = iz1 - sidewalkPad - plotDepth * 0.5;
      const westX = ix0 + sidewalkPad + plotDepth * 0.5;
      const eastX = ix1 - sidewalkPad - plotDepth * 0.5;

      const usableSpanX = Math.max(0, (ix1 - ix0) - (sidewalkPad * 2 + 6));
      const countX = Math.max(2, Math.floor(usableSpanX / plotPitch));
      const stepX = usableSpanX / countX;
      for (let i = 0; i < countX; i++) {
        const px = ix0 + sidewalkPad + 3 + stepX * (i + 0.5);
        const isCorner = i === 0 || i === countX - 1;
        tryPlaceFrontagePlot(px, northZ, Math.PI, i + 1, isCorner);
        tryPlaceFrontagePlot(px, southZ, 0, i + 21, isCorner);
      }

      // East & West frontages (between North & South corner plots — faces East +X or West -X!)
      const sideStartZ = northZ + plotDepth * 0.65 + 4;
      const sideEndZ = southZ - plotDepth * 0.65 - 4;
      const usableSpanZ = sideEndZ - sideStartZ;
      if (usableSpanZ >= 18) {
        const countZ = Math.max(1, Math.floor(usableSpanZ / plotPitch));
        const stepZ = usableSpanZ / countZ;
        for (let j = 0; j < countZ; j++) {
          const pz = sideStartZ + stepZ * (j + 0.5);
          tryPlaceFrontagePlot(westX, pz, -Math.PI / 2, j + 41, false);
          tryPlaceFrontagePlot(eastX, pz, Math.PI / 2, j + 61, false);
        }
      }

      // Organised Roadside Streetscape Props per Block (Avenue Shade Trees, Parking Bays, Bus Stop, Street Signs!)
      const props = [];
      // 1. Tidy avenue shade trees planted right along the block sidewalk edges (clear of corner crosswalks!)
      for (let tx = ix0 + 14; tx <= ix1 - 14; tx += 24) {
        props.push({ kind: 'avenue_tree', x: tx, z: iz0 + 2.2, rotY: 0 });
        props.push({ kind: 'avenue_tree', x: tx, z: iz1 - 2.2, rotY: 0 });
      }
      for (let tz = iz0 + 18; tz <= iz1 - 18; tz += 24) {
        props.push({ kind: 'avenue_tree', x: ix0 + 2.2, z: tz, rotY: 0 });
        props.push({ kind: 'avenue_tree', x: ix1 - 2.2, z: tz, rotY: 0 });
      }
      // 2. Corner Road Sign + Roadside Stormwater Drainage Grates + Parking Bay + Bus Stop!
      props.push({ kind: 'road_sign', x: ix0 + 3.0, z: iz1 - 3.0, rotY: 0 });
      props.push({ kind: 'drain_grate', x: ix0 + 12.0, z: iz1 - 0.5, rotY: 0 });
      props.push({ kind: 'drain_grate', x: ix1 - 12.0, z: iz0 + 0.5, rotY: Math.PI });
      if (isMarket || density > 0.58) {
        props.push({ kind: 'parking_bay', x: cx, z: iz1 - 2.6, rotY: 0 });
        if (blockSeq % 3 === 0) {
          props.push({ kind: 'bus_stop', x: cx - 18, z: iz1 - 2.8, rotY: 0 });
        }
      }
      // 3. Landscaped block center courtyard trees (gives warm green canopy between rear yards!)
      if (innerW > 68 && innerD > 66) {
        props.push({ kind: 'courtyard_tree', x: cx - 12, z: cz, rotY: 0 });
        props.push({ kind: 'courtyard_tree', x: cx + 12, z: cz, rotY: 1.4 });
      }

      for (let p = 0; p < props.length; p++) {
        const pr = props[p];
        if (getLandMask(pr.x, pr.z) < 35 || inResidencyProtectedZone(pr.x, pr.z, 8)) continue;
        const pk = `${Math.floor(pr.x / CHUNK_SIZE)},${Math.floor(pr.z / CHUNK_SIZE)}`;
        pushToChunkMap(streetPropsByChunk, pk, pr);
      }
    }
  }

  cachedResidencyPlan = {
    districtId: 'residency',
    blocks,
    buildings,
    getChunkBlocks: (key) => blockGroundsByChunk.get(key) || [],
    getChunkBuildings: (key) => buildingsByChunk.get(key) || [],
    getChunkFootprints: (key) => footprintsByChunk.get(key) || [],
    getChunkStreetProps: (key) => streetPropsByChunk.get(key) || [],
    getSummary() {
      const counts = { residential: 0, park: 0, school: 0, market: 0 };
      blocks.forEach((b) => { counts[b.blockType] = (counts[b.blockType] || 0) + 1; });
      return {
        district: 'RESIDENCY',
        totalBlocks: blocks.length,
        blockBreakdown: counts,
        totalPlannedBuildings: buildings.length
      };
    }
  };
  return cachedResidencyPlan;
}
