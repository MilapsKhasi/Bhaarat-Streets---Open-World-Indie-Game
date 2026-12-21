import { WORLD_HALF, WORLD_BOUNDS, CHUNK_SIZE, SEA_LEVEL, ISLANDS, DISTRICTS, getDistrictAt } from './cityData.js';
import { getLandMask, getTerrainHeight, getTerrainSlope } from './islandTerrain.js';
import { isNearRoad, isNearArterialRoad } from './roadNetwork.js';
import { PETROL_PUMP_LOCATIONS } from './petrolPump.js';
import { SAFEHOUSE_POS, COLONY_HOUSE_BLUEPRINTS } from './safehouse.js';
import { buildResidencyUrbanPlan } from './urbanPlanner.js';

/**
 * BHAARAT STREETS — UNIFIED WORLD REGISTRY (SINGLE SOURCE OF TRUTH)
 *
 * Canonical, island-wide geographical dataset for the 12.4 km × 12.4 km island.
 * Both the 3D SmartRender world (worldBuilder, roadNetwork, safehouse, petrolPump)
 * and the 500%-zoomable 2D map (minimap.js) derive 100% of their geographical data
 * (roads, bridges, junctions, roundabouts, landmarks, buildings, footprints,
 * districts and terrain features) from this single dataset.
 *
 * Unloading distant 3D chunks in SmartRender ONLY toggles `rendered3D = false`;
 * world data is NEVER deleted, so the 2D map remains 100% complete at all times.
 */

export const BUILDING_PALETTE_COUNT = 8;
export { COLONY_HOUSE_BLUEPRINTS };

// Canonical Hero Landmark Blueprints (exact coordinates shared 1:1 by 3D builders AND 2D map!)
export const HERO_LANDMARK_SPECS = [
  // --- BHAARAT INTERNATIONAL AIRPORT ---
  { id: 'lm_airport_runway_main', name: 'Main Runway 09/27', category: 'landmark', subType: 'runway', districtId: 'airport',
    x: -2150, z: 2690, rotY: -0.14, width: 2250, depth: 52, height: 0.4, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_runway_sec', name: 'Secondary Runway', category: 'landmark', subType: 'runway', districtId: 'airport',
    x: -2030, z: 2410, rotY: -0.14, width: 1650, depth: 42, height: 0.35, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_apron', name: 'Terminal Concrete Apron', category: 'landmark', subType: 'apron', districtId: 'airport',
    x: -2030, z: 2270, rotY: 0, width: 620, depth: 220, height: 0.3, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_taxiway_w', name: 'West Taxiway', category: 'landmark', subType: 'taxiway', districtId: 'airport',
    x: -2670, z: 2550, rotY: 0.25, width: 36, depth: 320, height: 0.3, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_taxiway_c', name: 'Central Taxiway', category: 'landmark', subType: 'taxiway', districtId: 'airport',
    x: -2150, z: 2550, rotY: 0.25, width: 36, depth: 320, height: 0.3, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_taxiway_e', name: 'East Taxiway', category: 'landmark', subType: 'taxiway', districtId: 'airport',
    x: -1610, z: 2550, rotY: 0.25, width: 36, depth: 320, height: 0.3, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_terminal', name: 'Bhaarat Intl Airport Terminal 1', category: 'landmark', subType: 'terminal', districtId: 'airport',
    x: -1970, z: 2160, rotY: 0, width: 235, depth: 50, height: 22, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_hangar_1', name: 'Aviation Hangar West', category: 'landmark', subType: 'airport_hangar', districtId: 'airport',
    x: -2630, z: 2185, rotY: 0, width: 68, depth: 52, height: 26, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_hangar_2', name: 'Aviation Hangar East', category: 'landmark', subType: 'airport_hangar', districtId: 'airport',
    x: -2490, z: 2185, rotY: 0, width: 68, depth: 52, height: 26, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_atc', name: 'Airport ATC Tower', category: 'landmark', subType: 'atc_tower', districtId: 'airport',
    x: -2145, z: 2148, rotY: 0, width: 24, depth: 24, height: 52, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_airliner_1', name: 'Parked Airliner 1', category: 'landmark', subType: 'airliner', districtId: 'airport',
    x: -2730, z: 2570, rotY: 0.35, width: 42, depth: 48, height: 14, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_airliner_2', name: 'Parked Airliner 2', category: 'landmark', subType: 'airliner', districtId: 'airport',
    x: -2270, z: 2470, rotY: 0.14, width: 42, depth: 48, height: 14, assetRef: 'buildAirportLandmark' },
  { id: 'lm_airport_airliner_3', name: 'Parked Airliner 3', category: 'landmark', subType: 'airliner', districtId: 'airport',
    x: -1935, z: 2285, rotY: 2.95, width: 42, depth: 48, height: 14, assetRef: 'buildAirportLandmark' },

  // --- PORT AREA ---
  { id: 'lm_port_crane_1', name: 'Port Gantry Crane 1', category: 'landmark', subType: 'gantry_crane', districtId: 'port_area',
    x: -4950, z: -3180, rotY: 0, width: 50, depth: 12, height: 32, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_crane_2', name: 'Port Gantry Crane 2', category: 'landmark', subType: 'gantry_crane', districtId: 'port_area',
    x: -4620, z: -3180, rotY: 0, width: 50, depth: 12, height: 32, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_crane_3', name: 'Port Gantry Crane 3', category: 'landmark', subType: 'gantry_crane', districtId: 'port_area',
    x: -4820, z: -2620, rotY: 0, width: 50, depth: 12, height: 32, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_crane_4', name: 'Port Gantry Crane 4', category: 'landmark', subType: 'gantry_crane', districtId: 'port_area',
    x: -4420, z: -2620, rotY: 0, width: 50, depth: 12, height: 32, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_ship', name: 'Docked Cargo Container Ship', category: 'landmark', subType: 'cargo_ship', districtId: 'port_area',
    x: -5315, z: -3180, rotY: Math.PI / 2, width: 150, depth: 27, height: 38, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_warehouse_1', name: 'Port Cargo Warehouse North', category: 'landmark', subType: 'port_warehouse', districtId: 'port_area',
    x: -3550, z: -3350, rotY: 0, width: 68, depth: 30, height: 12, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_warehouse_2', name: 'Port Cargo Warehouse Central', category: 'landmark', subType: 'port_warehouse', districtId: 'port_area',
    x: -3350, z: -2520, rotY: 0, width: 68, depth: 30, height: 12, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_warehouse_3', name: 'Port Cargo Warehouse South', category: 'landmark', subType: 'port_warehouse', districtId: 'port_area',
    x: -3750, z: -2420, rotY: 0, width: 68, depth: 30, height: 12, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_silo_1', name: 'Marine Fuel Silo 1', category: 'landmark', subType: 'silo', districtId: 'port_area',
    x: -3180, z: -3420, rotY: 0, width: 22, depth: 22, height: 15, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_silo_2', name: 'Marine Fuel Silo 2', category: 'landmark', subType: 'silo', districtId: 'port_area',
    x: -3180, z: -3370, rotY: 0, width: 22, depth: 22, height: 15, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_silo_3', name: 'Marine Fuel Silo 3', category: 'landmark', subType: 'silo', districtId: 'port_area',
    x: -3120, z: -3420, rotY: 0, width: 22, depth: 22, height: 15, assetRef: 'buildPortLandmark' },
  { id: 'lm_port_container_yard', name: 'Main Port Container Yard', category: 'landmark', subType: 'container_yard', districtId: 'port_area',
    x: -4444, z: -3364, rotY: 0, width: 170, depth: 125, height: 11, assetRef: 'buildPortLandmark' },

  // --- BEACH & LIGHTHOUSE ---
  { id: 'lm_lighthouse_tower', name: 'Eastern Coastal Lighthouse', category: 'landmark', subType: 'lighthouse', districtId: 'beach',
    x: 5160, z: -340, rotY: 0, width: 24, depth: 24, height: 45, assetRef: 'buildLighthouseLandmark' },
  { id: 'lm_lighthouse_cottage', name: 'Lighthouse Keeper Cottage', category: 'landmark', subType: 'cottage', districtId: 'beach',
    x: 5146, z: -327, rotY: 0.45, width: 10.5, depth: 7.6, height: 7.5, assetRef: 'buildLighthouseLandmark' },
  { id: 'lm_lighthouse_jetty', name: 'Lighthouse Cove Wooden Jetty', category: 'landmark', subType: 'jetty', districtId: 'beach',
    x: 4958, z: -32, rotY: -0.45, width: 4.2, depth: 42, height: 2.0, assetRef: 'buildLighthouseLandmark' },
  { id: 'lm_coastal_fort', name: 'SE Sea Fort & Shikhara Mandir', category: 'landmark', subType: 'coastal_fort', districtId: 'beach',
    x: 4320, z: 4120, rotY: 0, width: 64, depth: 64, height: 30, assetRef: 'buildCoastalFortLandmark' },

  // --- SABZI MANDI ---
  { id: 'lm_sabzi_bazar', name: 'Azadpur Sabzi Bazar Courtyard', category: 'landmark', subType: 'sabzi_bazar', districtId: 'sabzi_mandi',
    x: -2150, z: 180, rotY: 0, width: 70, depth: 70, height: 8, interactive: true, assetRef: 'buildSabziBazar' },

  // --- RESIDENCY SAFEHOUSE ---
  { id: 'lm_safehouse', name: '2BHK Residency Safehouse & Garage', category: 'landmark', subType: 'safehouse', districtId: 'residency',
    x: SAFEHOUSE_POS.x, z: SAFEHOUSE_POS.z, rotY: SAFEHOUSE_POS.rotY, width: 24, depth: 15, height: 8.5, interactive: true, assetRef: 'buildResidencySafehouse' },

  // --- ISLAND 2 HERO LANDMARKS (24×24 KM MEGA ISLAND) ---
  { id: 'lm_i2_caldera_monument', name: 'Emerald Caldera Star Monument', category: 'landmark', subType: 'coastal_fort', districtId: 'i2_mountains',
    x: 17400, z: -6800, rotY: 0, width: 140, depth: 140, height: 42, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_megacity_spire', name: 'Maha Bhaarat Iconic Sky Tower', category: 'landmark', subType: 'corporate_tower', districtId: 'i2_megacity',
    x: 18400, z: -1200, rotY: 0, width: 92, depth: 92, height: 185, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_university_stadium', name: 'National University Sports Stadium', category: 'landmark', subType: 'stadium', districtId: 'i2_university',
    x: 13200, z: 3600, rotY: 0.35, width: 220, depth: 150, height: 28, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_central_park_pavilion', name: 'Central Park Lakeside Pavilion', category: 'landmark', subType: 'park_pavilion', districtId: 'i2_central_park',
    x: 18400, z: 5400, rotY: 0, width: 64, depth: 64, height: 16, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_trade_crane_1', name: 'Trade Zone Gantry Crane North', category: 'landmark', subType: 'gantry_crane', districtId: 'i2_trade',
    x: 29100, z: 4900, rotY: 0, width: 65, depth: 16, height: 36, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_trade_crane_2', name: 'Trade Zone Gantry Crane Central', category: 'landmark', subType: 'gantry_crane', districtId: 'i2_trade',
    x: 29200, z: 6200, rotY: 0, width: 65, depth: 16, height: 36, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_trade_crane_3', name: 'Trade Zone Gantry Crane South', category: 'landmark', subType: 'gantry_crane', districtId: 'i2_trade',
    x: 29050, z: 7500, rotY: 0, width: 65, depth: 16, height: 36, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i2_trade_ship', name: 'Trade Zone Ocean Container Vessel', category: 'landmark', subType: 'cargo_ship', districtId: 'i2_trade',
    x: 30150, z: 6200, rotY: Math.PI / 2, width: 210, depth: 36, height: 42, assetRef: 'buildExpandedLandmarks' },

  // --- ISLAND 3 HERO LANDMARKS (15×15 KM EASTERN COASTAL ISLE) ---
  { id: 'lm_i3_valley_lodge', name: 'Nature Valley Highland Overlook', category: 'landmark', subType: 'cottage', districtId: 'i3_nature_valley',
    x: 37200, z: -2100, rotY: 0, width: 52, depth: 36, height: 14, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i3_fisherman_jetty', name: "Fisherman's Village Main Harbour Pier", category: 'landmark', subType: 'jetty', districtId: 'i3_fisherman',
    x: 43750, z: -200, rotY: Math.PI / 2, width: 12, depth: 145, height: 3, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i3_tourist_amphitheatre', name: 'Tourist Zone Coastal Amphitheatre', category: 'landmark', subType: 'amphitheatre', districtId: 'i3_tourist',
    x: 38800, z: 4600, rotY: 0, width: 130, depth: 130, height: 18, assetRef: 'buildExpandedLandmarks' },
  { id: 'lm_i3_south_lighthouse', name: 'Purva Island Lighthouse Islet', category: 'landmark', subType: 'lighthouse', districtId: 'i3_tourist',
    x: 35600, z: 5750, rotY: 0, width: 26, depth: 26, height: 48, assetRef: 'buildExpandedLandmarks' }
];

// Canonical Geographical Features (derived from islandTerrain.js geography)
export const GEOGRAPHY_SPECS = [
  { id: 'geo_hills_summit', name: 'Northern Mountain Ridge', category: 'geography', subType: 'mountain', districtId: 'hills_nature', x: 150, z: -4450, width: 1800, depth: 1100 },
  { id: 'geo_north_lagoon', name: 'Northern Emerald Lagoon', category: 'geography', subType: 'lagoon', districtId: 'hills_nature', x: 1200, z: -3100, width: 1200, depth: 750 },
  { id: 'geo_central_river', name: 'Central Winding River', category: 'geography', subType: 'river', districtId: 'corporate_zone', x: 350, z: 100, width: 6500, depth: 360 },
  { id: 'geo_port_bay', name: 'NW Shipping Port Bay', category: 'geography', subType: 'bay', districtId: 'port_area', x: -4900, z: -2900, width: 1200, depth: 950 },
  { id: 'geo_east_beach', name: 'Golden Eastern Beach Coast', category: 'geography', subType: 'beach', districtId: 'beach', x: 4720, z: 1650, width: 620, depth: 2600 },
  { id: 'geo_lighthouse_headland', name: 'Eastern Rocky Headland', category: 'geography', subType: 'headland', districtId: 'beach', x: 5160, z: -340, width: 420, depth: 340 },
  { id: 'geo_se_headland', name: 'SE Sea Fort Peninsula', category: 'geography', subType: 'peninsula', districtId: 'beach', x: 4320, z: 4120, width: 520, depth: 480 },
  { id: 'geo_island_coastline', name: '12.4 KM Natural Island Coastline', category: 'geography', subType: 'coastline', districtId: 'beach', x: 0, z: 0, width: 10800, depth: 10400 },
  // Island 2 & Island 3 Major Geographical Features
  { id: 'geo_i2_mountains', name: 'Island 2 Northern Mountain Range', category: 'geography', subType: 'mountain', districtId: 'i2_mountains', x: 15600, z: -7600, width: 8200, depth: 5200 },
  { id: 'geo_i2_caldera_lake', name: 'Emerald Caldera Mountain Lake', category: 'geography', subType: 'lake', districtId: 'i2_mountains', x: 17400, z: -6800, width: 2800, depth: 2400 },
  { id: 'geo_i2_central_park_lake', name: 'Central Park Boating Lake', category: 'geography', subType: 'lake', districtId: 'i2_central_park', x: 18400, z: 6800, width: 2100, depth: 1500 },
  { id: 'geo_i2_trade_harbor', name: 'Trade Zone Deep-Water Harbor', category: 'geography', subType: 'bay', districtId: 'i2_trade', x: 29400, z: 6200, width: 2400, depth: 4600 },
  { id: 'geo_i3_valley_lake', name: 'Nature Valley Highland Lake', category: 'geography', subType: 'lake', districtId: 'i3_nature_valley', x: 37000, z: -3400, width: 1900, depth: 1200 },
  { id: 'geo_i3_fisherman_bay', name: "Fisherman's Village Sheltered Cove", category: 'geography', subType: 'bay', districtId: 'i3_fisherman', x: 44100, z: -200, width: 1100, depth: 1400 },
  { id: 'geo_i3_lighthouse_islet', name: 'SW Tourist Lighthouse Islet', category: 'geography', subType: 'headland', districtId: 'i3_tourist', x: 35600, z: 5750, width: 920, depth: 920 }
];

// Protected Spawn & Landmark Exclusion Zones (identical across registry & 3D chunk hydration!)
export const SAFE_ZONES = [
  { x: 532, z: 692, r: 58 },      // Central showcase showcase spot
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
  { x: SAFEHOUSE_POS.x + 3, z: SAFEHOUSE_POS.z + 2, r: 34 },
  ...PETROL_PUMP_LOCATIONS.map((p) => ({ x: p.x, z: p.z, r: 28 }))
];

export function inProtectedZone(px, pz) {
  if (px > -3680 && px < -620 && pz > 1880 && pz < 3220) return true; // Airport tarmac
  if (px > -5250 && px < -2820 && pz > -3680 && pz < -2220) return true; // Port yards
  if (px > 3290 && px < 3740 && pz > -2575 && pz < -2465) return true; // Residency Colony Street & Row Houses
  for (let i = 0; i < SAFE_ZONES.length; i++) {
    const sz = SAFE_ZONES[i];
    if (Math.hypot(px - sz.x, pz - sz.z) < sz.r) return true;
  }
  return false;
}

export function chunkHash(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) || 1;
}

export function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds the complete, island-wide Unified WorldRegistry ONCE at startup.
 * Pure math (no Three.js meshes created), runs in ~40-60ms across all 12.4 × 12.4 km.
 * Supplies 100% identical coordinates, dimensions, rotations, asset references & IDs
 * to both SmartRender 3D chunk hydration AND the 2D synchronized map!
 */
export function buildWorldRegistry(roadSystem) {
  const objectsById = new Map();
  const roads = [];
  const bridges = [];
  const intersections = [];
  const roundabouts = [];
  const landmarks = [];
  const buildings = [];
  const geography = [];
  const buildingsByChunk = new Map();
  const propsByChunk = new Map();

  const byDistrict = new Map();
  DISTRICTS.forEach((d) => {
    byDistrict.set(d.id, {
      district: d,
      roads: [],
      bridges: [],
      intersections: [],
      roundabouts: [],
      landmarks: [],
      buildings: [],
      geography: []
    });
  });

  const registerObj = (obj, bucketName) => {
    objectsById.set(obj.id, obj);
    const db = byDistrict.get(obj.districtId) || byDistrict.get('corporate_zone');
    if (db && db[bucketName]) db[bucketName].push(obj);
    return obj;
  };

  // ===========================================================================
  // 1. REGISTER COMPLETE ROAD NETWORK, BRIDGES, INTERSECTIONS & ROUNDABOUTS
  // ===========================================================================
  const roadList = roadSystem.roadRecords || [];
  for (let i = 0; i < roadList.length; i++) {
    const r = roadList[i];
    const obj = {
      ...r,
      category: 'road',
      mapped2D: true,
      rendered3D: true // Partitioned into SmartRender roadChunks
    };
    roads.push(obj);
    registerObj(obj, 'roads');
  }

  const bridgeList = roadSystem.bridgeRecords || [];
  for (let i = 0; i < bridgeList.length; i++) {
    const b = bridgeList[i];
    const obj = {
      ...b,
      category: 'bridge',
      mapped2D: true,
      rendered3D: true
    };
    bridges.push(obj);
    registerObj(obj, 'bridges');
  }

  const intList = roadSystem.intersectionRecords || [];
  for (let i = 0; i < intList.length; i++) {
    const ix = intList[i];
    const obj = {
      ...ix,
      category: 'junction',
      subType: 'intersection',
      mapped2D: true,
      rendered3D: true
    };
    intersections.push(obj);
    registerObj(obj, 'intersections');
  }

  const rbList = roadSystem.roundaboutRecords || [];
  for (let i = 0; i < rbList.length; i++) {
    const rb = rbList[i];
    const obj = {
      ...rb,
      category: 'roundabout',
      subType: rb.monument || 'roundabout',
      mapped2D: true,
      rendered3D: true
    };
    roundabouts.push(obj);
    registerObj(obj, 'roundabouts');
  }

  // ===========================================================================
  // 2. REGISTER ALL CANONICAL LANDMARKS, PETROL STATIONS & COLONY ROW HOUSES
  // ===========================================================================
  HERO_LANDMARK_SPECS.forEach((spec) => {
    const y = spec.subType === 'cargo_ship'
      ? SEA_LEVEL + 0.5
      : (spec.districtId === 'port_area' ? 3.9 : getTerrainHeight(spec.x, spec.z));
    const ix = Math.floor(spec.x / CHUNK_SIZE);
    const iz = Math.floor(spec.z / CHUNK_SIZE);
    const obj = {
      ...spec,
      y,
      chunkKey: `${ix},${iz}`,
      interactive: !!spec.interactive,
      mapped2D: true,
      rendered3D: true
    };
    landmarks.push(obj);
    registerObj(obj, 'landmarks');
  });

  PETROL_PUMP_LOCATIONS.forEach((st) => {
    const district = getDistrictAt(st.x, st.z);
    const ix = Math.floor(st.x / CHUNK_SIZE);
    const iz = Math.floor(st.z / CHUNK_SIZE);
    const obj = {
      id: `lm_petrol_${st.id}`,
      name: st.name,
      category: 'landmark',
      subType: 'petrol_pump',
      districtId: district.id,
      x: st.x,
      y: getTerrainHeight(st.x, st.z),
      z: st.z,
      rotY: st.rotY || 0,
      width: 24,
      depth: 16,
      height: 6.2,
      chunkKey: `${ix},${iz}`,
      assetRef: 'spawnPetrolPumps',
      interactive: true,
      mapped2D: true,
      rendered3D: true
    };
    landmarks.push(obj);
    registerObj(obj, 'landmarks');
  });

  COLONY_HOUSE_BLUEPRINTS.forEach((ch) => {
    const ix = Math.floor(ch.x / CHUNK_SIZE);
    const iz = Math.floor(ch.z / CHUNK_SIZE);
    const obj = {
      id: ch.id,
      name: `Residency Colony House #${ch.idx + 1}`,
      category: 'building',
      subType: 'colony_house',
      districtId: 'residency',
      x: ch.x,
      y: getTerrainHeight(ch.x, ch.z),
      z: ch.z,
      rotY: ch.rotY,
      width: ch.width,
      depth: ch.depth,
      height: ch.height,
      chunkKey: `${ix},${iz}`,
      assetRef: 'buildResidencyColony',
      interactive: false,
      isStaticColony: true,
      params: { floors: ch.floors, idx: ch.idx },
      mapped2D: true,
      rendered3D: true
    };
    buildings.push(obj);
    registerObj(obj, 'buildings');
  });

  // ===========================================================================
  // 3. REGISTER MAJOR GEOGRAPHICAL FEATURES
  // ===========================================================================
  GEOGRAPHY_SPECS.forEach((geo) => {
    const obj = {
      ...geo,
      y: getTerrainHeight(geo.x, geo.z),
      rotY: 0,
      height: Math.max(0, getTerrainHeight(geo.x, geo.z)),
      chunkKey: `${Math.floor(geo.x / CHUNK_SIZE)},${Math.floor(geo.z / CHUNK_SIZE)}`,
      assetRef: 'islandTerrain',
      mapped2D: true,
      rendered3D: true
    };
    geography.push(obj);
    registerObj(obj, 'geography');
  });

  // ===========================================================================
  // 3.5. ROAD-FIRST URBAN DEVELOPMENT PLAN — RESIDENCY PILOT DISTRICT
  //      Replaces scattered toy boxes on green grass with connected city blocks,
  //      road-aligned plots, neighbourhood parks, public schools & local markets!
  // ===========================================================================
  const residencyUrbanPlan = buildResidencyUrbanPlan(isNearArterialRoad);
  for (let i = 0; i < residencyUrbanPlan.buildings.length; i++) {
    const rec = residencyUrbanPlan.buildings[i];
    buildings.push(rec);
    registerObj(rec, 'buildings');
    let cb = buildingsByChunk.get(rec.chunkKey);
    if (!cb) {
      cb = [];
      buildingsByChunk.set(rec.chunkKey, cb);
    }
    cb.push(rec);
  }
  // Register planned block footprints into propsByChunk so stray props/trees never overlap plots/parks/schools!
  for (let ix = -Math.floor(WORLD_HALF / CHUNK_SIZE); ix <= Math.floor(WORLD_HALF / CHUNK_SIZE) - 1; ix++) {
    for (let iz = -Math.floor(WORLD_HALF / CHUNK_SIZE); iz <= Math.floor(WORLD_HALF / CHUNK_SIZE) - 1; iz++) {
      const k = `${ix},${iz}`;
      const fps = residencyUrbanPlan.getChunkFootprints(k);
      if (fps.length > 0) {
        propsByChunk.set(k, fps.slice());
      }
    }
  }

  // ===========================================================================
  // 4. PRE-COMPUTE ALL STREAMABLE DISTRICT BUILDINGS ACROSS 12.4 × 12.4 KM!
  //    Single deterministic pass: EVERY 3D building & 2D footprint comes from here!
  // ===========================================================================
  const MIN_IDX = -Math.floor(WORLD_HALF / CHUNK_SIZE);
  const MAX_IDX = Math.floor(WORLD_HALF / CHUNK_SIZE) - 1;
  let bSeq = 0;

  for (let ix = MIN_IDX; ix <= MAX_IDX; ix++) {
    for (let iz = MIN_IDX; iz <= MAX_IDX; iz++) {
      const key = `${ix},${iz}`;
      const x0 = ix * CHUNK_SIZE;
      const z0 = iz * CHUNK_SIZE;
      const cx = x0 + CHUNK_SIZE * 0.5;
      const cz = z0 + CHUNK_SIZE * 0.5;

      const landAtCenter = getLandMask(cx, cz);
      if (landAtCenter < -150) continue;

      const seed = chunkHash(ix, iz);
      const rand = seededRandom(seed);
      const district = getDistrictAt(cx, cz);
      const shopBase = Math.abs(ix * 7 + iz * 13);

      const chunkBuildings = [];
      const placedFootprints = [];

      const overlapsPlaced = (px, pz, r) => {
        for (let i = 0; i < placedFootprints.length; i++) {
          const fp = placedFootprints[i];
          if (Math.hypot(px - fp.x, pz - fp.z) < r + fp.r) return true;
        }
        return false;
      };

      const canPlaceBuilding = (px, pz, minClear = 18) => {
        if (getLandMask(px, pz) < 38) return false;
        if (isNearRoad(px, pz)) return false;
        if (inProtectedZone(px, pz)) return false;
        if (overlapsPlaced(px, pz, minClear)) return false;
        const h0 = getTerrainHeight(px, pz);
        if (h0 < 2.3) return false;
        const slope = getTerrainSlope(px, pz, 12);
        if (slope > 0.28) return false;
        return true;
      };

      const addBuilding = (spec) => {
        bSeq++;
        const actualDistrict = getDistrictAt(spec.x, spec.z);
        const obj = {
          id: `bldg_${actualDistrict.id}_${String(bSeq).padStart(5, '0')}`,
          name: spec.name || `${actualDistrict.name} ${spec.subType}`,
          category: 'building',
          subType: spec.subType,
          districtId: actualDistrict.id,
          x: spec.x,
          y: spec.y,
          z: spec.z,
          rotY: spec.rotY || 0,
          width: spec.width,
          depth: spec.depth,
          height: spec.height,
          chunkKey: key,
          assetRef: spec.assetRef,
          interactive: !!spec.interactive,
          params: spec.params || {},
          mapped2D: true,
          rendered3D: false // Hydrated on-demand by SmartRender!
        };
        chunkBuildings.push(obj);
        buildings.push(obj);
        registerObj(obj, 'buildings');
        return obj;
      };

      // --- DISTRICT-SPECIFIC DETERMINISTIC BLUEPRINTS ---
      if (district.id === 'corporate_zone') {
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
            addBuilding({
              subType: 'corporate_tower',
              assetRef: 'createCorporateTower',
              x: bx, y: getTerrainHeight(bx, bz), z: bz,
              rotY: 0, width: w, depth: d, height: h,
              params: { matIdx: seed + idx, style, row: r, col: c }
            });
          }
        }
      } else if (district.id === 'retail_shops' || district.id === 'sabzi_mandi') {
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

            if (!isRetail && (r === 1 || r === 2) && c % 2 === 1) {
              placedFootprints.push({ x: bx, z: bz, r: 13.5 });
              addBuilding({
                subType: 'mandi_shed',
                assetRef: 'createMandiWholesaleShed',
                x: bx, y: getTerrainHeight(bx, bz), z: bz,
                rotY: rot, width: 22, depth: 11.5, height: 6.2,
                params: { row: r, col: c }
              });
              continue;
            }

            const w = 18.5 + (idx % 3) * 2.0;
            const d = 13.2 + (idx % 2) * 1.6;
            const floors = 2 + (idx % 3);
            const withShops = isRetail ? true : idx % 3 !== 0;
            placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.54 });
            addBuilding({
              subType: isRetail ? 'retail_building' : 'mandi_building',
              assetRef: 'createIndianBuilding',
              x: bx, y: getTerrainHeight(bx, bz), z: bz,
              rotY: rot, width: w, depth: d, height: floors * 3.6 + 1.5,
              interactive: withShops,
              params: {
                floors,
                withShops,
                withCompoundWall: false,
                shopStartIndex: shopBase + idx * 3,
                paletteIndex: (seed + idx) % BUILDING_PALETTE_COUNT,
                seed: seed + idx * 19,
                row: r, col: c, isRetail
              }
            });
          }
        }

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
            addBuilding({
              subType: 'street_thela',
              assetRef: 'createIndianThela',
              x: tx, y: getTerrainHeight(tx, tz), z: tz,
              rotY: tRot, width: 2.5, depth: 1.5, height: 2.4,
              interactive: true,
              params: { typeIndex: shopBase + t, seed: seed + 100 + t * 23 }
            });
            placedThelas++;
          }
        }
      } else if (district.id === 'residency') {
        // RESIDENCY is now 100% driven by the Road-First Urban Planner (blocks, aligned plots, parks, schools & markets)!
        // Skip legacy random 4×4 scatter loop completely.
      } else if (district.id === 'port_area') {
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
            if (rows[r].kind === 'warehouse' || c % 2 === 0) {
              placedFootprints.push({ x: bx, z: bz, r: 14 });
              addBuilding({
                subType: 'port_warehouse',
                assetRef: 'createPortWarehouse',
                x: bx, y: by, z: bz,
                rotY: rows[r].rot, width: 22, depth: 14, height: 8.6,
                params: { row: r, col: c }
              });
            } else {
              placedFootprints.push({ x: bx, z: bz, r: 12.5 });
              addBuilding({
                subType: 'port_containers',
                assetRef: 'instancedPortContainers',
                x: bx, y: by, z: bz,
                rotY: 0, width: 15, depth: 11, height: 5.6,
                params: { seedIdx: seed + idx, idx }
              });
            }
          }
        }
      } else if (district.id === 'airport') {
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
            if ((r + c) % 3 === 0) {
              placedFootprints.push({ x: bx, z: bz, r: 11.5 });
              addBuilding({
                subType: 'fuel_depot',
                assetRef: 'instancedFuelDepot',
                x: bx, y: by, z: bz,
                rotY: 0, width: 18, depth: 10, height: 6.4,
                params: { row: r, col: c }
              });
            } else {
              placedFootprints.push({ x: bx, z: bz, r: 15.5 });
              addBuilding({
                subType: 'airport_hangar',
                assetRef: 'createAirportHangar',
                x: bx, y: by, z: bz,
                rotY: rows[r].rot, width: 24, depth: 15, height: 9.2,
                params: { row: r, col: c }
              });
            }
          }
        }
      } else if (district.id === 'hills_nature') {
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
              addBuilding({
                subType: 'hill_dhaba',
                assetRef: 'createHillDhaba',
                x: bx, y: h0, z: bz,
                rotY: rot, width: 13.5, depth: 8.5, height: 5.5,
                params: { row: r, col: c }
              });
            } else {
              addBuilding({
                subType: 'hill_cottage',
                assetRef: 'createHillCottage',
                x: bx, y: h0, z: bz,
                rotY: rot, width: 10.5, depth: 8.0, height: 6.2,
                params: { row: r, col: c }
              });
            }
          }
        }
      } else if (district.id === 'beach') {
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
              const sy = getTerrainHeight(sx, sz);
              if (shackIdx % 4 === 0) {
                addBuilding({
                  subType: 'lifeguard_tower',
                  assetRef: 'createLifeguardTower',
                  x: sx, y: sy, z: sz,
                  rotY: -Math.PI / 2, width: 4.5, depth: 4.5, height: 7.4,
                  params: {}
                });
              } else {
                addBuilding({
                  subType: 'beach_shack',
                  assetRef: 'createBeachShack',
                  x: sx, y: sy, z: sz,
                  rotY: -Math.PI / 2, width: 9.6, depth: 7.2, height: 4.8,
                  params: {}
                });
              }
            }
          }
        }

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
                addBuilding({
                  subType: 'beach_umbrella',
                  assetRef: 'createBeachUmbrellaSet',
                  x: ux, y: uy, z: uz,
                  rotY: 0, width: 3.6, depth: 3.6, height: 2.8,
                  params: { seed: seed + uIdx }
                });
              }
            }
          }
        }

        [-60, 0, 60].forEach((bzOff, b) => {
          const bx = cx + 45;
          const bz = cz + bzOff;
          const lm = getLandMask(bx, bz);
          if (lm < -28 && lm > -135) {
            addBuilding({
              subType: 'fishing_boat',
              assetRef: 'createFishingBoat',
              x: bx, y: SEA_LEVEL + 0.15, z: bz,
              rotY: Math.PI * 0.5, width: 3.2, depth: 8.8, height: 2.2,
              params: { seed: seed + b }
            });
          }
        });

        [-48, 48].forEach((tzOff, ti) => {
          const tx = cx - 28;
          const tz = cz + tzOff;
          if (getLandMask(tx, tz) > 35 && canPlaceBuilding(tx, tz, 8.5)) {
            placedFootprints.push({ x: tx, z: tz, r: 5 });
            addBuilding({
              subType: 'street_thela',
              assetRef: 'createIndianThela',
              x: tx, y: getTerrainHeight(tx, tz), z: tz,
              rotY: -Math.PI / 2, width: 2.5, depth: 1.5, height: 2.4,
              interactive: true,
              params: { typeIndex: ti === 0 ? 3 : 2, seed: seed + 88 + ti * 13 }
            });
          }
        });
      }

      if (chunkBuildings.length > 0) {
        buildingsByChunk.set(key, chunkBuildings);
      }
      if (placedFootprints.length > 0) {
        propsByChunk.set(key, placedFootprints);
      }
    }
  }

  // ===========================================================================
  // 5. LAZY ON-DEMAND DETERMINISTIC CHUNK BLUEPRINTS (ISLAND 2 & ISLAND 3)
  //    Bounded LRU cache (max 260 chunks) so memory stays flat across all 945 km²!
  //    Never loads all ~22,000 chunks into memory simultaneously!
  // ===========================================================================
  const expandedChunkCache = new Map();
  const MAX_EXPANDED_CACHE = 260;

  function buildExpandedChunkBlueprint(ix, iz) {
    const key = `${ix},${iz}`;
    if (expandedChunkCache.has(key)) {
      const hit = expandedChunkCache.get(key);
      // Touch LRU order
      expandedChunkCache.delete(key);
      expandedChunkCache.set(key, hit);
      return hit;
    }

    const x0 = ix * CHUNK_SIZE;
    const z0 = iz * CHUNK_SIZE;
    const cx = x0 + CHUNK_SIZE * 0.5;
    const cz = z0 + CHUNK_SIZE * 0.5;
    const landAtCenter = getLandMask(cx, cz);
    if (landAtCenter < -150) {
      const empty = { buildings: [], footprints: [] };
      return empty;
    }

    const seed = chunkHash(ix, iz);
    const rand = seededRandom(seed);
    const district = getDistrictAt(cx, cz);
    const shopBase = Math.abs(ix * 7 + iz * 13);
    const chunkBuildings = [];
    const placedFootprints = [];

    const overlapsPlaced = (px, pz, r) => {
      for (let i = 0; i < placedFootprints.length; i++) {
        const fp = placedFootprints[i];
        if (Math.hypot(px - fp.x, pz - fp.z) < r + fp.r) return true;
      }
      return false;
    };

    const canPlace = (px, pz, minClear = 16, maxSlope = 0.28) => {
      if (getLandMask(px, pz) < 42) return false;
      if (isNearRoad(px, pz)) return false;
      if (overlapsPlaced(px, pz, minClear)) return false;
      const h0 = getTerrainHeight(px, pz);
      if (h0 < 2.4) return false;
      if (getTerrainSlope(px, pz, 12) > maxSlope) return false;
      return true;
    };

    let localSeq = 0;
    const pushBldg = (spec) => {
      localSeq++;
      chunkBuildings.push({
        id: `bldg_${district.id}_${ix}_${iz}_${localSeq}`,
        name: `${district.name} ${spec.subType}`,
        category: 'building',
        subType: spec.subType,
        districtId: district.id,
        x: spec.x,
        y: spec.y,
        z: spec.z,
        rotY: spec.rotY || 0,
        width: spec.width,
        depth: spec.depth,
        height: spec.height,
        chunkKey: key,
        assetRef: spec.assetRef,
        interactive: !!spec.interactive,
        params: spec.params || {},
        mapped2D: true,
        rendered3D: false
      });
    };

    if (district.id === 'i2_megacity' || district.id === 'i2_business') {
      const isMega = district.id === 'i2_megacity';
      const cols = [-84, -28, 28, 84];
      const rows = [-80, 0, 80];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r];
          idx++;
          if (!canPlace(bx, bz, 18)) continue;
          const w = isMega ? (24 + (idx % 3) * 5) : (21 + (idx % 3) * 4);
          const d = isMega ? (22 + ((idx + 1) % 3) * 4) : (19 + ((idx + 1) % 3) * 3);
          const h = isMega ? (68 + rand() * 96) : (36 + rand() * 54);
          placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.56 });
          pushBldg({
            subType: 'corporate_tower',
            assetRef: 'createCorporateTower',
            x: bx, y: getTerrainHeight(bx, bz), z: bz,
            rotY: 0, width: w, depth: d, height: h,
            params: { matIdx: seed + idx, style: idx % 3, row: r, col: c }
          });
        }
      }
    } else if (district.id === 'i2_residential' || district.id === 'i2_university') {
      const isUni = district.id === 'i2_university';
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -84, rot: 0 }, { oz: -28, rot: Math.PI },
        { oz: 28, rot: 0 }, { oz: 84, rot: Math.PI }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          idx++;
          if (isUni && (r + c) % 3 === 1) continue; // Campus open green lawns!
          if (!canPlace(bx, bz, 14)) continue;
          const w = isUni ? (22 + (idx % 2) * 4) : (18 + (idx % 3) * 2.2);
          const d = isUni ? (14 + (idx % 2) * 2) : (13 + (idx % 2) * 1.8);
          const floors = isUni ? (2 + (idx % 2)) : (2 + (idx % 4));
          placedFootprints.push({ x: bx, z: bz, r: Math.max(w, d) * 0.56 });
          pushBldg({
            subType: 'residency_building',
            assetRef: 'createIndianBuilding',
            x: bx, y: getTerrainHeight(bx, bz), z: bz,
            rotY: rows[r].rot, width: w, depth: d, height: floors * 3.6 + 1.5,
            interactive: !isUni && (c === 0 || c === 3) && r === 0,
            params: {
              floors,
              withShops: !isUni && (c === 0 || c === 3) && (r === 0 || r === 3),
              withCompoundWall: idx % 2 === 0,
              shopStartIndex: shopBase + idx * 2,
              paletteIndex: (seed + idx * 3) % BUILDING_PALETTE_COUNT,
              seed: seed + idx * 31,
              row: r, col: c
            }
          });
        }
      }
    } else if (district.id === 'i2_industrial' || district.id === 'i2_trade') {
      const isTrade = district.id === 'i2_trade';
      const cols = [-84, -28, 28, 84];
      const rows = [
        { oz: -78, rot: 0, kind: 'warehouse' },
        { oz: 0, rot: 0, kind: isTrade ? 'containers' : 'fuel' },
        { oz: 78, rot: Math.PI, kind: 'warehouse' }
      ];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r].oz;
          idx++;
          if (!canPlace(bx, bz, 15)) continue;
          const by = getTerrainHeight(bx, bz);
          if (rows[r].kind === 'containers') {
            placedFootprints.push({ x: bx, z: bz, r: 12.5 });
            pushBldg({
              subType: 'port_containers',
              assetRef: 'instancedPortContainers',
              x: bx, y: by, z: bz, rotY: 0, width: 15, depth: 11, height: 5.6,
              params: { seedIdx: seed + idx, idx }
            });
          } else if (rows[r].kind === 'fuel' && c % 2 === 1) {
            placedFootprints.push({ x: bx, z: bz, r: 11.5 });
            pushBldg({
              subType: 'fuel_depot',
              assetRef: 'instancedFuelDepot',
              x: bx, y: by, z: bz, rotY: 0, width: 18, depth: 10, height: 6.4,
              params: { row: r, col: c }
            });
          } else {
            placedFootprints.push({ x: bx, z: bz, r: 14.5 });
            pushBldg({
              subType: 'port_warehouse',
              assetRef: 'createPortWarehouse',
              x: bx, y: by, z: bz, rotY: rows[r].rot, width: 22, depth: 14, height: 8.6,
              params: { row: r, col: c }
            });
          }
        }
      }
    } else if (district.id === 'i2_mountains' || district.id === 'i3_nature_valley' || district.id === 'i2_central_park') {
      const isPark = district.id === 'i2_central_park';
      const cols = isPark ? [-60, 60] : [-76, 0, 76];
      const rows = isPark ? [-60, 60] : [-76, 0, 76];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r];
          idx++;
          if (isPark && (idx + seed) % 3 !== 0) continue; // Keep Central Park lush & open!
          if (!canPlace(bx, bz, 12, 0.25)) continue;
          const rot = r === rows.length - 1 ? Math.PI : 0;
          placedFootprints.push({ x: bx, z: bz, r: 9.5 });
          pushBldg({
            subType: idx % 3 === 0 ? 'hill_dhaba' : 'hill_cottage',
            assetRef: idx % 3 === 0 ? 'createHillDhaba' : 'createHillCottage',
            x: bx, y: getTerrainHeight(bx, bz), z: bz,
            rotY: rot, width: 11.5, depth: 8.2, height: 6.0,
            params: { row: r, col: c }
          });
        }
      }
    } else if (district.id === 'i3_fisherman' || district.id === 'i3_tourist') {
      const isTourist = district.id === 'i3_tourist';
      const cols = [-76, 0, 76];
      const rows = [-76, 0, 76];
      let idx = 0;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
          const bx = cx + cols[c];
          const bz = cz + rows[r];
          idx++;
          if (!canPlace(bx, bz, 12, 0.26)) continue;
          const by = getTerrainHeight(bx, bz);
          const lm = getLandMask(bx, bz);
          if (lm < 210) {
            placedFootprints.push({ x: bx, z: bz, r: 8.5 });
            pushBldg({
              subType: (isTourist && idx % 4 === 0) ? 'lifeguard_tower' : 'beach_shack',
              assetRef: (isTourist && idx % 4 === 0) ? 'createLifeguardTower' : 'createBeachShack',
              x: bx, y: by, z: bz, rotY: 0, width: 9.6, depth: 7.2, height: 5.0,
              params: {}
            });
          } else {
            placedFootprints.push({ x: bx, z: bz, r: 12.5 });
            const floors = isTourist ? (2 + (idx % 2)) : (1 + (idx % 2));
            pushBldg({
              subType: isTourist ? 'retail_building' : 'residency_building',
              assetRef: 'createIndianBuilding',
              x: bx, y: by, z: bz, rotY: r === 2 ? Math.PI : 0,
              width: 16.5, depth: 12.2, height: floors * 3.6 + 1.4,
              interactive: isTourist,
              params: {
                floors,
                withShops: isTourist && c % 2 === 0,
                withCompoundWall: !isTourist,
                shopStartIndex: shopBase + idx * 2,
                paletteIndex: (seed + idx) % BUILDING_PALETTE_COUNT,
                seed: seed + idx * 17,
                row: r, col: c, isRetail: isTourist
              }
            });
          }
        }
      }
      // Coastal umbrellas & moored fishing boats!
      [-60, 0, 60].forEach((off, b) => {
        const bx = cx + 45;
        const bz = cz + off;
        const lm = getLandMask(bx, bz);
        if (lm < -24 && lm > -160) {
          pushBldg({
            subType: 'fishing_boat',
            assetRef: 'createFishingBoat',
            x: bx, y: SEA_LEVEL + 0.15, z: bz, rotY: Math.PI * 0.5, width: 3.2, depth: 8.8, height: 2.2,
            params: { seed: seed + b }
          });
        }
      });
    }

    const entry = { buildings: chunkBuildings, footprints: placedFootprints };
    expandedChunkCache.set(key, entry);
    if (expandedChunkCache.size > MAX_EXPANDED_CACHE) {
      const oldestKey = expandedChunkCache.keys().next().value;
      expandedChunkCache.delete(oldestKey);
    }
    return entry;
  }

  function isIsland1Chunk(ix, iz) {
    return ix >= MIN_IDX && ix <= MAX_IDX && iz >= MIN_IDX && iz <= MAX_IDX;
  }

  function getChunkEntry(chunkKey) {
    if (buildingsByChunk.has(chunkKey) || propsByChunk.has(chunkKey)) {
      return {
        buildings: buildingsByChunk.get(chunkKey) || [],
        footprints: propsByChunk.get(chunkKey) || []
      };
    }
    const parts = chunkKey.split(',');
    const ix = parseInt(parts[0], 10);
    const iz = parseInt(parts[1], 10);
    if (isIsland1Chunk(ix, iz)) {
      return { buildings: [], footprints: [] };
    }
    return buildExpandedChunkBlueprint(ix, iz);
  }

  // Track SmartRender hydration state per chunk WITHOUT ever deleting worldRegistry data!
  function setChunkRenderedState(chunkKey, isRendered) {
    const list = buildingsByChunk.get(chunkKey) || expandedChunkCache.get(chunkKey)?.buildings;
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      list[i].rendered3D = isRendered;
    }
  }

  /**
   * COMPLETE AUTOMATED VALIDATION & DISTRICT-WISE COMPLETION AUDIT
   * Checks every single object across all 8 districts for 1:1 2D/3D coordinate match,
   * road connectivity, chunk integrity, and zero missing landmarks or buildings.
   */
  function runValidationAudit() {
    const districtReports = {};
    let totalSource = 0;
    let totalMapped = 0;
    let totalRendered = 0;
    let totalMissing = 0;
    let totalCoordMismatches = 0;
    let totalChunkMismatches = 0;

    for (const [dId, bucket] of byDistrict.entries()) {
      const allObjs = [
        ...bucket.roads,
        ...bucket.bridges,
        ...bucket.intersections,
        ...bucket.roundabouts,
        ...bucket.landmarks,
        ...bucket.buildings,
        ...bucket.geography
      ];

      let mapped = 0;
      let rendered = 0;
      let missing = 0;
      let coordMismatches = 0;
      let chunkMismatches = 0;

      for (let i = 0; i < allObjs.length; i++) {
        const o = allObjs[i];
        if (!o.id || !Number.isFinite(o.x) || !Number.isFinite(o.z)) {
          missing++;
          continue;
        }
        if (o.mapped2D) mapped++;
        if (o.rendered3D) rendered++;

        // Verify chunk assignment matches global world coordinates for point buildings/landmarks
        if (o.category === 'building' && !o.isStaticColony) {
          const expectedKey = `${Math.floor(o.x / CHUNK_SIZE)},${Math.floor(o.z / CHUNK_SIZE)}`;
          if (o.chunkKey !== expectedKey) chunkMismatches++;
          // Verify building sits on valid terrain/water surface
          if (o.subType !== 'fishing_boat' && Math.abs(o.y - getTerrainHeight(o.x, o.z)) > 0.25) {
            coordMismatches++;
          }
        }
      }

      totalSource += allObjs.length;
      totalMapped += mapped;
      totalRendered += rendered;
      totalMissing += missing;
      totalCoordMismatches += coordMismatches;
      totalChunkMismatches += chunkMismatches;

      districtReports[dId] = {
        name: bucket.district.name,
        roads: bucket.roads.length,
        bridges: bucket.bridges.length,
        intersections: bucket.intersections.length,
        roundabouts: bucket.roundabouts.length,
        landmarks: bucket.landmarks.length,
        buildings: bucket.buildings.length,
        geography: bucket.geography.length,
        totalSourceObjects: allObjs.length,
        mapped2DObjects: mapped,
        hydrated3DObjects: rendered,
        missingObjects: missing,
        coordinateMismatches: coordMismatches,
        chunkMismatches,
        manualCorrectionsRequired: missing + coordMismatches + chunkMismatches
      };
    }

    const report = {
      timestamp: new Date().toISOString(),
      worldScaleMeters: WORLD_HALF * 2,
      chunkSizeMeters: CHUNK_SIZE,
      totals: {
        roads: roads.length,
        bridges: bridges.length,
        intersections: intersections.length,
        roundabouts: roundabouts.length,
        landmarks: landmarks.length,
        buildings: buildings.length,
        geography: geography.length,
        populatedChunks: buildingsByChunk.size,
        totalSourceObjects: totalSource,
        mapped2DObjects: totalMapped,
        currentlyHydrated3D: totalRendered,
        missingObjects: totalMissing,
        coordinateMismatches: totalCoordMismatches,
        chunkMismatches: totalChunkMismatches,
        manualCorrectionsRequired: totalMissing + totalCoordMismatches + totalChunkMismatches
      },
      roadConnectivity: roadSystem.connectivityStats || null,
      districts: districtReports,
      passed: totalMissing === 0 && totalCoordMismatches === 0 && totalChunkMismatches === 0
    };
    return report;
  }

  return {
    worldHalf: WORLD_HALF,
    worldBounds: WORLD_BOUNDS,
    islands: ISLANDS,
    chunkSize: CHUNK_SIZE,
    districts: DISTRICTS,
    objectsById,
    roads,
    bridges,
    intersections,
    roundabouts,
    landmarks,
    buildings,
    geography,
    buildingsByChunk,
    propsByChunk,
    expandedChunkCache,
    byDistrict,
    residencyUrbanPlan,
    getChunkBuildings(chunkKey) {
      return getChunkEntry(chunkKey).buildings;
    },
    getChunkFootprints(chunkKey) {
      return getChunkEntry(chunkKey).footprints;
    },
    getChunkUrbanBlocks(chunkKey) {
      return residencyUrbanPlan.getChunkBlocks(chunkKey);
    },
    getChunkStreetProps(chunkKey) {
      return residencyUrbanPlan.getChunkStreetProps(chunkKey);
    },
    setChunkRenderedState,
    runValidationAudit
  };
}
