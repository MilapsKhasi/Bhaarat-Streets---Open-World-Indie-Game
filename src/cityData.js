// BHAARAT STREETS — 12.4 km × 12.4 km Natural 3D Island Open World Configuration
export const WORLD_HALF = 6200; // -6200m to +6200m = 12.4 km × 12.4 km playable ocean & island!
export const CHUNK_SIZE = 240;  // Streamed Render-Master content chunks (240m × 240m)
export const ROAD_WIDTH = 16;   // Wide 2-way Indian highway / boulevard
export const SEA_LEVEL = 0;

// All 8 Authentic Districts matching the Bhaarat Streets 2D Reference Map!
export const DISTRICTS = [
  {
    id: 'corporate_zone',
    name: 'CORPORATE ZONE',
    sub: 'High-Rise Towers, Business Plazas & Riverfront',
    color: '#64748b',
    center: { x: 250, z: -1350 },
    radius: 1450,
    teleport: { x: 220, z: -850 }
  },
  {
    id: 'retail_shops',
    name: 'RETAIL SHOPS',
    sub: 'Kirana • Mithai • Kapda • Electronics • Chai Tapri',
    color: '#e91e63',
    center: { x: 1650, z: 950 },
    radius: 1350,
    teleport: { x: 1220, z: 760 }
  },
  {
    id: 'sabzi_mandi',
    name: 'SABZI MANDI',
    sub: 'Azadpur Wholesale Market, Stalls & Street Thelas',
    color: '#ff9933',
    center: { x: -2450, z: 50 },
    radius: 1550,
    teleport: { x: -2150, z: 180 }
  },
  {
    id: 'hills_nature',
    name: 'HILLS & NATURE',
    sub: 'Lush Green Hills, Winding Mountain Roads & Lagoon',
    color: '#22c55e',
    center: { x: 150, z: -4450 },
    radius: 1750,
    teleport: { x: 120, z: -4680 }
  },
  {
    id: 'port_area',
    name: 'PORT AREA',
    sub: 'Container Docks, Gantry Cranes & Cargo Warehouses',
    color: '#0ea5e9',
    center: { x: -3350, z: -2850 },
    radius: 1350,
    teleport: { x: -3100, z: -2700 }
  },
  {
    id: 'residency',
    name: 'RESIDENCY',
    sub: 'Indian Flats, Balconies, Colony Streets & Local Shops',
    color: '#3b82f6',
    center: { x: 3500, z: -2450 },
    radius: 1750,
    teleport: { x: 3250, z: -2350 }
  },
  {
    id: 'airport',
    name: 'BHAARAT AIRPORT',
    sub: 'Runways, Taxiways, ATC Tower & Airliners',
    color: '#94a3b8',
    center: { x: -2100, z: 2550 },
    radius: 1650,
    teleport: { x: -1650, z: 2200 }
  },
  {
    id: 'beach',
    name: 'BEACH & LIGHTHOUSE',
    sub: 'Golden Sandy Coastline, Palms & Iconic Lighthouse',
    color: '#facc15',
    center: { x: 4450, z: 1350 },
    radius: 1550,
    teleport: { x: 4520, z: 1350 }
  }
];

export function getDistrictAt(x, z) {
  let best = DISTRICTS[0];
  let bestScore = Infinity;
  for (let i = 0; i < DISTRICTS.length; i++) {
    const d = DISTRICTS[i];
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
