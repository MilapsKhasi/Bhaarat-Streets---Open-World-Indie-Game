import * as THREE from 'three';

/**
 * BHAARAT STREETS — ISLAND 2 (24 KM × 24 KM • 576 KM²) & ISLAND 3 (15 KM × 15 KM • 225 KM²)
 * ORGANIC 3D GEOGRAPHY, COASTLINES, MOUNTAINS, LAKES & MULTI-BIOME HEIGHTFIELD ENGINE
 *
 * Strictly isolated east of Island 1 (x >= 6100) so Island 1 remains bit-for-bit untouched!
 *
 *  - ISLAND 2 (Center 18400, 0 | x ∈ [6400..30400], z ∈ [-12000..+12000]):
 *      * Northern Mountains (+128m peaks) cradling the Emerald Caldera Lake + Star Monument Islet
 *      * NE Industrial Zone, West Business District, Central Mega City Center, East Residential Zone
 *      * SW University District, South Central Park + Boating Lake, SE Trade Zone Concrete Container Docks
 *      * Golden sandy southern & eastern coves + 6 offshore islets
 *
 *  - ISLAND 3 (Center 38100, 0 | x ∈ [30600..45600], z ∈ [-7500..+7500]):
 *      * Distinct organic dual-lobe peninsula coastline
 *      * Northern Nature Valley (+96m emerald peaks) + Highland Valley Lake
 *      * Eastern Fisherman's Village sheltered coastal bay & coves
 *      * Southern Tourist Zone golden resort beaches, headland lookout & SW Lighthouse Islet
 */

// --- FAST DETERMINISTIC 2D NOISE ---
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

// =============================================================================
// ISLAND 2 — 24 KM × 24 KM MEGA METRO ISLAND (Center 18400, 0 | 576 KM²)
// =============================================================================
export const ISLAND2_COAST_POLY = [
  // North rugged mountain coastline & bays (z ≈ -11400 .. -9600)
  [12400, -10400], [14200, -11200], [16400, -11600], [18600, -11250], [20800, -11450], [22800, -10600], [25000, -10400],
  // NE Industrial coast & rocky coves
  [26800, -9400], [28200, -7800], [29200, -5600], [28800, -3900],
  // East Residential & Causeway Bridge Headlands
  [29700, -2400], [29300, -600], [29800, 1300], [28900, 3200],
  // SE Trade Zone Waterfront & Harbor Indent
  [29400, 4800], [29200, 7400], [27600, 8800], [25600, 9600], [23400, 10200],
  // South Central Park Golden Sandy Beaches & Headlands (z ≈ +10600 .. +11600)
  [21200, 11300], [19000, 11650], [16600, 11400], [14200, 11550], [11800, 10600], [9800, 9400],
  // SW University Coast & Sheltered Bays
  [8400, 7600], [7400, 5600], [7800, 3600],
  // West Business Coast receiving 3 Bridges from Island 1!
  [7200, 2100], [7600, 600], [7100, -400], [7600, -1700], [7150, -2900],
  // NW Mountain Foothills & Bay
  [7600, -5200], [8400, -7400], [10200, -9200]
];

const ISLAND2_COVES = [
  { x: 14600, z: -11500, r: 520 },
  { x: 27400, z: -9200, r: 460 },
  { x: 29500, z: -900, r: 420 },
  { x: 15800, z: 11750, r: 560 },
  { x: 7300, z: 4200, r: 480 },
  { x: 7500, z: -4800, r: 500 }
];

const ISLAND2_ISLETS = [
  { x: 11400, z: -11200, r: 420 },
  { x: 26600, z: -11000, r: 520 },
  { x: 29800, z: -8400, r: 340 },
  { x: 10400, z: 10800, r: 440 },
  { x: 22200, z: 11850, r: 360 },
  { x: 6900, z: -6800, r: 310 }
];

export function getIsland2LandMask(x, z) {
  if (x < 6050 || x > 30600 || z < -12300 || z > 12300) return -2000;

  const coastNoise =
    fbm(x * 0.00034 + 6.4, z * 0.00034 - 2.9, 4) * 520 +
    fbm(x * 0.00115 - 3.1, z * 0.00115 + 4.8, 3) * 155 +
    fbm(x * 0.0032 + 9.2, z * 0.0032 - 5.1, 2) * 52;

  let landDist = -signedDistToPolygon(x, z, ISLAND2_COAST_POLY) + coastNoise;

  // Carve sheltered coastal coves
  for (let i = 0; i < ISLAND2_COVES.length; i++) {
    const cv = ISLAND2_COVES[i];
    const d = Math.hypot(x - cv.x, z - cv.z);
    if (d < cv.r * 1.45) {
      landDist = Math.min(landDist, d - cv.r + coastNoise * 0.14);
    }
  }

  // Crisp concrete SE Trade Zone Container Harbor & 3 Deep-Water Piers!
  if (x > 22000 && x < 30100 && z > 3600 && z < 9200) {
    const dockPad = Math.min(
      Math.min(x - 22400, 29000 - x),
      Math.min(z - 4000, 8200 - z)
    );
    const pierA = Math.min(Math.min(x - 28400, 29750 - x), 260 - Math.abs(z - 4900));
    const pierB = Math.min(Math.min(x - 28400, 29850 - x), 260 - Math.abs(z - 6200));
    const pierC = Math.min(Math.min(x - 28400, 29650 - x), 260 - Math.abs(z - 7500));
    landDist = Math.max(landDist, dockPad, pierA, pierB, pierC);
  }

  // Offshore rocky islets around Island 2
  for (let i = 0; i < ISLAND2_ISLETS.length; i++) {
    const isl = ISLAND2_ISLETS[i];
    const d = isl.r + coastNoise * 0.25 - Math.hypot(x - isl.x, z - isl.z);
    if (d > landDist) landDist = d;
  }

  // Carve Northern Emerald Caldera Lake (centered at 17400, -6800) with Central Monument Islet!
  const calDx = (x - 17400) * 0.85;
  const calDz = (z + 6800) * 1.05;
  const calD = Math.hypot(calDx, calDz) + fbm(x * 0.0014 + 1.1, z * 0.0014 - 2.3, 3) * 210;
  if (calD < 1550) {
    const lakeCarve = calD - 1420;
    const centerIslet = 340 - Math.hypot(x - 17400, z + 6800) + fbm(x * 0.004, z * 0.004, 2) * 40;
    const calderaMask = Math.max(lakeCarve, centerIslet);
    landDist = Math.min(landDist, calderaMask);
  }

  // Carve Central Park Boating Lake (centered at 18400, 6800)!
  const cpDx = (x - 18400) * 0.78;
  const cpDz = (z - 6800) * 1.18;
  const cpD = Math.hypot(cpDx, cpDz) + fbm(x * 0.0016 - 4.2, z * 0.0016 + 1.8, 3) * 150;
  if (cpD < 1050) {
    landDist = Math.min(landDist, cpD - 920);
  }

  return landDist;
}

export function getIsland2TerrainHeight(x, z, landDist) {
  if (landDist <= 0) {
    const isSandySouth = z > 8200 || (x < 9200 && z > 2000);
    const shelfRate = isSandySouth ? 0.032 : 0.058;
    return Math.max(-18, landDist * shelfRate);
  }

  const southBeachW = smoothstep(8200, 9600, z) * smoothstep(9500, 12500, x) * (1 - smoothstep(22000, 24500, x));
  const shoreWidth = THREE.MathUtils.lerp(280, 420, southBeachW);
  const shoreRise = smoothstep(0, shoreWidth, landDist);

  const gentleNoise =
    fbm(x * 0.00038 + 4.1, z * 0.00038 - 8.3, 4) * 12.0 +
    fbm(x * 0.0013 - 2.4, z * 0.0013 + 3.7, 3) * 3.6 +
    fbm(x * 0.0038 + 1.2, z * 0.0038 - 2.8, 2) * 0.9;

  let h = 1.25 + shoreRise * (6.8 + Math.max(-1.4, gentleNoise));

  // 1. NORTHERN PEAKS (Iconic multi-summit alpine massif up to +208m cradling the Emerald Caldera Lake!)
  const mtDist = Math.hypot((x - 15400) * 0.68, (z + 7800) * 1.02);
  const mtMask = 1 - smoothstep(1300, 5600, mtDist);
  if (mtMask > 0) {
    const ridgeMain = ridgedFbm(x * 0.00056 + 2.7, z * 0.00056 - 1.9, 5);
    const ridgeDetail = ridgedFbm(x * 0.00165 - 1.3, z * 0.00165 + 2.8, 3);
    const valley = fbm(x * 0.00042 - 3.1, z * 0.00042 + 4.4, 3) * 20;
    // Twin dramatic summit spires framing the west & north rim of Emerald Caldera Lake
    const westPeak = 1 - smoothstep(350, 2350, Math.hypot(x - 13400, z + 7900));
    const northPeak = 1 - smoothstep(320, 2150, Math.hypot(x - 16600, z + 9750));
    const eastSpur = 1 - smoothstep(280, 1850, Math.hypot(x - 19650, z + 8600));
    const peakBoost = westPeak * 74 + northPeak * 68 + eastSpur * 46;
    h += mtMask * shoreRise * (34 + ridgeMain * 108 + ridgeDetail * 24 + peakBoost + Math.max(-12, valley));
  }

  // Keep the Emerald Caldera Center Star Monument Islet (17400, -6800) a scenic low lake terrace (~9.5m) for its bridge & monument!
  const starIsletMask = 1 - smoothstep(180, 440, Math.hypot(x - 17400, z + 6800));
  if (starIsletMask > 0.01) {
    h = THREE.MathUtils.lerp(h, 9.5, starIsletMask * smoothstep(0, 45, landDist));
  }

  // 2. Central Park gentle rolling green hills around the Boating Lake
  const cpDist = Math.hypot((x - 18400) * 0.75, (z - 6200) * 0.85);
  const cpMask = 1 - smoothstep(900, 3400, cpDist);
  if (cpMask > 0) {
    const roll = fbm(x * 0.00075 + 5.5, z * 0.00075 + 2.1, 3) * 0.5 + 0.5;
    h = THREE.MathUtils.lerp(h, 4.5 + shoreRise * (6.5 + roll * 16), cpMask * 0.78);
  }

  // 3. Level Metro Urban Core (Business District, Mega City Center, Residential Zone, Industrial Zone, University)
  const metroDx = Math.max(0, Math.abs(x - 18400) - 7600);
  const metroDz = Math.max(0, Math.abs(z - (-1000)) - 2600);
  const metroBlend = 1 - smoothstep(0, 1400, Math.hypot(metroDx, metroDz));
  if (metroBlend > 0) {
    h = THREE.MathUtils.lerp(h, 8.8, metroBlend * 0.84 * shoreRise);
  }

  // NE Industrial Plateau
  const indBlend = 1 - smoothstep(1800, 3600, Math.hypot(x - 24200, z + 6200));
  if (indBlend > 0) h = THREE.MathUtils.lerp(h, 8.2, indBlend * 0.80 * shoreRise);

  // SW University Campus Plateau
  const uniBlend = 1 - smoothstep(1600, 3200, Math.hypot(x - 12400, z - 4800));
  if (uniBlend > 0) h = THREE.MathUtils.lerp(h, 8.4, uniBlend * 0.82 * shoreRise);

  // SE Trade Zone Flat Concrete Docks (Y = 4.2m)
  const trDx = Math.max(0, Math.abs(x - 25600) - 3200);
  const trDz = Math.max(0, Math.abs(z - 6000) - 2100);
  const trBlend = 1 - smoothstep(0, 650, Math.hypot(trDx, trDz));
  if (trBlend > 0) {
    h = THREE.MathUtils.lerp(h, 4.2, trBlend * smoothstep(0, 80, landDist));
  }

  // Keep Southern Golden Beaches gently sloping to ocean
  if (southBeachW > 0.01) {
    h = THREE.MathUtils.lerp(h, Math.min(h, 1.9 + shoreRise * 3.0), southBeachW * 0.85);
  }

  return h;
}

export function getIsland2TerrainColor(x, z, h, landDist, slope = 0) {
  if (h < 0.08) {
    const shallow = smoothstep(-8.5, 0.08, h);
    return [
      THREE.MathUtils.lerp(0.05, 0.82, shallow),
      THREE.MathUtils.lerp(0.20, 0.76, shallow),
      THREE.MathUtils.lerp(0.32, 0.56, shallow)
    ];
  }

  // SE Trade Zone industrial concrete docks
  if (x > 22200 && x < 29900 && z > 3800 && z < 8500 && landDist > 10) {
    const wear = fbm(x * 0.006, z * 0.006, 2) * 0.05;
    return [0.53 + wear, 0.55 + wear, 0.58 + wear];
  }

  const macro = fbm(x * 0.0009 + 2.1, z * 0.0009 - 4.5, 3) * 0.5 + 0.5;
  const micro = fbm(x * 0.0042 - 3.3, z * 0.0042 + 1.9, 2) * 0.5 + 0.5;

  const isSandyCoast = z > 7800 || (x < 9400 && z > 1800) || (x > 27200 && z < -3200);
  const sandBand = isSandyCoast ? 360 : 120;

  let r, g, b;
  if (landDist < sandBand && h < 8.6) {
    const wetT = smoothstep(0.1, 1.4, h);
    const sR = THREE.MathUtils.lerp(0.68, 0.93, wetT) - micro * 0.05;
    const sG = THREE.MathUtils.lerp(0.58, 0.84, wetT) - micro * 0.05;
    const sB = THREE.MathUtils.lerp(0.39, 0.59, wetT) - micro * 0.04;
    const duneT = smoothstep(sandBand * 0.48, sandBand, landDist);
    r = THREE.MathUtils.lerp(sR, 0.34, duneT);
    g = THREE.MathUtils.lerp(sG, 0.56, duneT);
    b = THREE.MathUtils.lerp(sB, 0.24, duneT);
  } else {
    // Rich green Central Park / Northern Mountains vs warm metropolitan earth/grass
    const isPark = Math.hypot(x - 18400, z - 6200) < 3500;
    const isMetro = Math.abs(x - 18400) < 7600 && Math.abs(z + 800) < 3400;
    const isIndustrial = x > 21200 && z < -3200;

    if (h > 42) {
      // Alpine gradient: deep emerald pine timberline -> weathered granite crags -> sunlit high ridge stone
      const hi = smoothstep(42, 132, h);
      const summit = smoothstep(138, 196, h);
      r = THREE.MathUtils.lerp(0.18, 0.44, hi) + summit * 0.16 + (macro - 0.5) * 0.07;
      g = THREE.MathUtils.lerp(0.42, 0.46, hi) + summit * 0.15 + (macro - 0.5) * 0.06;
      b = THREE.MathUtils.lerp(0.16, 0.38, hi) + summit * 0.14 + (macro - 0.5) * 0.05;
    } else if (isPark) {
      r = THREE.MathUtils.lerp(0.15, 0.29, macro);
      g = THREE.MathUtils.lerp(0.46, 0.64, macro);
      b = THREE.MathUtils.lerp(0.14, 0.22, macro);
    } else if (isIndustrial) {
      r = THREE.MathUtils.lerp(0.45, 0.53, macro);
      g = THREE.MathUtils.lerp(0.46, 0.52, macro);
      b = THREE.MathUtils.lerp(0.42, 0.48, macro);
    } else if (isMetro) {
      r = THREE.MathUtils.lerp(0.40, 0.50, macro);
      g = THREE.MathUtils.lerp(0.45, 0.53, macro);
      b = THREE.MathUtils.lerp(0.36, 0.44, macro);
    } else {
      r = THREE.MathUtils.lerp(0.24, 0.41, macro);
      g = THREE.MathUtils.lerp(0.47, 0.60, macro);
      b = THREE.MathUtils.lerp(0.18, 0.26, macro);
    }
  }

  // Exposed rocky cliff strata on steep mountain slopes
  const cliffT = smoothstep(0.24, 0.52, slope);
  if (cliffT > 0.01) {
    r = THREE.MathUtils.lerp(r, 0.42 + micro * 0.08, cliffT);
    g = THREE.MathUtils.lerp(g, 0.39 + micro * 0.07, cliffT);
    b = THREE.MathUtils.lerp(b, 0.35 + micro * 0.06, cliffT);
  }

  return [r, g, b];
}

// =============================================================================
// ISLAND 3 — 15 KM × 15 KM EASTERN COASTAL ISLAND (Center 38100, 0 | 225 KM²)
// =============================================================================
export const ISLAND3_COAST_POLY = [
  // North Nature Valley jagged highlands & bays (z ≈ -7000 .. -5600)
  [33400, -5600], [34600, -6850], [36400, -6500], [38600, -7100], [40800, -6600], [42800, -5600],
  // NE Coastal cliffs & Eastern Fisherman's Village indented coves
  [44400, -3800], [44900, -1600], [43800, -300], [44600, 1200], [43400, 2800],
  // SE Tourist Zone sandy bays & dramatic Southern Cliff Promontory!
  [44200, 4400], [43200, 6100], [41200, 7150], [39200, 7250], [37600, 6350],
  // SW Tourist Resort Cove & West Coast receiving 2 Bridges from Island 2!
  [35800, 4900], [33600, 4200], [32200, 2900], [31800, 1200], [32600, -500],
  [31600, -2400], [32200, -4400]
];

const ISLAND3_COVES = [
  { x: 44100, z: -200, r: 460 },   // Fisherman's Village Harbor Cove
  { x: 43800, z: 3100, r: 420 },   // East Tourist Cove
  { x: 35600, z: 4600, r: 520 },   // SW Resort Bay
  { x: 36400, z: -6900, r: 420 }   // North Valley Inlet
];

const ISLAND3_ISLETS = [
  { x: 35600, z: 5750, r: 460 },   // Iconic SW Tourist Lighthouse Islet!
  { x: 37400, z: 7350, r: 280 },   // South rocky skerry
  { x: 44600, z: -5600, r: 300 },  // NE rocky islet
  { x: 31400, z: 4200, r: 240 },   // West strait rock
  { x: 45300, z: 2200, r: 250 }    // East fishing reef
];

export function getIsland3LandMask(x, z) {
  if (x < 30450 || x > 46200 || z < -8200 || z > 8200) return -2000;

  const coastNoise =
    fbm(x * 0.00046 - 4.7, z * 0.00046 + 3.2, 4) * 390 +
    fbm(x * 0.0015 + 2.8, z * 0.0015 - 5.4, 3) * 120 +
    fbm(x * 0.0041 - 1.5, z * 0.0041 + 6.7, 2) * 42;

  let landDist = -signedDistToPolygon(x, z, ISLAND3_COAST_POLY) + coastNoise;

  for (let i = 0; i < ISLAND3_COVES.length; i++) {
    const cv = ISLAND3_COVES[i];
    const d = Math.hypot(x - cv.x, z - cv.z);
    if (d < cv.r * 1.45) {
      landDist = Math.min(landDist, d - cv.r + coastNoise * 0.14);
    }
  }

  for (let i = 0; i < ISLAND3_ISLETS.length; i++) {
    const isl = ISLAND3_ISLETS[i];
    const d = isl.r + coastNoise * 0.24 - Math.hypot(x - isl.x, z - isl.z);
    if (d > landDist) landDist = d;
  }

  // Carve Nature Valley Highland Lake (centered at 37000, -3400)!
  const nvDx = (x - 37000) * 0.78;
  const nvDz = (z + 3400) * 1.25;
  const nvD = Math.hypot(nvDx, nvDz) + fbm(x * 0.0018 + 3.1, z * 0.0018 - 1.4, 3) * 140;
  if (nvD < 940) {
    landDist = Math.min(landDist, nvD - 820);
  }

  return landDist;
}

export function getIsland3TerrainHeight(x, z, landDist) {
  if (landDist <= 0) {
    const isResortBeach = z > 2000 || x > 41000;
    const shelfRate = isResortBeach ? 0.034 : 0.060;
    return Math.max(-16, landDist * shelfRate);
  }

  const southBeachW = smoothstep(2200, 4200, z);
  const shoreWidth = THREE.MathUtils.lerp(240, 360, southBeachW);
  const shoreRise = smoothstep(0, shoreWidth, landDist);

  const gentleNoise =
    fbm(x * 0.00044 - 7.1, z * 0.00044 + 5.3, 4) * 10.5 +
    fbm(x * 0.0015 + 3.4, z * 0.0015 - 2.1, 3) * 3.2 +
    fbm(x * 0.0040 - 1.9, z * 0.0040 + 0.7, 2) * 0.9;

  let h = 1.2 + shoreRise * (6.2 + Math.max(-1.2, gentleNoise));

  // 1. Nature Valley Emerald Mountain Rim (North half up to +128m dramatic peaks cradling Highland Lake!)
  const nvDist = Math.hypot((x - 37400) * 0.76, (z + 3400) * 1.02);
  const nvMask = 1 - smoothstep(1050, 4050, nvDist);
  if (nvMask > 0) {
    const ridge = ridgedFbm(x * 0.00074 - 2.2, z * 0.00074 + 4.1, 4);
    const northCrest = 1 - smoothstep(260, 1750, Math.hypot(x - 36400, z + 5150));
    h += nvMask * shoreRise * (28 + ridge * 78 + northCrest * 36);
  }

  // 2. Fisherman's Village gentle coastal terrace (East-Center)
  const fishBlend = 1 - smoothstep(1100, 2600, Math.hypot(x - 41600, z + 200));
  if (fishBlend > 0) h = THREE.MathUtils.lerp(h, 6.2, fishBlend * 0.78 * shoreRise);

  // 3. Tourist Zone gently graded beachfront terrace + dramatic South Cliff Lookout (40400, 6200)
  const tourBlend = 1 - smoothstep(1400, 3000, Math.hypot(x - 38600, z - 3600));
  if (tourBlend > 0) h = THREE.MathUtils.lerp(h, 7.2, tourBlend * 0.76 * shoreRise);

  const southCliffDist = Math.hypot(x - 40400, z - 6350);
  const southCliffMask = 1 - smoothstep(260, 950, southCliffDist);
  if (southCliffMask > 0) {
    h += southCliffMask * smoothstep(0, 90, landDist) * 24;
  }

  return h;
}

export function getIsland3TerrainColor(x, z, h, landDist, slope = 0) {
  if (h < 0.08) {
    const shallow = smoothstep(-7.5, 0.08, h);
    return [
      THREE.MathUtils.lerp(0.05, 0.84, shallow),
      THREE.MathUtils.lerp(0.22, 0.78, shallow),
      THREE.MathUtils.lerp(0.34, 0.58, shallow)
    ];
  }

  const macro = fbm(x * 0.0011 - 5.2, z * 0.0011 + 3.8, 3) * 0.5 + 0.5;
  const micro = fbm(x * 0.0046 + 2.4, z * 0.0046 - 4.1, 2) * 0.5 + 0.5;

  const isBeachCoast = z > 1800 || x > 41200;
  const sandBand = isBeachCoast ? 320 : 120;

  let r, g, b;
  if (landDist < sandBand && h < 8.2) {
    const wetT = smoothstep(0.1, 1.35, h);
    const sR = THREE.MathUtils.lerp(0.70, 0.94, wetT) - micro * 0.05;
    const sG = THREE.MathUtils.lerp(0.60, 0.85, wetT) - micro * 0.05;
    const sB = THREE.MathUtils.lerp(0.41, 0.60, wetT) - micro * 0.04;
    const duneT = smoothstep(sandBand * 0.45, sandBand, landDist);
    r = THREE.MathUtils.lerp(sR, 0.28, duneT);
    g = THREE.MathUtils.lerp(sG, 0.55, duneT);
    b = THREE.MathUtils.lerp(sB, 0.22, duneT);
  } else if (h > 34) {
    const hi = smoothstep(34, 86, h);
    r = THREE.MathUtils.lerp(0.22, 0.42, hi) + (macro - 0.5) * 0.07;
    g = THREE.MathUtils.lerp(0.48, 0.52, hi) + (macro - 0.5) * 0.06;
    b = THREE.MathUtils.lerp(0.19, 0.34, hi) + (macro - 0.5) * 0.05;
  } else if (z < 500) {
    // Lush emerald Nature Valley
    r = THREE.MathUtils.lerp(0.21, 0.34, macro);
    g = THREE.MathUtils.lerp(0.48, 0.63, macro);
    b = THREE.MathUtils.lerp(0.18, 0.26, macro);
  } else {
    // Sunlit tropical Tourist Zone & coastal terraces
    r = THREE.MathUtils.lerp(0.32, 0.48, macro);
    g = THREE.MathUtils.lerp(0.50, 0.61, macro);
    b = THREE.MathUtils.lerp(0.23, 0.30, macro);
  }

  const cliffT = smoothstep(0.24, 0.52, slope);
  if (cliffT > 0.01) {
    r = THREE.MathUtils.lerp(r, 0.44 + micro * 0.08, cliffT);
    g = THREE.MathUtils.lerp(g, 0.40 + micro * 0.07, cliffT);
    b = THREE.MathUtils.lerp(b, 0.35 + micro * 0.06, cliffT);
  }

  return [r, g, b];
}
