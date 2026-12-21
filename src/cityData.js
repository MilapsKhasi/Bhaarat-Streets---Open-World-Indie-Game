// BHAARAT STREETS — 51.0 km × 24.0 km (945 km²) 3-Island Natural 3D Open World Configuration
export const WORLD_HALF = 6200; // Island 1 canonical half-extent (-6200m to +6200m) — 100% PRESERVED!
export const WORLD_BOUNDS = {
  minX: -6200,
  maxX: 46200, // 52.4 km X span (Island 1: 12 km + Island 2: 24 km + Island 3: 15 km + coastal sea margins)
  minZ: -12400,
  maxZ: 12400  // 24.8 km Z span (24 km Island 2 height + N/S coastal sea margins)
};
export const CHUNK_SIZE = 240;  // Streamed SmartRender content chunks (240m × 240m)
export const ROAD_WIDTH = 16;   // Wide 2-way Indian highway / boulevard
export const SEA_LEVEL = 0;

// Canonical 3-Island Archipelago Metadata (144 + 576 + 225 = 945 km²)
export const ISLANDS = [
  {
    id: 1,
    name: 'ISLAND 1 — BHAARAT WEST',
    sizeKm: 12,
    areaKm2: 144,
    center: { x: 0, z: 0 },
    bounds: { minX: -6200, maxX: 6200, minZ: -6200, maxZ: 6200 }
  },
  {
    id: 2,
    name: 'ISLAND 2 — MAHA BHAARAT METRO',
    sizeKm: 24,
    areaKm2: 576,
    center: { x: 18400, z: 0 },
    bounds: { minX: 6400, maxX: 30400, minZ: -12000, maxZ: 12000 }
  },
  {
    id: 3,
    name: 'ISLAND 3 — PURVA COASTAL ISLE',
    sizeKm: 15,
    areaKm2: 225,
    center: { x: 38100, z: 0 },
    bounds: { minX: 30600, maxX: 45600, minZ: -7500, maxZ: 7500 }
  }
];

export function getIslandAt(x, z) {
  if (x < 6150) return ISLANDS[0];
  if (x < 30500) return ISLANDS[1];
  return ISLANDS[2];
}

// All 19 Authentic Districts across all 3 Islands (Island 1's 8 districts 100% preserved!)
export const DISTRICTS = [
  // ==================== ISLAND 1 (12×12 KM • 144 KM² — UNTOUCHED!) ====================
  {
    id: 'corporate_zone',
    islandId: 1,
    name: 'CORPORATE ZONE',
    sub: 'High-Rise Towers, Business Plazas & Riverfront',
    color: '#64748b',
    center: { x: 250, z: -1350 },
    radius: 1450,
    teleport: { x: 220, z: -850 }
  },
  {
    id: 'retail_shops',
    islandId: 1,
    name: 'RETAIL SHOPS',
    sub: 'Kirana • Mithai • Kapda • Electronics • Chai Tapri',
    color: '#e91e63',
    center: { x: 1650, z: 950 },
    radius: 1350,
    teleport: { x: 1220, z: 760 }
  },
  {
    id: 'sabzi_mandi',
    islandId: 1,
    name: 'SABZI MANDI',
    sub: 'Azadpur Wholesale Market, Stalls & Street Thelas',
    color: '#ff9933',
    center: { x: -2450, z: 50 },
    radius: 1550,
    teleport: { x: -2150, z: 180 }
  },
  {
    id: 'hills_nature',
    islandId: 1,
    name: 'HILLS & NATURE',
    sub: 'Lush Green Hills, Winding Mountain Roads & Lagoon',
    color: '#22c55e',
    center: { x: 150, z: -4450 },
    radius: 1750,
    teleport: { x: 120, z: -4680 }
  },
  {
    id: 'port_area',
    islandId: 1,
    name: 'PORT AREA',
    sub: 'Container Docks, Gantry Cranes & Cargo Warehouses',
    color: '#0ea5e9',
    center: { x: -3350, z: -2850 },
    radius: 1350,
    teleport: { x: -3100, z: -2700 }
  },
  {
    id: 'residency',
    islandId: 1,
    name: 'RESIDENCY',
    sub: 'Indian Flats, Balconies, Colony Streets & Local Shops',
    color: '#3b82f6',
    center: { x: 3500, z: -2450 },
    radius: 1750,
    teleport: { x: 3250, z: -2350 }
  },
  {
    id: 'airport',
    islandId: 1,
    name: 'BHAARAT AIRPORT',
    sub: 'Runways, Taxiways, ATC Tower & Airliners',
    color: '#94a3b8',
    center: { x: -2100, z: 2550 },
    radius: 1650,
    teleport: { x: -1650, z: 2200 }
  },
  {
    id: 'beach',
    islandId: 1,
    name: 'BEACH & LIGHTHOUSE',
    sub: 'Golden Sandy Coastline, Palms & Iconic Lighthouse',
    color: '#facc15',
    center: { x: 4450, z: 1350 },
    radius: 1550,
    teleport: { x: 4520, z: 1350 }
  },

  // ==================== ISLAND 2 (24×24 KM • 576 KM² — MEGA METRO ISLAND!) ====================
  {
    id: 'i2_mountains',
    islandId: 2,
    name: 'NORTHERN PEAKS',
    sub: 'Highland Ridges, Emerald Caldera Lake & Mountain Passes',
    color: '#16a34a',
    center: { x: 15600, z: -7400 },
    radius: 4400,
    teleport: { x: 14600, z: -7200 }
  },
  {
    id: 'i2_industrial',
    islandId: 2,
    name: 'INDUSTRIAL ZONE',
    sub: 'Heavy Manufacturing Plants, Freight Yards & Power Towers',
    color: '#78716c',
    center: { x: 24200, z: -6200 },
    radius: 4200,
    teleport: { x: 24200, z: -5600 }
  },
  {
    id: 'i2_business',
    islandId: 2,
    name: 'BUSINESS DISTRICT',
    sub: 'Financial Avenues, Commercial Towers & Tech Campuses',
    color: '#475569',
    center: { x: 12200, z: -1200 },
    radius: 3800,
    teleport: { x: 12200, z: -1200 }
  },
  {
    id: 'i2_megacity',
    islandId: 2,
    name: 'MEGA CITY CENTER',
    sub: 'Iconic Glass Skyscrapers, Grand Boulevards & Metro Plaza',
    color: '#0284c7',
    center: { x: 18400, z: -600 },
    radius: 4000,
    teleport: { x: 18400, z: -600 }
  },
  {
    id: 'i2_residential',
    islandId: 2,
    name: 'RESIDENTIAL ZONE',
    sub: 'Planned Indian Township Blocks, Gardens & Markets',
    color: '#2563eb',
    center: { x: 24400, z: -600 },
    radius: 3800,
    teleport: { x: 24400, z: -600 }
  },
  {
    id: 'i2_university',
    islandId: 2,
    name: 'UNIVERSITY',
    sub: 'National University Campus, Sports Stadium & Hostels',
    color: '#7c3aed',
    center: { x: 12400, z: 4800 },
    radius: 3800,
    teleport: { x: 12400, z: 4600 }
  },
  {
    id: 'i2_central_park',
    islandId: 2,
    name: 'CENTRAL PARK',
    sub: 'Vast Urban Forest, Boating Lake & Botanical Trails',
    color: '#15803d',
    center: { x: 18400, z: 6200 },
    radius: 4000,
    teleport: { x: 18400, z: 5400 }
  },
  {
    id: 'i2_trade',
    islandId: 2,
    name: 'TRADE ZONE',
    sub: 'Mega Container Port, Cargo Terminals & Shipping Docks',
    color: '#ea580c',
    center: { x: 24400, z: 5800 },
    radius: 4200,
    teleport: { x: 24200, z: 5400 }
  },

  // ==================== ISLAND 3 (15×15 KM • 225 KM² — EASTERN COASTAL ISLE!) ====================
  {
    id: 'i3_nature_valley',
    islandId: 3,
    name: 'NATURE VALLEY',
    sub: 'Emerald Mountain Bowl, Highland Lake & Scenic Loop',
    color: '#22c55e',
    center: { x: 37200, z: -3200 },
    radius: 4400,
    teleport: { x: 37200, z: -2400 }
  },
  {
    id: 'i3_fisherman',
    islandId: 3,
    name: "FISHERMAN'S VILLAGE",
    sub: 'Coastal Timber Cottages, Fishing Jetties & Harbour',
    color: '#0891b2',
    center: { x: 41600, z: -200 },
    radius: 3400,
    teleport: { x: 41200, z: -200 }
  },
  {
    id: 'i3_tourist',
    islandId: 3,
    name: 'TOURIST ZONE',
    sub: 'Beachfront Resorts, Amphitheatre & Southern Lighthouse',
    color: '#f59e0b',
    center: { x: 38400, z: 3800 },
    radius: 4200,
    teleport: { x: 38400, z: 3600 }
  }
];

const DISTRICTS_BY_ISLAND = {
  1: DISTRICTS.filter((d) => d.islandId === 1),
  2: DISTRICTS.filter((d) => d.islandId === 2),
  3: DISTRICTS.filter((d) => d.islandId === 3)
};

// Island-isolated district lookup: guarantees Island 2/3 NEVER steal chunks from Island 1!
export function getDistrictAt(x, z) {
  const island = getIslandAt(x, z);
  const pool = DISTRICTS_BY_ISLAND[island.id] || DISTRICTS;
  let best = pool[0];
  let bestScore = Infinity;
  for (let i = 0; i < pool.length; i++) {
    const d = pool[i];
    const dist = Math.hypot(x - d.center.x, z - d.center.z) / d.radius;
    if (dist < bestScore) {
      bestScore = dist;
      best = d;
    }
  }
  return best;
}

// Authentic Indian Retail Shop Definitions (preserved 100%)
export const INDIAN_SHOPS = [
  {
    title: 'SHARMA KIRANA STORE',
    hindi: 'शर्मा किराना एवं जनरल स्टोर',
    subtitle: 'Atta • Dal • Chawal • Cold Drinks • Recharge',
    bg: '#b91c1c', accent: '#7f1d1d', theme: 'kirana',
    vendorName: 'Sharma Ji (Kirana)',
    quotes: [
      '"Aao beta! Taaza atta, chini, biscuit sab milega."',
      '"UPI / Paytm chalta hai bhaiya, tension mat lo!"',
      '"Thanda Pepsi ya Limca nikalun kya?"'
    ]
  },
  {
    title: 'BIKANER MITHAI BHANDAR',
    hindi: 'बीकानेर मिठाई एवं समोसा भंडार',
    subtitle: 'Desi Ghee Jalebi • Samosa • Gulab Jamun • Lassi',
    bg: '#c2410c', accent: '#9a3412', theme: 'kirana',
    vendorName: 'Halwai Ramu',
    quotes: [
      '"Garama-garam samosa aur hari chutney taiyaar hai!"',
      '"Shuddh desi ghee ki jalebi chakh ke dekho sahab!"',
      '"Ek glass kesar lassi bana dun?"'
    ]
  },
  {
    title: 'RAJU CHAI TAPRI',
    hindi: 'राजू स्पेशल अदरक चाय टपरी',
    subtitle: 'Kulhad Chai • Bun Maska • Maggi • Biscuit',
    bg: '#0f766e', accent: '#115e59', theme: 'kirana',
    vendorName: 'Raju Chaiwala',
    quotes: [
      '"Cutting adrak wali chai pilaaun kya boss?"',
      '"Kulhad chai aur bun maska — ekdum kadak!"',
      '"Baarish ho ya dhoop, Raju ki chai number one!"'
    ]
  },
  {
    title: 'MAHALAXMI SAREE HOUSE',
    hindi: 'महालक्ष्मी साड़ी एवं कपड़ा एम्पोरियम',
    subtitle: 'Banarasi Saree • Kurta • Lehenga • Suit',
    bg: '#9d174d', accent: '#831843', theme: 'saree',
    vendorName: 'Meena Didi (Saree House)',
    quotes: [
      '"Naya Banarasi aur Cotton collection aaya hai, andar aaiye!"',
      '"Shaadi season special discount chal raha hai!"',
      '"Yeh white hoodie bhi mast lag rahi hai aap par!"'
    ]
  },
  {
    title: 'APNA MEDICAL STORE',
    hindi: 'अपना मेडिकल एवं केमिस्ट शॉप (24x7)',
    subtitle: 'Allopathic • Ayurvedic • First Aid • Generic',
    bg: '#15803d', accent: '#166534', theme: 'medical',
    vendorName: 'Gupta Chemist',
    quotes: [
      '"Namaste! Koi dawai ya glucose chahiye kya?"',
      '"24 ghante khula hai, asli dawai milti hai yahan."',
      '"Garmi zyada hai, ORS packet rakh lo!"'
    ]
  },
  {
    title: 'DIGITAL MOBILE POINT',
    hindi: 'डिजिटल मोबाइल रिपेयर एवं रिचार्ज',
    subtitle: 'Jio • Airtel • Tempered Glass • Cover • Repair',
    bg: '#1d4ed8', accent: '#1e3a8a', theme: 'kirana',
    vendorName: 'Vicky (Mobile Shop)',
    quotes: [
      '"Bhaiya tempered glass lagwa lo, sirf 50 rupaye!"',
      '"Fast charger, earphones, recharge sab hand-to-hand!"',
      '"Kya sunglasses lagaye ho bhai, ekdum hero look!"'
    ]
  },
  {
    title: 'PUNJABI DHABA & TANDOOR',
    hindi: 'पंजाबी ढाबा — छोले भटूरे व परांठे',
    subtitle: 'Chole Bhature • Rajma Chawal • Dal Makhani',
    bg: '#b45309', accent: '#78350f', theme: 'kirana',
    vendorName: 'Sardar Harpreet Singh',
    quotes: [
      '"Oye paa ji! Garma garam Chole Bhature khao!"',
      '"Makhan maar ke aloo paratha banaya hai!"',
      '"Beach se aaye ho? Lassi pee ke jana!"'
    ]
  },
  {
    title: 'ROYAL HAIR SALON',
    hindi: 'रॉयल हेयर सैलून (A.C. Men\'s Parlour)',
    subtitle: 'Haircut • Beard Styling • Head Massage',
    bg: '#4338ca', accent: '#312e81', theme: 'medical',
    vendorName: 'Salim Barber',
    quotes: [
      '"Aao bhai, champi aur fade haircut kar dun?"',
      '"Aapke baal toh abhi mast set hain boss!"',
      '"Andar AC chal raha hai, baith jao!"'
    ]
  },
  {
    title: 'BANARASI PAAN PALACE',
    hindi: 'बनारसी पान एवं कोल्ड ड्रिंक सेंटर',
    subtitle: 'Meetha Paan • Fire Paan • Soda • Ice Cream',
    bg: '#047857', accent: '#065f46', theme: 'kirana',
    vendorName: 'Chaurasia Paanwala',
    quotes: [
      '"Meetha gulkand paan lagaaun kya bhaiya?"',
      '"Thanda masala soda — ekdum fresh!"',
      '"Khushboo wala Banarasi paan, zaroor try karo!"'
    ]
  },
  {
    title: 'BHARAT HARDWARE & PAINTS',
    hindi: 'भारत हार्डवेयर, पेंट्स एवं इलेक्ट्रिकल्स',
    subtitle: 'Asian Paints • Pipes • LED Bulbs • Tools',
    bg: '#334155', accent: '#1e293b', theme: 'kirana',
    vendorName: 'Verma Ji (Hardware)',
    quotes: [
      '"LED bulb, wire ya paint chahiye toh batao!"',
      '"Pakka bill aur wholesale rate milega."',
      '"Ghar ki marammat ka saara saman hai yahan!"'
    ]
  },
  {
    title: 'AMAN ELECTRICALS',
    hindi: 'अमन इलेक्ट्रिकल्स एवं वायरिंग हाउस',
    subtitle: 'Havells • Crompton Fans • LED Lights • Inverters',
    bg: '#dc2626', accent: '#991b1b', theme: 'kirana',
    vendorName: 'Aman Electricals',
    quotes: [
      '"Inverter, stabilizer ya LED bulb sab original warranty ke saath!"',
      '"Havells aur Polycab wire wholesale rate pe milega!"',
      '"Ghar ki poori fitting ka saman hai yahan!"'
    ]
  },
  {
    title: 'STYLE BAZAR',
    hindi: 'स्टाइल बाजार — फैमिली फैशन मॉल',
    subtitle: 'Menswear • Sarees • Kids Wear • Footwear',
    bg: '#b91c1c', accent: '#7f1d1d', theme: 'fashion',
    vendorName: 'Rohan (Style Bazar)',
    quotes: [
      '"Naya festive collection aa gaya hai, andar dekhiye!"',
      '"Flat 30% discount chal raha hai jeans aur hoodies pe!"',
      '"Welcome to Style Bazar! Trial room upar hai."'
    ]
  },
  {
    title: 'SHARDA MEDICALS',
    hindi: 'शारदा मेडिकल्स (24×7 केमिस्ट)',
    subtitle: 'Allopathic • Ayurvedic • First Aid • BP Check',
    bg: '#1d4ed8', accent: '#1e3a8a', theme: 'medical',
    vendorName: 'Dr. Sharda Chemist',
    quotes: [
      '"Prescription dikhaiye bhaiya, saari dawai available hai."',
      '"First-aid kit aur ORS packet rakhiye garmi mein!"',
      '"24 ghante khula rehta hai apna medical store."'
    ]
  },
  {
    title: 'MAA TARA GENERAL STORE',
    hindi: 'माँ तारा जनरल एवं प्रोविजन स्टोर',
    subtitle: 'Groceries • Cold Drinks • Cosmetics • Stationery',
    bg: '#d97706', accent: '#92400e', theme: 'kirana',
    vendorName: 'Mishra Ji',
    quotes: [
      '"Aao bhaiya! Rozmarra ka saara saman mil jayega."',
      '"Thandi lassi, biscuit, sab taaza stock aaya hai!"',
      '"Cash ya UPI dono chalega!"'
    ]
  },
  {
    title: 'KRISHNA MOBILES',
    hindi: 'कृष्णा मोबाइल्स एवं रिपेयरिंग सेंटर',
    subtitle: '5G Smartphones • Tempered Glass • Covers • Recharge',
    bg: '#0369a1', accent: '#0c4a6e', theme: 'medical',
    vendorName: 'Krishna Mobile Wala',
    quotes: [
      '"Naya 5G phone dekhna hai ya screen guard lagwana hai?"',
      '"10 minute mein tempered glass aur back cover set kar dunga!"',
      '"Fast charger, earbuds — sab best price pe!"'
    ]
  },
  {
    title: 'BHAARAT BANK & ATM',
    hindi: 'भारत कमर्शियल बैंक एवं 24×7 एटीएम',
    subtitle: 'Savings • Personal Loan • UPI • 24 Hr Cash ATM',
    bg: '#1e40af', accent: '#172554', theme: 'medical',
    vendorName: 'Bank Guard Tiwari',
    quotes: [
      '"ATM mein cash full hai sir, line mein aaiye."',
      '"Lunch break ke baad counter khul jayega bhaiya!"',
      '"Bike side mein park kijiye, gate ke saamne mat lagaiye."'
    ]
  }
];

export const THELA_TYPES = [
  {
    type: 'sabzi',
    label: 'Taaza Sabzi Thela',
    vendorName: 'Ramesh Sabziwala',
    quotes: [
      '"Aaloo, pyaaz, tamatar le lo! Ekdum taaza mandi se!"',
      '"Bhaiya 40 rupaye kilo tamatar, hari mirch aur dhaniya free!"',
      '"Bhindi, gobhi, palak — sab subah ki taaza sabzi hai!"'
    ],
    canopy: ['#16a34a', '#facc15'],
    produce: [
      { color: 0xdc2626, name: 'Tamatar' },
      { color: 0xc2935b, name: 'Aaloo' },
      { color: 0x9333ea, name: 'Baingan' },
      { color: 0x16a34a, name: 'Palak' },
      { color: 0xfef3c7, name: 'Gobhi' },
      { color: 0xa21caf, name: 'Pyaaz' }
    ]
  },
  {
    type: 'fruit',
    label: 'Taaza Phal Thela',
    vendorName: 'Kamlesh Phalwala',
    quotes: [
      '"Meethe Dasheri aam aur kele le lo sahab!"',
      '"Kashmiri seb aur anaar — ekdum laal aur meetha!"',
      '"Garmi mein thanda tarbooz khao bhaiya!"'
    ],
    canopy: ['#ea580c', '#fef08a'],
    produce: [
      { color: 0xfacc15, name: 'Kela' },
      { color: 0xf97316, name: 'Santra' },
      { color: 0xe11d48, name: 'Seb' },
      { color: 0x15803d, name: 'Tarbooz' },
      { color: 0xfbbf24, name: 'Aam' }
    ]
  },
  {
    type: 'chaat',
    label: 'Golgappa & Chaat Thela',
    vendorName: 'Pappu Chaatwala',
    quotes: [
      '"Teekha pudina pani ya meetha? Golgappa plate lagaaun!"',
      '"Aloo tikki chaat aur dahi bhalla — ekdum chatpata!"',
      '"Ek sukha papdi extra dunga bhaiya, aao!"'
    ],
    canopy: ['#dc2626', '#ffffff'],
    produce: [
      { color: 0xd97706, name: 'Golgappa' },
      { color: 0x15803d, name: 'Teekha Pani' },
      { color: 0x92400e, name: 'Meetha Pani' },
      { color: 0xfef08a, name: 'Aloo Masala' }
    ]
  },
  {
    type: 'nariyal',
    label: 'Nariyal Pani Thela',
    vendorName: 'Suresh Nariyalwala',
    quotes: [
      '"Thanda malai wala nariyal pani pee lo bhaiya!"',
      '"Beach ki dhoop bahut hai, ek fresh coconut kaat dun?"',
      '"Meetha paani aur soft malai — full energy!"'
    ],
    canopy: ['#0284c7', '#ffffff'],
    produce: [
      { color: 0x22c55e, name: 'Green Coconut' },
      { color: 0x16a34a, name: 'Green Coconut' },
      { color: 0x65a30d, name: 'Tender Coconut' }
    ]
  }
];
