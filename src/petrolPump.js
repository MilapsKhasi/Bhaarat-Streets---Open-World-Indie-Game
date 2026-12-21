import * as THREE from 'three';
import { createHumanNPC } from './characters.js';
import { getTerrainMeshHeight, registerGroundSurface } from './islandTerrain.js';

export const PETROL_PRICE_PER_LTR = 104;

// Canonical Indian Petrol Pump locations across the 12.4 km island!
export const PETROL_PUMP_LOCATIONS = [
  { id: 'central_pump', name: 'Bhaarat Petroleum • Central Blvd', x: 565, z: 725, rotY: 0.35 },
  { id: 'corporate_pump', name: 'Bhaarat Petroleum • Corporate Zone', x: 260, z: -800, rotY: 0 },
  { id: 'mandi_pump', name: 'Bhaarat Petroleum • Sabzi Mandi Rd', x: -2080, z: 260, rotY: Math.PI / 2 },
  { id: 'retail_pump', name: 'Bhaarat Petroleum • Retail Chowk', x: 1260, z: 810, rotY: -0.4 }
];

function makeFasciaTexture(title = 'BHAARAT PETROLEUM', sub = 'PURE FOR SURE  •  PETROL ₹104/L') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d');

  // Iconic Indian Petrol Pump Navy/Blue + Yellow + Red stripe livery
  ctx.fillStyle = '#0f3d7a';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 1024, 24);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 168, 1024, 24);

  // Tricolour emblem badge on left & right
  [78, 946].forEach((cx) => {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, 96, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⛽', cx, 98);
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 82);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(sub, 512, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTotemTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f3d7a';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 496);

  ctx.fillStyle = '#facc15';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BHAARAT', 128, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.fillText('PETROL', 128, 102);

  // Digital price boxes
  const rows = [
    { label: 'PETROL', val: `₹${PETROL_PRICE_PER_LTR}.00`, col: '#4ade80' },
    { label: 'SPEED', val: '₹112.00', col: '#fde047' },
    { label: 'DIESEL', val: '₹92.40', col: '#38bdf8' }
  ];
  rows.forEach((r, idx) => {
    const y = 148 + idx * 108;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(22, y, 212, 86);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, y, 212, 86);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(r.label, 128, y + 26);
    ctx.fillStyle = r.col;
    ctx.font = 'bold 34px monospace';
    ctx.fillText(r.val, 128, y + 66);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a live updatable 3D Digital Count Meter CanvasTexture for the petrol dispenser!
 */
function createLiveMeterDisplay() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(liters = 0, pricePerL = PETROL_PRICE_PER_LTR, statusText = 'READY • CHECK ZERO') {
    const rupees = liters * pricePerL;

    ctx.fillStyle = '#090f18';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 246);

    // Header strip
    ctx.fillStyle = '#0f3d7a';
    ctx.fillRect(10, 10, 492, 40);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(statusText, 256, 31);

    // SALE (Rupees) row
    ctx.fillStyle = '#111827';
    ctx.fillRect(18, 60, 476, 62);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SALE ₹', 32, 92);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(rupees.toFixed(2), 478, 93);

    // VOLUME (Litres) row
    ctx.fillStyle = '#111827';
    ctx.fillRect(18, 132, 476, 64);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LITRES', 32, 165);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${liters.toFixed(2)} L`, 478, 166);

    // Footer Rate row
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`RATE: ₹${pricePerL.toFixed(2)} / LTR   •   DENSITY 742`, 256, 224);

    tex.needsUpdate = true;
  }

  draw(0, PETROL_PRICE_PER_LTR, 'CHECK ZERO • PETROL');
  return { texture: tex, draw };
}

/**
 * Builds one complete, playable 3D Indian Petrol Pump Station with:
 * - High illuminated Bhaarat Petroleum canopy & pillars
 * - Hero petrol dispenser with LIVE 3D digital count meter & reset button
 * - Removable 3D petrol handle nozzle + articulated upward trigger lever + live flexible 3D hose
 * - Animated uniformed Petrol Man NPC standing beside the dispenser
 */
export function createIndianPetrolPump({ id, name, x, z, rotY = 0, collidersOut = null }) {
  const baseY = getTerrainMeshHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });
  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const curbDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0f3d7a, roughness: 0.38, metalness: 0.25 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.9 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const canopyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });

  // 1. Flat Concrete Drive-In Forecourt Pad (smoothly recessed & registered so bikes/feet NEVER sink!)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(20, 0.22, 15), concreteMat);
  apron.position.set(0, -0.07, 0);
  apron.receiveShadow = true;
  group.add(apron);
  registerGroundSurface({
    shape: 'box', x, z, halfW: 10, halfD: 7.5, rotY,
    yMode: 'fixed', yValue: baseY + 0.04, rampW: 2.2
  });
  registerGroundSurface({
    shape: 'box', x, z, halfW: 2.9, halfD: 0.75, rotY,
    yMode: 'fixed', yValue: baseY + 0.18, rampW: 0.45
  });

  // Subtle drive-in lane markings in front of dispenser
  const bayLineMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-1.1, 1.1].forEach((lz) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.12), bayLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.045, 2.0 + lz);
    group.add(line);
  });

  // 2. Center Safety Island Plinth (supports the dispenser machines)
  const island = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.5), curbDarkMat);
  island.position.set(0, 0.10, 0);
  island.receiveShadow = true;
  island.castShadow = true;
  group.add(island);

  // Yellow safety bumpers at both ends of the island
  [-2.95, 2.95].forEach((bx) => {
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.16, 14), curbYellowMat);
    bumper.position.set(bx, 0.10, 0);
    group.add(bumper);
  });

  // 3. Canopy Roof + 4 Steel Pillars + Illuminated Bhaarat Petroleum Fascia Banner
  const pillarPositions = [
    [-7.4, -4.3], [7.4, -4.3],
    [-7.4, 4.3], [7.4, 4.3]
  ];
  pillarPositions.forEach(([px, pz]) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.15, 0.72), curbYellowMat);
    base.position.set(px, 0.62, pz);
    base.castShadow = true;
    group.add(base);

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.2, 0.46), blueMat);
    col.position.set(px, 3.15, pz);
    col.castShadow = true;
    group.add(col);
  });

  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.34, 10.6), canopyWhiteMat);
  canopyRoof.position.set(0, 5.25, 0);
  canopyRoof.castShadow = true;
  group.add(canopyRoof);

  const fasciaTex = makeFasciaTexture();
  const fasciaMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    roughness: 0.35,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.25
  });
  const frontFascia = new THREE.Mesh(new THREE.BoxGeometry(17.7, 1.05, 0.16), fasciaMat);
  frontFascia.position.set(0, 5.52, 5.32);
  group.add(frontFascia);
  const backFascia = frontFascia.clone();
  backFascia.position.set(0, 5.52, -5.32);
  group.add(backFascia);

  const sideFasciaMat = new THREE.MeshStandardMaterial({ color: 0x0f3d7a, roughness: 0.4 });
  [-8.84, 8.84].forEach((sx) => {
    const sf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 10.7), sideFasciaMat);
    sf.position.set(sx, 5.52, 0);
    group.add(sf);
  });

  // Under-canopy bright LED light panels
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  [-4.2, 0, 4.2].forEach((lx) => {
    [-2.0, 2.0].forEach((lz) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), ledMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(lx, 5.06, lz);
      group.add(panel);
    });
  });

  // Roadside Digital Price Totem Pole (makes station unmistakably visible from the highway!)
  const totemTex = makeTotemTexture();
  const totemMat = new THREE.MeshStandardMaterial({ map: totemTex, roughness: 0.35, emissive: 0x111827, emissiveIntensity: 0.25 });
  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.6, 0.35), totemMat);
  totem.position.set(-8.6, 2.2, 6.2);
  totem.castShadow = true;
  group.add(totem);
  const totemBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.45), curbDarkMat);
  totemBase.position.set(-8.6, 0.45, 6.2);
  group.add(totemBase);

  // Small Attendant Cabin & Red Fire Buckets at Back-Left of Forecourt
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.9, 3.0), whiteMat);
  cabin.position.set(-5.2, 1.49, -5.6);
  cabin.castShadow = true;
  group.add(cabin);
  const cabinStripe = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.42, 3.06), blueMat);
  cabinStripe.position.set(-5.2, 2.68, -5.6);
  group.add(cabinStripe);

  // Iconic Indian Red "FIRE" Sand Buckets on a stand!
  const bucketBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.06), redMat);
  bucketBar.position.set(4.8, 1.15, -5.2);
  group.add(bucketBar);
  [-0.5, 0, 0.5].forEach((bx) => {
    const bkt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.28, 10), redMat);
    bkt.position.set(4.8 + bx, 0.94, -5.2);
    group.add(bkt);
  });

  // 4. HERO PETROL DISPENSER MACHINE (with Live Digital Count Meter + Reset Button + Holster Stand!)
  const dispenser = new THREE.Group();
  dispenser.position.set(0, 0.18, 0);
  group.add(dispenser);

  const dispBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.56), redMat);
  dispBase.position.set(0, 0.44, 0);
  dispBase.castShadow = true;
  dispenser.add(dispBase);

  const dispUpper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.52), whiteMat);
  dispUpper.position.set(0, 1.29, 0);
  dispUpper.castShadow = true;
  dispenser.add(dispUpper);

  const dispCrown = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 0.58), blueMat);
  dispCrown.position.set(0, 1.80, 0);
  dispenser.add(dispCrown);

  // Side Yellow Accent Pillars on Dispenser
  [-0.47, 0.47].forEach((dx) => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.72, 0.48), curbYellowMat);
    trim.position.set(dx, 0.88, 0);
    dispenser.add(trim);
  });

  // Live 3D Digital Count Meter Display (Front + Back screens!)
  const meterDisplay = createLiveMeterDisplay();
  const meterScreenMat = new THREE.MeshBasicMaterial({ map: meterDisplay.texture });
  const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), meterScreenMat);
  frontScreen.position.set(0, 1.38, 0.268);
  dispenser.add(frontScreen);
  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), meterScreenMat);
  backScreen.rotation.y = Math.PI;
  backScreen.position.set(0, 1.38, -0.268);
  dispenser.add(backScreen);

  // Keypad & Glowing Green Zero-Reset Button on Front Panel
  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.03), curbDarkMat);
  keypad.position.set(-0.22, 1.04, 0.265);
  dispenser.add(keypad);
  const resetBtnMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.75,
    roughness: 0.3
  });
  const resetBtn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.035), resetBtnMat);
  resetBtn.position.set(-0.22, 1.08, 0.275);
  dispenser.add(resetBtn);

  // Secondary decorative dispenser on left side of island
  const secondDisp = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.82, 0.50), blueMat);
  secondDisp.position.set(-1.95, 1.09, 0);
  secondDisp.castShadow = true;
  group.add(secondDisp);
  const secondStripe = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.65, 0.52), whiteMat);
  secondStripe.position.set(-1.95, 1.48, 0);
  group.add(secondStripe);

  // Nozzle Holster Boot / Stand on Right Side of Hero Dispenser (station-local: (+0.52, 1.24, +0.10))
  const holsterBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.16), curbDarkMat);
  holsterBoot.position.set(0.51, 1.26, 0.10);
  group.add(holsterBoot);
  const holsterSlot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.12), rubberMat);
  holsterSlot.position.set(0.55, 1.27, 0.11);
  group.add(holsterSlot);

  // Hose Outlet Fitting on Upper-Right of Hero Dispenser
  const hoseOutletPos = new THREE.Vector3(0.49, 1.68, 0.08);
  const hoseOutletMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.08, 10), chromeMat);
  hoseOutletMesh.rotation.z = Math.PI / 2;
  hoseOutletMesh.position.copy(hoseOutletPos);
  group.add(hoseOutletMesh);

  // 5. REMOVABLE 3D PETROL HANDLE NOZZLE + ARTICULATED UPWARD TRIGGER LEVER!
  const nozzleHolsterPos = new THREE.Vector3(0.56, 1.24, 0.12);
  const nozzleHolsterRot = new THREE.Euler(-1.28, 0, 0, 'YXZ'); // Resting neatly upright inside holster boot!

  const nozzleGroup = new THREE.Group();
  nozzleGroup.rotation.order = 'YXZ';
  nozzleGroup.position.copy(nozzleHolsterPos);
  nozzleGroup.rotation.copy(nozzleHolsterRot);
  group.add(nozzleGroup);

  // Red rubberized handle body
  const nBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.165), redMat);
  nBody.position.set(0, 0.01, 0);
  nozzleGroup.add(nBody);

  // Grip handle & lower trigger guard
  const nHandle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.14), rubberMat);
  nHandle.position.set(0, -0.02, -0.04);
  nozzleGroup.add(nHandle);

  const nGuardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.13), chromeMat);
  nGuardBottom.position.set(0, -0.085, -0.015);
  nozzleGroup.add(nGuardBottom);
  const nGuardFront = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.014), chromeMat);
  nGuardFront.position.set(0, -0.05, 0.045);
  nozzleGroup.add(nGuardFront);

  // Articulated Trigger Lever inside guard (rotX: 0 = down at rest, +0.48 = PRESSED UPWARD while pumping petrol!)
  const nozzleTriggerPivot = new THREE.Group();
  nozzleTriggerPivot.position.set(0, -0.025, 0.042);
  const triggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.105), chromeMat);
  triggerBlade.position.set(0, -0.038, -0.052);
  triggerBlade.rotation.x = 0.25;
  nozzleTriggerPivot.add(triggerBlade);
  nozzleGroup.add(nozzleTriggerPivot);

  // Angled Chrome Filling Spout Pipe (inserts directly inside the bike's open fuel tank!)
  const spoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.15, 10), chromeMat);
  spoutBase.rotation.x = Math.PI / 2 + 0.16;
  spoutBase.position.set(0, 0.005, 0.145);
  nozzleGroup.add(spoutBase);

  const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 10), chromeMat);
  spoutTip.rotation.x = Math.PI / 2 + 0.54;
  spoutTip.position.set(0, -0.048, 0.265);
  nozzleGroup.add(spoutTip);

  // Hose attachment collar at rear of nozzle handle
  const nozzleHoseLocalAnchor = new THREE.Vector3(0, -0.025, -0.105);
  const hoseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8), chromeMat);
  hoseCollar.rotation.x = Math.PI / 2;
  hoseCollar.position.copy(nozzleHoseLocalAnchor);
  nozzleGroup.add(hoseCollar);

  // 6. REAL-TIME FLEXIBLE 3D RUBBER HOSE (12 smooth dynamic segments connecting pump -> nozzle!)
  const HOSE_SEGS = 12;
  const hoseSegments = [];
  const hoseSegGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 7);
  for (let i = 0; i < HOSE_SEGS; i++) {
    const seg = new THREE.Mesh(hoseSegGeo, rubberMat);
    group.add(seg);
    hoseSegments.push(seg);
  }

  const _hEnd = new THREE.Vector3();
  const _hMid = new THREE.Vector3();
  const _hP0 = new THREE.Vector3();
  const _hP1 = new THREE.Vector3();
  const _hDir = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);

  function updateFlexibleHose() {
    // Convert nozzle's rear hose collar into station-local space
    _hEnd.copy(nozzleHoseLocalAnchor);
    _hEnd.applyEuler(nozzleGroup.rotation).add(nozzleGroup.position);

    const dist = hoseOutletPos.distanceTo(_hEnd);
    const slack = Math.max(0.28, 1.15 - dist * 0.35);
    _hMid.addVectors(hoseOutletPos, _hEnd).multiplyScalar(0.5);
    _hMid.y = Math.max(0.22, Math.min(hoseOutletPos.y, _hEnd.y) - slack);
    _hMid.z += 0.16;

    for (let i = 0; i < HOSE_SEGS; i++) {
      const t0 = i / HOSE_SEGS;
      const t1 = (i + 1) / HOSE_SEGS;
      // Quadratic Bezier P(t) = (1-t)^2*A + 2(1-t)t*M + t^2*B
      const a0 = (1 - t0) * (1 - t0), b0 = 2 * (1 - t0) * t0, c0 = t0 * t0;
      _hP0.set(
        a0 * hoseOutletPos.x + b0 * _hMid.x + c0 * _hEnd.x,
        a0 * hoseOutletPos.y + b0 * _hMid.y + c0 * _hEnd.y,
        a0 * hoseOutletPos.z + b0 * _hMid.z + c0 * _hEnd.z
      );
      const a1 = (1 - t1) * (1 - t1), b1 = 2 * (1 - t1) * t1, c1 = t1 * t1;
      _hP1.set(
        a1 * hoseOutletPos.x + b1 * _hMid.x + c1 * _hEnd.x,
        a1 * hoseOutletPos.y + b1 * _hMid.y + c1 * _hEnd.y,
        a1 * hoseOutletPos.z + b1 * _hMid.z + c1 * _hEnd.z
      );

      _hDir.subVectors(_hP1, _hP0);
      const segLen = Math.max(0.01, _hDir.length());
      const seg = hoseSegments[i];
      seg.position.addVectors(_hP0, _hP1).multiplyScalar(0.5);
      seg.scale.set(1, segLen * 1.08, 1);
      seg.quaternion.setFromUnitVectors(_upY, _hDir.divideScalar(segLen));
    }
  }
  updateFlexibleHose();

  // 7. ANIMATED PETROL MAN NPC (Indian Petrol Bunk Uniform standing right beside the pump!)
  const attendantHomePos = new THREE.Vector3(1.12, 0.04, 1.05);
  const attendant = createHumanNPC({
    seed: Math.abs(Math.round(x * 3 + z)) + 77,
    role: 'vendor',
    gender: 'male',
    forcedTopColor: 0x1d4ed8 // Classic Indian Petroleum blue uniform shirt!
  });
  attendant.group.position.copy(attendantHomePos);
  attendant.group.rotation.y = 0.25;
  group.add(attendant.group);

  // Add Station Colliders (Pillars, Center Dispenser Island, Cabin — keep drive-in bay completely clear!)
  if (collidersOut) {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, lz) => ({
      wx: x + lx * cosR + lz * sinR,
      wz: z - lx * sinR + lz * cosR
    });
    // Center dispenser island (2 cylinders covering the island cleanly at any rotation!)
    [-1.7, 0, 1.7].forEach((lx) => {
      const p = toWorld(lx, 0);
      collidersOut.push({ type: 'circle', x: p.wx, z: p.wz, radius: 1.05 });
    });
    pillarPositions.forEach(([px, pz]) => {
      const p = toWorld(px, pz);
      collidersOut.push({ type: 'circle', x: p.wx, z: p.wz, radius: 0.55 });
    });
    const cabP = toWorld(-5.2, -5.6);
    collidersOut.push({ type: 'circle', x: cabP.wx, z: cabP.wz, radius: 2.35 });
    const totP = toWorld(-8.6, 6.2);
    collidersOut.push({ type: 'circle', x: totP.wx, z: totP.wz, radius: 0.85 });
  }

  // World-space helper for bay & interaction coordinates
  const bayLocalPos = new THREE.Vector3(0.05, 0.04, 1.98);
  const bayLocalRotY = Math.PI / 2; // Bike faces +X along the forecourt lane!

  function localToWorld(vLocal, out = new THREE.Vector3()) {
    group.updateMatrixWorld(true);
    return out.copy(vLocal).applyMatrix4(group.matrixWorld);
  }

  function resetNozzleToStand() {
    nozzleGroup.position.copy(nozzleHolsterPos);
    nozzleGroup.rotation.copy(nozzleHolsterRot);
    nozzleTriggerPivot.rotation.x = 0;
    updateFlexibleHose();
  }

  function setNozzlePose(pos, rot, triggerAmt = 0) {
    nozzleGroup.position.copy(pos);
    nozzleGroup.rotation.copy(rot);
    // Press nozzle trigger lever UPWARD (+rotX pivots rear -Z lever blade UP into handle!)
    nozzleTriggerPivot.rotation.x = THREE.MathUtils.clamp(triggerAmt, 0, 1) * 0.48;
    updateFlexibleHose();
  }

  const sphere = new THREE.Sphere(new THREE.Vector3(x, baseY + 3, z), 24);

  return {
    id,
    name,
    x,
    z,
    baseY,
    rotY,
    group,
    sphere,
    attendant,
    attendantHomePos,
    nozzleGroup,
    nozzleHolsterPos,
    nozzleHolsterRot,
    nozzleTriggerPivot,
    bayLocalPos,
    bayLocalRotY,
    resetBtnLocalPos: new THREE.Vector3(-0.22, 1.26, 0.28),
    setMeterDisplay: meterDisplay.draw,
    setNozzlePose,
    resetNozzleToStand,
    updateFlexibleHose,
    localToWorld,
    resetBtnMat
  };
}

/**
 * Spawns all 4 Indian Petrol Pump Stations across the island!
 */
export function spawnPetrolPumps(parentGroup, collidersOut = null) {
  return PETROL_PUMP_LOCATIONS.map((loc) => {
    const st = createIndianPetrolPump({ ...loc, collidersOut });
    parentGroup.add(st.group);
    return st;
  });
}
