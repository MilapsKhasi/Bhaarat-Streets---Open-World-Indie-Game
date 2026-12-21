/**
 * BHAARAT STREETS — EXPANDED ROAD NETWORK FOR ISLAND 2 (24×24 KM),
 * ISLAND 3 (15×15 KM) & ALL 5 INTER-ISLAND OCEAN CAUSEWAYS / SEA-LINK BRIDGES!
 *
 * Strictly additive: Island 1's 101 roads in roadNetwork.js remain 100% untouched.
 * Every inter-island bridge connects directly into Island 1 / Island 2 / Island 3 highways
 * with zero dangling endpoints and full 3D road/bridge physics registration.
 */

export const EXPANDED_MAJOR_ROADS = [
  // ===========================================================================
  // ISLAND 2 — 24 KM × 24 KM MEGA ISLAND HIGHWAYS & MAJOR ARTERIALS
  // ===========================================================================
  {
    name: 'Island 2 Grand Coastal Ring',
    width: 20,
    closed: true,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [12600, -9600],
      [16400, -10400],
      [20600, -10200],
      [24600, -9400],
      [27400, -7600],
      [28400, -5200],
      [28600, -2600],
      [28400, -600],
      [28600, 1200],
      [28200, 3800],
      [28000, 6800],
      [26400, 8400],
      [23400, 9200],
      [19600, 10200],
      [15600, 10200],
      [11800, 9400],
      [9400, 7400],
      [8800, 4800],
      [8600, 2250],
      [8400, -200],
      [8600, -2650],
      [9000, -5600],
      [10400, -8200]
    ]
  },
  {
    name: 'Island 2 Central Metro Expressway',
    width: 20,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [8400, -200],
      [12200, -600],
      [15800, -600],
      [18400, -600],
      [21200, -600],
      [24400, -600],
      [28400, -600]
    ]
  },
  {
    name: 'Island 2 North-South Grand Spine',
    width: 19,
    closed: false,
    traffic: true,
    lamps: true,
    signatureBridge: true,
    islandId: 2,
    points: [
      [18400, -10300],
      [18600, -8600],
      [19400, -6800],
      [18600, -4400],
      [18400, -2600],
      [18400, -600],
      [18400, 1600],
      [18400, 3600],
      [16800, 5800],
      [16800, 7800],
      [18400, 10200]
    ]
  },
  {
    name: 'Island 2 North Industrial-Mountain Blvd',
    width: 17,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [8600, -2650],
      [12200, -3200],
      [15800, -3400],
      [18400, -3200],
      [21600, -3200],
      [24800, -3000],
      [28600, -2600]
    ]
  },
  {
    name: 'Island 2 South Park-Trade Boulevard',
    width: 17,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [8600, 2250],
      [12200, 2400],
      [15800, 2800],
      [18400, 3000],
      [21600, 2800],
      [24800, 2400],
      [28600, 1200]
    ]
  },
  {
    name: 'Island 2 West Business-University Hwy',
    width: 16,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [12200, -9400],
      [12200, -5600],
      [12200, -3200],
      [12200, -600],
      [12200, 2400],
      [12400, 5200],
      [12200, 9400]
    ]
  },
  {
    name: 'Island 2 East Industrial-Trade Hwy',
    width: 17,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [24400, -9400],
      [24400, -6200],
      [24400, -3000],
      [24400, -600],
      [24400, 2400],
      [24400, 5400],
      [24400, 9000]
    ]
  },
  {
    name: 'Emerald Caldera Scenic Mountain Loop',
    width: 13,
    closed: true,
    traffic: true,
    mountain: true,
    islandId: 2,
    points: [
      [14800, -7600],
      [15800, -9100],
      [17800, -9200],
      [19600, -7800],
      [19500, -5400],
      [17200, -4800],
      [15000, -5600]
    ]
  },
  {
    name: 'Caldera Star Monument Bridge',
    width: 12,
    closed: false,
    traffic: false,
    lamps: true,
    signatureBridge: true,
    terminalEnd: true,
    islandId: 2,
    points: [
      [17200, -4800],
      [17300, -5800],
      [17400, -6800]
    ]
  },
  {
    name: 'Central Park Lakeside Scenic Loop',
    width: 13,
    closed: true,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [16200, 5400],
      [18400, 4600],
      [20600, 5400],
      [21000, 7600],
      [18400, 8800],
      [16000, 7600]
    ]
  },

  // ===========================================================================
  // ISLAND 3 — 15 KM × 15 KM EASTERN COASTAL ISLAND HIGHWAYS
  // ===========================================================================
  {
    name: 'Island 3 Coastal Ring Highway',
    width: 16,
    closed: true,
    traffic: true,
    lamps: true,
    islandId: 3,
    points: [
      [34600, -5600],
      [37800, -6000],
      [41200, -5400],
      [43200, -3400],
      [43400, -1200],
      [42800, 1200],
      [42800, 3600],
      [41800, 5600],
      [39600, 6200],
      [37600, 4800],
      [35200, 3800],
      [33000, 2600],
      [32600, 1000],
      [33000, -1000],
      [32600, -2600],
      [33200, -4400]
    ]
  },
  {
    name: 'Island 3 East-West Valley-Village Hwy',
    width: 15,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 3,
    points: [
      [32600, -2600],
      [35200, -1600],
      [38200, -800],
      [40800, -400],
      [43400, -400]
    ]
  },
  {
    name: 'Island 3 North-South Scenic Spine',
    width: 15,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 3,
    points: [
      [37800, -6000],
      [38800, -3400],
      [38400, -800],
      [38600, 1400],
      [39200, 3600],
      [39600, 6200]
    ]
  },
  {
    name: 'Nature Valley Highland Loop',
    width: 12.5,
    closed: true,
    traffic: true,
    mountain: true,
    islandId: 3,
    points: [
      [34800, -3800],
      [36600, -5000],
      [38800, -4400],
      [39200, -2200],
      [36800, -1800],
      [34800, -2400]
    ]
  },
  {
    name: 'Tourist Zone West-East Coastal Blvd',
    width: 14,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 3,
    points: [
      [32600, 1000],
      [35600, 1200],
      [38600, 1400],
      [41000, 1400],
      [42800, 1200]
    ]
  },
  {
    name: 'Island 3 Lighthouse Islet Causeway',
    width: 11,
    closed: false,
    traffic: false,
    lamps: true,
    terminalEnd: true,
    islandId: 3,
    points: [
      [35200, 3800],
      [35400, 4800],
      [35600, 5650]
    ]
  },

  // ===========================================================================
  // 5 INTER-ISLAND OCEAN CAUSEWAYS & GRAND SEA-LINK BRIDGES (Zero Dangling Ends!)
  // ===========================================================================
  {
    name: 'North Residency–Island 2 Causeway',
    width: 18,
    closed: false,
    traffic: true,
    lamps: true,
    signatureBridge: true,
    islandId: 2,
    points: [
      [4820, -2650], // Exact Island 1 Coastal Highway vertex!
      [5800, -2650],
      [7200, -2650],
      [8600, -2650]  // Exact Island 2 Grand Coastal Ring vertex!
    ]
  },
  {
    name: 'Bhaarat Grand Central Sea-Link',
    width: 20,
    closed: false,
    traffic: true,
    lamps: true,
    signatureBridge: true,
    islandId: 2,
    points: [
      [4420, -210],  // Exact Island 1 Lighthouse Coastal Spur junction!
      [5280, 110],   // Skirts south of Lighthouse headland cleanly into strait
      [6800, 40],
      [8400, -200]   // Exact Island 2 Central Metro Expressway western gateway!
    ]
  },
  {
    name: 'South Beach–University Sea Bridge',
    width: 18,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 2,
    points: [
      [4450, 2250],  // Exact Island 1 East Beach Coastal Highway vertex!
      [5800, 2250],
      [7200, 2250],
      [8600, 2250]   // Exact Island 2 SW Coastal Ring vertex!
    ]
  },
  {
    name: 'Island 2–Island 3 North Industrial Bridge',
    width: 18,
    closed: false,
    traffic: true,
    lamps: true,
    islandId: 3,
    points: [
      [28600, -2600], // Exact Island 2 East Ring vertex!
      [30000, -2600],
      [31400, -2600],
      [32600, -2600]  // Exact Island 3 NW Coastal Ring vertex!
    ]
  },
  {
    name: 'Island 2–Island 3 Grand East Sea-Link',
    width: 18,
    closed: false,
    traffic: true,
    lamps: true,
    signatureBridge: true,
    islandId: 3,
    points: [
      [28600, 1200],  // Exact Island 2 East Ring vertex!
      [30000, 1150],
      [31400, 1080],
      [32600, 1000]   // Exact Island 3 West Coastal Ring vertex!
    ]
  }
];

export const EXPANDED_INTERNAL_STREETS = [
  // --- ISLAND 2: MEGA CITY CENTER, BUSINESS & RESIDENTIAL METROPOLITAN GRIDS ---
  { name: 'Mega City North Ave 1', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[8550, -1800], [12200, -1800], [18400, -1800], [24400, -1800], [28450, -1800]] },
  { name: 'Mega City South Ave 1', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[8550, 800], [12200, 800], [18400, 800], [24400, 800], [28500, 800]] },
  { name: 'Business West Cross St', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[10400, -3000], [10400, -600], [10400, 2200]] },
  { name: 'Business-Metro Link St', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[14800, -3200], [14800, -600], [14800, 2800]] },
  { name: 'Mega City Tower Ave W', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[16600, -3200], [16600, -600], [16600, 2900]] },
  { name: 'Mega City Tower Ave E', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[20200, -3200], [20200, -600], [20200, 2900]] },
  { name: 'Residential Township Ave W', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[22200, -3100], [22200, -600], [22200, 2700]] },
  { name: 'Residential Township Ave E', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[26400, -2800], [26400, -600], [26400, 1800]] },

  // --- ISLAND 2: INDUSTRIAL ZONE FREIGHT GRID ---
  { name: 'Industrial Freight Rd N', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[21800, -7600], [24400, -7600], [27200, -7400]] },
  { name: 'Industrial Factory Ave Mid', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[19500, -5400], [21800, -5400], [24400, -5400], [28200, -5200]] },
  { name: 'Industrial West Logistics St', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[21800, -10020], [21800, -7600], [21800, -5400], [21800, -3200]] },
  { name: 'Industrial East Logistics St', width: 12, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[26600, -8200], [26600, -5400], [26600, -2800]] },

  // --- ISLAND 2: UNIVERSITY CAMPUS STREETS ---
  { name: 'University Academic Blvd', width: 11.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[8800, 4800], [12400, 4800], [16400, 5200]] },
  { name: 'University Stadium Rd', width: 11, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[9350, 7000], [12400, 7000], [16000, 7400]] },
  { name: 'University East Quad Ave', width: 11, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[14600, 2600], [14600, 5600], [14600, 10060]] },

  // --- ISLAND 2: TRADE ZONE MEGA PORT STREETS ---
  { name: 'Trade Container Blvd N', width: 13, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[22400, 4600], [24400, 4600], [28100, 4600]] },
  { name: 'Trade Container Blvd S', width: 13, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[21000, 6800], [24400, 6800], [28000, 6800]] },
  { name: 'Trade Pier Access St W', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[22400, 2800], [22400, 5800], [22400, 9450]] },
  { name: 'Trade Pier Access St E', width: 12.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 2,
    points: [[26600, 2000], [26600, 5200], [26600, 8200]] },

  // --- ISLAND 3: FISHERMAN'S VILLAGE & TOURIST ZONE STREETS ---
  { name: 'Fisherman Harbour Lane N', width: 10, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 3,
    points: [[38600, -1800], [41200, -1600], [43300, -1400]] },
  { name: 'Fisherman Coastal Market St', width: 10, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 3,
    points: [[41200, -5400], [41200, -2800], [41400, -400], [41200, 1400], [41200, 3200]] },
  { name: 'Tourist Resort Ave 1', width: 11, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 3,
    points: [[33900, 3200], [36400, 3200], [38800, 3200], [42600, 3200]] },
  { name: 'Tourist Beachfront Promenade', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 3,
    points: [[36400, 1400], [36400, 3200], [36400, 4400]] },
  { name: 'Tourist Amphitheatre Loop Rd', width: 10.5, closed: false, traffic: true, lamps: true, isInternal: true, islandId: 3,
    points: [[37600, 4600], [39800, 4600], [42000, 4800]] }
];

export const EXPANDED_INTERSECTIONS = [
  // Island 2
  { x: 12200, z: -600, r: 16 },
  { x: 18400, z: -3200, r: 16 },
  { x: 18400, z: 3000, r: 16 },
  { x: 24400, z: -3000, r: 15 },
  { x: 24400, z: 2400, r: 15 },
  { x: 12200, z: 2400, r: 14 },
  { x: 24400, z: -5400, r: 14 },
  { x: 24400, z: 4600, r: 14 },
  { x: 12400, z: 4800, r: 14 },
  { x: 8600, z: -2650, r: 15 },
  // Island 3
  { x: 38400, z: -800, r: 13 },
  { x: 38600, z: 1400, r: 13 },
  { x: 41200, z: -400, r: 12 },
  { x: 39200, z: 3200, r: 12 },
  { x: 32600, z: -2600, r: 14 },
  { x: 32600, z: 1000, r: 14 }
];

export const EXPANDED_ROUNDABOUTS = [
  // Island 2 iconic civic chowks
  { x: 18400, z: -600, r: 28, monument: 'ashoka' },     // Mega City Center Grand Plaza Chowk!
  { x: 24400, z: -600, r: 22, monument: 'fountain' },   // Residential Zone Central Chowk
  { x: 12200, z: -3200, r: 20, monument: 'clock' },     // Business North Chowk
  { x: 28400, z: -600, r: 20, monument: 'fountain' },   // East Gateway Chowk
  { x: 8400, z: -200, r: 22, monument: 'ashoka' },      // West Sea-Link Gateway Chowk!
  { x: 24400, z: 6800, r: 20, monument: 'clock' },      // Trade Zone Logistics Chowk
  // Island 3 civic roundabouts
  { x: 38800, z: 4600, r: 18, monument: 'fountain' },   // Tourist Zone Amphitheatre Plaza!
  { x: 38800, z: -3400, r: 16, monument: 'clock' }      // Nature Valley Overlook Chowk
];
