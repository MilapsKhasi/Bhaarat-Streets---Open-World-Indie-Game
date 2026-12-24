import * as THREE from 'three';
import { ROAD_WIDTH, getDistrictAt } from './cityData.js';
import {
  getLandMask,
  getTerrainHeight,
  getRoadSurfaceHeight,
  clearRegisteredBridges,
  registerBridgeSegment,
  registerRoadSurfaceSegment,
  registerRoadPad
} from './islandTerrain.js';
import {
  getRoadTexture,
  getLocalStreetTexture,
  getCurbTexture,
  getBWCurbTexture,
  getAsphaltBumpTexture,
  getAsphaltRoughnessTexture,
  getPlasterBumpTexture
} from './textures.js';
import {
  EXPANDED_MAJOR_ROADS,
  EXPANDED_INTERNAL_STREETS,
  EXPANDED_INTERSECTIONS,
  EXPANDED_ROUNDABOUTS
} from './expandedRoads.js';
import {
  buildResidencyUrbanStreets,
  buildResidencyIntersections
} from './urbanPlanner.js';
import { registerDynamicProp } from './physicsEngine.js';
import { batchGroupByMaterial } from './renderOptimizer.js';

/**
 * BHAARAT STREETS — CURVED 3D ROAD NETWORK, ARCHITECTURAL BRIDGES,
 * INTERSECTIONS, ROUNDABOUTS, MOUNTAIN GUARDRAILS & TRAFFIC SPLINES
 */

// Curved highways, coastal loops, scenic hill drives & district avenues matching the Bhaarat Streets map
export const ROAD_DEFINITIONS = [
  // 1. GRAND ISLAND OUTER COASTAL RING HIGHWAY (Closed Loop)
  {
    name: 'Island Coastal Highway',
    width: 18,
    closed: true,
    traffic: true,
    lamps: true,
    points: [
      [-1450, -4550],
      [-350, -5020],
      [950, -4980],
      [1720, -4920],
      [2380, -4880], // Crosses North Cove Bridge into Residency!
      [3350, -4850],
      [4350, -3950],
      [4820, -2650],
      [4550, -1450],
      [3920, -1080],
      [3880, -120],  // Crosses East River Bridge toward Beach & Lighthouse!
      [4220, 950],
      [4450, 2250],
      [4150, 3450],
      [3150, 4050],
      [1650, 4450],
      [150, 4550],
      [-1350, 4220],
      [-2850, 4050],
      [-3950, 3450],
      [-4350, 2150],
      [-4550, 750],
      [-4350, -750],
      [-3950, -1720],
      [-3780, -2380], // Crosses West River Mouth into Port Area!
      [-3150, -3450],
      [-2250, -3950]
    ]
  },
  // 2. SABZI MANDI SWEEPING RING LOOP
  {
    name: 'Sabzi Mandi Ring Road',
    width: 16,
    closed: true,
    traffic: true,
    lamps: true,
    points: [
      [-3950, -150],
      [-3550, -1120],
      [-2350, -1150],
      [-1250, -320],
      [-1020, 720],
      [-1550, 1480],
      [-2850, 1480],
      [-3850, 920]
    ]
  },
  // 3. CENTRAL NORTH-SOUTH EXPRESSWAY (Signature Cable-Stayed Central Bridge!)
  {
    name: 'Central River Bridge Highway',
    width: 18,
    closed: false,
    traffic: true,
    lamps: true,
    signatureBridge: true,
    points: [
      [150, -4980],
      [180, -3150],
      [220, -1850],
      [280, -720],
      [350, 150],    // Iconic Cable-Stayed CENTRAL BRIDGE over Central Winding River!
      [620, 1050],
      [1250, 1780],
      [1950, 2650],
      [1650, 4450]
    ]
  },
  // 4. PORT AREA <-> CORPORATE ZONE <-> RESIDENCY CROSS-ISLAND AVENUE
  {
    name: 'Port-Corporate-Residency Ave',
    width: 16,
    closed: false,
    traffic: true,
    lamps: true,
    terminalStart: true, // Port Pier 1 Cargo Dock Head
    points: [
      [-4450, -2950],
      [-3250, -2850],
      [-2050, -2350],
      [-950, -1750],
      [220, -1750],
      [1650, -1720],
      [2950, -2150],
      [4720, -2350]
    ]
  },
  // 5. RETAIL SHOPS & CORPORATE SOUTH-BANK BOULEVARD
  {
    name: 'Southern Commercial Expressway',
    width: 16,
    closed: false,
    traffic: true,
    lamps: true,
    points: [
      [-4360, 1850],
      [-3850, 1780],
      [-2350, 1720],
      [-1150, 1450],
      [180, 920],
      [1350, 760],
      [2550, 720],
      [3650, 1050],
      [4450, 1350]
    ]
  },
  // 6. CORPORATE <-> SABZI MANDI WEST BRIDGE CONNECTOR
  {
    name: 'Sabzi Mandi Bridge Link',
    width: 15,
    closed: false,
    traffic: true,
    lamps: true,
    points: [
      [-2050, -2350],
      [-1650, -1520],
      [-1380, -720], // West-Central Arched Bridge over River into Sabzi Mandi!
      [-1150, 220],
      [-1150, 1450]
    ]
  },
  // 7. CORPORATE <-> RESIDENCY DIAGONAL RING & EASTERN CONNECTOR
  {
    name: 'Residency & Lighthouse Highway',
    width: 15,
    closed: false,
    traffic: true,
    lamps: true,
    points: [
      [1650, -1720],
      [2350, -950],
      [2650, -120], // East-Central Arched Bridge over River into Retail Shops / Beach!
      [2850, 820],
      [2550, 2350],
      [3150, 4050]
    ]
  },
  // 8. LIGHTHOUSE PENINSULA SCENIC ROAD
  {
    name: 'Lighthouse Coastal Spur',
    width: 12,
    closed: false,
    traffic: false,
    lamps: true,
    terminalEnd: true, // Lighthouse Headland Courtyard
    points: [
      [3880, -120],
      [4420, -210],
      [4790, -290],
      [5075, -345]
    ]
  },
  // 9. HILLS & NATURE WINDING MOUNTAIN LOOP (with Mountain Safety Guardrails!)
  {
    name: 'Hills & Nature Scenic Drive',
    width: 13,
    closed: true,
    traffic: true,
    mountain: true,
    points: [
      [-1150, -3950],
      [-620, -4580],
      [80, -4740],
      [780, -4620],
      [1180, -4280],
      [540, -3960],
      [-380, -3820]
    ]
  },
  // 10. SECONDARY CURVED DISTRICT STREETS (Live traffic & footpaths on EVERY district road!)
  {
    name: 'Corporate Inner Avenue',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-880, -1180], [-280, -1080], [280, -1150], [880, -1220], [1460, -1140], [2020, -1120]]
  },
  {
    name: 'Corporate North Boulevard',
    width: 12,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-1580, -2060], [-650, -2220], [180, -2380], [1080, -2250], [1780, -1980]]
  },
  {
    name: 'Residency Inner Crescent N',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[2350, -3280], [2950, -3150], [3520, -3260], [4120, -3380], [4560, -3180]]
  },
  {
    name: 'Residency Spine Avenue',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[3320, -4550], [3440, -3650], [3340, -2780], [3220, -1920], [3420, -1280], [3920, -1080]]
  },
  {
    name: 'Residency Colony Street',
    width: 11,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[3305, -2520], [3410, -2520], [3515, -2520], [3620, -2520], [3720, -2520]]
  },
  {
    name: 'Sabzi Mandi Inner Market Road',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-3960, 180], [-3550, 210], [-2980, 140], [-2450, 180], [-1820, 240], [-1240, 160]]
  },
  {
    name: 'Sabzi Mandi Cross Road',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-2480, -960], [-2390, -380], [-2450, 180], [-2520, 780], [-2420, 1380]]
  },
  {
    name: 'Retail Shops High Street',
    width: 13,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[720, 1240], [1280, 1340], [1780, 1240], [2280, 1320], [2720, 1180]]
  },
  {
    name: 'Airport Terminal Approach',
    width: 14,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-2350, 1720], [-2120, 1980], [-1920, 2110], [-1620, 2120], [-1320, 1920], [-1150, 1450]]
  },
  {
    name: 'SE Coastal Fort Spur',
    width: 11,
    closed: false,
    traffic: true,
    lamps: true,
    terminalEnd: true, // SE Sea Fort Gate
    points: [[4150, 3450], [4260, 3780], [4315, 4055]]
  }
];

/**
 * EXPANSION: INTERCONNECTED INDIAN INTERNAL CITY STREET NETWORK ACROSS ALL 8 DISTRICTS!
 * Preserves 100% of existing major highways, bridges, terrain, coastline & landmarks while filling
 * empty district blocks with authentic district-specific street grids, lanes, service roads & spurs.
 */
const INTERNAL_CITY_STREETS = [
  // ===========================================================================
  // 1. RESIDENCY (Organized 4×4 Residential Sector Grids + Colony Connecting Lanes!)
  //    Safely wraps around Residency Colony Street & Safehouse (x ∈ [3300..3735], z ∈ [-2565..-2475])
  // ===========================================================================
  { name: 'Residency Sector 1 North Rd', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2480, -4180], [2980, -4180], [3360, -4180], [3760, -4180], [4120, -4140]] },
  { name: 'Residency Sector 2 Ave', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2240, -3860], [2640, -3860], [2980, -3860], [3410, -3860], [3760, -3860], [4120, -3860], [4420, -3840]] },
  { name: 'Residency Sector 3 Cross Rd', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2220, -3560], [2640, -3560], [2980, -3560], [3430, -3560], [3760, -3560], [4120, -3560], [4520, -3520]] },
  { name: 'Residency Colony North Lane', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2320, -2880], [2640, -2880], [2980, -2880], [3340, -2880], [3760, -2880], [4120, -2880], [4680, -2860]] },
  { name: 'Residency Colony East Extension', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[3720, -2520], [3940, -2520], [4120, -2520], [4450, -2520], [4760, -2520]] },
  { name: 'Residency Colony West Link', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2340, -2520], [2640, -2520], [2980, -2520], [3305, -2520]] },
  { name: 'Residency South Sector Lane 1', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[2260, -1780], [2640, -1780], [2980, -1780], [3300, -1780], [3760, -1780], [4120, -1780], [4520, -1760]] },
  { name: 'Residency South Sector Lane 2', width: 9, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[2420, -1460], [2640, -1460], [2980, -1460], [3350, -1460], [3760, -1460], [4180, -1440]] },
  { name: 'Residency West Colony Rd', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2640, -4560], [2640, -3860], [2640, -3220], [2640, -2520], [2640, -1980], [2640, -1380]] },
  { name: 'Residency Central West St', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2980, -4680], [2980, -3860], [2980, -3180], [2980, -2520], [2980, -2120], [2980, -1380]] },
  { name: 'Residency East Sector Ave', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[3760, -4450], [3760, -3860], [3760, -3300], [3760, -2880], [3760, -2520], [3760, -2180], [3760, -1340]] },
  { name: 'Residency Outer East St', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[4120, -4140], [4120, -3560], [4120, -2880], [4120, -2520], [4120, -2180], [4120, -1440]] },
  { name: 'Residency Parkside Lane', width: 9, closed: false, traffic: false, lamps: false, isInternal: true,
    points: [[4420, -3650], [4440, -3180], [4460, -2680], [4440, -2250], [4380, -1650]] },
  { name: 'Residency West Perimeter Rd', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2480, -4180], [2240, -3860], [2220, -3560], [2350, -3280], [2320, -2880], [2340, -2520], [2260, -1780], [2420, -1460]] },

  // ===========================================================================
  // 2. CORPORATE ZONE (Wide Urban Downtown Blocks, Service Lanes & Riverfront Promenade!)
  // ===========================================================================
  { name: 'Corporate West Tech Ave', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-920, -2420], [-920, -1750], [-920, -1180], [-920, -780]] },
  { name: 'Corporate Plaza St W', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-520, -2320], [-520, -1750], [-520, -1110], [-520, -760]] },
  { name: 'Corporate Tower St W', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-140, -2380], [-140, -1750], [-140, -1100], [-140, -740]] },
  { name: 'Corporate Finance Ave E', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[660, -2320], [660, -1740], [660, -1190], [660, -760]] },
  { name: 'Corporate IT Park Ave', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1080, -2250], [1080, -1730], [1080, -1210], [1080, -780]] },
  { name: 'Corporate East Access Rd', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1460, -2100], [1460, -1720], [1460, -1140], [1460, -820]] },
  { name: 'Corporate Service Blvd N', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1260, -2020], [-520, -2020], [220, -2020], [1080, -2020], [1740, -1980]] },
  { name: 'Corporate Mid-Tower Rd', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1480, -1460], [-920, -1460], [-140, -1460], [660, -1460], [1460, -1460], [1920, -1420]] },
  { name: 'Corporate Riverfront Promenade', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-920, -780], [-520, -750], [-140, -740], [660, -760], [1460, -820], [2180, -960]] },
  { name: 'Corporate Parking Access N', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-920, -2640], [-360, -2680], [180, -2720], [740, -2640], [1220, -2420]] },
  { name: 'West Corporate Connector', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1750, -2200], [-1420, -1980], [-1260, -1460], [-1280, -980]] },

  // ===========================================================================
  // 3. SABZI MANDI (Dense Slightly-Irregular Market Streets & Narrow Commercial Lanes!)
  // ===========================================================================
  { name: 'Mandi North Wholesale Lane', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3620, -740], [-3080, -710], [-2440, -740], [-1860, -720], [-1540, -560]] },
  { name: 'Mandi Grain Bazaar St', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3860, -340], [-3300, -310], [-2860, -360], [-2400, -340], [-1880, -300], [-1250, -320]] },
  { name: 'Mandi South Produce Lane', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3840, 580], [-3300, 620], [-2880, 560], [-2500, 590], [-1940, 610], [-1520, 570], [-1080, 560]] },
  { name: 'Mandi South Loading Rd', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3680, 980], [-3180, 1020], [-2500, 980], [-1940, 1010], [-1480, 970], [-1080, 960]] },
  { name: 'Mandi West Market Gali', width: 9, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3340, -1060], [-3300, -520], [-3330, 160], [-3300, 740], [-3240, 1340]] },
  { name: 'Mandi Central West Gali', width: 9, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-2920, -1120], [-2880, -540], [-2920, 150], [-2890, 760], [-2860, 1440]] },
  { name: 'Mandi East Market Gali', width: 9, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1940, -880], [-1920, -320], [-1950, 220], [-1940, 820], [-1920, 1460]] },
  { name: 'Mandi Outer East Lane', width: 9, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-1540, -560], [-1520, 200], [-1550, 820], [-1540, 1460]] },
  { name: 'West Coast Mandi Link N', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-4380, -480], [-4140, -440], [-3880, -360]] },
  { name: 'West Coast Mandi Link Mid', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-4530, 240], [-4240, 220], [-3920, 210]] },
  { name: 'West Coast Mandi Link S', width: 10, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-4480, 940], [-4160, 920], [-3840, 920]] },

  // ===========================================================================
  // 4. RETAIL SHOPS & SOUTH-CENTRAL MIDTOWN (4×4 Commercial & Urban Residential Grids!)
  // ===========================================================================
  { name: 'Retail Bazaar Cross 1', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1120, 1620], [1480, 1620], [1820, 1620], [2180, 1620], [2680, 1620]] },
  { name: 'Retail Bazaar Cross 2', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1420, 2000], [1780, 2000], [2180, 2000], [2600, 2000]] },
  { name: 'Retail South Market Ave', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1820, 2420], [2180, 2420], [2560, 2420], [3120, 2420], [3620, 2450]] },
  { name: 'South City East-West Ave 1', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1920, 2960], [2380, 2960], [2820, 2960], [3260, 2960], [3600, 2960]] },
  { name: 'South City East-West Ave 2', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[1760, 3480], [2220, 3480], [2680, 3480], [3120, 3480], [3460, 3480]] },
  { name: 'Retail Market St 1', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[980, 820], [980, 1280], [980, 1620]] },
  { name: 'Retail Market St 2', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1380, 760], [1380, 1320], [1380, 1620], [1380, 1960]] },
  { name: 'Retail Market St 3', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[1780, 740], [1780, 1240], [1780, 1620], [1780, 2000], [1780, 2420]] },
  { name: 'Retail Market St 4', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2180, 730], [2180, 1300], [2180, 1620], [2180, 2000], [2180, 2420], [2180, 2960], [2180, 3580], [2180, 4280]] },
  { name: 'Retail Market St 5', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2560, 720], [2560, 1240], [2560, 1620], [2560, 2000], [2560, 2420]] },
  { name: 'Midtown Avenue 1', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1120, 1680], [-460, 1680], [-40, 1680], [420, 1680], [880, 1680], [1160, 1680]] },
  { name: 'Midtown Avenue 2', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-740, 2240], [-460, 2240], [-40, 2240], [420, 2240], [880, 2240], [1560, 2240]] },
  { name: 'Midtown Avenue 3', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-740, 2820], [-460, 2820], [-40, 2820], [420, 2820], [880, 2820], [1380, 2820], [1900, 2820]] },
  { name: 'Midtown Avenue 4', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-850, 3420], [-460, 3420], [-40, 3420], [420, 3420], [880, 3420], [1380, 3420], [1800, 3420]] },
  { name: 'Midtown South Lane', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-850, 3920], [-460, 3920], [-40, 3920], [420, 3920], [880, 3920], [1660, 3920]] },
  { name: 'Midtown North-South St 1', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-460, 1180], [-460, 1680], [-460, 2240], [-460, 2820], [-460, 3420], [-460, 4280]] },
  { name: 'Midtown North-South St 2', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-40, 1020], [-40, 1680], [-40, 2240], [-40, 2820], [-40, 3420], [-40, 4480]] },
  { name: 'Midtown North-South St 3', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[420, 960], [420, 1680], [420, 2240], [420, 2820], [420, 3420], [420, 4520]] },
  { name: 'Midtown North-South St 4', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[880, 1380], [880, 1680], [880, 2240], [880, 2820], [880, 3420], [880, 4480]] },
  { name: 'Midtown East St 5', width: 10, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[1380, 2020], [1380, 2820], [1380, 3420], [1380, 4440]] },

  // ===========================================================================
  // 5. PORT AREA (Wide Truck-Friendly Industrial Access & Warehouse Roads!)
  // ===========================================================================
  { name: 'Port North Warehouse Road', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-4120, -3320], [-3680, -3320], [-3220, -3320], [-2820, -3320]] },
  { name: 'Port South Dock Access Rd', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-4120, -2560], [-3680, -2560], [-3220, -2560], [-2760, -2560]] },
  { name: 'Port Cargo Cross Rd West', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3880, -3380], [-3880, -2920], [-3880, -2500]] },
  { name: 'Port Cargo Cross Rd Mid', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3520, -3420], [-3520, -2880], [-3520, -2420]] },
  { name: 'Port Logistics Gate Rd', width: 12, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-2860, -3480], [-2860, -2920], [-2860, -2420]] },
  { name: 'Port Industrial Link N', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-2860, -3220], [-2380, -3180], [-1860, -3140], [-1460, -3080]] },
  { name: 'Port Industrial Cross E', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-2380, -3820], [-2380, -3180], [-2380, -2520]] },
  { name: 'Port East Yard Connector', width: 11, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-1860, -3880], [-1860, -3140], [-1860, -2280]] },
  { name: 'Port West Pier Spine', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-4120, -3320], [-4120, -2950], [-4120, -2560]] },
  { name: 'Hills-Port Ridge Connector', width: 10.5, closed: false, traffic: true, lamps: false, mountain: true, isInternal: true,
    points: [[-1460, -3080], [-1560, -3240], [-1680, -3380]] },

  // ===========================================================================
  // 6. HILLS & NATURE (Organic Terrain-Following Curved Mountain Roads — NO Grids!)
  // ===========================================================================
  { name: 'Hills West Pine Ridge Drive', width: 10, closed: false, traffic: true, lamps: false, mountain: true, isInternal: true,
    points: [[-1450, -4550], [-1420, -4240], [-1150, -3950], [-1340, -3620], [-1680, -3380], [-2120, -3520]] },
  { name: 'Hills East Lagoon Overlook', width: 10, closed: false, traffic: true, lamps: false, mountain: true, isInternal: true,
    points: [[1180, -4280], [1420, -4480], [1620, -4720], [1720, -4920]] },
  { name: 'Hills Summit Valley Pass', width: 9.5, closed: false, traffic: false, lamps: false, mountain: true, isInternal: true,
    points: [[-620, -4580], [-240, -4320], [180, -4250], [560, -4380], [780, -4620]] },

  // ===========================================================================
  // 7. BEACH & LIGHTHOUSE (Coastal Connecting Roads & Sandy Beach Access Spurs!)
  // ===========================================================================
  { name: 'Beach Coastal Promenade Rd', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[3650, 1050], [3600, 1780], [3620, 2450], [3560, 3120], [3360, 3720], [3150, 4050]] },
  { name: 'Beach North Cove Access', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2820, 1460], [3260, 1480], [3620, 1520], [4280, 1580]] },
  { name: 'Beach Central Access Spur', width: 9.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[2620, 2120], [3140, 2140], [3610, 2160], [4420, 2220]] },
  { name: 'Beach South Cove Access', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[2780, 2960], [3580, 2960], [4240, 2980]] },
  { name: 'Lighthouse North Beach Lane', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true, terminalEnd: true,
    points: [[3980, 420], [4340, 460], [4560, 500]] },

  // ===========================================================================
  // 8. AIRPORT PERIMETER & SW SECTOR (Preserves Runways 100%, Adds Cargo & Access Roads!)
  // ===========================================================================
  { name: 'Airport North Cargo Service Rd', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3780, 1780], [-3260, 1920], [-2680, 1940], [-2120, 1980]] },
  { name: 'Airport West Hangar Access', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3780, 1780], [-3780, 2480], [-3780, 3280]] },
  { name: 'Airport South Perimeter Rd', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-3780, 3280], [-3180, 3320], [-2480, 3340], [-1650, 3360], [-850, 3420]] },
  { name: 'SW Coastal Village Lane', width: 9.5, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-3320, 3760], [-2650, 3760], [-1650, 3760], [-850, 3780]] },
  { name: 'SW Airport South Connector 1', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-2650, 3340], [-2650, 3760], [-2650, 4050]] },
  { name: 'SW Airport South Connector 2', width: 10, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-1650, 3360], [-1650, 3760], [-1650, 4180]] },
  { name: 'SW Coast West Access', width: 10, closed: false, traffic: false, lamps: true, isInternal: true,
    points: [[-4320, 2320], [-4050, 2380], [-3780, 2480]] },
  { name: 'Airport East Perimeter Blvd', width: 11, closed: false, traffic: true, lamps: true, isInternal: true,
    points: [[-720, 1680], [-720, 2240], [-720, 2820], [-720, 3420], [-850, 3920]] }
];

// Spatial hash grid of road cells (cell size = 18m) so buildings & trees align crisply right beside EVERY street without overlapping asphalt!
const ROAD_CELL_SIZE = 18;
const ARTERIAL_CELL_SIZE = 10;
const roadCellSet = new Set();
const arterialCellSet = new Set();

function markRoadFootprint(x, z, radius, isGridRoad = false) {
  const rCells = Math.ceil(radius / ROAD_CELL_SIZE);
  const cx = Math.floor(x / ROAD_CELL_SIZE);
  const cz = Math.floor(z / ROAD_CELL_SIZE);
  for (let dx = -rCells; dx <= rCells; dx++) {
    for (let dz = -rCells; dz <= rCells; dz++) {
      roadCellSet.add(`${cx + dx},${cz + dz}`);
    }
  }
  // Track non-grid curved arterial highways & roundabouts at tighter 10m resolution so planned urban plots sit snugly beside grid streets without ever clipping diagonal highways!
  if (!isGridRoad) {
    const aCells = Math.ceil(radius / ARTERIAL_CELL_SIZE);
    const acx = Math.floor(x / ARTERIAL_CELL_SIZE);
    const acz = Math.floor(z / ARTERIAL_CELL_SIZE);
    for (let dx = -aCells; dx <= aCells; dx++) {
      for (let dz = -aCells; dz <= aCells; dz++) {
        arterialCellSet.add(`${acx + dx},${acz + dz}`);
      }
    }
  }
}

export function isNearRoad(x, z) {
  const cx = Math.floor(x / ROAD_CELL_SIZE);
  const cz = Math.floor(z / ROAD_CELL_SIZE);
  return roadCellSet.has(`${cx},${cz}`);
}

export function isNearArterialRoad(x, z) {
  const cx = Math.floor(x / ARTERIAL_CELL_SIZE);
  const cz = Math.floor(z / ARTERIAL_CELL_SIZE);
  return arterialCellSet.has(`${cx},${cz}`);
}

// Zebra crossing texture for major intersections
function createZebraTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(245, 247, 250, 0.88)';
  for (let x = 14; x < 244; x += 32) {
    ctx.fillRect(x, 18, 16, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates all curved 3D Road Ribbons with sloped terrain-hugging embankment shoulders,
 * Iconic Cable-Stayed Central Bridge & Arched River/Cove Viaducts,
 * Detailed Indian Roundabouts & Intersections, Mountain Guardrails & Instanced Street Lamps!
 */
export function buildCurvedRoadNetwork(scene) {
  clearRegisteredBridges();
  roadCellSet.clear();
  arterialCellSet.clear();

  const networkGroup = new THREE.Group();
  const trafficRoutes = [];
  const mapRoadPolylines = [];
  const roadRecords = [];
  const bridgeRecords = [];
  const intersectionRecords = [];
  const roundaboutRecords = [];
  const builtRoadSamples = []; // Canonical sampled network for exact endpoint snapping & connectivity graph
  let roadSeq = 0;
  let bridgeSeq = 0;
  let clippedCount = 0;
  let droppedCount = 0;

  const baseRoadTex = getRoadTexture();
  const localStreetTex = getLocalStreetTexture();
  const asphaltBumpTex = getAsphaltBumpTexture();
  const asphaltRoughTex = getAsphaltRoughnessTexture();
  const concreteBumpTex = getPlasterBumpTexture();
  const curbTex = getCurbTexture();
  const bwCurbTex = getBWCurbTexture();
  const bwCurbMat = new THREE.MeshStandardMaterial({
    map: bwCurbTex,
    bumpMap: concreteBumpTex,
    bumpScale: 0.04,
    roughness: 0.82
  });
  const medianHedgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.90
  });
  const MEDIAN_HEDGE_COLORS = [0x2e662b, 0x3b7a33, 0x255824, 0x4b8036];
  // Junction exclusion list so divided highway medians leave clean open crossings at intersections & roundabouts!
  const junctionClearZones = [
    { x: 620, z: 1050, r: 34 },
    { x: 280, z: -720, r: 34 },
    { x: -1150, z: 1450, r: 32 },
    { x: -3250, z: -2850, r: 32 },
    { x: 3650, z: 1050, r: 32 },
    { x: 220, z: -1750, r: 44 },
    { x: 1350, z: 760, r: 40 },
    { x: -2450, z: 180, r: 40 },
    // Key internal grid intersections crossing divided major highways!
    { x: 2640, z: -2100, r: 28 },
    { x: 2980, z: -2150, r: 28 },
    { x: 3760, z: -2250, r: 28 },
    { x: 4120, z: -2300, r: 28 },
    { x: -920, z: -1750, r: 28 },
    { x: -520, z: -1750, r: 28 },
    { x: -140, z: -1750, r: 28 },
    { x: 660, z: -1740, r: 28 },
    { x: 1080, z: -1730, r: 28 },
    { x: 1460, z: -1720, r: 28 },
    { x: 1780, z: 740, r: 28 },
    { x: 2180, z: 730, r: 28 },
    { x: 2560, z: 720, r: 28 },
    { x: 420, z: 960, r: 28 },
    { x: -40, z: 1020, r: 28 }
  ];
  const isNearJunction = (px, pz) => {
    for (let j = 0; j < junctionClearZones.length; j++) {
      const jz = junctionClearZones[j];
      if ((px - jz.x) ** 2 + (pz - jz.z) ** 2 < jz.r * jz.r) return true;
    }
    return false;
  };
  const roadMat = new THREE.MeshStandardMaterial({
    map: baseRoadTex,
    bumpMap: asphaltBumpTex,
    bumpScale: 0.12,
    roughnessMap: asphaltRoughTex,
    roughness: 0.92,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const localRoadMat = new THREE.MeshStandardMaterial({
    map: localStreetTex,
    bumpMap: asphaltBumpTex,
    bumpScale: 0.10,
    roughnessMap: asphaltRoughTex,
    roughness: 0.92,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x6f757e,
    bumpMap: asphaltBumpTex,
    bumpScale: 0.09,
    roughness: 0.90,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: 0xb0bac5, bumpMap: concreteBumpTex, bumpScale: 0.06, roughness: 0.80 });
  const bridgeArchMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, bumpMap: concreteBumpTex, bumpScale: 0.05, roughness: 0.72, metalness: 0.25 });
  const pylonWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.12 });
  const cableSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.75 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.42 });
  const mountainRailMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.65 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const stoneAbutmentMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xff9933, roughness: 0.5 });
  const greenFlagMat = new THREE.MeshStandardMaterial({ color: 0x138808, roughness: 0.5 });

  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.72 });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e4,
    emissive: 0xffdf8e,
    emissiveIntensity: 0.25,
    roughness: 0.28
  });

  const pillarGeo = new THREE.CylinderGeometry(1.15, 1.45, 26, 8);
  const pierCapGeo = new THREE.BoxGeometry(1, 1.35, 3.2);
  const cableGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 5);

  // ===========================================================================
  // SMARTRENDER SPATIAL ROAD CHUNKS (480m × 480m, aligned 1:1 with Terrain Tiles!)
  // Retires full-world monolithic road rendering: ONLY road chunks inside the
  // camera frustum & view range are rendered, while 100% of road physics stay active!
  // ===========================================================================
  const ROAD_CHUNK_SIZE = 480;
  const roadChunks = new Map();

  function getRoadChunk(wx, wz) {
    const cx = Math.floor(wx / ROAD_CHUNK_SIZE);
    const cz = Math.floor(wz / ROAD_CHUNK_SIZE);
    const key = `${cx},${cz}`;
    let ch = roadChunks.get(key);
    if (!ch) {
      const group = new THREE.Group();
      group.name = `RoadChunk_${key}`;
      group.visible = false; // Controlled dynamically by SmartRender!
      ch = {
        key,
        cx,
        cz,
        centerX: (cx + 0.5) * ROAD_CHUNK_SIZE,
        centerZ: (cz + 0.5) * ROAD_CHUNK_SIZE,
        group,
        majorBuf: { pos: [], uvs: [], idx: [], vCount: 0 },
        localBuf: { pos: [], uvs: [], idx: [], vCount: 0 },
        shBuf: { pos: [], idx: [], vCount: 0 },
        lamps: [],
        twinLamps: [],
        medianCurbs: [],
        medianHedges: [],
        sideCurbs: [],
        powerWires: [],
        minY: Infinity,
        maxY: -Infinity,
        box: null,
        sphere: null
      };
      roadChunks.set(key, ch);
    }
    return ch;
  }

  function noteChunkY(ch, yMin, yMax = yMin) {
    if (yMin < ch.minY) ch.minY = yMin;
    if (yMax > ch.maxY) ch.maxY = yMax;
  }

  // Protected landmark & shoreline validator for internal city streets (never cuts water, runways, safehouse or pumps!)
  function isSafeInternalLand(x, z) {
    if (getLandMask(x, z) < 38) return false;
    if (getTerrainHeight(x, z) < 2.25) return false;
    if (x > -3540 && x < -760 && z > 2010 && z < 3120) return false; // Airport runways & apron
    if (x > 3308 && x < 3716 && z > -2565 && z < -2475) return false; // Safehouse & Colony Row Houses
    if ((x + 2150) ** 2 + (z - 180) ** 2 < 92 * 92) return false;     // Azadpur Sabzi Bazar courtyard
    if ((x - 565) ** 2 + (z - 725) ** 2 < 42 * 42) return false;      // Central Petrol Pump
    if ((x - 260) ** 2 + (z + 800) ** 2 < 42 * 42) return false;      // Corporate Petrol Pump
    if ((x + 2080) ** 2 + (z - 260) ** 2 < 42 * 42) return false;     // Mandi Petrol Pump
    if ((x - 1260) ** 2 + (z - 810) ** 2 < 42 * 42) return false;     // Retail Petrol Pump
    if ((x - 5160) ** 2 + (z + 340) ** 2 < 85 * 85) return false;     // Lighthouse headland
    if ((x - 4320) ** 2 + (z - 4120) ** 2 < 75 * 75) return false;    // SE Sea Fort headland
    return true;
  }

  function processRoadPoints(def, pts) {
    if (pts.length < 2) return;
    const halfW = def.width * 0.5;
    const isInternal = !!def.isInternal;
    const stepLen = isInternal ? 24 : 20;

    if (!isInternal) {
      const bridgeProfile = pts.map((pt) => (pt.isBridge ? pt.y : -Infinity));
      const maxBridgeRise = stepLen * 0.075;
      for (let sweep = 0; sweep < 16; sweep++) {
        for (let i = 1; i < pts.length; i++) {
          if (bridgeProfile[i - 1] > -Infinity) {
            bridgeProfile[i] = Math.max(bridgeProfile[i], bridgeProfile[i - 1] - maxBridgeRise);
          }
        }
        for (let i = pts.length - 2; i >= 0; i--) {
          if (bridgeProfile[i + 1] > -Infinity) {
            bridgeProfile[i] = Math.max(bridgeProfile[i], bridgeProfile[i + 1] - maxBridgeRise);
          }
        }
        if (def.closed && pts.length > 2) {
          const last = pts.length - 1;
          const seam = Math.max(bridgeProfile[0], bridgeProfile[last]);
          bridgeProfile[0] = seam;
          bridgeProfile[last] = seam;
        }
      }
      for (let i = 0; i < pts.length; i++) {
        if (bridgeProfile[i] > pts[i].y) pts[i].y = bridgeProfile[i];
      }
    }

    const startAnchorY = !def.closed && !pts[0].isBridge
      ? Math.max(pts[0].terrainY + 0.34, getRoadSurfaceHeight(pts[0].x, pts[0].z, pts[0].terrainY))
      : null;
    const endIdxLast = pts.length - 1;
    const endAnchorY = !def.closed && !pts[endIdxLast].isBridge
      ? Math.max(pts[endIdxLast].terrainY + 0.34, getRoadSurfaceHeight(pts[endIdxLast].x, pts[endIdxLast].z, pts[endIdxLast].terrainY))
      : null;

    const smoothPasses = isInternal ? 12 : 22;
    for (let pass = 0; pass < smoothPasses; pass++) {
      const nextY = pts.map((pt) => pt.y);
      for (let i = 0; i < pts.length; i++) {
        if (i === 0 && startAnchorY !== null) {
          nextY[i] = startAnchorY;
          continue;
        }
        if (i === endIdxLast && endAnchorY !== null) {
          nextY[i] = endAnchorY;
          continue;
        }
        const iPrev = def.closed ? (i - 1 + pts.length - 1) % (pts.length - 1) : Math.max(0, i - 1);
        const iNext = def.closed ? (i + 1) % (pts.length - 1) : Math.min(pts.length - 1, i + 1);
        const avg = pts[iPrev].y * 0.25 + pts[i].y * 0.5 + pts[iNext].y * 0.25;
        const minSafe = pts[i].isBridge ? (def.signatureBridge ? 12.2 : 9.8) : pts[i].terrainY + (isInternal ? 0.24 : 0.28);
        nextY[i] = Math.max(minSafe, avg);
      }
      for (let i = 0; i < pts.length; i++) pts[i].y = nextY[i];
      if (def.closed && pts.length > 1) pts[pts.length - 1].y = pts[0].y;
    }

    const yBias = isInternal ? -0.015 : 0;

    let accumDist = 0;
    const dirs = [];
    const rampWidths = [];
    const vCoords = [];
    const crossVerts = [];
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      tx /= tLen;
      tz /= tLen;
      const rx = -tz;
      const rz = tx;
      dirs.push({ tx, tz, rx, rz });
      const lift = Math.max(0, curr.y - curr.terrainY);
      const rampW = Math.max(isInternal ? 2.4 : 3.4, Math.min(7.5, lift * 2.6));
      rampWidths.push(rampW);
      if (i > 0) accumDist += Math.hypot(curr.x - pts[i - 1].x, curr.z - pts[i - 1].z);
      vCoords.push(accumDist / (isInternal ? 18 : 24));

      const isBridgeNode = !isInternal && curr.y > curr.terrainY + 1.8;
      const outerW = isBridgeNode ? (halfW + 1.2) : (halfW + rampW);
      const skirtW = outerW + 0.4;
      const leftOuterY = isBridgeNode
        ? curr.y - 0.75
        : Math.min(curr.y - 0.03, getTerrainHeight(curr.x - rx * outerW, curr.z - rz * outerW) - 0.02);
      const rightOuterY = isBridgeNode
        ? curr.y - 0.75
        : Math.min(curr.y - 0.03, getTerrainHeight(curr.x + rx * outerW, curr.z + rz * outerW) - 0.02);
      crossVerts.push({
        lx: curr.x - rx * halfW, ly: curr.y + yBias, lz: curr.z - rz * halfW,
        rx: curr.x + rx * halfW, ry: curr.y + yBias, rz: curr.z + rz * halfW,
        sh: [
          curr.x - rx * skirtW, leftOuterY - 1.15, curr.z - rz * skirtW,
          curr.x - rx * outerW, leftOuterY, curr.z - rz * outerW,
          curr.x - rx * (halfW - 0.08), curr.y + yBias - 0.018, curr.z - rz * (halfW - 0.08),
          curr.x + rx * (halfW - 0.08), curr.y + yBias - 0.018, curr.z + rz * (halfW - 0.08),
          curr.x + rx * outerW, rightOuterY, curr.z + rz * outerW,
          curr.x + rx * skirtW, rightOuterY - 1.15, curr.z + rz * skirtW
        ]
      });
    }

    const bridgeSpans = [];
    let spanStart = -1;
    const mapPoly = [];

    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const { tx, tz, rx, rz } = dirs[i];
      const rampW = rampWidths[i];
      if (i % 2 === 0 || i === pts.length - 1) mapPoly.push([curr.x, curr.z]);

      markRoadFootprint(curr.x, curr.z, halfW + (isInternal ? 9.5 : 11.5), isInternal || def.name === 'Residency Colony Street');

      if (i < pts.length - 1) {
        const nxt = pts[i + 1];
        const segMidX = (curr.x + nxt.x) * 0.5;
        const segMidZ = (curr.z + nxt.z) * 0.5;
        const rch = getRoadChunk(segMidX, segMidZ);
        noteChunkY(rch, Math.min(curr.y, nxt.y) - 2, Math.max(curr.y, nxt.y) + 4);

        // Emit this road segment's asphalt quad directly into its 480m Spatial Road Chunk!
        const tBuf = isInternal ? rch.localBuf : rch.majorBuf;
        const cv0 = crossVerts[i];
        const cv1 = crossVerts[i + 1];
        const vb = tBuf.vCount;
        tBuf.pos.push(
          cv0.lx, cv0.ly, cv0.lz,
          cv0.rx, cv0.ry, cv0.rz,
          cv1.lx, cv1.ly, cv1.lz,
          cv1.rx, cv1.ry, cv1.rz
        );
        tBuf.uvs.push(0, vCoords[i], 1, vCoords[i], 0, vCoords[i + 1], 1, vCoords[i + 1]);
        tBuf.idx.push(vb, vb + 1, vb + 2, vb + 1, vb + 3, vb + 2);
        tBuf.vCount += 4;

        // Emit this road segment's sloped shoulder skirts into the same chunk!
        const sBuf = rch.shBuf;
        const sb = sBuf.vCount;
        const sn = sb + 6;
        sBuf.pos.push(...cv0.sh, ...cv1.sh);
        sBuf.idx.push(
          sb, sb + 1, sn, sb + 1, sn + 1, sn,
          sb + 1, sb + 2, sn + 1, sb + 2, sn + 2, sn + 1,
          sb + 3, sb + 4, sn + 3, sb + 4, sn + 4, sn + 3,
          sb + 4, sb + 5, sn + 4, sb + 5, sn + 5, sn + 4
        );
        sBuf.vCount += 12;

        const segOverWater = !isInternal && (curr.y > curr.terrainY + 1.7 || nxt.y > nxt.terrainY + 1.7);
        const segRampW = (rampW + rampWidths[i + 1]) * 0.5;

        registerRoadSurfaceSegment(
          curr.x, curr.y, curr.z,
          nxt.x, nxt.y, nxt.z,
          halfW,
          segRampW,
          segOverWater
        );

        if (segOverWater) {
          if (spanStart === -1) spanStart = i;
          const deckY = (curr.y + nxt.y) * 0.5;
          registerBridgeSegment(curr.x, curr.y, curr.z, nxt.x, nxt.y, nxt.z, def.width + 2.8);

          const segLen = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
          const midX = segMidX;
          const midZ = segMidZ;
          const yaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
          const pitch = -Math.atan2(nxt.y - curr.y, segLen);

          const segGroup = new THREE.Group();
          segGroup.position.set(midX, deckY, midZ);
          segGroup.rotation.order = 'YXZ';
          segGroup.rotation.y = yaw;
          segGroup.rotation.x = pitch;

          const deckSlab = new THREE.Mesh(
            new THREE.BoxGeometry(def.width + 2.4, 1.35, segLen + 0.6),
            bridgeConcreteMat
          );
          deckSlab.position.y = -0.72;
          segGroup.add(deckSlab);

          [-halfW - 0.65, halfW + 0.65].forEach((sideX) => {
            const walk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, segLen + 0.4), bridgeConcreteMat);
            walk.position.set(sideX, 0.14, 0);
            segGroup.add(walk);

            const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, segLen + 0.4), railMat);
            topRail.position.set(sideX + Math.sign(sideX) * 0.42, 1.15, 0);
            segGroup.add(topRail);

            const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, segLen + 0.4), railMat);
            midRail.position.set(sideX + Math.sign(sideX) * 0.42, 0.65, 0);
            segGroup.add(midRail);
          });
          rch.group.add(segGroup);
          noteChunkY(rch, deckY - 16, deckY + 12);

          if ((i - spanStart) % 3 === 1) {
            const cap = new THREE.Mesh(pierCapGeo, bridgeConcreteMat);
            cap.scale.set(def.width + 1.2, 1, 1);
            cap.position.set(midX, deckY - 1.9, midZ);
            cap.rotation.y = yaw;
            rch.group.add(cap);

            [-halfW * 0.62, halfW * 0.62].forEach((sideX) => {
              const pMesh = new THREE.Mesh(pillarGeo, pillarMat);
              pMesh.position.set(midX + rx * sideX, deckY - 14.5, midZ + rz * sideX);
              rch.group.add(pMesh);
            });
          }

          if ((i - spanStart) % 3 === 0) {
            [-halfW - 0.75, halfW + 0.75].forEach((sideX) => {
              rch.lamps.push({
                x: midX + rx * sideX,
                y: deckY + 0.25,
                z: midZ + rz * sideX,
                rotY: yaw + (sideX > 0 ? Math.PI : 0)
              });
            });
          }
        } else {
          if (spanStart !== -1) {
            bridgeSpans.push({ start: spanStart, end: i });
            spanStart = -1;
          }

          if (def.mountain && i % 2 === 0) {
            const segLen = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
            const midX = segMidX;
            const midZ = segMidZ;
            const yaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
            const pitch = -Math.atan2(nxt.y - curr.y, segLen);
            const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, segLen + 0.5), mountainRailMat);
            gRail.position.set(midX + rx * (halfW + 0.65), (curr.y + nxt.y) * 0.5 + 0.55, midZ + rz * (halfW + 0.65));
            gRail.rotation.order = 'YXZ';
            gRail.rotation.y = yaw;
            gRail.rotation.x = pitch;
            rch.group.add(gRail);
          }

          const isDividedBoulevard = !isInternal && def.width >= 15 && !def.mountain && curr.terrainY > 2.6;
          const segLen = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
          const midX = segMidX;
          const midZ = segMidZ;
          const midY = (curr.y + nxt.y) * 0.5;
          const segYaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
          const segPitch = -Math.atan2(nxt.y - curr.y, segLen);

          if (isDividedBoulevard && !isNearJunction(midX, midZ)) {
            rch.medianCurbs.push({ x: midX, y: midY + 0.16, z: midZ, yaw: segYaw, pitch: segPitch, len: segLen + 0.45 });
            const hSteps = Math.max(2, Math.floor(segLen / 3.4));
            for (let hs = 0; hs < hSteps; hs++) {
              const ht = (hs + 0.5) / hSteps;
              rch.medianHedges.push({
                x: curr.x + (nxt.x - curr.x) * ht,
                y: curr.y + (nxt.y - curr.y) * ht + 0.46,
                z: curr.z + (nxt.z - curr.z) * ht,
                yaw: segYaw + hs * 0.7,
                sx: 0.52 + ((i + hs) % 3) * 0.08,
                sy: 0.54 + ((i * 2 + hs) % 3) * 0.10,
                sz: 1.35 + ((i + hs) % 2) * 0.25,
                cIdx: (i + hs) % 4
              });
            }
            if (def.lamps && i % 4 === 1) {
              rch.twinLamps.push({ x: midX, y: midY + 0.24, z: midZ, rotY: segYaw });
              noteChunkY(rch, midY, midY + 11);
            }
          } else if (def.lamps && i % (isInternal ? 6 : 4) === 2 && curr.terrainY > 2.5) {
            const sideDist = halfW + rampW + 0.45;
            const side = (i % (isInternal ? 12 : 8) === 2) ? sideDist : -sideDist;
            const lx = curr.x + rx * side;
            const lz = curr.z + rz * side;
            const ly = getTerrainHeight(lx, lz) - 0.15;
            const yaw = Math.atan2(tx, tz);
            const lch = getRoadChunk(lx, lz);
            lch.lamps.push({ x: lx, y: ly, z: lz, rotY: yaw + (side > 0 ? Math.PI : 0) });
            noteChunkY(lch, ly, ly + 9);

            const wireStride = isInternal ? 12 : 8;
            if (i >= wireStride && pts[i - wireStride]) {
              const pPrev = pts[i - wireStride];
              const dPrev = dirs[i - wireStride];
              const prevDist = halfW + rampWidths[i - wireStride] + 0.45;
              const px = pPrev.x + dPrev.rx * (side > 0 ? prevDist : -prevDist);
              const pz = pPrev.z + dPrev.rz * (side > 0 ? prevDist : -prevDist);
              if (Math.hypot(lx - px, lz - pz) < 155) {
                const py = getTerrainHeight(px, pz) + 6.95;
                const cy = ly + 7.10;
                const mx = (px + lx) * 0.5;
                const mz = (pz + lz) * 0.5;
                const sagY = (py + cy) * 0.5 - 1.15;
                const wch = getRoadChunk(mx, mz);
                [-0.38, 0.38].forEach((wOff) => {
                  wch.powerWires.push(
                    px + rx * wOff, py, pz + rz * wOff,
                    mx + rx * wOff, sagY, mz + rz * wOff,
                    mx + rx * wOff, sagY, mz + rz * wOff,
                    lx + rx * wOff, cy, lz + rz * wOff
                  );
                });
              }
            }
          }

          if (!def.mountain && def.width >= 12 && !isInternal && curr.terrainY > 2.5 && !isNearJunction(midX, midZ)) {
            const curbOff = halfW + 0.20;
            [-curbOff, curbOff].forEach((cSide) => {
              rch.sideCurbs.push({
                x: midX + rx * cSide,
                y: midY + 0.08,
                z: midZ + rz * cSide,
                yaw: segYaw,
                pitch: segPitch,
                len: segLen + 0.35
              });
            });
          }
        }
      }
    }
    if (spanStart !== -1) bridgeSpans.push({ start: spanStart, end: pts.length - 1 });

    bridgeSpans.forEach((span) => {
      const spanLenPts = span.end - span.start;
      if (spanLenPts < 3) return;

      [span.start, span.end].forEach((endIdx) => {
        const pt = pts[endIdx];
        const d = dirs[endIdx];
        const yaw = Math.atan2(d.tx, d.tz);
        const abut = new THREE.Mesh(new THREE.BoxGeometry(def.width + 5.5, 12, 9), stoneAbutmentMat);
        abut.position.set(pt.x, pt.y - 6.35, pt.z);
        abut.rotation.y = yaw;
        const ach = getRoadChunk(pt.x, pt.z);
        ach.group.add(abut);
        noteChunkY(ach, pt.y - 12, pt.y + 4);
      });

      if (def.signatureBridge && spanLenPts >= 8) {
        const pylonIndices = [
          Math.floor(span.start + spanLenPts * 0.30),
          Math.floor(span.start + spanLenPts * 0.70)
        ];

        pylonIndices.forEach((pIdx) => {
          const p = pts[pIdx];
          const d = dirs[pIdx];
          const yaw = Math.atan2(d.tx, d.tz);
          const pylonH = 38;
          const pch = getRoadChunk(p.x, p.z);

          const pGroup = new THREE.Group();
          pGroup.position.set(p.x, p.y, p.z);
          pGroup.rotation.y = yaw;

          [-halfW - 1.2, halfW + 1.2].forEach((sideX) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(2.1, pylonH + 14, 2.8), pylonWhiteMat);
            leg.position.set(sideX * 0.82, pylonH * 0.5 - 7, 0);
            leg.rotation.z = sideX > 0 ? 0.14 : -0.14;
            leg.castShadow = true;
            pGroup.add(leg);
          });

          const midBeam = new THREE.Mesh(new THREE.BoxGeometry(def.width + 1.5, 2.2, 2.2), pylonWhiteMat);
          midBeam.position.set(0, 14, 0);
          pGroup.add(midBeam);

          const topCrown = new THREE.Mesh(new THREE.BoxGeometry(6.8, 5.2, 3.2), pylonWhiteMat);
          topCrown.position.set(0, pylonH - 2, 0);
          pGroup.add(topCrown);

          const topSaffron = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 3.4), saffronMat);
          topSaffron.position.set(0, pylonH + 1.0, 0);
          pGroup.add(topSaffron);

          const topGreen = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 3.4), greenFlagMat);
          topGreen.position.set(0, pylonH - 4.8, 0);
          pGroup.add(topGreen);

          pch.group.add(pGroup);
          noteChunkY(pch, p.y - 14, p.y + pylonH + 4);

          const topWorld = new THREE.Vector3(p.x, p.y + pylonH - 3.5, p.z);
          const cableRange = Math.min(7, Math.floor(spanLenPts * 0.35));
          for (let offset = -cableRange; offset <= cableRange; offset++) {
            if (offset === 0) continue;
            const targetIdx = pIdx + offset;
            if (targetIdx < span.start || targetIdx > span.end) continue;
            const tp = pts[targetIdx];
            const td = dirs[targetIdx];
            [-halfW - 0.6, halfW + 0.6].forEach((sideX) => {
              const anchor = new THREE.Vector3(tp.x + td.rx * sideX, tp.y + 0.6, tp.z + td.rz * sideX);
              const startPt = topWorld.clone().add(new THREE.Vector3(d.rx * (sideX > 0 ? 1.8 : -1.8), -Math.abs(offset) * 0.9, d.rz * (sideX > 0 ? 1.8 : -1.8)));
              const vec = anchor.clone().sub(startPt);
              const len = vec.length();
              const cab = new THREE.Mesh(cableGeo, cableSteelMat);
              cab.scale.set(1, len, 1);
              cab.position.copy(startPt).addScaledVector(vec, 0.5);
              cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.normalize());
              pch.group.add(cab);
            });
          }
        });
      } else if (spanLenPts >= 4) {
        const midIdx = Math.floor((span.start + span.end) * 0.5);
        const mp = pts[midIdx];
        const md = dirs[midIdx];
        const spanMeters = Math.hypot(pts[span.end].x - pts[span.start].x, pts[span.end].z - pts[span.start].z);
        const archRadius = Math.min(48, Math.max(16, spanMeters * 0.32));
        const yaw = Math.atan2(md.tx, md.tz);
        const ach = getRoadChunk(mp.x, mp.z);

        [-halfW + 0.4, halfW - 0.4].forEach((sideX) => {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(archRadius, 0.95, 6, 18, Math.PI),
            bridgeArchMat
          );
          arch.position.set(mp.x + md.rx * sideX, mp.y - archRadius * 0.88, mp.z + md.rz * sideX);
          arch.rotation.y = yaw + Math.PI / 2;
          ach.group.add(arch);
        });
        noteChunkY(ach, mp.y - 10, mp.y + archRadius * 0.25);
      }
    });

    roadSeq++;
    const roadId = `road_${String(roadSeq).padStart(3, '0')}`;
    const roadTier = isInternal ? 'street' : (def.mountain ? 'mountain' : (def.width >= 15 ? 'highway' : 'avenue'));
    const midPt = pts[Math.floor(pts.length * 0.5)];
    const roadDistrict = getDistrictAt(midPt.x, midPt.z);

    // Collect unique SmartRender chunk keys spanned by this road
    const chunkKeySet = new Set();
    let roadLengthMeters = 0;
    for (let i = 0; i < pts.length; i++) {
      chunkKeySet.add(`${Math.floor(pts[i].x / ROAD_CHUNK_SIZE)},${Math.floor(pts[i].z / ROAD_CHUNK_SIZE)}`);
      if (i > 0) roadLengthMeters += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }

    // Export every bridge span as a first-class WorldRegistry object!
    const roadBridgeSpans = [];
    bridgeSpans.forEach((span) => {
      if (span.end - span.start < 2) return;
      bridgeSeq++;
      const sPt = pts[span.start];
      const mPt = pts[Math.floor((span.start + span.end) * 0.5)];
      const ePt = pts[span.end];
      const bLen = Math.hypot(ePt.x - sPt.x, ePt.z - sPt.z);
      const bPts = [];
      for (let k = span.start; k <= span.end; k++) {
        bPts.push([pts[k].x, pts[k].z]);
      }
      const bRec = {
        id: `bridge_${String(bridgeSeq).padStart(3, '0')}`,
        name: `${def.name} Bridge`,
        subType: def.signatureBridge ? 'cable_stayed' : 'arched_viaduct',
        roadId,
        districtId: getDistrictAt(mPt.x, mPt.z).id,
        x: mPt.x,
        y: mPt.y,
        z: mPt.z,
        rotY: Math.atan2(ePt.x - sPt.x, ePt.z - sPt.z),
        width: def.width,
        depth: bLen,
        height: def.signatureBridge ? 38 : 14,
        startX: sPt.x,
        startZ: sPt.z,
        endX: ePt.x,
        endZ: ePt.z,
        lengthMeters: Math.round(bLen),
        pts: bPts,
        chunkKey: `${Math.floor(mPt.x / ROAD_CHUNK_SIZE)},${Math.floor(mPt.z / ROAD_CHUNK_SIZE)}`,
        assetRef: 'buildCurvedRoadNetwork'
      };
      bridgeRecords.push(bRec);
      roadBridgeSpans.push(bRec.id);
    });

    const mapPolyEntry = {
      id: roadId,
      name: def.name,
      width: def.width,
      tier: roadTier,
      closed: !!def.closed,
      pts: mapPoly,
      bridgeSpans: roadBridgeSpans
    };
    mapRoadPolylines.push(mapPolyEntry);

    roadRecords.push({
      id: roadId,
      name: def.name,
      subType: roadTier,
      tier: roadTier,
      width: def.width,
      depth: Math.round(roadLengthMeters),
      height: 0.4,
      closed: !!def.closed,
      terminalStart: !!def.terminalStart,
      terminalEnd: !!def.terminalEnd,
      districtId: roadDistrict.id,
      x: midPt.x,
      y: midPt.y,
      z: midPt.z,
      rotY: 0,
      lengthMeters: Math.round(roadLengthMeters),
      pts: mapPoly,
      bridgeIds: roadBridgeSpans,
      chunkKeys: Array.from(chunkKeySet),
      chunkKey: `${Math.floor(midPt.x / ROAD_CHUNK_SIZE)},${Math.floor(midPt.z / ROAD_CHUNK_SIZE)}`,
      connectedRoadIds: [],
      assetRef: 'buildCurvedRoadNetwork'
    });

    builtRoadSamples.push({
      id: roadId,
      name: def.name,
      closed: !!def.closed,
      terminalStart: !!def.terminalStart,
      terminalEnd: !!def.terminalEnd,
      pts: pts.map((p) => ({ x: p.x, z: p.z, y: p.y }))
    });

    if (def.traffic && pts.length >= 4) {
      trafficRoutes.push({
        id: roadId,
        name: def.name,
        closed: def.closed,
        width: def.width,
        points: pts
      });
    }
  }

  // Helper: smoothly snaps open road endpoints onto the nearest existing road centerline (eliminating dangling gaps!)
  function snapOpenEndpoints(rawPts, def, allowWaterBridge = false) {
    if (def.closed || rawPts.length < 2 || builtRoadSamples.length === 0) return rawPts;
    const isInternal = !!def.isInternal;
    const stepLen = isInternal ? 22 : 20;
    const maxSnapDist = isInternal ? 360 : 340;

    const findBestAnchor = (endPt, dirX, dirZ) => {
      let best = null;
      let bestScore = Infinity;
      for (let r = 0; r < builtRoadSamples.length; r++) {
        const sample = builtRoadSamples[r];
        for (let k = 0; k < sample.pts.length; k++) {
          const cand = sample.pts[k];
          const dx = cand.x - endPt.x;
          const dz = cand.z - endPt.z;
          const d = Math.hypot(dx, dz);
          if (d < 5 || d > maxSnapDist) continue;
          // Prefer continuing forward rather than sharp hairpins when multiple roads are nearby
          const dot = (dx * dirX + dz * dirZ) / d;
          if (dot < -0.55 && d > 55) continue;
          const score = d * (dot < 0 ? 1.35 : (1.0 - dot * 0.22));
          if (score < bestScore) {
            // Verify path between endPt and cand stays on safe dry land (or shallow bridgeable water for major roads)
            const steps = Math.max(2, Math.ceil(d / 20));
            let ok = true;
            for (let s = 1; s < steps; s++) {
              const t = s / steps;
              const mx = endPt.x + dx * t;
              const mz = endPt.z + dz * t;
              if (isInternal) {
                if (!isSafeInternalLand(mx, mz)) { ok = false; break; }
              } else if (!allowWaterBridge && getLandMask(mx, mz) < 16) {
                ok = false; break;
              }
            }
            if (ok) {
              bestScore = score;
              best = cand;
            }
          }
        }
      }
      return best;
    };

    const makeBridgePoints = (fromPt, toPt) => {
      const dist = Math.hypot(toPt.x - fromPt.x, toPt.z - fromPt.z);
      const count = Math.max(1, Math.ceil(dist / stepLen));
      const added = [];
      for (let s = 1; s <= count; s++) {
        const t = s / count;
        const nx = fromPt.x + (toPt.x - fromPt.x) * t;
        const nz = fromPt.z + (toPt.z - fromPt.z) * t;
        const ty = getTerrainHeight(nx, nz);
        const isOverW = !isInternal && ty < 2.2;
        const deckY = isOverW ? (def.signatureBridge ? 14.5 : 11.4) : ty + (isInternal ? 0.32 : 0.34);
        added.push({ x: nx, z: nz, y: deckY, terrainY: ty, isBridge: isOverW });
      }
      return added;
    };

    let result = rawPts;

    // Snap START if not an intentional terminal cul-de-sac
    if (!def.terminalStart) {
      const p0 = result[0];
      const p1 = result[1];
      const len0 = Math.hypot(p0.x - p1.x, p0.z - p1.z) || 1;
      const anchor = findBestAnchor(p0, (p0.x - p1.x) / len0, (p0.z - p1.z) / len0);
      if (anchor) {
        const ext = makeBridgePoints(p0, anchor).reverse();
        result = [...ext, ...result];
      }
    }

    // Snap END if not an intentional terminal cul-de-sac
    if (!def.terminalEnd) {
      const pN = result[result.length - 1];
      const pPrev = result[result.length - 2];
      const lenN = Math.hypot(pN.x - pPrev.x, pN.z - pPrev.z) || 1;
      const anchor = findBestAnchor(pN, (pN.x - pPrev.x) / lenN, (pN.z - pPrev.z) / lenN);
      if (anchor) {
        const ext = makeBridgePoints(pN, anchor);
        result = [...result, ...ext];
      }
    }

    return result;
  }

  // 1. Build ALL Existing Island 1 + Expanded Island 2/3 Major Highways & Inter-Island Bridges FIRST!
  //    Closed rings first so open highways & ocean bridges snap seamlessly to ring junctions!
  const allMajorDefs = [...ROAD_DEFINITIONS, ...EXPANDED_MAJOR_ROADS];
  const orderedMajorDefs = [
    ...allMajorDefs.filter((d) => d.closed),
    ...allMajorDefs.filter((d) => !d.closed)
  ];
  orderedMajorDefs.forEach((def) => {
    const ctrlPts = def.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(ctrlPts, def.closed, 'catmullrom', 0.48);
    const totalLen = curve.getLength();
    const stepLen = def.islandId && def.islandId > 1 ? 28 : 20;
    const samples = Math.max(14, Math.ceil(totalLen / stepLen));

    let pts = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      const terrainY = getTerrainHeight(p.x, p.z);
      const isOverWater = terrainY < 2.2;
      const deckHeight = def.signatureBridge ? 15.5 : 11.4;
      const rawY = isOverWater ? deckHeight : terrainY + 0.34;
      pts.push({ x: p.x, z: p.z, y: rawY, terrainY, isBridge: isOverWater });
    }
    pts = snapOpenEndpoints(pts, def, true);
    processRoadPoints(def, pts);
  });

  // 2. Build ALL Interconnected Internal Indian City Streets across all 3 Islands (+ Road-First Residency Urban Grid!)
  const residencyUrbanStreets = buildResidencyUrbanStreets();
  const allInternalDefs = [...INTERNAL_CITY_STREETS, ...residencyUrbanStreets, ...EXPANDED_INTERNAL_STREETS];
  const perimeterNames = new Set(['Residency West Perimeter Rd', 'Airport East Perimeter Blvd', 'Port West Pier Spine', 'Hills-Port Ridge Connector']);
  const orderedInternalDefs = [
    ...allInternalDefs.filter((d) => perimeterNames.has(d.name)),
    ...allInternalDefs.filter((d) => !perimeterNames.has(d.name))
  ];
  orderedInternalDefs.forEach((def) => {
    const ctrlPts = def.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(ctrlPts, false, 'catmullrom', 0.28);
    const totalLen = curve.getLength();
    const stepLen = def.islandId && def.islandId > 1 ? 30 : 24;
    const samples = Math.max(10, Math.ceil(totalLen / stepLen));

    let runs = [];
    let run = [];
    let blocked = 0;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      if (isSafeInternalLand(p.x, p.z)) {
        const terrainY = getTerrainHeight(p.x, p.z);
        run.push({ x: p.x, z: p.z, y: terrainY + 0.32, terrainY, isBridge: false });
      } else {
        blocked++;
        if (run.length >= 3) runs.push(run);
        run = [];
      }
    }
    if (run.length >= 3) runs.push(run);
    if (runs.length === 0) droppedCount++;
    else if (blocked > 0) clippedCount++;
    runs.forEach((seg) => {
      const snapped = snapOpenEndpoints(seg, def, false);
      processRoadPoints(def, snapped);
    });
  });

  // Compute real Road Connectivity Graph across the finalized network!
  let connectedOpenEnds = 0;
  let intentionalCulDeSacs = 0;
  let unconnectedGaps = 0;
  for (let i = 0; i < builtRoadSamples.length; i++) {
    const a = builtRoadSamples[i];
    const recA = roadRecords[i];
    const connSet = new Set();

    // Check intersections & endpoint connections with every other road
    for (let j = 0; j < builtRoadSamples.length; j++) {
      if (i === j) continue;
      const b = builtRoadSamples[j];
      let linked = false;
      for (let ia = 0; ia < a.pts.length && !linked; ia += 2) {
        const pa = a.pts[ia];
        for (let ib = 0; ib < b.pts.length; ib += 2) {
          const pb = b.pts[ib];
          if ((pa.x - pb.x) ** 2 + (pa.z - pb.z) ** 2 <= 42 * 42) {
            connSet.add(b.id);
            linked = true;
            break;
          }
        }
      }
    }
    recA.connectedRoadIds = Array.from(connSet);

    if (!a.closed) {
      const ends = [
        { pt: a.pts[0], isTerminal: a.terminalStart },
        { pt: a.pts[a.pts.length - 1], isTerminal: a.terminalEnd }
      ];
      ends.forEach(({ pt, isTerminal }) => {
        if (isTerminal) {
          intentionalCulDeSacs++;
          return;
        }
        let minD = Infinity;
        for (let j = 0; j < builtRoadSamples.length; j++) {
          if (i === j) continue;
          const bPts = builtRoadSamples[j].pts;
          for (let k = 0; k < bPts.length; k++) {
            const d = Math.hypot(pt.x - bPts[k].x, pt.z - bPts[k].z);
            if (d < minD) minD = d;
          }
        }
        if (minD <= 45) connectedOpenEnds++;
        else unconnectedGaps++;
      });
    }
  }
  const connectivityStats = {
    totalSourceDefs: allMajorDefs.length + allInternalDefs.length,
    totalBuiltRoads: roadRecords.length,
    totalBridges: bridgeRecords.length,
    connectedOpenEnds,
    intentionalCulDeSacs,
    unconnectedGaps,
    clippedRoads: clippedCount,
    droppedRoads: droppedCount
  };

  // --- MAJOR & INTERNAL INTERSECTION PADS WITH ZEBRA CROSSINGS (assigned to their 480m Road Chunks!) ---
  const zebraMat = new THREE.MeshStandardMaterial({
    map: createZebraTexture(),
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  const intersections = [
    { x: 620, z: 1050, r: 15 },
    { x: 280, z: -720, r: 15 },
    { x: -1150, z: 1450, r: 14 },
    { x: -3250, z: -2850, r: 14 },
    { x: 3650, z: 1050, r: 14 },
    { x: 2640, z: -3560, r: 11 },
    { x: 3760, z: -3560, r: 11 },
    { x: -520, z: -1460, r: 12 },
    { x: 660, z: -1460, r: 12 },
    { x: -2900, z: -340, r: 11 },
    { x: -1940, z: 580, r: 11 },
    { x: 1780, z: 1620, r: 11 },
    { x: 2180, z: 2420, r: 11 },
    { x: -40, z: 2240, r: 11 },
    { x: 880, z: 2820, r: 11 },
    { x: -3520, z: -3320, r: 12 },
    { x: 3620, z: 2160, r: 10 },
    ...EXPANDED_INTERSECTIONS,
    ...buildResidencyIntersections()
  ];
  const rbAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x4e535b,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  // Shared Indian Traffic Signal Pole Geometries & Live Phase Emissive Materials (0 extra lights, 60 FPS!)
  const sigPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.4, 7);
  const sigArmGeo = new THREE.BoxGeometry(2.6, 0.14, 0.14);
  const sigBoxGeo = new THREE.BoxGeometry(0.46, 1.24, 0.36);
  const sigLampGeo = new THREE.SphereGeometry(0.125, 8, 6);
  const sigBodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.55 });
  const sigRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2, roughness: 0.2 });
  const sigAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.15, roughness: 0.2 });
  const sigGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.15, roughness: 0.2 });

  intersections.forEach((ix, idx) => {
    const gy = getTerrainHeight(ix.x, ix.z);
    if (gy < 2.2) return;
    const ich = getRoadChunk(ix.x, ix.z);
    const padH = 0.56;
    const topY = gy + 0.50;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(ix.r, ix.r + 3.4, padH, 24), rbAsphaltMat);
    pad.position.set(ix.x, topY - padH * 0.5, ix.z);
    pad.receiveShadow = true;
    ich.group.add(pad);
    noteChunkY(ich, gy - 1, topY + 2);
    registerRoadPad(ix.x, ix.z, ix.r, 3.4, topY);

    intersectionRecords.push({
      id: `junction_${String(idx + 1).padStart(3, '0')}`,
      name: `4-Way Junction #${idx + 1}`,
      districtId: getDistrictAt(ix.x, ix.z).id,
      x: ix.x,
      y: topY,
      z: ix.z,
      rotY: 0,
      radius: ix.r,
      width: ix.r * 2,
      depth: ix.r * 2,
      height: padH,
      chunkKey: ich.key,
      assetRef: 'buildCurvedRoadNetwork'
    });

    const zbW = ix.r < 9 ? Math.max(5.8, ix.r * 0.85) : 11;
    const zbD = ix.r < 9 ? 2.3 : 3.6;
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2;
      const zb = new THREE.Mesh(new THREE.PlaneGeometry(zbW, zbD), zebraMat);
      zb.rotation.x = -Math.PI / 2;
      zb.rotation.z = ang;
      zb.position.set(ix.x + Math.sin(ang) * (ix.r - (ix.r < 9 ? 1.4 : 2.2)), topY + 0.02, ix.z + Math.cos(ang) * (ix.r - (ix.r < 9 ? 1.4 : 2.2)));
      ich.group.add(zb);
    }

    // Authentic Indian Traffic Signal Gantries at Major Intersections (r >= 13)!
    if (ix.r >= 13) {
      for (let s = 0; s < 2; s++) {
        const sAng = s === 0 ? Math.PI * 0.25 : Math.PI * 1.25;
        const sx = ix.x + Math.sin(sAng) * (ix.r + 1.8);
        const sz = ix.z + Math.cos(sAng) * (ix.r + 1.8);
        const sg = new THREE.Group();
        sg.position.set(sx, topY - 0.1, sz);
        sg.rotation.y = sAng + Math.PI;
        const pole = new THREE.Mesh(sigPoleGeo, bwCurbMat);
        pole.position.y = 2.7;
        const arm = new THREE.Mesh(sigArmGeo, sigBodyMat);
        arm.position.set(1.2, 5.15, 0);
        const head = new THREE.Mesh(sigBoxGeo, sigBodyMat);
        head.position.set(2.3, 4.75, 0);
        const rL = new THREE.Mesh(sigLampGeo, sigRedMat);
        rL.position.set(2.3, 5.08, 0.16);
        const aL = new THREE.Mesh(sigLampGeo, sigAmberMat);
        aL.position.set(2.3, 4.75, 0.16);
        const gL = new THREE.Mesh(sigLampGeo, sigGreenMat);
        gL.position.set(2.3, 4.42, 0.16);
        sg.add(pole, arm, head, rL, aL, gL);
        ich.group.add(sg);
      }
      noteChunkY(ich, gy - 1, topY + 6.5);
    }
    markRoadFootprint(ix.x, ix.z, ix.r + (ix.isUrbanLocal ? 4 : 8), !!ix.isUrbanLocal);
  });

  // --- ICONIC INDIAN ROUNDABOUT CHOWKS WITH MONUMENTS (assigned to their 480m Road Chunks!) ---
  const roundaboutSpots = [
    { x: 220, z: -1750, r: 24, monument: 'ashoka' },
    { x: 1350, z: 760, r: 21, monument: 'fountain' },
    { x: -2450, z: 180, r: 21, monument: 'clock' },
    { x: 2980, z: -3560, r: 14, monument: 'fountain' },
    { x: 3760, z: -2880, r: 13, monument: 'clock' },
    { x: 420, z: 2240, r: 15, monument: 'fountain' },
    { x: 1780, z: 2000, r: 14, monument: 'clock' },
    { x: -3220, z: -2560, r: 14, monument: 'fountain' },
    ...EXPANDED_ROUNDABOUTS
  ];
  const rbIslandMat = new THREE.MeshStandardMaterial({ color: 0x3b7a32, roughness: 0.9 });
  const rbCurbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.85 });
  const fountainWaterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.3 });

  roundaboutSpots.forEach((rb, idx) => {
    const gy = getTerrainHeight(rb.x, rb.z);
    const rch = getRoadChunk(rb.x, rb.z);
    const padR = rb.r + 13;
    const padH = 0.58;
    const topY = gy + 0.52;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(padR, padR + 3.4, padH, 36), rbAsphaltMat);
    pad.position.set(rb.x, topY - padH * 0.5, rb.z);
    pad.receiveShadow = true;
    rch.group.add(pad);
    registerRoadPad(rb.x, rb.z, padR, 3.4, topY);

    roundaboutRecords.push({
      id: `roundabout_${String(idx + 1).padStart(3, '0')}`,
      name: `Chowk Roundabout #${idx + 1} (${rb.monument})`,
      monument: rb.monument,
      districtId: getDistrictAt(rb.x, rb.z).id,
      x: rb.x,
      y: topY,
      z: rb.z,
      rotY: 0,
      radius: rb.r,
      outerRadius: padR,
      width: padR * 2,
      depth: padR * 2,
      height: rb.monument === 'ashoka' ? 19 : (rb.monument === 'clock' ? 15 : 6),
      chunkKey: rch.key,
      assetRef: 'buildCurvedRoadNetwork'
    });

    const curb = new THREE.Mesh(new THREE.CylinderGeometry(rb.r * 0.56, rb.r * 0.59, 0.85, 28), rbCurbMat);
    curb.position.set(rb.x, gy + 0.68, rb.z);
    rch.group.add(curb);

    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(rb.r * 0.51, rb.r * 0.52, 0.92, 24), rbIslandMat);
    lawn.position.set(rb.x, gy + 0.70, rb.z);
    rch.group.add(lawn);

    const flowers = new THREE.Mesh(new THREE.TorusGeometry(rb.r * 0.42, 0.45, 6, 20), flowerMat);
    flowers.rotation.x = Math.PI / 2;
    flowers.position.set(rb.x, gy + 1.25, rb.z);
    rch.group.add(flowers);

    if (rb.monument === 'ashoka') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 2.2, 8), sandstoneMat);
      ped.position.set(rb.x, gy + 2.2, rb.z);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 12.5, 12), sandstoneMat);
      shaft.position.set(rb.x, gy + 9.2, rb.z);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), goldMat);
      cap.position.set(rb.x, gy + 16.0, rb.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 18, 8), railMat);
      pole.position.set(rb.x + 4.5, gy + 10.0, rb.z);
      const fS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), saffronMat);
      fS.position.set(rb.x + 6.6, gy + 18.2, rb.z);
      const fW = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), pylonWhiteMat);
      fW.position.set(rb.x + 6.6, gy + 17.35, rb.z);
      const fG = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), greenFlagMat);
      fG.position.set(rb.x + 6.6, gy + 16.5, rb.z);
      rch.group.add(ped, shaft, cap, pole, fS, fW, fG);
      noteChunkY(rch, gy - 1, gy + 20);
    } else if (rb.monument === 'fountain') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 1.4, 16), sandstoneMat);
      basin.position.set(rb.x, gy + 1.8, rb.z);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.25, 16), fountainWaterMat);
      water.position.set(rb.x, gy + 2.45, rb.z);
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.6, 3.6, 12), sandstoneMat);
      tier.position.set(rb.x, gy + 4.0, rb.z);
      rch.group.add(basin, water, tier);
      noteChunkY(rch, gy - 1, gy + 8);
    } else {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 10.5, 3.2), sandstoneMat);
      tower.position.set(rb.x, gy + 6.2, rb.z);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 8), saffronMat);
      dome.position.set(rb.x, gy + 13.0, rb.z);
      rch.group.add(tower, dome);
      noteChunkY(rch, gy - 1, gy + 16);
    }

    markRoadFootprint(rb.x, rb.z, rb.r + 16);
  });

  // --- FINALIZE EACH 480m SMARTRENDER ROAD CHUNK (Reusing shared geometries & materials!) ---
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 7.6, 6);
  poleGeo.translate(0, 3.8, 0);
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 1.8);
  armGeo.translate(0, 7.45, 0.85);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.22, 0.85);
  bulbGeo.translate(0, 7.32, 1.55);

  const tPoleGeo = new THREE.CylinderGeometry(0.11, 0.19, 9.2, 7);
  tPoleGeo.translate(0, 4.6, 0);
  const armL = new THREE.BoxGeometry(2.35, 0.13, 0.13);
  armL.rotateZ(0.24);
  armL.translate(-1.12, 9.15, 0);
  const armR = new THREE.BoxGeometry(2.35, 0.13, 0.13);
  armR.rotateZ(-0.24);
  armR.translate(1.12, 9.15, 0);
  const bulbL = new THREE.BoxGeometry(0.95, 0.18, 0.42);
  bulbL.translate(-2.05, 9.35, 0);
  const bulbR = new THREE.BoxGeometry(0.95, 0.18, 0.42);
  bulbR.translate(2.05, 9.35, 0);

  const medGeo = new THREE.BoxGeometry(0.92, 0.36, 1.0);
  const hedgeGeo = new THREE.DodecahedronGeometry(0.85, 1);
  const scGeo = new THREE.BoxGeometry(0.36, 0.24, 1.0);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1e242c, transparent: true, opacity: 0.72 });

  const dummy = new THREE.Object3D();
  const dummyCol = new THREE.Color();

  const emitChunkRibbon = (targetGroup, buf, mat, hasUv = true) => {
    if (buf.pos.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    if (hasUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2));
    g.setIndex(buf.idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    targetGroup.add(m);
  };

  for (const ch of roadChunks.values()) {
    emitChunkRibbon(ch.group, ch.majorBuf, roadMat, true);
    emitChunkRibbon(ch.group, ch.localBuf, localRoadMat, true);
    emitChunkRibbon(ch.group, ch.shBuf, shoulderMat, false);

    if (ch.lamps.length > 0) {
      const n = ch.lamps.length;
      const poleInst = new THREE.InstancedMesh(poleGeo, lampPoleMat, n);
      const armInst = new THREE.InstancedMesh(armGeo, lampPoleMat, n);
      const bulbInst = new THREE.InstancedMesh(bulbGeo, lampHeadMat, n);
      dummy.rotation.order = 'XYZ';
      for (let i = 0; i < n; i++) {
        const lt = ch.lamps[i];
        dummy.position.set(lt.x, lt.y, lt.z);
        dummy.rotation.set(0, lt.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleInst.setMatrixAt(i, dummy.matrix);
        armInst.setMatrixAt(i, dummy.matrix);
        bulbInst.setMatrixAt(i, dummy.matrix);
        registerDynamicProp({
          kind: 'lamp',
          x: lt.x, y: lt.y, z: lt.z,
          ry: lt.rotY,
          meshes: [poleInst, armInst, bulbInst],
          instanceIndex: i
        });
      }
      poleInst.instanceMatrix.needsUpdate = true;
      armInst.instanceMatrix.needsUpdate = true;
      bulbInst.instanceMatrix.needsUpdate = true;
      ch.group.add(poleInst, armInst, bulbInst);
    }

    if (ch.twinLamps.length > 0) {
      const n = ch.twinLamps.length;
      const tpInst = new THREE.InstancedMesh(tPoleGeo, lampPoleMat, n);
      const alInst = new THREE.InstancedMesh(armL, lampPoleMat, n);
      const arInst = new THREE.InstancedMesh(armR, lampPoleMat, n);
      const blInst = new THREE.InstancedMesh(bulbL, lampHeadMat, n);
      const brInst = new THREE.InstancedMesh(bulbR, lampHeadMat, n);
      dummy.rotation.order = 'XYZ';
      for (let i = 0; i < n; i++) {
        const lt = ch.twinLamps[i];
        dummy.position.set(lt.x, lt.y, lt.z);
        dummy.rotation.set(0, lt.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tpInst.setMatrixAt(i, dummy.matrix);
        alInst.setMatrixAt(i, dummy.matrix);
        arInst.setMatrixAt(i, dummy.matrix);
        blInst.setMatrixAt(i, dummy.matrix);
        brInst.setMatrixAt(i, dummy.matrix);
        registerDynamicProp({
          kind: 'twin_lamp',
          x: lt.x, y: lt.y, z: lt.z,
          ry: lt.rotY,
          meshes: [tpInst, alInst, arInst, blInst, brInst],
          instanceIndex: i
        });
      }
      tpInst.instanceMatrix.needsUpdate = true;
      alInst.instanceMatrix.needsUpdate = true;
      arInst.instanceMatrix.needsUpdate = true;
      blInst.instanceMatrix.needsUpdate = true;
      brInst.instanceMatrix.needsUpdate = true;
      ch.group.add(tpInst, alInst, arInst, blInst, brInst);
    }

    if (ch.medianCurbs.length > 0) {
      const medInst = new THREE.InstancedMesh(medGeo, bwCurbMat, ch.medianCurbs.length);
      medInst.receiveShadow = true;
      dummy.rotation.order = 'YXZ';
      for (let i = 0; i < ch.medianCurbs.length; i++) {
        const m = ch.medianCurbs[i];
        dummy.position.set(m.x, m.y, m.z);
        dummy.rotation.set(m.pitch, m.yaw, 0);
        dummy.scale.set(1, 1, m.len);
        dummy.updateMatrix();
        medInst.setMatrixAt(i, dummy.matrix);
      }
      medInst.instanceMatrix.needsUpdate = true;
      ch.group.add(medInst);
    }

    if (ch.medianHedges.length > 0) {
      const hedgeInst = new THREE.InstancedMesh(hedgeGeo, medianHedgeMat, ch.medianHedges.length);
      hedgeInst.castShadow = true;
      hedgeInst.receiveShadow = true;
      dummy.rotation.order = 'XYZ';
      for (let i = 0; i < ch.medianHedges.length; i++) {
        const h = ch.medianHedges[i];
        dummy.position.set(h.x, h.y, h.z);
        dummy.rotation.set(0, h.yaw, 0);
        dummy.scale.set(h.sx, h.sy, h.sz);
        dummy.updateMatrix();
        hedgeInst.setMatrixAt(i, dummy.matrix);
        dummyCol.setHex(MEDIAN_HEDGE_COLORS[h.cIdx % MEDIAN_HEDGE_COLORS.length]);
        hedgeInst.setColorAt(i, dummyCol);
      }
      hedgeInst.instanceMatrix.needsUpdate = true;
      if (hedgeInst.instanceColor) hedgeInst.instanceColor.needsUpdate = true;
      ch.group.add(hedgeInst);
    }

    if (ch.sideCurbs.length > 0) {
      const scInst = new THREE.InstancedMesh(scGeo, bwCurbMat, ch.sideCurbs.length);
      scInst.receiveShadow = true;
      dummy.rotation.order = 'YXZ';
      for (let i = 0; i < ch.sideCurbs.length; i++) {
        const s = ch.sideCurbs[i];
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.pitch, s.yaw, 0);
        dummy.scale.set(1, 1, s.len);
        dummy.updateMatrix();
        scInst.setMatrixAt(i, dummy.matrix);
      }
      scInst.instanceMatrix.needsUpdate = true;
      ch.group.add(scInst);
    }

    if (ch.powerWires.length > 0) {
      const wireGeo = new THREE.BufferGeometry();
      wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(ch.powerWires, 3));
      ch.group.add(new THREE.LineSegments(wireGeo, wireMat));
    }

    // Merge static road pads, zebra crosswalks, traffic signals & roundabout details by material (~90% fewer road draw calls!)
    batchGroupByMaterial(ch.group);

    // Free temporary raw JS arrays immediately after GPU buffers are uploaded!
    ch.majorBuf = null;
    ch.localBuf = null;
    ch.shBuf = null;
    ch.lamps = null;
    ch.twinLamps = null;
    ch.medianCurbs = null;
    ch.medianHedges = null;
    ch.sideCurbs = null;
    ch.powerWires = null;

    const minY = isFinite(ch.minY) ? ch.minY - 6 : -6;
    const maxY = isFinite(ch.maxY) ? ch.maxY + 14 : 20;
    const pad = 32; // Padding covers road segments/pylons straddling chunk boundaries cleanly
    const x0 = ch.cx * ROAD_CHUNK_SIZE;
    const z0 = ch.cz * ROAD_CHUNK_SIZE;
    ch.box = new THREE.Box3(
      new THREE.Vector3(x0 - pad, minY, z0 - pad),
      new THREE.Vector3(x0 + ROAD_CHUNK_SIZE + pad, maxY, z0 + ROAD_CHUNK_SIZE + pad)
    );
    ch.sphere = new THREE.Sphere();
    ch.box.getBoundingSphere(ch.sphere);
    networkGroup.add(ch.group);
  }

  scene.add(networkGroup);

  return {
    networkGroup,
    roadChunks,
    roadChunkSize: ROAD_CHUNK_SIZE,
    trafficRoutes,
    mapRoadPolylines,
    roadRecords,
    bridgeRecords,
    intersectionRecords,
    roundaboutRecords,
    connectivityStats,
    streetLightMats: [lampHeadMat],
    signalMats: { red: sigRedMat, amber: sigAmberMat, green: sigGreenMat }
  };
}
