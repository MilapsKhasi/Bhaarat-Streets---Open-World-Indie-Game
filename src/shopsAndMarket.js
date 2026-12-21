import * as THREE from 'three';
import {
  getShopSignTexture,
  getTarpaulinTexture,
  getShutterTexture,
  getShopInteriorTexture
} from './textures.js';
import { INDIAN_SHOPS, THELA_TYPES } from './cityData.js';
import { createHumanNPC } from './characters.js';
import { assetManager } from './assets/assetManager.js';
import { bindAssetInteractivity } from './assets/interactiveAssetBridge.js';
import { registerGroundSurface } from './islandTerrain.js';

// Shared geometries for stalls, crates, produce heaps & thela parts
const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.88 });
const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4e2d13, roughness: 0.9 });
const bambooMat = new THREE.MeshStandardMaterial({ color: 0xb08b4f, roughness: 0.85 });
const metalDarkMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.7 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });
const bulbGlowMat = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  emissive: 0xfbbf24,
  emissiveIntensity: 1.6,
  roughness: 0.2
});
const floorTileMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.75 });
const wallWarmMat = new THREE.MeshStandardMaterial({ color: 0xf5ecd7, roughness: 0.85 });
const sharedTubeLightMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfff3c4,
  emissiveIntensity: 1.8
});
const sharedShutterMat = new THREE.MeshStandardMaterial({
  map: getShutterTexture(),
  roughness: 0.55,
  metalness: 0.5
});
const shopShelfMatCache = new Map();
const shopPillarMatCache = new Map();
const shopSignMatCache = new Map();
const shopAwningMatCache = new Map();
const sharedMarigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
const sharedLeafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
const sharedCounterMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.75 });
const sharedCounterTopMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
const sharedJarMats = [0xef4444, 0xfacc15, 0x22c55e, 0xf97316].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 })
);
const sharedJarGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.26, 8);
sharedJarGeo.userData.shared = true;

function getCachedShopAwningMat(bg) {
  let m = shopAwningMatCache.get(bg);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: getTarpaulinTexture(bg, '#f8fafc'), roughness: 0.7 });
    shopAwningMatCache.set(bg, m);
  }
  return m;
}

function getCachedShopShelfMat(theme) {
  let m = shopShelfMatCache.get(theme);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: getShopInteriorTexture(theme), roughness: 0.72 });
    shopShelfMatCache.set(theme, m);
  }
  return m;
}
function getCachedShopPillarMat(bg) {
  let m = shopPillarMatCache.get(bg);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.8 });
    shopPillarMatCache.set(bg, m);
  }
  return m;
}
function getCachedShopSignMat(cfg) {
  const key = `${cfg.title}|${cfg.bg}`;
  let m = shopSignMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      map: getShopSignTexture(cfg),
      roughness: 0.42,
      emissive: 0x221a0f,
      emissiveIntensity: 0.25
    });
    shopSignMatCache.set(key, m);
  }
  return m;
}

const sharedGeo = {
  wheelRim: new THREE.TorusGeometry(0.32, 0.04, 8, 16),
  wheelHub: new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8),
  spoke: new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5),
  pole: new THREE.CylinderGeometry(0.032, 0.036, 1.85, 7),
  produceMound: new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
  fruitUnit: new THREE.SphereGeometry(0.075, 7, 6),
  crate: new THREE.BoxGeometry(0.68, 0.28, 0.56),
  marigold: new THREE.SphereGeometry(0.055, 6, 6)
};
Object.values(sharedGeo).forEach((g) => { g.userData.shared = true; });

/**
 * Builds an authentic Indian street THELA (4-wheeled wooden vendor cart)
 * with produce heaps, striped canopy, weighing scale, bulb, AND a detailed human vendor!
 */
export function createIndianThela({
  x,
  y = 0,
  z,
  rotY = 0,
  typeIndex = 0,
  seed = 1,
  vendorsOut,
  interactablesOut,
  collidersOut
}) {
  const cfg = THELA_TYPES[typeIndex % THELA_TYPES.length];
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // 1. Wooden cart bed & side rails
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 1.32), woodMat);
  bed.position.y = 0.84;
  bed.castShadow = true;
  bed.receiveShadow = true;
  group.add(bed);

  // Side wooden planks (holding produce)
  const frontRail = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 0.07), darkWoodMat);
  frontRail.position.set(0, 0.96, 0.64);
  group.add(frontRail);
  const backRail = frontRail.clone();
  backRail.position.z = -0.64;
  group.add(backRail);

  [-1.16, 1.16].forEach((sx) => {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 1.32), darkWoodMat);
    sideRail.position.set(sx, 0.96, 0);
    group.add(sideRail);
  });

  // Push handles on right end
  [-0.48, 0.48].forEach((hz) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 8), darkWoodMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(1.45, 0.88, hz);
    group.add(handle);
  });

  // Undercarriage storage shelf (extra sacks/crates)
  const underShelf = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.95), darkWoodMat);
  underShelf.position.y = 0.42;
  group.add(underShelf);
  // Burlap potato/onion sack underneath
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 9, 8),
    new THREE.MeshStandardMaterial({ color: 0xa1825a, roughness: 0.95 })
  );
  sack.scale.set(1.25, 0.72, 0.95);
  sack.position.set(-0.35, 0.6, 0);
  group.add(sack);

  // 2. Four spoked iron/bicycle thela wheels
  const wheelPositions = [
    [-0.85, 0.36, 0.66],
    [0.85, 0.36, 0.66],
    [-0.85, 0.36, -0.66],
    [0.85, 0.36, -0.66]
  ];
  wheelPositions.forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(sharedGeo.wheelRim, metalDarkMat);
    wGroup.add(rim);
    const hub = new THREE.Mesh(sharedGeo.wheelHub, metalDarkMat);
    hub.rotation.x = Math.PI / 2;
    wGroup.add(hub);
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(sharedGeo.spoke, metalDarkMat);
      sp.rotation.z = (s * Math.PI) / 4;
      wGroup.add(sp);
    }
    group.add(wGroup);
  });

  // Axles
  [-0.85, 0.85].forEach((ax) => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), metalDarkMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(ax, 0.36, 0);
    group.add(axle);
  });

  // 3. Bamboo Canopy Poles & Striped Tarpaulin Roof
  const poleCoords = [
    [-1.12, -0.6],
    [1.12, -0.6],
    [-1.12, 0.6],
    [1.12, 0.6]
  ];
  poleCoords.forEach(([px, pz]) => {
    const pole = new THREE.Mesh(sharedGeo.pole, bambooMat);
    pole.position.set(px, 1.76, pz);
    group.add(pole);
  });

  const tarpMat = new THREE.MeshStandardMaterial({
    map: getTarpaulinTexture(cfg.canopy[0], cfg.canopy[1]),
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.06, 1.75), tarpMat);
  canopy.position.set(0, 2.7, 0);
  canopy.rotation.x = 0.08; // slight rain-slope
  canopy.castShadow = true;
  group.add(canopy);

  // Hanging yellow market bulb
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 5), metalDarkMat);
  cord.position.set(0, 2.48, 0.2);
  group.add(cord);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bulbGlowMat);
  bulb.position.set(0, 2.28, 0.2);
  group.add(bulb);

  // 4. Overflowing Indian Produce Heaps / Chaat Jars / Coconuts!
  if (cfg.type === 'chaat') {
    // Glass jar of golgappas + brass handi matkas for teekha/meetha pani
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1
    });
    const displayBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.55), glassMat);
    displayBox.position.set(-0.45, 1.2, 0.15);
    group.add(displayBox);

    const puriPile = new THREE.Mesh(
      sharedGeo.produceMound,
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })
    );
    puriPile.position.set(-0.45, 0.94, 0.15);
    puriPile.scale.set(1.2, 0.95, 0.8);
    group.add(puriPile);

    // Two brass/clay matkas wrapped in red cloth
    [0.35, 0.82].forEach((mx, idx) => {
      const pot = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xdc2626 : 0xb45309, roughness: 0.7 })
      );
      pot.position.set(mx, 1.08, 0.08);
      group.add(pot);
    });
  } else {
    // Vibrant mounds of vegetables, fruits, or green coconuts
    const count = Math.min(6, cfg.produce.length);
    for (let i = 0; i < count; i++) {
      const p = cfg.produce[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = -0.72 + col * 0.72;
      const pz = count > 3 ? (row === 0 ? 0.28 : -0.26) : 0.04;
      const pMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.72 });

      const mound = new THREE.Mesh(sharedGeo.produceMound, pMat);
      mound.position.set(px, 0.9, pz);
      mound.scale.set(1.15, 0.85 + (i % 2) * 0.2, 0.95);
      group.add(mound);

      // Individual spheres on top so it looks genuinely piled with tomatoes/fruits/coconuts
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        const unit = new THREE.Mesh(sharedGeo.fruitUnit, pMat);
        unit.position.set(px + Math.cos(ang) * 0.14, 1.08 + (k % 2) * 0.04, pz + Math.sin(ang) * 0.11);
        group.add(unit);
      }
    }

    // Brass weighing scale (Tarazu) on the corner
    const scalePole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6), brassMat);
    scalePole.position.set(0.95, 1.15, -0.35);
    group.add(scalePole);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.02), brassMat);
    beam.position.set(0.95, 1.34, -0.35);
    group.add(beam);
  }

  // 5. HUMAN VENDOR STANDING RIGHT AT THE THELA (Guaranteed inside/behind every thela!)
  const vendor = createHumanNPC({
    seed: seed * 17.3 + typeIndex * 31,
    role: 'vendor'
  });
  vendor.group.position.set(0, 0, -1.05); // Right behind thela facing customers (+Z)
  vendor.group.userData.isVendor = true;
  group.add(vendor.group);

  if (vendorsOut) {
    vendorsOut.push({ npc: vendor, x, z });
  }

  if (interactablesOut) {
    const worldPos = new THREE.Vector3(0, 0, 1.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    interactablesOut.push({
      x: x + worldPos.x,
      z: z + worldPos.z,
      label: `Talk to ${cfg.vendorName} (${cfg.label})`,
      vendorName: cfg.vendorName,
      quotes: cfg.quotes
    });
  }

  if (collidersOut) {
    collidersOut.push({ x, z, radius: 1.45 });
  }

  return group;
}

/**
 * Builds a walk-up-to open INDIAN RETAIL SHOP unit (can be embedded in a ground-floor building
 * or placed as a standalone market shop) with:
 *  - Hindi + English colorful signboard
 *  - Open rolling shutter at top
 *  - Recessed interior with warm back shelves & side walls
 *  - Front retail counter with display jars/goods
 *  - Hanging marigold toran garland
 *  - GUARANTEED human shopkeeper standing INSIDE behind the counter!
 */
export function createIndianShopUnit({
  shopIndex = 0,
  width = 5.4,
  height = 3.5,
  depth = 4.2,
  worldX = 0,
  worldZ = 0,
  rotY = 0,
  seed = 1,
  vendorsOut,
  interactablesOut
}) {
  const cfg = INDIAN_SHOPS[shopIndex % INDIAN_SHOPS.length];
  const group = new THREE.Group();

  // Floor slab inside shop (top sits at +0.20m, flush above urban +0.18m courtyard slabs!)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth), floorTileMat);
  floor.position.set(0, 0.09, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Back wall covered with colorful stocked retail shelves (shared cached material!)
  const shelfMat = getCachedShopShelfMat(cfg.theme);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, height - 0.3, 0.18), shelfMat);
  backWall.position.set(0, height * 0.5, -depth * 0.5 + 0.14);
  group.add(backWall);

  // Left & Right interior walls + pillars (shared cached material!)
  const pillarMat = getCachedShopPillarMat(cfg.bg);
  [-width * 0.5 + 0.14, width * 0.5 - 0.14].forEach((sx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, height, depth), wallWarmMat);
    sideWall.position.set(sx, height * 0.5, 0);
    sideWall.castShadow = false;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    // Painted shop front framing pillar
    const frontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, height, 0.32), pillarMat);
    frontPillar.position.set(sx, height * 0.5, depth * 0.5 - 0.12);
    group.add(frontPillar);
  });

  // Ceiling slab with warm glowing tube-light strip (shared material!)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth), wallWarmMat);
  ceiling.position.set(0, height - 0.1, 0);
  group.add(ceiling);

  const tubeLight = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.08, 0.14), sharedTubeLightMat);
  tubeLight.position.set(0, height - 0.26, 0.35);
  group.add(tubeLight);

  // Partially rolled-up Indian iron rolling shutter at top of entrance (shared material!)
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.5, 0.52, 0.12), sharedShutterMat);
  shutter.position.set(0, height - 0.42, depth * 0.5 - 0.06);
  group.add(shutter);

  // Vibrant Hindi + English Painted Signboard above the shop (shared cached material!)
  const signMat = getCachedShopSignMat(cfg);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 1.05, 0.18), signMat);
  signBoard.position.set(0, height + 0.45, depth * 0.5 + 0.06);
  signBoard.castShadow = false;
  group.add(signBoard);

  // Slanted corrugated sun-awning (chajja / tirpal) over storefront (shared material!)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.07, 1.15), getCachedShopAwningMat(cfg.bg));
  awning.position.set(0, height - 0.18, depth * 0.5 + 0.52);
  awning.rotation.x = 0.28;
  awning.castShadow = false;
  group.add(awning);

  // Festive Marigold Garland (Toran) across shop front (shared materials & geometry!)
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const gx = -width * 0.42 + t * width * 0.84;
    const droop = Math.sin(t * Math.PI) * 0.24;
    const bead = new THREE.Mesh(sharedGeo.marigold, i % 2 === 0 ? sharedMarigoldMat : sharedLeafMat);
    bead.position.set(gx, height - 0.7 - droop, depth * 0.5 + 0.05);
    group.add(bead);
  }

  // Interior Front Retail Counter + Display Jars / Goods (shared materials!)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(width - 1.1, 0.96, 0.72), sharedCounterMat);
  counter.position.set(0, 0.58, depth * 0.5 - 0.95);
  counter.castShadow = false;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(width - 1.04, 0.07, 0.8), sharedCounterTopMat);
  counterTop.position.set(0, 1.08, depth * 0.5 - 0.95);
  group.add(counterTop);

  // Colorful sweet trays / biscuit jars / chai kettle on counter (shared geo & mats!)
  for (let j = 0; j < 4; j++) {
    const jx = -1.2 + j * 0.8;
    const jar = new THREE.Mesh(sharedJarGeo, sharedJarMats[j]);
    jar.position.set(jx, 1.24, depth * 0.5 - 0.88);
    group.add(jar);
  }

  // GUARANTEED HUMAN SHOPKEEPER INSIDE EVERY SINGLE SHOP (standing behind the counter!)
  const shopkeeper = createHumanNPC({
    seed: seed * 29.7 + shopIndex * 13.1,
    role: 'vendor',
    gender: shopIndex === 3 ? 'female' : null // Meena Didi at Saree House!
  });
  shopkeeper.group.position.set(0, 0.20, depth * 0.5 - 1.65); // Clearly visible inside behind counter facing +Z
  shopkeeper.group.userData.isVendor = true;
  group.add(shopkeeper.group);

  if (vendorsOut) {
    vendorsOut.push({ npc: shopkeeper, x: worldX, z: worldZ });
  }

  if (interactablesOut) {
    const frontOffset = new THREE.Vector3(0, 0, depth * 0.5 + 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    interactablesOut.push({
      x: worldX + frontOffset.x,
      z: worldZ + frontOffset.z,
      label: `Talk to ${cfg.vendorName} (${cfg.title})`,
      vendorName: cfg.vendorName,
      quotes: cfg.quotes
    });
  }

  return group;
}

/**
 * Builds the sprawling AZADPUR SABZI BAZAR (Open-air Indian Vegetable & Fruit Market)
 * located in the NW central block (-108..-14, -108..-14) with:
 *  - Grand "AZADPUR SABZI BAZAR" entrance arch gate
 *  - Covered bamboo-and-tarpaulin market stalls with vegetable crates & vendors inside EVERY stall
 *  - Rows of lively Sabzi, Fruit, Chaat, and Nariyal Thelas with vendors at EVERY thela
 *  - Overhead colorful festive triangular buntings (jhandiya)
 */
export function buildSabziBazar({
  originX = -60,
  originZ = -60,
  baseY = 0,
  vendorsOut,
  interactablesOut,
  collidersOut,
  thelaLocations
}) {
  const bazar = new THREE.Group();
  const dx = originX - (-60);
  const dz = originZ - (-60);
  bazar.position.set(dx, baseY, dz);
  const centerX = -60;
  const centerZ = -60;

  // Paved market courtyard floor with solid foundation skirt so it never floats on terrain slopes!
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(92, 3.6, 92),
    new THREE.MeshStandardMaterial({ color: 0x9c8f7d, roughness: 0.92 })
  );
  plaza.position.set(centerX, -1.72, centerZ);
  plaza.receiveShadow = true;
  bazar.add(plaza);
  registerGroundSurface({
    shape: 'box',
    x: originX,
    z: originZ,
    halfW: 46,
    halfD: 46,
    yMode: 'fixed',
    yValue: baseY + 0.08,
    rampW: 2.5
  });

  // Grand Indian Sabzi Bazar Entrance Gate Arch facing South (+Z towards road)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(centerX, 0, -14);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  [-5.2, 5.2].forEach((gx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.6, 0.95), pillarMat);
    p.position.set(gx, 2.8, 0);
    p.castShadow = true;
    gateGroup.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), creamMat);
    cap.position.set(gx, 5.85, 0);
    gateGroup.add(cap);
  });

  const archSign = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 1.55, 0.45),
    new THREE.MeshStandardMaterial({
      map: getShopSignTexture({
        title: 'AZADPUR SABZI BAZAR',
        hindi: 'आज़ादपुर ताज़ा सब्ज़ी एवं फल मंडी',
        subtitle: 'Fresh Vegetables • Fruits • Chaat Thelas • Open Daily',
        bg: '#15803d',
        accent: '#166534'
      }),
      roughness: 0.45
    })
  );
  archSign.position.set(0, 5.25, 0);
  archSign.castShadow = true;
  gateGroup.add(archSign);
  bazar.add(gateGroup);

  // Market Perimeter Permanent Sabzi Stalls (North & West rows — each with vendor inside!)
  const stallPalette = [
    ['#16a34a', '#ffffff'],
    ['#ea580c', '#fef08a'],
    ['#2563eb', '#ffffff'],
    ['#dc2626', '#facc15']
  ];
  const produceColors = [0xdc2626, 0x16a34a, 0xfacc15, 0x9333ea, 0xf97316, 0xc2935b];

  function addBazarStall(sx, sz, rotY, idx) {
    const st = new THREE.Group();
    st.position.set(sx, 0, sz);
    st.rotation.y = rotY;

    // Raised wooden stall platform & counter
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.75, 2.4), woodMat);
    base.position.set(0, 0.375, 0.4);
    base.castShadow = true;
    st.add(base);

    // 4 bamboo posts + colorful sloped tirpal roof
    [[-2.1, -1.2], [2.1, -1.2], [-2.1, 1.5], [2.1, 1.5]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.9, 7), bambooMat);
      post.position.set(px, 1.45, pz);
      st.add(post);
    });
    const pal = stallPalette[idx % stallPalette.length];
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.08, 3.3),
      new THREE.MeshStandardMaterial({ map: getTarpaulinTexture(pal[0], pal[1]), roughness: 0.75 })
    );
    roof.position.set(0, 2.92, 0.15);
    roof.rotation.x = 0.12;
    roof.castShadow = true;
    st.add(roof);

    // 5 colorful vegetable crates piled high
    for (let c = 0; c < 5; c++) {
      const cx = -1.6 + c * 0.8;
      const crate = new THREE.Mesh(sharedGeo.crate, darkWoodMat);
      crate.position.set(cx, 0.88, 0.85);
      st.add(crate);

      const vegMat = new THREE.MeshStandardMaterial({
        color: produceColors[(idx + c) % produceColors.length],
        roughness: 0.72
      });
      const heap = new THREE.Mesh(sharedGeo.produceMound, vegMat);
      heap.position.set(cx, 0.98, 0.85);
      heap.scale.set(1.15, 0.9, 0.95);
      st.add(heap);
    }

    // Hanging glowing yellow market light
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), bulbGlowMat);
    bulb.position.set(0, 2.65, 0.7);
    st.add(bulb);

    // GUARANTEED HUMAN VENDOR INSIDE EVERY SABZI BAZAR STALL!
    const vendor = createHumanNPC({
      seed: 400 + idx * 19.3,
      role: 'vendor'
    });
    vendor.group.position.set(0, 0.05, -0.75);
    st.add(vendor.group);

    vendorsOut.push({ npc: vendor, x: sx + dx, z: sz + dz });
    collidersOut.push({ x: sx + dx, z: sz + dz, radius: 2.2 });

    const frontOff = new THREE.Vector3(0, 0, 2.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const sabziCfg = THELA_TYPES[idx % 2];
    interactablesOut.push({
      x: sx + dx + frontOff.x,
      z: sz + dz + frontOff.z,
      label: `Talk to ${sabziCfg.vendorName} (Sabzi Mandi Stall)`,
      vendorName: sabziCfg.vendorName,
      quotes: sabziCfg.quotes
    });

    bazar.add(st);
  }

  // North row of 10 stalls facing South
  for (let i = 0; i < 10; i++) {
    addBazarStall(-96 + i * 8, -98, 0, i);
  }
  // West row of 8 stalls facing East
  for (let i = 0; i < 8; i++) {
    addBazarStall(-98, -86 + i * 8.5, Math.PI / 2, 10 + i);
  }
  // East row of 8 stalls facing West
  for (let i = 0; i < 8; i++) {
    addBazarStall(-22, -86 + i * 8.5, -Math.PI / 2, 20 + i);
  }

  // Verified RigModels PBR Indian Store 3 GLB Showcase Shops flanking the Azadpur Sabzi Bazar Gate!
  // Async-streamed with 1 shared GPU template, automatic SmartRender frustum culling & vendor interactivity.
  const glbStorePlacements = [
    { x: -75.5, z: -18.5, rotY: 0, shopName: 'Sharma Masale & Kirana Store', vendorName: 'Ramesh Kirana Wala' },
    { x: -44.5, z: -18.5, rotY: 0, shopName: 'Shree Ganesh Dry Fruits & Tea', vendorName: 'Mahesh Tea Stall' },
    { x: -89.5, z: -20.5, rotY: 0.25, shopName: 'Bhaarat Desi Bhandar', vendorName: 'Kishore Bhandar' },
    { x: -30.5, z: -20.5, rotY: -0.25, shopName: 'Gupta Sweets & Namkeen Corner', vendorName: 'Suresh Halwai' }
  ];
  glbStorePlacements.forEach((sp, idx) => {
    const anchor = new THREE.Group();
    anchor.position.set(sp.x, 0, sp.z);
    anchor.rotation.y = sp.rotY;
    bazar.add(anchor);

    // Guaranteed live animated human shopkeeper inside/beside each GLB Indian Store!
    const vendor = createHumanNPC({ seed: 910 + idx * 31.7, role: 'vendor' });
    vendor.group.position.set(0, 0.04, 1.45);
    anchor.add(vendor.group);
    if (vendorsOut) vendorsOut.push({ npc: vendor, x: sp.x + dx, z: sp.z + dz });

    if (typeof window !== 'undefined') {
      assetManager
        .instantiateAsset('indian_store_stall', { castShadow: true, receiveShadow: true })
        .then((inst) => {
          anchor.add(inst.group);
          bindAssetInteractivity(inst, {
            type: 'shop',
            worldX: sp.x + dx,
            worldZ: sp.z + dz,
            rotY: sp.rotY,
            shopName: sp.shopName,
            vendorName: sp.vendorName,
            interactablesOut,
            collidersOut
          });
        })
        .catch(() => {
          // Non-fatal fallback: keep vendor & collider functional even if GLB fails to fetch
          if (collidersOut) collidersOut.push({ x: sp.x + dx, z: sp.z + dz, radius: 2.0 });
        });
    }
  });

  // Central Sabzi Bazar Aisles packed with Indian Thelas (each with its own vendor!)
  const aisleRows = [-78, -58, -38];
  let tIdx = 0;
  aisleRows.forEach((rz, rowIdx) => {
    for (let col = 0; col < 6; col++) {
      const tx = -84 + col * 9.5;
      // Leave wide central walkway clear at x = -60
      if (Math.abs(tx - centerX) < 4.5) continue;
      const rot = rowIdx % 2 === 0 ? 0 : Math.PI;
      const thela = createIndianThela({
        x: tx,
        y: 0,
        z: rz,
        rotY: rot,
        typeIndex: tIdx,
        seed: 700 + tIdx * 11,
        vendorsOut: null,
        interactablesOut: null,
        collidersOut: null
      });
      bazar.add(thela);
      if (collidersOut) collidersOut.push({ x: tx + dx, z: rz + dz, radius: 1.45 });
      if (thelaLocations) thelaLocations.push({ x: tx + dx, z: rz + dz });
      if (interactablesOut) {
        const cfg = THELA_TYPES[tIdx % THELA_TYPES.length];
        const wOff = new THREE.Vector3(0, 0, 1.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
        interactablesOut.push({
          x: tx + dx + wOff.x,
          z: rz + dz + wOff.z,
          label: `Talk to ${cfg.vendorName} (${cfg.label})`,
          vendorName: cfg.vendorName,
          quotes: cfg.quotes
        });
      }
      tIdx++;
    }
  });

  // Overhead colorful Indian Bazaar Bunting strings (Jhandiya) across the market!
  const flagColors = [0xff9933, 0xfacc15, 0x22c55e, 0xe11d48, 0x38bdf8];
  const flagGeo = new THREE.ConeGeometry(0.24, 0.42, 3);
  [-86, -66, -46, -26].forEach((fz, row) => {
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 76, 5),
      metalDarkMat
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(centerX, 4.7, fz);
    bazar.add(wire);

    for (let fx = -94; fx <= -26; fx += 2.6) {
      const flag = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({ color: flagColors[(Math.abs(Math.floor(fx)) + row) % flagColors.length] })
      );
      flag.rotation.x = Math.PI;
      flag.position.set(fx, 4.46, fz);
      bazar.add(flag);
    }
  });

  return bazar;
}
