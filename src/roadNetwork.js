import * as THREE from 'three';
import { ROAD_WIDTH } from './cityData.js';
import {
  getTerrainHeight,
  getRoadSurfaceHeight,
  clearRegisteredBridges,
  registerBridgeSegment,
  registerRoadSurfaceSegment,
  registerRoadPad
} from './islandTerrain.js';
import { getRoadTexture, getCurbTexture, getBWCurbTexture, getAsphaltBumpTexture, getAsphaltRoughnessTexture, getPlasterBumpTexture } from './textures.js';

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
    points: [[-880, -1180], [-280, -1080], [280, -1150], [880, -1220], [1380, -1120]]
  },
  {
    name: 'Corporate North Boulevard',
    width: 12,
    closed: false,
    traffic: true,
    lamps: true,
    points: [[-650, -2220], [180, -2380], [1080, -2250], [1780, -1980]]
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
    points: [[3320, -4550], [3440, -3650], [3340, -2780], [3220, -1920], [3380, -1280]]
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
    points: [[-3550, 210], [-2980, 140], [-2450, 180], [-1820, 240], [-1240, 160]]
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
    points: [[4150, 3450], [4260, 3780], [4315, 4055]]
  }
];

// Spatial hash grid of road cells (cell size = 36m) so buildings & trees never spawn on top of curved roads!
const ROAD_CELL_SIZE = 36;
const roadCellSet = new Set();

function markRoadFootprint(x, z, radius) {
  const rCells = Math.ceil(radius / ROAD_CELL_SIZE);
  const cx = Math.floor(x / ROAD_CELL_SIZE);
  const cz = Math.floor(z / ROAD_CELL_SIZE);
  for (let dx = -rCells; dx <= rCells; dx++) {
    for (let dz = -rCells; dz <= rCells; dz++) {
      roadCellSet.add(`${cx + dx},${cz + dz}`);
    }
  }
}

export function isNearRoad(x, z) {
  const cx = Math.floor(x / ROAD_CELL_SIZE);
  const cz = Math.floor(z / ROAD_CELL_SIZE);
  return roadCellSet.has(`${cx},${cz}`);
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

  const networkGroup = new THREE.Group();
  const trafficRoutes = [];
  const mapRoadPolylines = [];

  const baseRoadTex = getRoadTexture();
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
    { x: -2450, z: 180, r: 40 }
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

  // Instanced Street Lamp, Divided Center Median, Hedge, B&W Side Curbs & Overhead Power Line collections!
  const lampTransforms = [];
  const twinLampTransforms = []; // Iconic Indian Twin-Arm Y-Shaped Highway Median LED Lamps!
  const medianCurbTransforms = [];
  const medianHedgeTransforms = [];
  const sideCurbTransforms = [];
  const powerWirePositions = [];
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

  ROAD_DEFINITIONS.forEach((def) => {
    const ctrlPts = def.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(ctrlPts, def.closed, 'catmullrom', 0.48);
    const totalLen = curve.getLength();
    const stepLen = 20;
    const samples = Math.max(14, Math.ceil(totalLen / stepLen));
    const halfW = def.width * 0.5;

    const pts = [];
    const mapPoly = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      const terrainY = getTerrainHeight(p.x, p.z);
      const isOverWater = terrainY < 2.2;
      const deckHeight = def.signatureBridge ? 14.5 : 11.4;
      const rawY = isOverWater ? deckHeight : terrainY + 0.34;
      pts.push({ x: p.x, z: p.z, y: rawY, terrainY, isBridge: isOverWater });
      if (i % 2 === 0 || i === samples) mapPoly.push([p.x, p.z]);
    }

    // Smooth highway-grade elevation profile:
    // 1. Only lift water bridge decks smoothly onto BOTH riverbanks at a gentle <= 7.5% (~4.3°) highway ramp grade!
    //    (Land hill roads follow natural terrain cleanly so T-junctions & hill bends never create unintended flyover cliffs!)
    // 2. 22 Gaussian rounding passes curve bridge entry & crest transitions into silky-smooth vertical curves!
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

    // Precompute exact endpoint anchor heights for open roads (matches any already-built crossing highway to 0.00m!)
    const startAnchorY = !def.closed && !pts[0].isBridge
      ? Math.max(pts[0].terrainY + 0.34, getRoadSurfaceHeight(pts[0].x, pts[0].z, pts[0].terrainY))
      : null;
    const endIdxLast = pts.length - 1;
    const endAnchorY = !def.closed && !pts[endIdxLast].isBridge
      ? Math.max(pts[endIdxLast].terrainY + 0.34, getRoadSurfaceHeight(pts[endIdxLast].x, pts[endIdxLast].z, pts[endIdxLast].terrainY))
      : null;

    for (let pass = 0; pass < 22; pass++) {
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
        const minSafe = pts[i].isBridge ? (def.signatureBridge ? 12.2 : 9.8) : pts[i].terrainY + 0.28;
        nextY[i] = Math.max(minSafe, avg);
      }
      for (let i = 0; i < pts.length; i++) pts[i].y = nextY[i];
      if (def.closed && pts.length > 1) pts[pts.length - 1].y = pts[0].y;
    }

    // Build continuous 3D Road Ribbon + Smooth Sloped Road-Entry Sliders ("Ramps") on both sides!
    const positions = [];
    const uvs = [];
    const indices = [];

    const shPos = [];
    const shIdx = [];
    let accumDist = 0;

    // Precompute tangents, right vectors & per-sample slider ramp width
    const dirs = [];
    const rampWidths = [];
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      tx /= tLen;
      tz /= tLen;
      dirs.push({ tx, tz, rx: -tz, rz: tx });
      const lift = Math.max(0, curr.y - curr.terrainY);
      rampWidths.push(Math.max(3.4, Math.min(7.5, lift * 2.6)));
    }

    // Identify contiguous bridge spans for clean architectural bridge features (pylons, arches, abutments!)
    const bridgeSpans = [];
    let spanStart = -1;

    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const { tx, tz, rx, rz } = dirs[i];
      const rampW = rampWidths[i];
      if (i > 0) accumDist += Math.hypot(curr.x - pts[i - 1].x, curr.z - pts[i - 1].z);

      markRoadFootprint(curr.x, curr.z, halfW + 13);

      // Asphalt surface vertices
      positions.push(
        curr.x - rx * halfW, curr.y, curr.z - rz * halfW,
        curr.x + rx * halfW, curr.y, curr.z + rz * halfW
      );
      const vCoord = accumDist / 24;
      uvs.push(0, vCoord, 1, vCoord);

      // Visual Sloped Road-Entry Slider ("Ramp") on BOTH sides + buried ground skirt (zero cracks, smooth climb!)
      const isBridgeNode = curr.y > curr.terrainY + 1.8;
      const outerW = isBridgeNode ? (halfW + 1.2) : (halfW + rampW);
      const skirtW = outerW + 0.4;
      const leftOuterY = isBridgeNode
        ? curr.y - 0.75
        : Math.min(curr.y - 0.03, getTerrainHeight(curr.x - rx * outerW, curr.z - rz * outerW) - 0.02);
      const rightOuterY = isBridgeNode
        ? curr.y - 0.75
        : Math.min(curr.y - 0.03, getTerrainHeight(curr.x + rx * outerW, curr.z + rz * outerW) - 0.02);

      // 6 verts per row: [0]L-skirt, [1]L-ramp-bottom, [2]L-road-edge, [3]R-road-edge, [4]R-ramp-bottom, [5]R-skirt
      shPos.push(
        curr.x - rx * skirtW, leftOuterY - 1.15, curr.z - rz * skirtW,
        curr.x - rx * outerW, leftOuterY, curr.z - rz * outerW,
        curr.x - rx * (halfW - 0.08), curr.y - 0.015, curr.z - rz * (halfW - 0.08),
        curr.x + rx * (halfW - 0.08), curr.y - 0.015, curr.z + rz * (halfW - 0.08),
        curr.x + rx * outerW, rightOuterY, curr.z + rz * outerW,
        curr.x + rx * skirtW, rightOuterY - 1.15, curr.z + rz * skirtW
      );

      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);

        const sb = i * 6;
        const sn = (i + 1) * 6;
        // Left buried skirt + Left drivable entry slider
        shIdx.push(sb, sb + 1, sn, sb + 1, sn + 1, sn);
        shIdx.push(sb + 1, sb + 2, sn + 1, sb + 2, sn + 2, sn + 1);
        // Right drivable entry slider + Right buried skirt
        shIdx.push(sb + 3, sb + 4, sn + 3, sb + 4, sn + 4, sn + 3);
        shIdx.push(sb + 4, sb + 5, sn + 4, sb + 5, sn + 5, sn + 4);

        const nxt = pts[i + 1];
        const segOverWater = curr.y > curr.terrainY + 1.7 || nxt.y > nxt.terrainY + 1.7;
        const segRampW = (rampW + rampWidths[i + 1]) * 0.5;

        // Register EVERY road & side-slider segment in spatial heightfield so all vehicles & characters touch road 1:1!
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
          const midX = (curr.x + nxt.x) * 0.5;
          const midZ = (curr.z + nxt.z) * 0.5;
          const yaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
          const pitch = -Math.atan2(nxt.y - curr.y, segLen);

          const segGroup = new THREE.Group();
          segGroup.position.set(midX, deckY, midZ);
          segGroup.rotation.order = 'YXZ';
          segGroup.rotation.y = yaw;
          segGroup.rotation.x = pitch;

          // Box-girder concrete bridge underside + pedestrian sidewalks + steel railings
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
          networkGroup.add(segGroup);

          // Twin support piers with concrete pier cap every 3rd bridge segment!
          if ((i - spanStart) % 3 === 1) {
            const cap = new THREE.Mesh(pierCapGeo, bridgeConcreteMat);
            cap.scale.set(def.width + 1.2, 1, 1);
            cap.position.set(midX, deckY - 1.9, midZ);
            cap.rotation.y = yaw;
            networkGroup.add(cap);

            [-halfW * 0.62, halfW * 0.62].forEach((sideX) => {
              const pMesh = new THREE.Mesh(pillarGeo, pillarMat);
              pMesh.position.set(midX + rx * sideX, deckY - 14.5, midZ + rz * sideX);
              networkGroup.add(pMesh);
            });
          }

          // Bridge lamps every 3rd segment!
          if ((i - spanStart) % 3 === 0) {
            [-halfW - 0.75, halfW + 0.75].forEach((sideX) => {
              lampTransforms.push({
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

          // Mountain Highway Guardrails along winding Hills & Nature Scenic Drive!
          if (def.mountain && i % 2 === 0) {
            const segLen = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
            const midX = (curr.x + nxt.x) * 0.5;
            const midZ = (curr.z + nxt.z) * 0.5;
            const yaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
            const pitch = -Math.atan2(nxt.y - curr.y, segLen);
            const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, segLen + 0.5), mountainRailMat);
            gRail.position.set(midX + rx * (halfW + 0.65), (curr.y + nxt.y) * 0.5 + 0.55, midZ + rz * (halfW + 0.65));
            gRail.rotation.order = 'YXZ';
            gRail.rotation.y = yaw;
            gRail.rotation.x = pitch;
            networkGroup.add(gRail);
          }

          // Divided Indian Boulevard Center Median (B&W Striped Curb + Green Planted Hedges + Twin-Arm Y-Shaped LED Lamps!)
          const isDividedBoulevard = def.width >= 15 && !def.mountain && curr.terrainY > 2.6;
          const segLen = Math.hypot(nxt.x - curr.x, nxt.z - curr.z);
          const midX = (curr.x + nxt.x) * 0.5;
          const midZ = (curr.z + nxt.z) * 0.5;
          const midY = (curr.y + nxt.y) * 0.5;
          const segYaw = Math.atan2(nxt.x - curr.x, nxt.z - curr.z);
          const segPitch = -Math.atan2(nxt.y - curr.y, segLen);

          if (isDividedBoulevard && !isNearJunction(midX, midZ)) {
            medianCurbTransforms.push({ x: midX, y: midY + 0.16, z: midZ, yaw: segYaw, pitch: segPitch, len: segLen + 0.45 });
            // Lush trimmed green median hedge bushes lining the divider planter (just like Indian city highways!)
            const hSteps = Math.max(2, Math.floor(segLen / 3.4));
            for (let hs = 0; hs < hSteps; hs++) {
              const ht = (hs + 0.5) / hSteps;
              medianHedgeTransforms.push({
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
            // Iconic Indian Twin-Arm Y-Shaped LED Streetlights right down the center median!
            if (def.lamps && i % 4 === 1) {
              twinLampTransforms.push({ x: midX, y: midY + 0.24, z: midZ, rotY: segYaw });
            }
          } else if (def.lamps && i % 4 === 2 && curr.terrainY > 2.5) {
            // Urban Roadside Street Lamps + Overhead Indian Power Lines along secondary district streets!
            const sideDist = halfW + rampW + 0.45;
            const side = (i % 8 === 2) ? sideDist : -sideDist;
            const lx = curr.x + rx * side;
            const lz = curr.z + rz * side;
            const ly = getTerrainHeight(lx, lz) - 0.15;
            const yaw = Math.atan2(tx, tz);
            lampTransforms.push({ x: lx, y: ly, z: lz, rotY: yaw + (side > 0 ? Math.PI : 0) });

            // Connect overhead black power wires between consecutive poles on the same side!
            if (i >= 8 && pts[i - 8]) {
              const pPrev = pts[i - 8];
              const dPrev = dirs[i - 8];
              const prevDist = halfW + rampWidths[i - 8] + 0.45;
              const px = pPrev.x + dPrev.rx * (side > 0 ? prevDist : -prevDist);
              const pz = pPrev.z + dPrev.rz * (side > 0 ? prevDist : -prevDist);
              if (Math.hypot(lx - px, lz - pz) < 130) {
                const py = getTerrainHeight(px, pz) + 6.95;
                const cy = ly + 7.10;
                const mx = (px + lx) * 0.5;
                const mz = (pz + lz) * 0.5;
                const sagY = (py + cy) * 0.5 - 1.15; // Realistic catenary sag!
                // Dual parallel overhead electric wires
                [-0.38, 0.38].forEach((wOff) => {
                  powerWirePositions.push(
                    px + rx * wOff, py, pz + rz * wOff,
                    mx + rx * wOff, sagY, mz + rz * wOff,
                    mx + rx * wOff, sagY, mz + rz * wOff,
                    lx + rx * wOff, cy, lz + rz * wOff
                  );
                });
              }
            }
          }

          // Alternating Black-and-White Striped Roadside Curbs along urban streets & highways!
          if (!def.mountain && def.width >= 12 && curr.terrainY > 2.5 && !isNearJunction(midX, midZ)) {
            const curbOff = halfW + 0.20;
            [-curbOff, curbOff].forEach((cSide) => {
              sideCurbTransforms.push({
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

    // Build Architectural Bridge Superstructures (Abutments, Arches & Signature Cable-Stayed Pylons!)
    bridgeSpans.forEach((span) => {
      const spanLenPts = span.end - span.start;
      if (spanLenPts < 3) return;

      // Stone embankment abutments seated cleanly underneath the road deck at both ends!
      [span.start, span.end].forEach((endIdx) => {
        const pt = pts[endIdx];
        const d = dirs[endIdx];
        const yaw = Math.atan2(d.tx, d.tz);
        const abut = new THREE.Mesh(new THREE.BoxGeometry(def.width + 5.5, 12, 9), stoneAbutmentMat);
        abut.position.set(pt.x, pt.y - 6.35, pt.z);
        abut.rotation.y = yaw;
        networkGroup.add(abut);
      });

      if (def.signatureBridge && spanLenPts >= 8) {
        // ICONIC BANDRA-WORLI SEA LINK INSPIRED TWIN-PYLON CABLE-STAYED CENTRAL BRIDGE!
        const pylonIndices = [
          Math.floor(span.start + spanLenPts * 0.30),
          Math.floor(span.start + spanLenPts * 0.70)
        ];

        pylonIndices.forEach((pIdx) => {
          const p = pts[pIdx];
          const d = dirs[pIdx];
          const yaw = Math.atan2(d.tx, d.tz);
          const pylonH = 38;

          const pGroup = new THREE.Group();
          pGroup.position.set(p.x, p.y, p.z);
          pGroup.rotation.y = yaw;

          // Tall tapered A-frame concrete legs
          [-halfW - 1.2, halfW + 1.2].forEach((sideX) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(2.1, pylonH + 14, 2.8), pylonWhiteMat);
            leg.position.set(sideX * 0.82, pylonH * 0.5 - 7, 0);
            leg.rotation.z = sideX > 0 ? 0.14 : -0.14;
            leg.castShadow = true;
            pGroup.add(leg);
          });

          // Crossbeams with Indian Tricolor decorative highlight band!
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

          networkGroup.add(pGroup);

          // Fanning Steel Stay Cables radiating from Pylon Crown to Bridge Deck edges!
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
              networkGroup.add(cab);
            });
          }
        });
      } else if (spanLenPts >= 4) {
        // GRACEFUL ARCHED GIRDER VIADUCT RIBS on all secondary river & North Cove bridges!
        const midIdx = Math.floor((span.start + span.end) * 0.5);
        const mp = pts[midIdx];
        const md = dirs[midIdx];
        const spanMeters = Math.hypot(pts[span.end].x - pts[span.start].x, pts[span.end].z - pts[span.start].z);
        const archRadius = Math.min(48, Math.max(16, spanMeters * 0.32));
        const yaw = Math.atan2(md.tx, md.tz);

        [-halfW + 0.4, halfW - 0.4].forEach((sideX) => {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(archRadius, 0.95, 6, 18, Math.PI),
            bridgeArchMat
          );
          arch.position.set(mp.x + md.rx * sideX, mp.y - archRadius * 0.88, mp.z + md.rz * sideX);
          arch.rotation.y = yaw + Math.PI / 2;
          networkGroup.add(arch);
        });
      }
    });

    // Finalize asphalt road ribbon mesh
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    networkGroup.add(roadMesh);

    // Finalize sloped ground-hugging shoulder skirt mesh
    const shGeo = new THREE.BufferGeometry();
    shGeo.setAttribute('position', new THREE.Float32BufferAttribute(shPos, 3));
    shGeo.setIndex(shIdx);
    shGeo.computeVertexNormals();
    const shMesh = new THREE.Mesh(shGeo, shoulderMat);
    shMesh.receiveShadow = true;
    networkGroup.add(shMesh);

    mapRoadPolylines.push({ name: def.name, width: def.width, pts: mapPoly });

    if (def.traffic) {
      trafficRoutes.push({
        name: def.name,
        closed: def.closed,
        width: def.width,
        points: pts
      });
    }
  });

  // --- MAJOR INTERSECTION PADS WITH ZEBRA CROSSINGS ---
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
    { x: 3650, z: 1050, r: 14 }
  ];
  const rbAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2d3138,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  intersections.forEach((ix) => {
    const gy = getTerrainHeight(ix.x, ix.z);
    if (gy < 2.2) return;
    const padH = 0.56;
    const topY = gy + 0.50;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(ix.r, ix.r + 3.4, padH, 24), rbAsphaltMat);
    pad.position.set(ix.x, topY - padH * 0.5, ix.z);
    pad.receiveShadow = true;
    networkGroup.add(pad);
    registerRoadPad(ix.x, ix.z, ix.r, 3.4, topY);

    // 4 Zebra Crosswalk Strips flush on the intersection surface!
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2;
      const zb = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.6), zebraMat);
      zb.rotation.x = -Math.PI / 2;
      zb.rotation.z = ang;
      zb.position.set(ix.x + Math.sin(ang) * (ix.r - 2.2), topY + 0.02, ix.z + Math.cos(ang) * (ix.r - 2.2));
      networkGroup.add(zb);
    }
    markRoadFootprint(ix.x, ix.z, ix.r + 8);
  });

  // --- ICONIC INDIAN ROUNDABOUT CHOWKS WITH MONUMENTS & YELLOW-BLACK CURBS ---
  const roundaboutSpots = [
    { x: 220, z: -1750, r: 24, monument: 'ashoka' },   // Corporate Zone Central Chowk!
    { x: 1350, z: 760, r: 21, monument: 'fountain' },  // Retail Shops Hub Chowk!
    { x: -2450, z: 180, r: 21, monument: 'clock' }     // Sabzi Mandi Chowk!
  ];
  const rbIslandMat = new THREE.MeshStandardMaterial({ color: 0x3b7a32, roughness: 0.9 });
  const rbCurbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.85 });

  roundaboutSpots.forEach((rb) => {
    const gy = getTerrainHeight(rb.x, rb.z);
    const padR = rb.r + 13;
    const padH = 0.58;
    const topY = gy + 0.52;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(padR, padR + 3.4, padH, 36), rbAsphaltMat);
    pad.position.set(rb.x, topY - padH * 0.5, rb.z);
    pad.receiveShadow = true;
    networkGroup.add(pad);
    registerRoadPad(rb.x, rb.z, padR, 3.4, topY);

    // Classic Indian Yellow-Black Striped Roundabout Curb!
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(rb.r * 0.56, rb.r * 0.59, 0.85, 28), rbCurbMat);
    curb.position.set(rb.x, gy + 0.68, rb.z);
    networkGroup.add(curb);

    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(rb.r * 0.51, rb.r * 0.52, 0.92, 24), rbIslandMat);
    lawn.position.set(rb.x, gy + 0.70, rb.z);
    networkGroup.add(lawn);

    // Marigold floral planter ring!
    const flowers = new THREE.Mesh(new THREE.TorusGeometry(rb.r * 0.42, 0.45, 6, 20), flowerMat);
    flowers.rotation.x = Math.PI / 2;
    flowers.position.set(rb.x, gy + 1.25, rb.z);
    networkGroup.add(flowers);

    if (rb.monument === 'ashoka') {
      // Sandstone Heritage Pillar + Indian Tricolor Flag!
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 2.2, 8), sandstoneMat);
      ped.position.set(rb.x, gy + 2.2, rb.z);
      networkGroup.add(ped);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 12.5, 12), sandstoneMat);
      shaft.position.set(rb.x, gy + 9.2, rb.z);
      networkGroup.add(shaft);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), goldMat);
      cap.position.set(rb.x, gy + 16.0, rb.z);
      networkGroup.add(cap);

      // Tricolor Flagpole beside monument
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 18, 8), railMat);
      pole.position.set(rb.x + 4.5, gy + 10.0, rb.z);
      networkGroup.add(pole);

      const fS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), saffronMat);
      fS.position.set(rb.x + 6.6, gy + 18.2, rb.z);
      const fW = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), pylonWhiteMat);
      fW.position.set(rb.x + 6.6, gy + 17.35, rb.z);
      const fG = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.1), greenFlagMat);
      fG.position.set(rb.x + 6.6, gy + 16.5, rb.z);
      networkGroup.add(fS, fW, fG);
    } else if (rb.monument === 'fountain') {
      // Tiered Sandstone Chowk Fountain!
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 1.4, 16), sandstoneMat);
      basin.position.set(rb.x, gy + 1.8, rb.z);
      networkGroup.add(basin);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(4.1, 4.1, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.3 })
      );
      water.position.set(rb.x, gy + 2.45, rb.z);
      networkGroup.add(water);
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.6, 3.6, 12), sandstoneMat);
      tier.position.set(rb.x, gy + 4.0, rb.z);
      networkGroup.add(tier);
    } else {
      // Sabzi Mandi Heritage Clock Tower Pillar!
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 10.5, 3.2), sandstoneMat);
      tower.position.set(rb.x, gy + 6.2, rb.z);
      networkGroup.add(tower);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 8), saffronMat);
      dome.position.set(rb.x, gy + 13.0, rb.z);
      networkGroup.add(dome);
    }

    markRoadFootprint(rb.x, rb.z, rb.r + 16);
  });

  // --- INSTANCED ROADSIDE & BRIDGE STREET LAMPS (Just 2 GPU draw calls for the ENTIRE 12.4 km road network!) ---
  if (lampTransforms.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 7.6, 6);
    poleGeo.translate(0, 3.8, 0);
    const armGeo = new THREE.BoxGeometry(0.14, 0.14, 1.8);
    armGeo.translate(0, 7.45, 0.85);
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.22, 0.85);
    bulbGeo.translate(0, 7.32, 1.55);

    const poleInst = new THREE.InstancedMesh(poleGeo, lampPoleMat, lampTransforms.length);
    const armInst = new THREE.InstancedMesh(armGeo, lampPoleMat, lampTransforms.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampHeadMat, lampTransforms.length);
    const dummy = new THREE.Object3D();

    lampTransforms.forEach((lt, idx) => {
      dummy.position.set(lt.x, lt.y, lt.z);
      dummy.rotation.set(0, lt.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      armInst.setMatrixAt(idx, dummy.matrix);
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    networkGroup.add(poleInst, armInst, bulbInst);
  }

  // --- INSTANCED TWIN-ARM Y-SHAPED INDIAN HIGHWAY MEDIAN LED STREETLIGHTS (3 GPU draw calls total!) ---
  if (twinLampTransforms.length > 0) {
    const tPoleGeo = new THREE.CylinderGeometry(0.11, 0.19, 9.2, 7);
    tPoleGeo.translate(0, 4.6, 0);
    // Twin angled Y-arms reaching cleanly over both left & right carriageways!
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

    const n = twinLampTransforms.length;
    const tpInst = new THREE.InstancedMesh(tPoleGeo, lampPoleMat, n);
    const alInst = new THREE.InstancedMesh(armL, lampPoleMat, n);
    const arInst = new THREE.InstancedMesh(armR, lampPoleMat, n);
    const blInst = new THREE.InstancedMesh(bulbL, lampHeadMat, n);
    const brInst = new THREE.InstancedMesh(bulbR, lampHeadMat, n);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < n; i++) {
      const lt = twinLampTransforms[i];
      dummy.position.set(lt.x, lt.y, lt.z);
      dummy.rotation.set(0, lt.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tpInst.setMatrixAt(i, dummy.matrix);
      alInst.setMatrixAt(i, dummy.matrix);
      arInst.setMatrixAt(i, dummy.matrix);
      blInst.setMatrixAt(i, dummy.matrix);
      brInst.setMatrixAt(i, dummy.matrix);
    }
    tpInst.instanceMatrix.needsUpdate = true;
    alInst.instanceMatrix.needsUpdate = true;
    arInst.instanceMatrix.needsUpdate = true;
    blInst.instanceMatrix.needsUpdate = true;
    brInst.instanceMatrix.needsUpdate = true;
    networkGroup.add(tpInst, alInst, arInst, blInst, brInst);
  }

  // --- INSTANCED BLACK-AND-WHITE STRIPED CENTER MEDIANS, GREEN DIVIDERS & ROADSIDE CURBS ---
  if (medianCurbTransforms.length > 0) {
    const medGeo = new THREE.BoxGeometry(0.92, 0.36, 1.0);
    const medInst = new THREE.InstancedMesh(medGeo, bwCurbMat, medianCurbTransforms.length);
    medInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';
    for (let i = 0; i < medianCurbTransforms.length; i++) {
      const m = medianCurbTransforms[i];
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(m.pitch, m.yaw, 0);
      dummy.scale.set(1, 1, m.len);
      dummy.updateMatrix();
      medInst.setMatrixAt(i, dummy.matrix);
    }
    medInst.instanceMatrix.needsUpdate = true;
    networkGroup.add(medInst);
  }

  if (medianHedgeTransforms.length > 0) {
    const hedgeGeo = new THREE.DodecahedronGeometry(0.85, 1);
    const hedgeInst = new THREE.InstancedMesh(hedgeGeo, medianHedgeMat, medianHedgeTransforms.length);
    hedgeInst.castShadow = true;
    hedgeInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < medianHedgeTransforms.length; i++) {
      const h = medianHedgeTransforms[i];
      dummy.position.set(h.x, h.y, h.z);
      dummy.rotation.set(0, h.yaw, 0);
      dummy.scale.set(h.sx, h.sy, h.sz);
      dummy.updateMatrix();
      hedgeInst.setMatrixAt(i, dummy.matrix);
      col.setHex(MEDIAN_HEDGE_COLORS[h.cIdx % MEDIAN_HEDGE_COLORS.length]);
      hedgeInst.setColorAt(i, col);
    }
    hedgeInst.instanceMatrix.needsUpdate = true;
    if (hedgeInst.instanceColor) hedgeInst.instanceColor.needsUpdate = true;
    networkGroup.add(hedgeInst);
  }

  if (sideCurbTransforms.length > 0) {
    const scGeo = new THREE.BoxGeometry(0.36, 0.24, 1.0);
    const scInst = new THREE.InstancedMesh(scGeo, bwCurbMat, sideCurbTransforms.length);
    scInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';
    for (let i = 0; i < sideCurbTransforms.length; i++) {
      const s = sideCurbTransforms[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.pitch, s.yaw, 0);
      dummy.scale.set(1, 1, s.len);
      dummy.updateMatrix();
      scInst.setMatrixAt(i, dummy.matrix);
    }
    scInst.instanceMatrix.needsUpdate = true;
    networkGroup.add(scInst);
  }

  // --- OVERHEAD INDIAN STREET POWER WIRES (1 single GPU draw call for the entire island!) ---
  if (powerWirePositions.length > 0) {
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(powerWirePositions, 3));
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1e242c, transparent: true, opacity: 0.72 });
    networkGroup.add(new THREE.LineSegments(wireGeo, wireMat));
  }

  scene.add(networkGroup);

  return {
    networkGroup,
    trafficRoutes,
    mapRoadPolylines,
    streetLightMats: [lampHeadMat]
  };
}
