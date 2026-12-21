import * as THREE from 'three';
import {
  getTruckRearTexture,
  getTruckSideTexture,
  getLicensePlateTexture,
  getHeadlightPoolTexture,
  getSoftGlowTexture
} from './textures.js';
import { createHumanNPC } from './characters.js';
import { WORLD_HALF } from './cityData.js';
import { getGroundHeight } from './islandTerrain.js';
import {
  VEH_MATS,
  makeClearcoatPaint,
  buildDetailedWheel,
  buildBikeDetailedKit,
  buildSplendorKit,
  buildHondaShineKit,
  buildCarExteriorDetails,
  buildTruckExteriorDetails,
  buildAutoExteriorDetails,
  buildMinimalInterior,
  buildLowDetailProxy
} from './vehicleDetails.js';
import { assetManager } from './assets/assetManager.js';
import { bindAssetInteractivity } from './assets/interactiveAssetBridge.js';

const tireMat = VEH_MATS.tire;
const rimMat = VEH_MATS.rim;
const chromeMat = VEH_MATS.chrome;
const darkMetalMat = VEH_MATS.darkMetal;
const glassMat = VEH_MATS.glass;
const seatMat = VEH_MATS.seatLeather;
const indicatorMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0xd97706,
  emissiveIntensity: 0.4
});

// Realistic soft-feathered headlight road pools & soft radial lens coronas (ZERO harsh geometric cones!)
const headPoolDualTex = getHeadlightPoolTexture(true);
const headPoolSingleTex = getHeadlightPoolTexture(false);
const headCoronaTex = getSoftGlowTexture(255, 245, 214);
const autoCoronaTex = getSoftGlowTexture(255, 234, 185);
const brakeGlowTex = getSoftGlowTexture(255, 36, 36);
const indGlowTex = getSoftGlowTexture(255, 168, 12);

// Shared flat road-hugging projection plane (rotates flat along +Z ahead of vehicle, canvas y=256 near bumper -> y=0 far ahead)
const roadPoolGeo = new THREE.PlaneGeometry(1, 1);
roadPoolGeo.rotateX(-Math.PI / 2);
// Note: After rotateX(-PI/2), local -Z maps to canvas top (y=0, far end) and +Z maps to canvas bottom (y=256, near bumper).
// Flip +Z forward by rotating Y = PI so near-bumper hot-spot sits right in front of the headlights and fades smoothly along +Z!
roadPoolGeo.rotateY(Math.PI);

// Per-vehicle calibrated headlight profiles (beam width, reach, pool opacity, lens corona size, SpotLight config)
export const VEHICLE_LIGHT_PROFILES = {
  car: {
    dual: true,
    poolW: 4.6,
    poolL: 13.5,
    poolZ: 7.1,
    basePoolOpacity: 0.24,
    coronaSize: 0.56,
    coronaOpacity: 0.52,
    headEmissive: 2.35,
    spotDistance: 32,
    spotAngle: Math.PI / 5.2,
    spotPenumbra: 0.72,
    spotNightInt: 18,
    spotSunsetInt: 11,
    spotDayInt: 4.5,
    spotTargetZ: 14.5
  },
  ambassador_taxi: {
    dual: true,
    poolW: 4.4,
    poolL: 12.8,
    poolZ: 6.8,
    basePoolOpacity: 0.23,
    coronaSize: 0.54,
    coronaOpacity: 0.50,
    headEmissive: 2.25,
    spotDistance: 30,
    spotAngle: Math.PI / 5.3,
    spotPenumbra: 0.72,
    spotNightInt: 16.5,
    spotSunsetInt: 10,
    spotDayInt: 4.0,
    spotTargetZ: 13.5
  },
  truck: {
    dual: true,
    poolW: 5.8,
    poolL: 16.2,
    poolZ: 8.6,
    basePoolOpacity: 0.25,
    coronaSize: 0.68,
    coronaOpacity: 0.56,
    headEmissive: 2.5,
    spotDistance: 36,
    spotAngle: Math.PI / 4.4,
    spotPenumbra: 0.76,
    spotNightInt: 21,
    spotSunsetInt: 12.5,
    spotDayInt: 5.0,
    spotTargetZ: 16.5
  },
  bike: {
    dual: false,
    poolW: 2.6,
    poolL: 10.6,
    poolZ: 5.6,
    basePoolOpacity: 0.22,
    coronaSize: 0.48,
    coronaOpacity: 0.50,
    headEmissive: 2.35,
    spotDistance: 26,
    spotAngle: Math.PI / 6.2,
    spotPenumbra: 0.68,
    spotNightInt: 13.5,
    spotSunsetInt: 8.2,
    spotDayInt: 3.5,
    spotTargetZ: 12.5
  },
  auto: {
    dual: false,
    poolW: 2.15,
    poolL: 8.2,
    poolZ: 4.4,
    basePoolOpacity: 0.16,
    coronaSize: 0.38,
    coronaOpacity: 0.40,
    headEmissive: 1.75,
    spotDistance: 20,
    spotAngle: Math.PI / 6.1,
    spotPenumbra: 0.70,
    spotNightInt: 9.5,
    spotSunsetInt: 6.0,
    spotDayInt: 2.4,
    spotTargetZ: 10.0
  }
};

function createVehicleLightRig(profileKey = 'car') {
  const profile = VEHICLE_LIGHT_PROFILES[profileKey] || VEHICLE_LIGHT_PROFILES.car;
  const isAuto = profileKey === 'auto';

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: isAuto ? 0xffe4a3 : 0xfff4d2,
    emissiveIntensity: 0,
    roughness: 0.12
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x5c0a0a,
    emissive: 0xff1111,
    emissiveIntensity: 0,
    roughness: 0.2
  });
  // Independent Left (+X) & Right (-X) amber indicator materials!
  const leftIndMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e06,
    emissive: 0xff9f0a,
    emissiveIntensity: 0,
    roughness: 0.2
  });
  const rightIndMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e06,
    emissive: 0xff9f0a,
    emissiveIntensity: 0,
    roughness: 0.2
  });
  // NormalBlending (NOT Additive!) ensures overlapping vehicle beams NEVER blow out the road to pure white!
  const headPoolMat = new THREE.MeshBasicMaterial({
    map: profile.dual ? headPoolDualTex : headPoolSingleTex,
    color: isAuto ? 0xffe8b0 : 0xfff5d6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const headCoronaMat = new THREE.SpriteMaterial({
    map: isAuto ? autoCoronaTex : headCoronaTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  // Soft feathered red rear glow (strictly rear-positioned, controlled glow, zero forward white bleed!)
  const brakeGlowMat = new THREE.SpriteMaterial({
    map: brakeGlowTex,
    color: 0xff2a2a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  const indGlowMat = new THREE.SpriteMaterial({
    map: indGlowTex,
    color: 0xffb01f,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  return {
    profile,
    headMat,
    tailMat,
    leftIndMat,
    rightIndMat,
    headPoolMat,
    headCoronaMat,
    brakeGlowMat,
    indGlowMat,
    headBeams: [],
    headCoronas: [],
    brakeGlows: [],
    leftIndGlows: [],
    rightIndGlows: []
  };
}

function addHeadlightRoadPool(parent, lights, frontZ) {
  const p = lights.profile;
  const pool = new THREE.Mesh(roadPoolGeo, lights.headPoolMat);
  pool.scale.set(p.poolW, 1, p.poolL);
  pool.position.set(0, 0.11, frontZ + p.poolZ);
  pool.visible = false;
  pool.renderOrder = 2;
  parent.add(pool);
  lights.headBeams.push(pool);
}

function addHeadlightCorona(parent, lights, x, y, z) {
  const sp = new THREE.Sprite(lights.headCoronaMat);
  const s = lights.profile.coronaSize;
  sp.scale.set(s, s, 1);
  sp.position.set(x, y, z);
  sp.visible = false;
  parent.add(sp);
  lights.headCoronas.push(sp);
}

function addBrakeGlow(parent, lights, x, y, z, scaleW = 0.56, scaleH = 0.42) {
  const sp = new THREE.Sprite(lights.brakeGlowMat);
  sp.scale.set(scaleW, scaleH, 1);
  sp.position.set(x, y, z);
  sp.visible = false;
  parent.add(sp);
  lights.brakeGlows.push(sp);
}

function addIndicatorPair(parent, lights, { x, y, z, w = 0.15, h = 0.11, d = 0.08, glowScale = 0.85 }) {
  // Vehicle facing +Z: +x is LEFT, -x is RIGHT!
  [x, -x].forEach((ix) => {
    const isLeft = ix > 0;
    const mat = isLeft ? lights.leftIndMat : lights.rightIndMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(ix, y, z);
    parent.add(mesh);

    const glow = new THREE.Sprite(lights.indGlowMat);
    glow.position.set(ix, y, z + (z > 0 ? 0.10 : -0.10));
    glow.scale.set(0.42 * glowScale, 0.42 * glowScale, 1);
    glow.visible = false;
    parent.add(glow);
    if (isLeft) lights.leftIndGlows.push(glow);
    else lights.rightIndGlows.push(glow);
  });
}

const PLATE_CODES = [
  'DL 01 AB 4721', 'MH 12 DE 8832', 'UP 16 CR 2094', 'KA 03 MN 5510',
  'RJ 14 TX 7701', 'HR 26 DK 9182', 'GJ 01 HP 3348', 'TN 09 BS 6419',
  'WB 02 CA 1947', 'PB 10 TR 8055'
];

function paintMat(color, roughness = 0.24, metalness = 0.32) {
  return makeClearcoatPaint(color, roughness, metalness);
}

function makeWheel(radius = 0.36, width = 0.24, hubColor = null, isBike = false, withBrakeDisc = false, brakeSide = 1, wheelStyle = 'wire') {
  return buildDetailedWheel({ radius, width, isBike, hubColor, withBrakeDisc, brakeSide, wheelStyle });
}

function makePlate(code, commercial = false, w = 0.56, h = 0.14) {
  return new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.02),
    new THREE.MeshStandardMaterial({ map: getLicensePlateTexture(code, commercial), roughness: 0.4 })
  );
}

/**
 * 1. INDIAN CAR: Classic Hindustan Ambassador / Kaali-Peeli Taxi OR Maruti Swift Hatchback OR Mahindra SUV
 */
function buildIndianCar(variant, colorHex, plateCode, withNpcDriver) {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Sprung chassis: dives & rebounds on real-time suspension while wheels stay glued to road!
  g.add(bodyGroup);
  const wheels = [];
  const frontWheelPivots = [];
  const isTaxi = variant === 'ambassador_taxi';
  const isSuv = variant === 'mahindra_suv';
  const lights = createVehicleLightRig(isTaxi ? 'ambassador_taxi' : 'car');

  const bodyPaint = paintMat(isTaxi ? 0x111827 : colorHex, 0.25, 0.38);
  const roofPaint = paintMat(isTaxi ? 0xfacc15 : colorHex, 0.26, 0.35);

  const len = isSuv ? 4.45 : isTaxi ? 4.35 : 3.95;
  const wid = isSuv ? 1.92 : 1.78;
  const wheelR = isSuv ? 0.42 : 0.35;
  const wheelY = wheelR;
  const chassisY = isSuv ? 0.68 : 0.54;
  const bodyH = isSuv ? 0.68 : 0.54;

  const cabLen = isSuv ? 2.45 : isTaxi ? 2.15 : 2.10;
  const cabH = isSuv ? 0.88 : 0.78;
  const cabZ = isSuv ? -0.35 : -0.18;
  const cabBaseY = chassisY + bodyH * 0.5;
  const doorHingeZ = cabZ + cabLen * 0.44;
  const doorLen = cabLen * 0.50;
  const doorBackZ = doorHingeZ - doorLen;

  // Sculpted lower body with real recessed driver-side cabin doorway (so opening the gate reveals the real interior!)
  const frontBlockLen = len * 0.5 - doorHingeZ;
  if (frontBlockLen > 0.05) {
    const frontBody = new THREE.Mesh(new THREE.BoxGeometry(wid, bodyH, frontBlockLen), bodyPaint);
    frontBody.position.set(0, chassisY, doorHingeZ + frontBlockLen * 0.5);
    frontBody.castShadow = true;
    frontBody.receiveShadow = true;
    bodyGroup.add(frontBody);
  }
  const rearBlockLen = doorBackZ - (-len * 0.5);
  if (rearBlockLen > 0.05) {
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(wid, bodyH, rearBlockLen), bodyPaint);
    rearBody.position.set(0, chassisY, -len * 0.5 + rearBlockLen * 0.5);
    rearBody.castShadow = true;
    rearBody.receiveShadow = true;
    bodyGroup.add(rearBody);
  }
  // Mid-cabin floor pan + passenger-side body + recessed dark interior floorwell
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.04, 0.14, doorLen + 0.04), darkMetalMat);
  cabinFloor.position.set(0, chassisY - bodyH * 0.5 + 0.07, doorHingeZ - doorLen * 0.5);
  bodyGroup.add(cabinFloor);

  const passSideWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH, doorLen + 0.04), bodyPaint);
  passSideWall.position.set(wid * 0.5 - 0.07, chassisY, doorHingeZ - doorLen * 0.5);
  passSideWall.castShadow = true;
  bodyGroup.add(passSideWall);

  // Driver-side lower door sill (step over when entering with left leg first!)
  const driverSill = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, doorLen + 0.04), darkMetalMat);
  driverSill.position.set(-wid * 0.5 + 0.06, chassisY - bodyH * 0.5 + 0.06, doorHingeZ - doorLen * 0.5);
  bodyGroup.add(driverSill);

  // --- ARTICULATED HINGED DRIVER-SIDE CAR DOOR ("GATE") ON -X SIDE (Indian RHD!) ---
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(-wid * 0.5 + 0.04, chassisY, doorHingeZ);
  bodyGroup.add(driverDoorPivot);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, bodyH - 0.04, doorLen), bodyPaint);
  doorPanel.position.set(0, 0.02, -doorLen * 0.5);
  doorPanel.castShadow = true;
  driverDoorPivot.add(doorPanel);

  const doorInnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, bodyH - 0.10, doorLen - 0.08), darkMetalMat);
  doorInnerTrim.position.set(0.045, 0.02, -doorLen * 0.5);
  driverDoorPivot.add(doorInnerTrim);

  // Exterior chrome door handle (caught with right hand to open!) & interior pull handle (caught to close!)
  const extHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.16), chromeMat);
  extHandle.position.set(-0.055, bodyH * 0.28, -doorLen * 0.78);
  driverDoorPivot.add(extHandle);

  const intHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.18), chromeMat);
  intHandle.position.set(0.075, bodyH * 0.22, -doorLen * 0.62);
  driverDoorPivot.add(intHandle);

  // Door upper window frame + glass + wing mirror (swings out together with the door!)
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, doorLen), roofPaint);
  doorFrameTop.position.set(0.05, bodyH * 0.5 + cabH - 0.04, -doorLen * 0.5);
  driverDoorPivot.add(doorFrameTop);

  const doorFrameRear = new THREE.Mesh(new THREE.BoxGeometry(0.06, cabH - 0.04, 0.06), roofPaint);
  doorFrameRear.position.set(0.03, bodyH * 0.5 + cabH * 0.5 - 0.02, -doorLen + 0.03);
  driverDoorPivot.add(doorFrameRear);

  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, cabH - 0.12, doorLen - 0.12), glassMat);
  doorGlass.position.set(0.03, bodyH * 0.5 + cabH * 0.5 - 0.02, -doorLen * 0.5);
  driverDoorPivot.add(doorGlass);

  const driverMirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), bodyPaint);
  driverMirror.position.set(-0.10, bodyH * 0.5 + 0.14, -0.14);
  driverDoorPivot.add(driverMirror);

  // Curved bonnet hood & trunk slope
  const hood = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.12, 0.16, len * 0.3), bodyPaint);
  hood.position.set(0, chassisY + (isSuv ? 0.36 : 0.28), len * 0.31);
  hood.rotation.x = isSuv ? 0.04 : 0.12;
  bodyGroup.add(hood);

  // Roof cap (full interior headroom so player head stays 100% inside cabin!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.22, 0.09, cabLen), roofPaint);
  roof.position.set(0, cabBaseY + cabH, cabZ);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Corner pillars (A, B, C)
  const pillarX = wid * 0.5 - 0.12;
  [
    [pillarX, cabZ + cabLen * 0.46],
    [-pillarX, cabZ + cabLen * 0.46],
    [pillarX, cabZ - cabLen * 0.46],
    [-pillarX, cabZ - cabLen * 0.46],
    [pillarX, cabZ],
    [-pillarX, doorBackZ]
  ].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabH, 0.10), roofPaint);
    pil.position.set(px, cabBaseY + cabH * 0.5, pz);
    bodyGroup.add(pil);
  });

  // Tinted Glass Windshields & Side Windows (driver front window is on driverDoorPivot!)
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, cabH - 0.08, 0.05), glassMat);
  frontGlass.position.set(0, cabBaseY + cabH * 0.5, cabZ + cabLen * 0.49);
  frontGlass.rotation.x = -0.22;
  bodyGroup.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, cabH - 0.08, 0.05), glassMat);
  rearGlass.position.set(0, cabBaseY + cabH * 0.5, cabZ - cabLen * 0.49);
  rearGlass.rotation.x = isSuv ? 0.06 : 0.25;
  bodyGroup.add(rearGlass);

  // Passenger-side full window + Driver-side rear-half window (leaving front driver doorway genuinely open!)
  const passGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, cabH - 0.12, cabLen - 0.2), glassMat);
  passGlass.position.set(wid * 0.5 - 0.10, cabBaseY + cabH * 0.5, cabZ);
  bodyGroup.add(passGlass);

  const driverRearWinLen = Math.max(0.3, (doorBackZ - (cabZ - cabLen * 0.46)) - 0.08);
  const driverRearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, cabH - 0.12, driverRearWinLen), glassMat);
  driverRearGlass.position.set(-wid * 0.5 + 0.10, cabBaseY + cabH * 0.5, doorBackZ - driverRearWinLen * 0.5 - 0.04);
  bodyGroup.add(driverRearGlass);

  // Minimal-GPU Detailed Interior with Separate LOD (baked dashboard, needles, gear lever, seats, mirror!)
  const driverX = -0.34;
  const seatZ = cabZ - 0.18;
  const steerColumn = new THREE.Group();
  steerColumn.position.set(driverX, cabBaseY + 0.28, seatZ + 0.44); // Exact chest-height steering wheel 0.44m ahead of seated driver!
  steerColumn.rotation.x = 0.42;
  bodyGroup.add(steerColumn);

  const steerWheel = new THREE.Group();
  const steerRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 6, 16), darkMetalMat);
  steerWheel.add(steerRim);
  const steerSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.028, 0.02), chromeMat);
  steerWheel.add(steerSpokeH);
  const steerSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.02), chromeMat);
  steerSpokeV.position.y = -0.075;
  steerWheel.add(steerSpokeV);
  const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10), darkMetalMat);
  steerHub.rotation.x = Math.PI / 2;
  steerWheel.add(steerHub);
  steerColumn.add(steerWheel);

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.36, 0.14, 0.48), seatMat);
  seatCushion.position.set(0, chassisY - bodyH * 0.5 + 0.22, seatZ + 0.06);
  seatCushion.castShadow = false;
  seatCushion.receiveShadow = false;
  bodyGroup.add(seatCushion);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.36, 0.52, 0.14), seatMat);
  seatBack.position.set(0, cabBaseY + 0.14, seatZ - 0.18);
  seatBack.castShadow = false;
  seatBack.receiveShadow = false;
  bodyGroup.add(seatBack);

  const interior = buildMinimalInterior(bodyGroup, {
    category: 'car',
    wid,
    cabBaseY,
    cabH,
    cabZ,
    cabLen,
    driverX,
    seatZ,
    dashZ: cabZ + cabLen * 0.34,
    dashY: cabBaseY + 0.12,
    steerWheel
  });

  // Front Grille, Bumpers, Headlights, Side Mirrors
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.08, 0.22, 0.2), isTaxi ? chromeMat : darkMetalMat);
  frontBumper.position.set(0, chassisY - 0.16, len * 0.5 + 0.05);
  bodyGroup.add(frontBumper);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -len * 0.5 - 0.05;
  bodyGroup.add(rearBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.52, 0.28, 0.08), isSuv ? darkMetalMat : chromeMat);
  grille.position.set(0, chassisY + 0.06, len * 0.5 + 0.02);
  bodyGroup.add(grille);

  // Slotted Mahindra SUV grille bars & Rear Spare Wheel!
  if (isSuv) {
    for (let s = -2; s <= 2; s++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.1), chromeMat);
      slot.position.set(s * 0.16, chassisY + 0.06, len * 0.5 + 0.04);
      bodyGroup.add(slot);
    }
    const spare = makeWheel(0.39, 0.22);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, chassisY + 0.36, -len * 0.5 - 0.14);
    bodyGroup.add(spare);

    [-wid * 0.36, wid * 0.36].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, cabLen - 0.2), darkMetalMat);
      rail.position.set(rx, cabBaseY + cabH + 0.08, cabZ);
      bodyGroup.add(rail);
    });
  }

  // Kaali-Peeli Yellow Roof Signboard for Ambassador Taxi
  if (isTaxi) {
    const taxiBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.65 })
    );
    taxiBox.position.set(0, cabBaseY + cabH + 0.14, cabZ + 0.2);
    bodyGroup.add(taxiBox);
  }

  // Dual forward-facing Headlights & Rear Red Lights (attached to sprung bodyGroup; ground road pool stays flat on g!)
  [-wid * 0.36, wid * 0.36].forEach((lx) => {
    const hl = new THREE.Mesh(
      isTaxi || isSuv ? new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12) : new THREE.BoxGeometry(0.32, 0.16, 0.08),
      lights.headMat
    );
    if (isTaxi || isSuv) hl.rotation.x = Math.PI / 2;
    hl.position.set(lx, chassisY + 0.08, len * 0.5 + 0.02);
    bodyGroup.add(hl);

    addHeadlightCorona(bodyGroup, lights, lx, chassisY + 0.08, len * 0.5 + 0.10);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.09), lights.tailMat);
    tl.position.set(lx, chassisY + 0.08, -len * 0.5 - 0.02);
    bodyGroup.add(tl);

    addBrakeGlow(bodyGroup, lights, lx, chassisY + 0.08, -len * 0.5 - 0.12, 0.62, 0.42);

    // Passenger side mirror (driver mirror is mounted right on the hinged driverDoorPivot!)
    if (lx > 0) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), bodyPaint);
      mir.position.set(wid * 0.5 + 0.06, cabBaseY + 0.14, cabZ + cabLen * 0.36);
      bodyGroup.add(mir);
    }
  });
  addHeadlightRoadPool(g, lights, len * 0.5);

  // Front & Rear Left/Right Turn Indicators & Hazard Blinkers on Car!
  addIndicatorPair(bodyGroup, lights, { x: wid * 0.44, y: chassisY - 0.04, z: len * 0.5 + 0.03, w: 0.16, h: 0.1, d: 0.08, glowScale: 0.85 });
  addIndicatorPair(bodyGroup, lights, { x: wid * 0.44, y: chassisY - 0.04, z: -len * 0.5 - 0.03, w: 0.16, h: 0.1, d: 0.08, glowScale: 0.85 });

  // Indian IND License Plates (Front & Rear)
  const fPlate = makePlate(plateCode, isTaxi);
  fPlate.position.set(0, chassisY - 0.14, len * 0.5 + 0.16);
  bodyGroup.add(fPlate);
  const rPlate = makePlate(plateCode, isTaxi);
  rPlate.position.set(0, chassisY - 0.14, -len * 0.5 - 0.16);
  rPlate.rotation.y = Math.PI;
  bodyGroup.add(rPlate);

  // 4 Grounded Wheels (Front 2 wrapped in steerable knuckle pivots so tires turn left/right even when stopped!)
  const wheelZ = len * 0.31;
  // Merged procedural exterior details: flared wheel arches, panel gaps, wipers, slatted grille, door handles & reverse lights!
  buildCarExteriorDetails(bodyGroup, { len, wid, chassisY, bodyH, cabLen, cabH, cabZ, cabBaseY, wheelR, wheelZ, isSuv });

  [
    [-wid * 0.5 - 0.02, wheelY, wheelZ, true],
    [wid * 0.5 + 0.02, wheelY, wheelZ, true],
    [-wid * 0.5 - 0.02, wheelY, -wheelZ, false],
    [wid * 0.5 + 0.02, wheelY, -wheelZ, false]
  ].forEach(([wx, wy, wz, isFront]) => {
    const w = makeWheel(wheelR, isSuv ? 0.28 : 0.22, null, false, isFront, wx > 0 ? -1 : 1);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      pivot.add(w);
      g.add(pivot);
      frontWheelPivots.push(pivot);
    } else {
      w.position.set(wx, wy, wz);
      g.add(w);
    }
    wheels.push(w);
  });

  // Visible NPC Driver inside cabin (properly seated inside roof headroom!)
  let npcDriver = null;
  if (withNpcDriver) {
    npcDriver = createHumanNPC({ seed: Math.random() * 500, role: 'driver' });
    npcDriver.group.position.set(driverX, cabBaseY - 0.76, seatZ);
    bodyGroup.add(npcDriver.group);
  }

  return {
    group: g,
    bodyGroup,
    wheels,
    wheelRadius: wheelR,
    frontWheelPivots,
    steerWheel,
    driverDoorPivot,
    carDoorSpec: { wid, doorHingeZ, doorLen, cabBaseY, seatZ, driverX },
    interior,
    lodSpec: { len, wid },
    lights,
    npcDriver,
    seatPos: new THREE.Vector3(driverX, cabBaseY - 0.76, seatZ),
    halfLength: len * 0.52,
    halfWidth: wid * 0.55,
    headLightPos: new THREE.Vector3(0, chassisY + 0.2, len * 0.5 + 0.15),
    tailLightPos: new THREE.Vector3(0, chassisY + 0.15, -len * 0.5 - 0.35)
  };
}

/**
 * 2. INDIAN AUTO-RICKSHAW (Iconic Green & Yellow Bajaj 3-Wheeler)
 */
function buildAutoRickshaw(plateCode, withNpcDriver) {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();
  g.add(bodyGroup);
  const wheels = [];
  const lights = createVehicleLightRig('auto');
  const greenMat = paintMat(0x15803d, 0.32, 0.25);
  const yellowMat = paintMat(0xfacc15, 0.32, 0.25);
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  // Procedural exterior shell (automatically swaps cleanly when verified RigModels GLB streams in!)
  const proceduralShell = new THREE.Group();
  proceduralShell.name = 'ProceduralAutoShell';
  bodyGroup.add(proceduralShell);

  // Lower green chassis body
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.58, 2.35), greenMat);
  base.position.set(0, 0.56, -0.05);
  base.castShadow = true;
  proceduralShell.add(base);

  // Yellow upper cowl & nose fairing
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.72), yellowMat);
  nose.position.set(0, 0.78, 0.92);
  nose.rotation.x = -0.14;
  nose.castShadow = true;
  proceduralShell.add(nose);

  // Windshield frame + glass
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.05), glassMat);
  ws.position.set(0, 1.38, 0.92);
  ws.rotation.x = -0.18;
  proceduralShell.add(ws);

  // Curved Black Canvas Soft-Top Roof + side pillars
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 2.15, 12, 1, false, 0, Math.PI), canvasMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.set(0, 1.48, -0.1);
  roof.castShadow = true;
  proceduralShell.add(roof);

  // Rear back cover
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.9, 0.12), yellowMat);
  backPanel.position.set(0, 1.25, -1.16);
  proceduralShell.add(backPanel);

  // Side iron frame bars
  [-0.64, 0.64].forEach((sx) => {
    const barF = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.95, 6), darkMetalMat);
    barF.position.set(sx, 1.3, 0.72);
    proceduralShell.add(barF);
    const barM = barF.clone();
    barM.position.z = -0.12;
    proceduralShell.add(barM);
  });

  // Compact lower-intensity Auto-Rickshaw Headlight + Soft Road Pool, Rear Red Tail/Brake Lights & 3 Wheels!
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), lights.headMat);
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.86, 1.32);
  bodyGroup.add(hl);

  addHeadlightCorona(bodyGroup, lights, 0, 0.86, 1.40);
  // Road light pool stays flat on g (unsprung) so it never tilts into ground during brake dive!
  addHeadlightRoadPool(g, lights, 1.34);

  // Rear Red Taillights + Soft Brake Glow Halos on Auto-Rickshaw
  [-0.48, 0.48].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), lights.tailMat);
    tl.position.set(tx, 0.72, -1.24);
    bodyGroup.add(tl);

    addBrakeGlow(bodyGroup, lights, tx, 0.72, -1.34, 0.48, 0.36);
  });

  // Front & Rear Left/Right Turn Indicators & Hazard Blinkers on Auto-Rickshaw!
  addIndicatorPair(bodyGroup, lights, { x: 0.48, y: 0.86, z: 1.28, w: 0.13, h: 0.09, d: 0.08, glowScale: 0.72 });
  addIndicatorPair(bodyGroup, lights, { x: 0.58, y: 0.56, z: -1.24, w: 0.14, h: 0.09, d: 0.08, glowScale: 0.72 });

  // Merged procedural exterior details (mudguards, wiper, chrome bumper guard, wing mirrors!)
  buildAutoExteriorDetails(proceduralShell);

  // Async-stream verified RigModels PBR Auto Rickshaw 1980's GLB (1 shared GPU template across all autos!)
  // Preserves procedural wheels, headlights, taillights, indicators, suspension physics & E-key driving.
  if (typeof window !== 'undefined') {
    assetManager
      .instantiateAsset('auto_rickshaw_1980s', { castShadow: true, receiveShadow: true })
      .then((inst) => {
        bindAssetInteractivity(inst, {
          type: 'vehicle',
          vehicleBodyGroup: bodyGroup,
          proceduralShellGroup: proceduralShell
        });
      })
      .catch(() => {
        // Fallback silently to detailed procedural auto-rickshaw shell if offline or unavailable
      });
  }

  // Steerable Front Wheel Pivot + Rear Wheels strictly on g (unsprung) so tires ALWAYS stay glued to the road!
  const frontWheelPivots = [];
  const fWheelPivot = new THREE.Group();
  fWheelPivot.position.set(0, 0.28, 1.05);
  const fWheel = makeWheel(0.28, 0.16, 0xfacc15, false, false);
  fWheelPivot.add(fWheel);
  g.add(fWheelPivot);
  frontWheelPivots.push(fWheelPivot);
  wheels.push(fWheel);

  [-0.66, 0.66].forEach((wx) => {
    const rw = makeWheel(0.28, 0.18, 0xfacc15, false, false);
    rw.position.set(wx, 0.28, -0.82);
    g.add(rw);
    wheels.push(rw);
  });

  // Steerable Auto Handlebar Assembly (turns visibly left/right with front wheel even when stopped!)
  const steeringAssembly = new THREE.Group();
  steeringAssembly.position.set(0, 1.08, 0.65);
  const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.64, 6), chromeMat);
  hbar.rotation.z = Math.PI / 2;
  steeringAssembly.add(hbar);
  [-0.29, 0.29].forEach((gx) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 8), darkMetalMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.x = gx;
    steeringAssembly.add(grip);
  });
  bodyGroup.add(steeringAssembly);

  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 0.48), seatMat);
  rearBench.position.set(0, 0.86, -0.82);
  rearBench.castShadow = false;
  rearBench.receiveShadow = false;
  bodyGroup.add(rearBench);

  const interior = buildMinimalInterior(bodyGroup, {
    category: 'auto',
    wid: 1.36,
    cabBaseY: 0.85,
    cabH: 0.68,
    cabZ: -0.05,
    cabLen: 2.05,
    driverX: 0,
    seatZ: 0.22,
    dashZ: 0.84,
    dashY: 0.96,
    steerWheel: null
  });

  // Yellow Commercial IND Plates
  const rp = makePlate(plateCode, true, 0.46, 0.13);
  rp.position.set(0, 0.56, -1.24);
  rp.rotation.y = Math.PI;
  bodyGroup.add(rp);

  let npcDriver = null;
  if (withNpcDriver) {
    npcDriver = createHumanNPC({ seed: Math.random() * 500, role: 'driver', forcedTopColor: 0xd6d3d1 }); // khaki uniform!
    npcDriver.group.position.set(0, 0.18, 0.25);
    bodyGroup.add(npcDriver.group);
  }

  return {
    group: g,
    bodyGroup,
    wheels,
    wheelRadius: 0.28,
    frontWheelPivots,
    steeringAssembly,
    interior,
    lights,
    npcDriver,
    seatPos: new THREE.Vector3(0, 0.18, 0.25),
    halfLength: 1.35,
    halfWidth: 0.78,
    headLightPos: new THREE.Vector3(0, 0.9, 1.4),
    tailLightPos: new THREE.Vector3(0, 0.72, -1.55)
  };
}

/**
 * 3. INDIAN HIGHWAY TRUCK (Tata 1613 / Ashok Leyland Decorated "HORN OK PLEASE" Truck!)
 */
function buildIndianTruck(colorHex, plateCode, withNpcDriver) {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Sprung cab + cargo body: heavy leaf-spring brake dive while 6 tires stay on road!
  g.add(bodyGroup);
  const wheels = [];
  const frontWheelPivots = [];
  const lights = createVehicleLightRig('truck');
  const cabPaint = paintMat(colorHex, 0.32, 0.25);
  const redPaint = paintMat(0xdc2626, 0.35, 0.2);
  const yellowPaint = paintMat(0xfacc15, 0.35, 0.2);

  // Heavy steel chassis frame rails
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 7.6), darkMetalMat);
  frame.position.set(0, 0.88, -0.1);
  bodyGroup.add(frame);

  // --- DECORATED INDIAN TRUCK CABIN ---
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.35, 2.25), cabPaint);
  cabBase.position.set(0, 1.68, 2.45);
  cabBase.castShadow = true;
  bodyGroup.add(cabBase);

  // Upper cabin & arched sun-visor (classic Tata crown)
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.25, 2.15), yellowPaint);
  cabRoof.position.set(0, 3.25, 2.42);
  cabRoof.castShadow = true;
  bodyGroup.add(cabRoof);

  // Decorative crown carrier rack on cab roof
  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.9), redPaint);
  crown.position.set(0, 3.55, 2.85);
  bodyGroup.add(crown);

  // Rotatable Heavy Indian Truck Steering Wheel inside RHD cab (-X, aligned with seated driver hands!)
  const steerCol = new THREE.Group();
  steerCol.position.set(-0.52, 2.58, 2.74);
  steerCol.rotation.x = 0.52;
  bodyGroup.add(steerCol);
  const steerWheel = new THREE.Group();
  steerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 16), darkMetalMat));
  steerWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.025), chromeMat));
  const tSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.025), chromeMat);
  tSpoke.position.y = -0.11;
  steerWheel.add(tSpoke);
  steerCol.add(steerWheel);

  // Cab corner pillars & split windshield
  [-1.12, 1.12].forEach((px) => {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.16), cabPaint);
    p1.position.set(px, 2.75, 3.45);
    bodyGroup.add(p1);
    const p2 = p1.clone();
    p2.position.z = 1.48;
    bodyGroup.add(p2);

    // Big Truck Side Wing Mirrors
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), chromeMat);
    arm.position.set(px > 0 ? 1.35 : -1.35, 2.75, 3.32);
    bodyGroup.add(arm);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.22), chromeMat);
    mir.position.set(px > 0 ? 1.54 : -1.54, 2.65, 3.32);
    bodyGroup.add(mir);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.85, 0.06), glassMat);
  windshield.position.set(0, 2.75, 3.52);
  bodyGroup.add(windshield);

  // Front Hood Nose + Painted Grille + Marigold Garland (Genda Phool!)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.05, 0.85), cabPaint);
  nose.position.set(0, 1.62, 3.85);
  nose.castShadow = true;
  bodyGroup.add(nose);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 0.08), chromeMat);
  grille.position.set(0, 1.65, 4.28);
  bodyGroup.add(grille);

  // Authentic Marigold Garland draped on Truck front!
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const fx = -0.78 + t * 1.56;
    const fy = 1.98 - Math.sin(t * Math.PI) * 0.42;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), i % 2 === 0 ? marigoldMat : yellowPaint);
    fl.position.set(fx, fy, 4.35);
    bodyGroup.add(fl);
  }

  // Heavy painted front bumper with red-white stripes
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.34, 0.28), redPaint);
  bumper.position.set(0, 0.96, 4.32);
  bodyGroup.add(bumper);

  // Twin wide-set Truck round headlights + crisp coronas + wide controlled road pool!
  [-0.86, 0.86].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), lights.headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 1.48, 4.29);
    bodyGroup.add(hl);

    addHeadlightCorona(bodyGroup, lights, hx, 1.48, 4.38);
  });
  addHeadlightRoadPool(g, lights, 4.32);

  // Front Left/Right Truck Turn Indicators & Hazard Blinkers!
  addIndicatorPair(bodyGroup, lights, { x: 0.92, y: 1.22, z: 4.3, w: 0.24, h: 0.14, d: 0.09, glowScale: 1.1 });

  // --- WOODEN PAINTED CARGO BODY WITH "HORN OK PLEASE" REAR FOLK ART ---
  const sideMat = new THREE.MeshStandardMaterial({ map: getTruckSideTexture('#d97706'), roughness: 0.72 });
  const rearMat = new THREE.MeshStandardMaterial({ map: getTruckRearTexture(), roughness: 0.65 });
  const tarpCoverMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.85 });

  const cargoMats = [sideMat, sideMat, tarpCoverMat, darkMetalMat, cabPaint, rearMat];
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.35, 5.2), cargoMats);
  cargo.position.set(0, 2.28, -1.45);
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  bodyGroup.add(cargo);

  const cargoDome = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.24, 5.1, 12, 1, false, 0, Math.PI),
    tarpCoverMat
  );
  cargoDome.rotation.z = Math.PI / 2;
  cargoDome.rotation.y = Math.PI / 2;
  cargoDome.scale.set(1, 0.45, 1);
  cargoDome.position.set(0, 3.44, -1.45);
  bodyGroup.add(cargoDome);

  // Rear Red Taillights, Soft Brake Glow Halos & Commercial Yellow IND Plates
  [-0.95, 0.95].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.11), lights.tailMat);
    tl.position.set(tx, 0.92, -4.08);
    bodyGroup.add(tl);

    addBrakeGlow(bodyGroup, lights, tx, 0.92, -4.20, 0.72, 0.48);
  });

  // Rear Left/Right Truck Turn Indicators & Hazard Blinkers!
  addIndicatorPair(bodyGroup, lights, { x: 1.12, y: 1.16, z: -4.09, w: 0.24, h: 0.15, d: 0.1, glowScale: 1.1 });

  const fPlate = makePlate(plateCode, true, 0.66, 0.16);
  fPlate.position.set(0, 0.96, 4.48);
  bodyGroup.add(fPlate);
  const rPlate = makePlate(plateCode, true, 0.66, 0.16);
  rPlate.position.set(0, 0.86, -4.08);
  rPlate.rotation.y = Math.PI;
  bodyGroup.add(rPlate);

  // Merged procedural truck exterior details (slatted grille, wipers, wheel arches, fuel/air tanks, mudflaps!)
  buildTruckExteriorDetails(bodyGroup);

  // Minimal-GPU Truck Cab Interior with Separate LOD (baked gauges, needles, gear lever, mirror!)
  const interior = buildMinimalInterior(bodyGroup, {
    category: 'truck',
    wid: 2.38,
    cabBaseY: 2.34,
    cabH: 0.90,
    cabZ: 2.45,
    cabLen: 2.15,
    driverX: -0.52,
    seatZ: 2.30,
    dashZ: 3.16,
    dashY: 2.46,
    steerWheel
  });

  // 6 Heavy Grounded Truck Wheels (Front 2 steerable pivots + 4 rear wheels!)
  const wheelSpec = [
    [-1.22, 0.56, 2.85, true],
    [1.22, 0.56, 2.85, true],
    [-1.24, 0.56, -1.35, false],
    [1.24, 0.56, -1.35, false],
    [-1.24, 0.56, -2.75, false],
    [1.24, 0.56, -2.75, false]
  ];
  wheelSpec.forEach(([wx, wy, wz, isFront]) => {
    const w = makeWheel(0.56, 0.34, 0xfacc15, false, isFront, wx > 0 ? -1 : 1);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      pivot.add(w);
      g.add(pivot);
      frontWheelPivots.push(pivot);
    } else {
      w.position.set(wx, wy, wz);
      g.add(w);
    }
    wheels.push(w);
  });

  // Visible NPC Truck Driver inside elevated cab (fully inside cab headroom!)
  let npcDriver = null;
  if (withNpcDriver) {
    npcDriver = createHumanNPC({ seed: Math.random() * 500, role: 'driver' });
    npcDriver.group.position.set(-0.52, 1.56, 2.30);
    bodyGroup.add(npcDriver.group);
  }

  return {
    group: g,
    bodyGroup,
    wheels,
    wheelRadius: 0.56,
    frontWheelPivots,
    steerWheel,
    interior,
    lights,
    npcDriver,
    seatPos: new THREE.Vector3(-0.52, 1.56, 2.30),
    halfLength: 4.35,
    halfWidth: 1.35,
    headLightPos: new THREE.Vector3(0, 1.55, 4.45),
    tailLightPos: new THREE.Vector3(0, 0.96, -4.4)
  };
}

let cachedBusLedTex = null;
function getBusDestinationLedTexture() {
  if (cachedBusLedTex) return cachedBusLedTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 506, 90);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BHAARAT CITY EXPRESS', 256, 44);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('CORPORATE  •  MANDI  •  AIRPORT', 256, 78);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBusLedTex = tex;
  return tex;
}

/**
 * 3B. INDIAN CITY BUS (White & Blue Modern Indian Municipal / Highway AC Express Bus!)
 * Matches the real Indian city bus silhouette: panoramic split windshield, amber LED destination board,
 * tinted side window band, twin wipers, roof AC pod, kerbside pneumatic doors & commercial IND plates!
 */
function buildIndianBus(colorHex, plateCode, withNpcDriver) {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();
  g.add(bodyGroup);
  const wheels = [];
  const frontWheelPivots = [];
  const lights = createVehicleLightRig('truck');

  const bodyPaint = paintMat(colorHex || 0xf3f6fa, 0.22, 0.24);
  const stripePaint = paintMat(0x1d4ed8, 0.28, 0.30);
  const accentPaint = paintMat(0xf97316, 0.30, 0.25);
  const roofPaint = paintMat(0xe2e8f0, 0.36, 0.18);

  const len = 9.2;
  const wid = 2.48;

  // Lower solid chassis skirt + Main Passenger Coach Body
  const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(wid, 1.12, len), bodyPaint);
  lowerSkirt.position.set(0, 1.14, 0);
  lowerSkirt.castShadow = true;
  lowerSkirt.receiveShadow = true;
  bodyGroup.add(lowerSkirt);

  // Iconic Blue & Saffron Express Livery Stripes along both flanks
  const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.03, 0.26, len - 0.12), stripePaint);
  blueStripe.position.set(0, 1.48, 0);
  bodyGroup.add(blueStripe);
  const saffronStripe = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.035, 0.09, len - 0.16), accentPaint);
  saffronStripe.position.set(0, 1.66, 0);
  bodyGroup.add(saffronStripe);

  // Upper window band frame (dark glossy window mullions) + continuous panoramic tinted passenger glass!
  const winCore = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.06, 1.16, len - 0.14), glassMat);
  winCore.position.set(0, 2.28, 0);
  bodyGroup.add(winCore);

  // Dark interior floor & cabin backing so glass looks deep and realistic from outside
  const cabinInner = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.32, 1.04, len - 0.85), VEH_MATS.interiorDark);
  cabinInner.position.set(0, 2.24, -0.22);
  bodyGroup.add(cabinInner);

  // Crisp vertical black window pillars along BOTH sides (authentic Indian city bus window bays!)
  for (let pz = -4.2; pz <= 4.2; pz += 1.4) {
    [-wid * 0.5 + 0.01, wid * 0.5 - 0.01].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.20, 0.12), darkMetalMat);
      pil.position.set(px, 2.28, pz);
      bodyGroup.add(pil);
    });
  }

  // Kerbside (+X) Front & Rear Pneumatic Passenger Boarding Doors
  [3.15, -1.85].forEach((dz) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.08, 0.96), darkMetalMat);
    door.position.set(wid * 0.5 + 0.01, 1.68, dz);
    bodyGroup.add(door);
    const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.02, 0.80), glassMat);
    dGlass.position.set(wid * 0.5 + 0.015, 2.20, dz);
    bodyGroup.add(dGlass);
  });

  // Rounded Roof Crown + White Roof-Mounted AC Condenser Pod!
  const roof = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.06, 0.28, len - 0.08), roofPaint);
  roof.position.set(0, 2.98, 0);
  roof.castShadow = true;
  bodyGroup.add(roof);

  const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 3.2), roofPaint);
  acPod.position.set(0, 3.28, 0.2);
  acPod.castShadow = true;
  bodyGroup.add(acPod);

  // Glowing Amber LED Destination Board above Panoramic Windshield!
  const ledMat = new THREE.MeshStandardMaterial({
    map: getBusDestinationLedTexture(),
    emissive: 0xfbbf24,
    emissiveMap: getBusDestinationLedTexture(),
    emissiveIntensity: 0.95,
    roughness: 0.3
  });
  const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.30, 0.08), ledMat);
  ledBoard.position.set(0, 2.74, len * 0.5 - 0.01);
  bodyGroup.add(ledBoard);

  // Front Sculpted Bus Bumper, Chrome/Dark Slatted Grille, Twin Wipers & Tall Bus Wing Mirrors
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.36, 0.20), darkMetalMat);
  fBumper.position.set(0, 0.74, len * 0.5 + 0.06);
  bodyGroup.add(fBumper);
  const rBumper = fBumper.clone();
  rBumper.position.z = -len * 0.5 - 0.06;
  bodyGroup.add(rBumper);

  const fGrille = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 0.08), darkMetalMat);
  fGrille.position.set(0, 1.18, len * 0.5 + 0.02);
  bodyGroup.add(fGrille);

  // Twin long bus windshield wipers + corner bus wing mirrors
  [-0.55, 0.55].forEach((wx) => {
    const wip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.68, 0.03), darkMetalMat);
    wip.position.set(wx, 1.96, len * 0.5 + 0.04);
    wip.rotation.z = 0.22;
    bodyGroup.add(wip);
  });
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.26), darkMetalMat);
    arm.position.set(s * (wid * 0.5 + 0.14), 2.52, len * 0.5 + 0.08);
    bodyGroup.add(arm);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.18), darkMetalMat);
    mir.position.set(s * (wid * 0.5 + 0.26), 2.30, len * 0.5 + 0.18);
    bodyGroup.add(mir);
  });

  // Rotatable Bus Steering Wheel inside RHD Front Cockpit (-X)!
  const steerCol = new THREE.Group();
  steerCol.position.set(-0.66, 1.88, len * 0.5 - 0.55);
  steerCol.rotation.x = 0.62;
  bodyGroup.add(steerCol);
  const steerWheel = new THREE.Group();
  steerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 6, 16), darkMetalMat));
  steerWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.032, 0.025), darkMetalMat));
  steerCol.add(steerWheel);

  // Dual Front Projector Headlights + Coronas + Controlled Road Light Pool
  [-0.90, 0.90].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.09), lights.headMat);
    hl.position.set(hx, 1.06, len * 0.5 + 0.02);
    bodyGroup.add(hl);
    addHeadlightCorona(bodyGroup, lights, hx, 1.06, len * 0.5 + 0.12);

    // Tall vertical rear red bus taillights + soft brake glow halos!
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.09), lights.tailMat);
    tl.position.set(hx * 1.12, 1.24, -len * 0.5 - 0.02);
    bodyGroup.add(tl);
    addBrakeGlow(bodyGroup, lights, hx * 1.12, 1.24, -len * 0.5 - 0.14, 0.68, 0.55);
  });
  addHeadlightRoadPool(g, lights, len * 0.5 + 0.08);
  addIndicatorPair(bodyGroup, lights, { x: 1.12, y: 1.06, z: len * 0.5 + 0.04, w: 0.18, h: 0.16, d: 0.08, glowScale: 1.05 });
  addIndicatorPair(bodyGroup, lights, { x: 1.02, y: 1.56, z: -len * 0.5 - 0.04, w: 0.22, h: 0.16, d: 0.08, glowScale: 1.05 });

  // Commercial Yellow IND Plates (Front & Rear)
  const fPlate = makePlate(plateCode, true, 0.62, 0.15);
  fPlate.position.set(0, 0.74, len * 0.5 + 0.18);
  bodyGroup.add(fPlate);
  const rPlate = makePlate(plateCode, true, 0.62, 0.15);
  rPlate.position.set(0, 0.78, -len * 0.5 - 0.18);
  rPlate.rotation.y = Math.PI;
  bodyGroup.add(rPlate);

  // 4 Heavy Bus Wheels (Front 2 steerable pivots + 2 heavy wide rear wheels!)
  const wheelR = 0.52;
  [
    [-wid * 0.5 - 0.02, wheelR, 2.75, true],
    [wid * 0.5 + 0.02, wheelR, 2.75, true],
    [-wid * 0.5 - 0.02, wheelR, -2.55, false],
    [wid * 0.5 + 0.02, wheelR, -2.55, false]
  ].forEach(([wx, wy, wz, isFront]) => {
    const w = makeWheel(wheelR, isFront ? 0.30 : 0.38, 0x94a3b8, false, isFront, wx > 0 ? -1 : 1);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      pivot.add(w);
      g.add(pivot);
      frontWheelPivots.push(pivot);
    } else {
      w.position.set(wx, wy, wz);
      g.add(w);
    }
    wheels.push(w);
  });

  // Visible Bus Driver inside front panoramic cockpit
  let npcDriver = null;
  if (withNpcDriver) {
    npcDriver = createHumanNPC({ seed: Math.random() * 500, role: 'driver', forcedTopColor: 0x94a3b8 });
    npcDriver.group.position.set(-0.66, 1.02, len * 0.5 - 0.98);
    bodyGroup.add(npcDriver.group);
  }

  return {
    group: g,
    bodyGroup,
    wheels,
    wheelRadius: wheelR,
    frontWheelPivots,
    steerWheel,
    interior: null,
    lodSpec: { len, wid },
    lights,
    npcDriver,
    seatPos: new THREE.Vector3(-0.66, 1.02, len * 0.5 - 0.98),
    halfLength: len * 0.51,
    halfWidth: wid * 0.54,
    headLightPos: new THREE.Vector3(0, 1.15, len * 0.5 + 0.15),
    tailLightPos: new THREE.Vector3(0, 1.24, -len * 0.5 - 0.35)
  };
}

/**
 * 4. INDIAN MOTORCYCLE (Royal Enfield Classic 350 / Hero Splendor Plus / Honda CB Shine 125 / Bajaj Pulsar)
 * Uses an articulated inner `bodyGroup` so WHEELIE (rear wheel pivot) & STOPPIE (front wheel pivot)
 * keep the planted rubber tire right on the asphalt!
 */
function buildIndianBike(colorHex, plateCode, withNpcDriver, variant = 'enfield') {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();
  g.add(bodyGroup);
  const wheels = [];
  const lights = createVehicleLightRig('bike');
  const isSplendor = variant === 'splendor';
  const isShine = variant === 'shine';
  const isCommuter = isSplendor || isShine;
  const tankPaint = paintMat(colorHex, isShine ? 0.16 : 0.19, isShine ? 0.48 : 0.42);
  const wheelStyle = isCommuter ? 'alloy5' : 'wire';
  const alloyHubColor = isSplendor ? 0x1e293b : (isShine ? 0x262a33 : null);
  const rearTireW = isSplendor ? 0.115 : (isShine ? 0.125 : 0.14);
  const frontTireW = isSplendor ? 0.102 : (isShine ? 0.112 : 0.12);

  // Rear Wheel inside ground-locked rearWheelPivot (never sinks during brake suspension dive!)
  const rearWheelPivot = new THREE.Group();
  rearWheelPivot.position.set(0, 0.35, -0.72);
  bodyGroup.add(rearWheelPivot);

  const rWheel = makeWheel(0.35, rearTireW, alloyHubColor, true, !isSplendor, -1, wheelStyle);
  rearWheelPivot.add(rWheel);

  // Dark fuel filler mouth recessed on top of sculpted Lathe fuel tank
  const fuelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.022, 14), chromeMat);
  fuelRim.position.set(0, 1.052, 0.21);
  bodyGroup.add(fuelRim);
  const fuelMouthHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.025, 12),
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 })
  );
  fuelMouthHole.position.set(0, 1.053, 0.21);
  bodyGroup.add(fuelMouthHole);

  // Hinged Chrome Petrol Cap pivoted at front edge (rotX: 0 = closed flush, -1.72 = flipped open upward!)
  const fuelCapPivot = new THREE.Group();
  fuelCapPivot.position.set(0, 1.064, 0.262);
  const fuelCapLid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.050, 0.018, 14), chromeMat);
  fuelCapLid.position.set(0, 0.008, -0.052);
  fuelCapPivot.add(fuelCapLid);
  const fuelCapLatch = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.024), darkMetalMat);
  fuelCapLatch.position.set(0, 0.017, -0.052);
  fuelCapPivot.add(fuelCapLatch);
  bodyGroup.add(fuelCapPivot);

  // Left side (+X) Under-Tank Fuel Reserve / Choke Valve & Rotating Nozzle (turns UPWARD on Shift+C!)
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a346, roughness: 0.35, metalness: 0.78 });
  const chokeTipMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.2 });
  const chokeValveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8), brassMat);
  chokeValveBody.rotation.z = Math.PI / 2;
  chokeValveBody.position.set(0.155, 0.76, 0.16);
  bodyGroup.add(chokeValveBody);

  const chokeNozzle = new THREE.Group();
  chokeNozzle.position.set(0.19, 0.76, 0.16);
  const nozzleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 8), chromeMat);
  nozzleHub.rotation.z = Math.PI / 2;
  chokeNozzle.add(nozzleHub);
  // Nozzle tab points DOWNWARD (-Y) at rest (rotX = 0), and turns smoothly UPWARD (+Y) when Choke/Reserve is ON!
  const nozzleLever = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.062, 0.018), chromeMat);
  nozzleLever.position.set(0.008, -0.028, 0);
  chokeNozzle.add(nozzleLever);
  const nozzleTip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), chokeTipMat);
  nozzleTip.position.set(0.008, -0.056, 0);
  chokeNozzle.add(nozzleTip);
  bodyGroup.add(chokeNozzle);

  const fenderMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
    side: THREE.DoubleSide
  });
  const rGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.405, 0.405, 0.16, 14, 1, true, Math.PI / 2 - 0.62, 1.62),
    fenderMat
  );
  rGuard.rotation.z = Math.PI / 2;
  rGuard.position.set(0, 0.35, -0.72);
  bodyGroup.add(rGuard);

  // --- ARTICULATED FRONT STEERING ASSEMBLY (Handlebar + Grips + Mirrors + Forks + Headlight + Front Wheel!) ---
  // Pivoted cleanly at steering stem (0, 0.96, 0.44) so turning Left/Right moves handlebar, headlight & front tire even when stopped!
  const steeringAssembly = new THREE.Group();
  steeringAssembly.position.set(0, 0.96, 0.44);
  bodyGroup.add(steeringAssembly);

  const gripMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  // Handlebars + Rubber Hand Grips + Twin Mirrors
  const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 8), chromeMat);
  hbar.rotation.z = Math.PI / 2;
  hbar.position.set(0, 0.12, 0);
  steeringAssembly.add(hbar);

  [-0.32, 0.32].forEach((gx) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.14, 8), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(gx, 0.12, 0);
    steeringAssembly.add(grip);

    // Classic round chrome mirrors for Enfield/Pulsar (Splendor & Shine build their own rectangular/angular mirrors!)
    if (!isCommuter) {
      const mirStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), chromeMat);
      mirStem.position.set(gx * 0.78, 0.19, 0.02);
      mirStem.rotation.z = gx > 0 ? -0.28 : 0.28;
      steeringAssembly.add(mirStem);

      const mirHead = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 10), chromeMat);
      mirHead.rotation.x = Math.PI / 2;
      mirHead.position.set(gx * 0.88, 0.26, 0.02);
      steeringAssembly.add(mirHead);
    }
  });

  // Left Handlebar (+X) Chrome Clutch Lever & Right Handlebar (-X) Front Brake Lever!
  function buildHandleLever(sideSign) {
    const pivot = new THREE.Group();
    pivot.position.set(sideSign * 0.22, 0.12, 0.026);
    const perch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.038), darkMetalMat);
    pivot.add(perch);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.014, 0.012), chromeMat);
    blade.position.set(sideSign * 0.072, 0, 0.042);
    blade.rotation.y = sideSign > 0 ? -0.24 : 0.24;
    pivot.add(blade);
    const ballEnd = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), chromeMat);
    ballEnd.position.set(sideSign * 0.145, 0, 0.058);
    pivot.add(ballEnd);
    steeringAssembly.add(pivot);
    return pivot;
  }
  const clutchLever = buildHandleLever(1);      // Left hand (+X): pulls backward (+rotY) when holding Clutch!
  const frontBrakeLever = buildHandleLever(-1); // Right hand (-X): pulls backward (-rotY) when pressing Front Brake!

  // Upper Telescopic Chrome Front Fork Tubes (slide into lower sliders during brake suspension dive!)
  [-0.1, 0.1].forEach((fx) => {
    const upperFork = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.022, 0.56, 8), chromeMat);
    upperFork.position.set(fx, -0.14, 0.09);
    upperFork.rotation.x = -0.38;
    steeringAssembly.add(upperFork);
  });

  // Lower Telescopic Fork Sliders + Front Mudguard + Front Wheel (telescopes smoothly during front brake compression!)
  const frontForkLower = new THREE.Group();
  steeringAssembly.add(frontForkLower);

  [-0.1, 0.1].forEach((fx) => {
    const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.42, 8), darkMetalMat);
    lowerFork.position.set(fx, -0.44, 0.22);
    lowerFork.rotation.x = -0.38;
    frontForkLower.add(lowerFork);
  });

  // Front Wheel (index 0 in wheels array for wheelie/stoppie spin compatibility!)
  const fWheel = makeWheel(0.35, frontTireW, alloyHubColor, true, true, 1, wheelStyle);
  fWheel.position.set(0, -0.61, 0.30);
  frontForkLower.add(fWheel);
  wheels.push(fWheel);
  wheels.push(rWheel);

  // Variant-Specific Exact Procedural Motorcycle Rebuild!
  if (isSplendor) {
    buildSplendorKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint, colorHex, lights);
  } else if (isShine) {
    buildHondaShineKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint, colorHex, lights);
  } else {
    // Classic Royal Enfield / Pulsar kit
    buildBikeDetailedKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint);
  }

  // Curved Front Mudguard (centered on UPPER side +Y of front wheel!)
  const fGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.392, 0.392, isCommuter ? 0.125 : 0.145, 14, 1, true, Math.PI / 2 - 0.78, 1.56),
    fenderMat
  );
  fGuard.rotation.z = Math.PI / 2;
  fGuard.position.set(0, -0.61, 0.30);
  frontForkLower.add(fGuard);

  // Classic Round Chrome Headlight ONLY for Enfield/Pulsar (Splendor & Shine build exact cowl/visor headlights!)
  if (!isCommuter) {
    const hlRim = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.16, 12), chromeMat);
    hlRim.rotation.x = Math.PI / 2;
    hlRim.position.set(0, 0, 0.18);
    steeringAssembly.add(hlRim);
    const hlLens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 12), lights.headMat);
    hlLens.rotation.x = Math.PI / 2;
    hlLens.position.set(0, 0, 0.26);
    steeringAssembly.add(hlLens);
  } else {
    // Authentic Indian Front IND Number Plate mounted cleanly below the headlight visor!
    const fPlate = makePlate(plateCode, false, 0.22, 0.068);
    fPlate.position.set(0, -0.155, 0.215);
    fPlate.rotation.x = -0.18;
    steeringAssembly.add(fPlate);
  }

  addHeadlightCorona(steeringAssembly, lights, 0, 0, isCommuter ? 0.30 : 0.32);
  addIndicatorPair(steeringAssembly, lights, {
    x: isShine ? 0.23 : 0.22,
    y: isCommuter ? -0.04 : -0.02,
    z: isCommuter ? 0.17 : 0.18,
    w: isCommuter ? 0.075 : 0.08,
    h: isCommuter ? 0.055 : 0.08,
    d: 0.08,
    glowScale: 0.58
  });

  // Ground road light pool stays flat on g!
  addHeadlightRoadPool(g, lights, 0.78);

  // Rear Red Brake/Taillight + Soft Red Glow Halo + Rear Indicators (sculpted per bike model!)
  const tlW = isSplendor ? 0.19 : (isShine ? 0.17 : 0.16);
  const tlH = isSplendor ? 0.10 : (isShine ? 0.12 : 0.12);
  const tlY = isShine ? 0.79 : 0.765;
  const tl = new THREE.Mesh(new THREE.BoxGeometry(tlW, tlH, 0.085), lights.tailMat);
  tl.position.set(0, tlY, -0.96);
  bodyGroup.add(tl);

  addBrakeGlow(bodyGroup, lights, 0, tlY, -1.06, 0.44, 0.36);
  addIndicatorPair(bodyGroup, lights, { x: 0.22, y: tlY - 0.02, z: -0.94, w: 0.075, h: 0.058, d: 0.08, glowScale: 0.58 });

  const rPlate = makePlate(plateCode, false, 0.28, 0.11);
  rPlate.position.set(0, 0.6, -1.0);
  rPlate.rotation.y = Math.PI;
  bodyGroup.add(rPlate);

  // Left & Right Footrests (Footpegs), Left Gear Shifter Pedal (+X), & Right Chrome Kick-Start Lever (-X)!
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });

  // Left & Right rider footpegs (aligned directly under flat sneaker soles!) + Rear Pillion Footrests & Grab Rail
  [0.27, -0.27].forEach((px) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), rubberMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(px, 0.252, 0.05);
    bodyGroup.add(peg);

    // Pillion passenger rear footpeg on BOTH left (+X) & right (-X) sides!
    const pillionPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 8), rubberMat);
    pillionPeg.rotation.z = Math.PI / 2;
    pillionPeg.position.set(px, 0.38, -0.52);
    bodyGroup.add(pillionPeg);

    const pegStay = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), chromeMat);
    pegStay.position.set(px * 0.72, 0.46, -0.52);
    pegStay.rotation.z = px > 0 ? 0.45 : -0.45;
    bodyGroup.add(pegStay);
  });

  // Chrome rear pillion grab rail wrapping behind back seat (Enfield/Pulsar only; Splendor has chrome rack & Shine has sculpted grab rail!)
  if (!isCommuter) {
    const grabBar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 6, 12, Math.PI), chromeMat);
    grabBar.rotation.x = Math.PI / 2;
    grabBar.rotation.z = Math.PI;
    grabBar.position.set(0, 0.85, -0.74);
    bodyGroup.add(grabBar);
  }

  // Left side (+X): Indian Heel-Toe Gear Shift Lever (Front toe pad = DOWN for N->1 & downshifts; Back heel pad = UP shifts!)
  // Pivot at (0.24, 0.278, 0.06); front toePad at (+0.295, 0.294, +0.215), back heelPad at (+0.295, 0.294, -0.095), radius 0.018!
  const gearPedal = new THREE.Group();
  gearPedal.position.set(0.24, 0.278, 0.06);
  const pedalBar = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.32), chromeMat);
  pedalBar.position.set(0, 0.010, 0);
  gearPedal.add(pedalBar);
  const toePad = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 10), rubberMat);
  toePad.rotation.z = Math.PI / 2;
  toePad.position.set(0.055, 0.016, 0.155);
  gearPedal.add(toePad);
  const heelPad = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 10), rubberMat);
  heelPad.rotation.z = Math.PI / 2;
  heelPad.position.set(0.055, 0.016, -0.155);
  gearPedal.add(heelPad);
  bodyGroup.add(gearPedal);

  // Right side (-X): Chrome Rear Brake Foot Pedal (hard-touched by right foot toe via 2-bone IK!)
  // Pivot at (-0.23, 0.278, 0.04); rubber brake pad top at local (-0.045, +0.022, +0.185)!
  const rearBrakePedal = new THREE.Group();
  rearBrakePedal.position.set(-0.23, 0.278, 0.04);
  const rbBar = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.20), chromeMat);
  rbBar.position.set(0, 0.008, 0.09);
  rearBrakePedal.add(rbBar);
  const rbPad = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.052), rubberMat);
  rbPad.position.set(-0.045, 0.014, 0.185);
  rearBrakePedal.add(rbPad);
  bodyGroup.add(rearBrakePedal);

  // Right side (-X): Realistic 2-Joint Folding Chrome Kick-Start Lever!
  // Default state is CLOSED (black rubber pedal folded flush forward against the bike casing!).
  // Holding K unfolds kickPadPivot outward to the right side (-X), then kicks kickLever all the way back & down!
  const kickLever = new THREE.Group();
  kickLever.position.set(-0.22, 0.40, -0.18);
  const kickHub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.045, 10), chromeMat);
  kickHub.rotation.z = Math.PI / 2;
  kickLever.add(kickHub);
  // Swept chrome crank arm rising from engine spline hub up to the folding knuckle at (-0.045, 0.26, -0.04)
  const kickArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.275, 10), chromeMat);
  kickArm.position.set(-0.024, 0.132, -0.02);
  kickArm.rotation.z = 0.16;
  kickArm.rotation.x = -0.14;
  kickLever.add(kickArm);

  // Folding Pedal Hinge Pivot (rotation.y = 0 -> CLOSED flush along +Z; rotation.y = -PI/2 -> UNFOLDED right along -X!)
  const kickPadPivot = new THREE.Group();
  kickPadPivot.position.set(-0.045, 0.26, -0.04);
  const kickKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.042, 8), chromeMat);
  kickPadPivot.add(kickKnuckle);
  const kickPadStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.04, 8), chromeMat);
  kickPadStem.rotation.x = Math.PI / 2;
  kickPadStem.position.set(0, 0, 0.022);
  kickPadPivot.add(kickPadStem);
  // Black rubber kick pad sleeve with molded grip ribs (centered at local z = +0.072)
  const kickPad = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.138, 12), rubberMat);
  kickPad.rotation.x = Math.PI / 2;
  kickPad.position.set(0, 0, 0.072);
  kickPadPivot.add(kickPad);
  for (let r = 0; r < 4; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0032, 6, 12), rubberMat);
    rib.position.set(0, 0, 0.032 + r * 0.026);
    kickPadPivot.add(rib);
  }
  kickLever.add(kickPadPivot);
  bodyGroup.add(kickLever);

  // Left side (+X): Realistic Retractable Side Stand (Kickstand) with foot pad & heel tab!
  const sideStand = new THREE.Group();
  sideStand.position.set(0.15, 0.31, -0.08);
  const standLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.38, 7), darkMetalMat);
  standLeg.position.set(0, -0.18, 0);
  sideStand.add(standLeg);
  const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.08), darkMetalMat);
  standFoot.position.set(0.01, -0.36, 0);
  sideStand.add(standFoot);
  const standProng = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 6), chromeMat);
  standProng.rotation.z = Math.PI / 2;
  standProng.position.set(0.05, -0.22, -0.01);
  sideStand.add(standProng);
  // Retracted when traffic is riding; deployed when parked!
  if (withNpcDriver) {
    sideStand.rotation.set(1.48, 0, 0);
  } else {
    sideStand.rotation.set(0.24, 0, 0.68);
    g.rotation.z = -0.255; // Parked bike tilts prominently onto its left side stand (~14.6°)!
  }
  bodyGroup.add(sideStand);

  // Visible NPC Rider seated leaning forward on the bike (wearing helmet!)
  let npcDriver = null;
  if (withNpcDriver) {
    npcDriver = createHumanNPC({
      seed: Math.random() * 500,
      role: 'driver',
      helmet: Math.random() < 0.75
    });
    npcDriver.group.position.set(0, 0.16, -0.18);
    npcDriver.group.rotation.x = 0.24;
    bodyGroup.add(npcDriver.group);
  }

  return {
    group: g,
    bodyGroup,
    wheels,
    wheelRadius: 0.35,
    rearWheelPivot,
    rearWheelBaseY: 0.35,
    steeringAssembly,
    frontForkLower,
    lights,
    kickLever,
    kickPadPivot,
    gearPedal,
    rearBrakePedal,
    clutchLever,
    frontBrakeLever,
    chokeNozzle,
    fuelCapPivot,
    fuelMouthLocalPos: new THREE.Vector3(0, 1.065, 0.21),
    sideStand,
    npcDriver,
    seatPos: new THREE.Vector3(0, 0.16, -0.18),
    pillionSeatPos: new THREE.Vector3(0, 0.17, -0.58),
    halfLength: 1.12,
    halfWidth: 0.48,
    headLightPos: new THREE.Vector3(0, 0.98, 0.78),
    tailLightPos: new THREE.Vector3(0, 0.76, -1.25)
  };
}

/**
 * Factory for any Indian vehicle with unified physics & AI metadata
 */
export function createIndianVehicle(spec) {
  const {
    category, // 'car', 'truck', 'bike', 'auto'
    variant = 'swift',
    name = 'Maruti Swift',
    color = 0xdc2626,
    x = 0,
    z = 0,
    rotY = 0,
    isTraffic = true,
    axis = 'z',
    dir = 1
  } = spec;

  const plate = PLATE_CODES[Math.floor(Math.random() * PLATE_CODES.length)];
  let built;
  if (category === 'truck') {
    built = variant === 'city_bus' ? buildIndianBus(color, plate, isTraffic) : buildIndianTruck(color, plate, isTraffic);
  } else if (category === 'bike') {
    built = buildIndianBike(color, plate, isTraffic, variant);
  } else if (category === 'auto') {
    built = buildAutoRickshaw(plate, isTraffic);
  } else {
    built = buildIndianCar(variant, color, plate, isTraffic);
  }

  built.group.position.set(x, 0, z);
  built.group.rotation.order = 'YXZ'; // Yaw first, then local pitch, then local roll — prevents slope cross-axis tilt!
  built.group.rotation.y = rotY;

  // Lightweight Far-Distance Exterior LOD Proxy (> 54m away — slashes distant traffic draw calls!)
  const lowDetailProxy = buildLowDetailProxy(category, color, built.lodSpec || {});
  built.group.add(lowDetailProxy);

  // Authentic per-vehicle Indian gearboxes (Gear 0 = Neutral, Gears 1..N = Drive)
  const gearTables = {
    truck: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 5.8, torque: 1.55 },  // 1st (Heavy Crawler)
      { maxSpeed: 10.5, torque: 1.25 }, // 2nd
      { maxSpeed: 15.5, torque: 0.98 }, // 3rd
      { maxSpeed: 20.5, torque: 0.80 }, // 4th
      { maxSpeed: 25.0, torque: 0.65 }  // 5th (Highway Overdrive)
    ],
    bike: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 10.5, torque: 1.48 }, // 1st (Wheelie Launch)
      { maxSpeed: 18.0, torque: 1.22 }, // 2nd
      { maxSpeed: 26.0, torque: 1.00 }, // 3rd
      { maxSpeed: 33.5, torque: 0.84 }, // 4th
      { maxSpeed: 40.5, torque: 0.70 }  // 5th (Top Speed)
    ],
    splendor: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 9.2, torque: 1.42 },  // 1st (Peppy 97.2cc City Launch)
      { maxSpeed: 15.8, torque: 1.18 }, // 2nd
      { maxSpeed: 22.8, torque: 0.96 }, // 3rd
      { maxSpeed: 28.5, torque: 0.78 }  // 4th (Authentic 4-Speed Hero Splendor+!)
    ],
    shine: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 9.8, torque: 1.45 },  // 1st (Smooth 125cc Honda eSP Launch)
      { maxSpeed: 16.8, torque: 1.20 }, // 2nd
      { maxSpeed: 23.8, torque: 1.00 }, // 3rd
      { maxSpeed: 29.8, torque: 0.84 }, // 4th
      { maxSpeed: 34.8, torque: 0.72 }  // 5th (Authentic 5-Speed Honda CB Shine 125!)
    ],
    auto: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 6.2, torque: 1.40 },  // 1st
      { maxSpeed: 11.2, torque: 1.15 }, // 2nd
      { maxSpeed: 16.2, torque: 0.92 }, // 3rd
      { maxSpeed: 20.8, torque: 0.75 }  // 4th (4-speed Bajaj RE!)
    ],
    ambassador_taxi: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 8.5, torque: 1.35 },  // 1st
      { maxSpeed: 15.5, torque: 1.12 }, // 2nd
      { maxSpeed: 23.0, torque: 0.90 }, // 3rd
      { maxSpeed: 30.5, torque: 0.74 }  // 4th (Classic 4-speed Ambassador!)
    ],
    mahindra_suv: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 8.8, torque: 1.48 },  // 1st (4x4 Low Grunt)
      { maxSpeed: 15.8, torque: 1.24 }, // 2nd
      { maxSpeed: 23.0, torque: 1.02 }, // 3rd
      { maxSpeed: 29.5, torque: 0.84 }, // 4th
      { maxSpeed: 35.5, torque: 0.68 }  // 5th
    ],
    swift: [
      { maxSpeed: 0, torque: 0 },       // N
      { maxSpeed: 9.2, torque: 1.38 },  // 1st
      { maxSpeed: 16.5, torque: 1.15 }, // 2nd
      { maxSpeed: 24.0, torque: 0.96 }, // 3rd
      { maxSpeed: 30.8, torque: 0.80 }, // 4th
      { maxSpeed: 36.8, torque: 0.66 }  // 5th
    ]
  };

  const gears = gearTables[variant] || gearTables[category] || gearTables.swift;
  const maxGear = gears.length - 1;

  const perf =
    category === 'truck'
      ? { maxSpeed: gears[maxGear].maxSpeed, accel: 9.5, turnRate: 1.45, brake: 22 }
      : category === 'bike'
      ? { maxSpeed: gears[maxGear].maxSpeed, accel: 20, turnRate: 2.55, brake: 32 }
      : category === 'auto'
      ? { maxSpeed: gears[maxGear].maxSpeed, accel: 12, turnRate: 2.35, brake: 24 }
      : { maxSpeed: gears[maxGear].maxSpeed, accel: 16.5, turnRate: 2.1, brake: 28 };

  const suspProfiles = {
    bike:  { stiffness: 68, damping: 9.2, maxDive: 0.165, maxComp: 0.11, squat: 0.045, maxSteer: 0.56 },
    auto:  { stiffness: 52, damping: 7.4, maxDive: 0.145, maxComp: 0.095, squat: 0.04, maxSteer: 0.54 },
    car:   { stiffness: 58, damping: 8.6, maxDive: 0.095, maxComp: 0.085, squat: 0.032, maxSteer: 0.48 },
    truck: { stiffness: 36, damping: 6.2, maxDive: 0.085, maxComp: 0.14, squat: 0.025, maxSteer: 0.44 }
  };
  const suspProfile = suspProfiles[category] || suspProfiles.car;

  const vehicle = {
    id: Math.random().toString(36).slice(2),
    category,
    variant,
    name,
    group: built.group,
    bodyGroup: built.bodyGroup,
    lowDetailProxy,
    wheels: built.wheels,
    wheelRadius: built.wheelRadius || 0.36,
    rearWheelPivot: built.rearWheelPivot || null,
    rearWheelBaseY: built.rearWheelBaseY || 0.35,
    frontWheelPivots: built.frontWheelPivots || [],
    steeringAssembly: built.steeringAssembly || null,
    steerWheel: built.steerWheel || null,
    interior: built.interior || null,
    driverDoorPivot: built.driverDoorPivot || null,
    carDoorSpec: built.carDoorSpec || null,
    frontForkLower: built.frontForkLower || null,
    lights: built.lights,
    kickLever: built.kickLever || null,
    kickPadPivot: built.kickPadPivot || null,
    kickUnfold: 0,      // 0 = closed/tucked flush against bike; 1 = rotated 90° outward to right side!
    kickShaftAngle: 0,  // 0 = resting upright; -2.05 rad = kicked all the way down & back!
    gearPedal: built.gearPedal || null,
    rearBrakePedal: built.rearBrakePedal || null,
    clutchLever: built.clutchLever || null,
    frontBrakeLever: built.frontBrakeLever || null,
    chokeNozzle: built.chokeNozzle || null,
    fuelCapPivot: built.fuelCapPivot || null,
    fuelMouthLocalPos: built.fuelMouthLocalPos || new THREE.Vector3(0, 1.05, 0.2),
    fuelLiters: category === 'bike' ? 4.5 : 18.0,
    maxFuelLiters: category === 'bike' ? 12.0 : 40.0,
    chokeOn: false,
    chokeWarmupTimer: 0,
    sideStand: built.sideStand || null,
    sideStandDeployed: category === 'bike' && !isTraffic,
    npcDriver: built.npcDriver,
    seatPos: built.seatPos,
    pillionSeatPos: built.pillionSeatPos || null,
    pillionPassenger: null,
    headLightPos: built.headLightPos,
    tailLightPos: built.tailLightPos,
    halfLength: built.halfLength,
    halfWidth: built.halfWidth,
    ...perf,
    suspProfile,
    steerAngle: 0,
    brakeHoldTime: 0,
    brakeForce: 0,
    suspPitch: 0,
    suspPitchVel: 0,
    suspComp: 0,
    suspCompVel: 0,
    prevSpeedForSusp: 0,
    gears,
    maxGear,
    gearPattern: category === 'bike' ? (variant === 'splendor' ? 'all_up' : '1_down_5_up') : 'h_pattern',
    gear: 0, // Every vehicle starts in Neutral (N)!
    engineOn: category !== 'bike', // Bikes start OFF so you Kick-Start with Shift + Hold K!
    parkedSeconds: category === 'bike' && !isTraffic ? 15 : 0, // Cold if parked > 10 seconds!
    kicksRequired: 1,
    kicksDone: 0,
    rpm: 0,
    stallJerkTimer: 0,
    smoothJerkTimer: 0,
    smoothJerkDur: 0.65,
    smoothJerkStrength: 0,
    speed: 0,
    targetTrafficSpeed: category === 'truck' ? 8.5 : category === 'auto' ? 7.5 : category === 'bike' ? 12.5 : 11.2,
    isTraffic,
    drivenByPlayer: false,
    headlightsOn: false,
    braking: false,
    tailMode: 'off', // 'off' | 'slow' | 'brake' | 'flash'
    bikeLightDim: 0.32, // Speed-based smooth AC alternator dimmer (0.32 idle dim -> 1.0 full cruising bright, never OFF!)
    envLightScale: 0.24, // Time-of-day beam scale (0.24 day, 0.72 sunset, 1.0 night)
    overlapDamp: 1.0,    // Dynamic attenuation (0.50..1.0) when multiple vehicles face/overlap on the same road!
    startBlinkTimer: 0,
    indicatorMode: 'none', // 'none' | 'left' | 'right' | 'hazard'
    leftIndLit: false,
    rightIndLit: false,
    blockedTimer: 0,
    pendingTurn: null,       // 'left' | 'right' | 'straight' | null
    pendingJunction: null,   // coordinate of upcoming junction
    postTurnSignalTimer: 0,
    // Wheelie / Stoppie stunt pitch state
    stuntPitch: 0,
    stuntPivotZ: 0,
    // Traffic grid state
    axis, // 'x' or 'z'
    dir,  // +1 or -1
    roadCoord: axis === 'z' ? Math.round(x / 120) * 120 : Math.round(z / 120) * 120,
    turnCooldown: 0,
    syncHeadlightVisuals() {
      const on = this.headlightsOn;
      const p = this.lights.profile;
      const dim = this.category === 'bike' ? this.bikeLightDim : 1.0;
      const env = this.envLightScale;
      const damp = this.overlapDamp;
      // Player vehicle already has real physical SpotLight, so keep its road decal subtle to avoid double-brightening!
      const playerScale = this.drivenByPlayer ? 0.58 : 1.0;

      this.lights.headMat.color.setHex(on ? 0xfffdf5 : 0xdbeafe);
      this.lights.headMat.emissiveIntensity = on ? (p.headEmissive * dim * (0.45 + 0.55 * env)) : 0;

      const poolOp = on ? (p.basePoolOpacity * dim * env * damp * playerScale) : 0;
      const showPool = on && poolOp > 0.015;
      this.lights.headPoolMat.opacity = poolOp;
      for (let i = 0; i < this.lights.headBeams.length; i++) {
        this.lights.headBeams[i].visible = showPool;
      }

      const coronaOp = on ? (p.coronaOpacity * dim * (0.28 + 0.72 * env) * (0.72 + 0.28 * damp)) : 0;
      const showCorona = on && coronaOp > 0.03;
      this.lights.headCoronaMat.opacity = coronaOp;
      for (let i = 0; i < this.lights.headCoronas.length; i++) {
        this.lights.headCoronas[i].visible = showCorona;
      }
    },
    setHeadlights(on) {
      if (this.headlightsOn === on) return;
      this.headlightsOn = on;
      this.syncHeadlightVisuals();
    },
    // Smoothly dims/brightens BOTH front headlight & slow-beam tail light strictly with bike speed (never OFF, unaffected by gears!)
    applyBikeLightDim(dimLevel) {
      this.bikeLightDim = dimLevel;
      if (this.headlightsOn) {
        this.syncHeadlightVisuals();
      }
      if (this.tailMode === 'slow') {
        // Smooth dim running tail light (never turns off while engine is running!)
        this.lights.tailMat.emissiveIntensity = 1.45 * dimLevel;
        this.lights.brakeGlowMat.opacity = 0.36 * dimLevel;
      }
    },
    setTailLightMode(mode) {
      if (this.tailMode === mode) return;
      this.tailMode = mode;
      this.braking = mode === 'brake';
      const dim = this.category === 'bike' ? this.bikeLightDim : 1.0;
      if (mode === 'off') {
        this.lights.tailMat.color.setHex(0x5c0a0a);
        this.lights.tailMat.emissiveIntensity = 0;
        this.lights.brakeGlowMat.opacity = 0;
        for (let i = 0; i < this.lights.brakeGlows.length; i++) {
          this.lights.brakeGlows[i].visible = false;
        }
      } else if (mode === 'slow') {
        // Controlled subtle red running tail light (scales smoothly with bike speed, never bleeds white forward!)
        this.lights.tailMat.color.setHex(0xc81e1e);
        this.lights.tailMat.emissiveIntensity = 1.45 * dim;
        this.lights.brakeGlowMat.opacity = 0.36 * dim;
        for (let i = 0; i < this.lights.brakeGlows.length; i++) {
          this.lights.brakeGlows[i].visible = true;
        }
      } else if (mode === 'flash') {
        // Fast vivid double-blink confirmation when kick successfully starts the bike!
        this.lights.tailMat.color.setHex(0xff3b3b);
        this.lights.tailMat.emissiveIntensity = 4.2;
        this.lights.brakeGlowMat.opacity = 0.82;
        for (let i = 0; i < this.lights.brakeGlows.length; i++) {
          this.lights.brakeGlows[i].visible = true;
        }
      } else {
        // Clear red brake light with soft controlled halo
        this.lights.tailMat.color.setHex(0xff2424);
        this.lights.tailMat.emissiveIntensity = 3.1;
        this.lights.brakeGlowMat.opacity = 0.68;
        for (let i = 0; i < this.lights.brakeGlows.length; i++) {
          this.lights.brakeGlows[i].visible = true;
        }
      }
    },
    setBraking(on, runningTailOn = false) {
      this.setTailLightMode(on ? 'brake' : (runningTailOn ? 'slow' : 'off'));
    },
    setIndicatorMode(mode) {
      this.indicatorMode = mode;
      if (mode === 'none') {
        this.applyIndicatorVisuals(false, false);
      }
    },
    applyIndicatorVisuals(leftOn, rightOn) {
      if (this.leftIndLit !== leftOn) {
        this.leftIndLit = leftOn;
        this.lights.leftIndMat.color.setHex(leftOn ? 0xffc107 : 0x6b3e06);
        this.lights.leftIndMat.emissiveIntensity = leftOn ? 3.6 : 0;
        for (let i = 0; i < this.lights.leftIndGlows.length; i++) {
          this.lights.leftIndGlows[i].visible = leftOn;
        }
      }
      if (this.rightIndLit !== rightOn) {
        this.rightIndLit = rightOn;
        this.lights.rightIndMat.color.setHex(rightOn ? 0xffc107 : 0x6b3e06);
        this.lights.rightIndMat.emissiveIntensity = rightOn ? 3.6 : 0;
        for (let i = 0; i < this.lights.rightIndGlows.length; i++) {
          this.lights.rightIndGlows[i].visible = rightOn;
        }
      }
    },
    updateIndicators(blinkPhaseOn) {
      if (this.indicatorMode === 'none') {
        this.applyIndicatorVisuals(false, false);
      } else if (this.indicatorMode === 'left') {
        this.applyIndicatorVisuals(blinkPhaseOn, false);
      } else if (this.indicatorMode === 'right') {
        this.applyIndicatorVisuals(false, blinkPhaseOn);
      } else if (this.indicatorMode === 'hazard') {
        this.applyIndicatorVisuals(blinkPhaseOn, blinkPhaseOn);
      }
    },
    // Real-time spring-damper suspension physics reacting to brake force, hold duration, deceleration & throttle!
    updateSuspensionPhysics(dt, { brakeForce = 0, throttleForce = 0, stuntActive = false } = {}) {
      const sp = this.suspProfile;
      const safeDt = Math.min(0.04, Math.max(0.001, dt));
      const actualAccel = (this.speed - this.prevSpeedForSusp) / safeDt;
      this.prevSpeedForSusp = this.speed;

      this.brakeForce = brakeForce;
      if (brakeForce > 0.05) {
        this.brakeHoldTime = Math.min(2.4, this.brakeHoldTime + safeDt);
      } else {
        this.brakeHoldTime = Math.max(0, this.brakeHoldTime - safeDt * 4.5);
      }

      // Progressive hold buildup: quick tap gives light dive, holding brake longer transfers full weight forward!
      const holdEnvelope = 0.42 + 0.58 * (1 - Math.exp(-this.brakeHoldTime * 3.2));
      let targetPitch = 0;
      let targetComp = 0;

      if (!stuntActive) {
        if (brakeForce > 0.05) {
          const absSpd = Math.abs(this.speed);
          const dirSign = this.speed >= -0.15 ? 1 : -1;
          // Combine real measured deceleration + speed-weighted brake pressure + subtle stopped brake preload!
          const decelFactor = THREE.MathUtils.clamp(Math.abs(actualAccel) / Math.max(6, this.brake * 0.72), 0, 1.35);
          const speedWeight = 0.24 + 0.76 * THREE.MathUtils.clamp(absSpd / 11.0, 0, 1);
          const diveDrive = brakeForce * holdEnvelope * Math.max(speedWeight * 0.78, decelFactor * 0.95);
          targetPitch += dirSign * sp.maxDive * Math.min(1.25, diveDrive);
          targetComp += sp.maxComp * Math.min(1.25, diveDrive * 0.95);
        } else if (throttleForce > 0.05 && this.engineOn && this.gear > 0) {
          // Subtle realistic rear squat (nose lift) under acceleration!
          const accelFactor = THREE.MathUtils.clamp(actualAccel / Math.max(4, this.accel), 0, 1.1);
          targetPitch -= sp.squat * throttleForce * (0.35 + 0.65 * accelFactor);
          targetComp += sp.maxComp * 0.18 * throttleForce * accelFactor;
        }
      }

      // Real 2nd-order spring-damper integration (natural brake dive + spring rebound bounce on stop/release!)
      const pitchAcc = (targetPitch - this.suspPitch) * sp.stiffness - this.suspPitchVel * sp.damping;
      this.suspPitchVel += pitchAcc * safeDt;
      this.suspPitch = THREE.MathUtils.clamp(this.suspPitch + this.suspPitchVel * safeDt, -sp.maxDive * 0.75, sp.maxDive * 1.35);

      const compAcc = (targetComp - this.suspComp) * (sp.stiffness * 1.08) - this.suspCompVel * (sp.damping * 1.04);
      this.suspCompVel += compAcc * safeDt;
      this.suspComp = THREE.MathUtils.clamp(this.suspComp + this.suspCompVel * safeDt, -sp.maxComp * 0.45, sp.maxComp * 1.3);

      // Apply bike front telescopic fork compression visual (body dives toward grounded front wheel!)
      if (this.frontForkLower) {
        const travel = Math.max(-0.025, this.suspComp * 0.85);
        // Slide lower fork slightly up & back along the -0.38 rad rake axis so tire stays planted on road!
        this.frontForkLower.position.set(0, travel * 0.93, -travel * 0.37);
      }
    },
    // Real-time steering visual sync (works BOTH when driving AND when completely stopped!)
    applySteeringVisuals(angle) {
      const lim = this.suspProfile.maxSteer;
      this.steerAngle = THREE.MathUtils.clamp(angle, -lim, lim);
      if (this.steeringAssembly) {
        this.steeringAssembly.rotation.y = this.steerAngle;
      }
      for (let i = 0; i < this.frontWheelPivots.length; i++) {
        this.frontWheelPivots[i].rotation.y = this.steerAngle;
      }
      if (this.steerWheel && this.steerWheel.visible) {
        // Positive steerAngle (Left turn) rotates top of steering wheel counter-clockwise (-Z around forward +Z axis!)
        this.steerWheel.rotation.z = -this.steerAngle * 2.4;
      }
    },
    // Animate interior needles & gear lever ONLY when interior LOD is visible (zero wasted CPU/GPU!)
    updateInteriorAnim(speedKmh, rpm, gear) {
      if (this.interior && this.interior.detailedInteriorGroup.visible) {
        this.interior.updateInteriorAnim(speedKmh, rpm, gear);
      }
    },
    // 2-Tier Exterior Distance LOD (> 54m = lightweight proxy) + Separate Interior LOD (> 22m = dark proxy box)!
    updateLOD(camDistSq) {
      const highExterior = this.drivenByPlayer || camDistSq <= 54 * 54;
      if (this.bodyGroup.visible !== highExterior) {
        this.bodyGroup.visible = highExterior;
        if (this.lowDetailProxy) this.lowDetailProxy.visible = !highExterior;
        for (let i = 0; i < this.wheels.length; i++) {
          this.wheels[i].visible = highExterior;
        }
      }
      if (this.interior && highExterior) {
        const highInterior = this.drivenByPlayer || camDistSq <= 22 * 22;
        if (this.interior.detailedInteriorGroup.visible !== highInterior) {
          this.interior.detailedInteriorGroup.visible = highInterior;
          this.interior.lowInteriorMesh.visible = !highInterior;
          if (this.steerWheel) this.steerWheel.visible = highInterior;
        }
      }
    }
  };

  // Ensure all solid exterior meshes on every vehicle cast & receive soft shadows + crisp glossy PBR response!
  // (Skip interior meshes — interior stays shadow-free for maximum 60 FPS GPU efficiency!)
  built.bodyGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (built.interior && (obj === built.interior.lowInteriorMesh || obj.parent === built.interior.detailedInteriorGroup || (obj.parent && obj.parent.parent === built.interior.detailedInteriorGroup))) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }
    const mat = obj.material;
    if (mat.isMeshBasicMaterial || mat.transparent) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if ((mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) && mat.metalness >= 0.25 && mat.roughness <= 0.45) {
      mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, 1.35);
    }
  });

  // Start traffic vehicles with crisp headlights ON (and brake lights OFF until they brake!)
  if (isTraffic) {
    vehicle.setHeadlights(true);
  }

  return vehicle;
}

/**
 * Spawns Showcase Parked Indian Vehicles near Central Bridge / Retail Shops + Port & Airport,
 * PLUS 46 Roaming NPC-Driven Indian Vehicles smoothly following the curved 3D island road splines!
 */
export function spawnAllVehicles(scene, trafficRoutes = [], safehouse = null) {
  const vehicles = [];

  // 0. Personal Safehouse Attached Garage Vehicles (1 Bike + 1 Car — spawned ONCE at startup, NEVER respawned if lost!)
  if (safehouse) {
    const garageSpecs = [
      {
        category: 'bike',
        variant: 'enfield',
        name: 'MY ROYAL ENFIELD CLASSIC 350',
        color: 0x111827,
        x: safehouse.garageBikeSpawn.x,
        z: safehouse.garageBikeSpawn.z,
        rotY: safehouse.garageBikeSpawn.rotY,
        isTraffic: false,
        fixedY: safehouse.garageBikeSpawn.y,
        isGarageVehicle: true
      },
      {
        category: 'car',
        variant: 'swift',
        name: 'MY MARUTI SUZUKI SWIFT',
        color: 0xdc2626,
        x: safehouse.garageCarSpawn.x,
        z: safehouse.garageCarSpawn.z,
        rotY: safehouse.garageCarSpawn.rotY,
        isTraffic: false,
        fixedY: safehouse.garageCarSpawn.y,
        isGarageVehicle: true
      }
    ];
    garageSpecs.forEach((sp) => {
      const v = createIndianVehicle(sp);
      v.isGarageVehicle = true;
      v.group.position.y = sp.fixedY;
      scene.add(v.group);
      vehicles.push(v);
    });
  }

  // 1. Hero Showcase & Aligned District Roadside Parked Vehicles (neatly aligned parallel to curbs!)
  const showcaseSpecs = [
    { category: 'bike', variant: 'enfield', name: 'ROYAL ENFIELD CLASSIC 350', color: 0x111827, x: 526, z: 684, rotY: 0.35, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', color: 0xdc2626, x: 540, z: 676, rotY: 0.35, isTraffic: false },
    { category: 'car', variant: 'mahindra_suv', name: 'MAHINDRA THAR 4x4 SUV', color: 0x1e293b, x: 552, z: 668, rotY: 0.35, isTraffic: false },
    { category: 'car', variant: 'ambassador_taxi', name: 'HINDUSTAN AMBASSADOR TAXI', color: 0x111827, x: 516, z: 702, rotY: 0.35, isTraffic: false },
    { category: 'auto', variant: 'bajaj', name: 'BAJAJ RE AUTO-RICKSHAW', color: 0x15803d, x: 506, z: 712, rotY: 0.35, isTraffic: false },
    { category: 'truck', variant: 'tata', name: 'TATA 1613 HORN OK PLEASE TRUCK', color: 0xea580c, x: 566, z: 658, rotY: 0.35, isTraffic: false },
    { category: 'truck', variant: 'city_bus', name: 'BHAARAT CITY EXPRESS BUS', color: 0xf4f7fb, x: 580, z: 648, rotY: 0.35, isTraffic: false },
    { category: 'bike', variant: 'pulsar', name: 'BAJAJ PULSAR 220F', color: 0x2563eb, x: 522, z: 676, rotY: 0.35, isTraffic: false },
    { category: 'bike', variant: 'splendor', name: 'HERO SPLENDOR PLUS', color: 0x111827, x: 518, z: 682, rotY: 0.35, isTraffic: false },
    { category: 'bike', variant: 'shine', name: 'HONDA CB SHINE 125', color: 0x991b1b, x: 514, z: 688, rotY: 0.35, isTraffic: false },
    // Residency Colony Street (Hero Splendor Plus & Honda CB Shine 125 parked right outside Safehouse + colony curbs!)
    { category: 'bike', variant: 'splendor', name: 'HERO SPLENDOR PLUS', color: 0x111827, x: 3434, z: -2524.2, rotY: Math.PI / 2, isTraffic: false },
    { category: 'bike', variant: 'shine', name: 'HONDA CB SHINE 125', color: 0x991b1b, x: 3440, z: -2524.2, rotY: Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', color: 0xf8fafc, x: 3472, z: -2524.2, rotY: Math.PI / 2, isTraffic: false },
    { category: 'bike', variant: 'splendor', name: 'HERO SPLENDOR PLUS', color: 0x1e3a8a, x: 3505, z: -2515.8, rotY: -Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'mahindra_suv', name: 'MAHINDRA SCORPIO', color: 0x0f172a, x: 3560, z: -2524.2, rotY: Math.PI / 2, isTraffic: false },
    { category: 'auto', variant: 'bajaj', name: 'BAJAJ RE AUTO-RICKSHAW', color: 0x15803d, x: 3618, z: -2515.8, rotY: -Math.PI / 2, isTraffic: false },
    { category: 'bike', variant: 'shine', name: 'HONDA CB SHINE 125', color: 0x334155, x: 3352, z: -2524.2, rotY: Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', color: 0x2563eb, x: 3358, z: -2515.8, rotY: -Math.PI / 2, isTraffic: false },
    // Corporate Zone Avenue curbside parking
    { category: 'car', variant: 'mahindra_suv', name: 'MAHINDRA XUV / SCORPIO', color: 0x1e293b, x: 245, z: -1158, rotY: Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'ambassador_taxi', name: 'KAALI-PEELI AMBASSADOR TAXI', color: 0x111827, x: 310, z: -1142, rotY: -Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', color: 0x94a3b8, x: -260, z: -1088, rotY: Math.PI / 2, isTraffic: false },
    // Retail Shops High Street curbside parking
    { category: 'auto', variant: 'bajaj', name: 'BAJAJ RE AUTO-RICKSHAW', color: 0x15803d, x: 1260, z: 1347, rotY: Math.PI / 2, isTraffic: false },
    { category: 'bike', variant: 'pulsar', name: 'BAJAJ PULSAR 220F', color: 0xb91c1c, x: 1310, z: 1332, rotY: -Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', color: 0xdc2626, x: 1765, z: 1247, rotY: Math.PI / 2, isTraffic: false },
    // Sabzi Mandi loading trucks & market bikes
    { category: 'truck', variant: 'tata', name: 'TATA 1613 MANDI GOODS CARRIER', color: 0xea580c, x: -2420, z: 187, rotY: Math.PI / 2, isTraffic: false },
    { category: 'bike', variant: 'enfield', name: 'ROYAL ENFIELD CLASSIC 350', color: 0x7f1d1d, x: -2140, z: 232, rotY: 0, isTraffic: false },
    { category: 'auto', variant: 'bajaj', name: 'BAJAJ RE AUTO-RICKSHAW', color: 0x15803d, x: -2460, z: 172, rotY: -Math.PI / 2, isTraffic: false },
    // Port Area cargo trucks & Airport terminal taxis + Beach 4x4 & Hills cruiser!
    { category: 'truck', variant: 'ashok', name: 'ASHOK LEYLAND CARGO TRUCK', color: 0x1d4ed8, x: -3120, z: -2690, rotY: 1.5, isTraffic: false },
    { category: 'truck', variant: 'tata', name: 'TATA 1613 PORT LOGISTICS', color: 0x15803d, x: -3220, z: -2838, rotY: 1.57, isTraffic: false },
    { category: 'car', variant: 'ambassador_taxi', name: 'AIRPORT PREPAID TAXI', color: 0x111827, x: -1630, z: 2128, rotY: Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'swift', name: 'AIRPORT CAB SWIFT', color: 0xf8fafc, x: -1595, z: 2128, rotY: Math.PI / 2, isTraffic: false },
    { category: 'car', variant: 'mahindra_suv', name: 'MAHINDRA THAR BEACH 4x4', color: 0x0f766e, x: 4490, z: 1340, rotY: -0.4, isTraffic: false },
    { category: 'bike', variant: 'enfield', name: 'ROYAL ENFIELD HIMALAYAN', color: 0x111827, x: 115, z: -4732, rotY: Math.PI / 2, isTraffic: false }
  ];

  showcaseSpecs.forEach((sp) => {
    const v = createIndianVehicle(sp);
    v.group.position.y = getGroundHeight(sp.x, sp.z);
    scene.add(v.group);
    vehicles.push(v);
  });

  // 2. 116 Roaming NPC-Driven Indian Vehicles across EVERY highway, district avenue & colony street!
  const trafficTemplates = [
    { category: 'car', variant: 'swift', name: 'MARUTI SUZUKI SWIFT', colors: [0xdc2626, 0xf8fafc, 0x2563eb, 0x94a3b8, 0xf59e0b] },
    { category: 'car', variant: 'ambassador_taxi', name: 'KAALI-PEELI AMBASSADOR TAXI', colors: [0x111827] },
    { category: 'car', variant: 'mahindra_suv', name: 'MAHINDRA SCORPIO / THAR', colors: [0x0f172a, 0xf8fafc, 0x991b1b, 0x166534] },
    { category: 'auto', variant: 'bajaj', name: 'BAJAJ AUTO-RICKSHAW', colors: [0x15803d] },
    { category: 'bike', variant: 'splendor', name: 'HERO SPLENDOR PLUS', colors: [0x111827, 0x991b1b, 0x1e3a8a, 0x334155] },
    { category: 'bike', variant: 'shine', name: 'HONDA CB SHINE 125', colors: [0x991b1b, 0x334155, 0x111827, 0x1e3a8a] },
    { category: 'bike', variant: 'enfield', name: 'ROYAL ENFIELD CLASSIC 350', colors: [0x111827, 0x7f1d1d, 0x0f766e] },
    { category: 'bike', variant: 'pulsar', name: 'BAJAJ PULSAR 220F', colors: [0x2563eb, 0xdc2626, 0x111827] },
    { category: 'truck', variant: 'city_bus', name: 'BHAARAT CITY EXPRESS BUS', colors: [0xf4f7fb, 0xeef2f6, 0xfdf4e7] },
    { category: 'truck', variant: 'tata', name: 'TATA 1613 GOODS CARRIER', colors: [0xea580c, 0x1d4ed8, 0x15803d, 0xb91c1c] }
  ];

  const getLaneOffset = (route) => Math.max(2.45, Math.min(3.95, (route.width || 16) * 0.24));

  if (trafficRoutes.length > 0) {
    const TOTAL_TRAFFIC = 116;
    for (let i = 0; i < TOTAL_TRAFFIC; i++) {
      const rIdx = i % trafficRoutes.length;
      const route = trafficRoutes[rIdx];
      // Keep heavy cargo trucks off narrow 11m residential colony streets (cars, autos & bikes only!)
      const isNarrow = (route.width || 16) <= 11.5;
      let tpl = trafficTemplates[i % trafficTemplates.length];
      if (isNarrow && tpl.category === 'truck') {
        tpl = trafficTemplates[i % 5];
      }
      const color = tpl.colors[i % tpl.colors.length];
      const pts = route.points;
      const stride = Math.max(1, Math.floor(pts.length / Math.max(2, Math.ceil(TOTAL_TRAFFIC / trafficRoutes.length))));
      const routeSlot = Math.floor(i / trafficRoutes.length);
      const wpIdx = Math.min(pts.length - 1, (routeSlot * stride + (i % 3) * 3) % Math.max(2, pts.length - 1));
      const routeDir = i % 2 === 0 ? 1 : -1;
      const pt = pts[wpIdx];
      const nIdx = route.closed
        ? (wpIdx + routeDir + pts.length) % pts.length
        : Math.max(0, Math.min(pts.length - 1, wpIdx + routeDir));
      const nxt = pts[nIdx];
      const yaw = Math.atan2(nxt.x - pt.x, nxt.z - pt.z);

      // Left-hand Indian lane offset scaled neatly to each road's width!
      const laneOff = getLaneOffset(route);
      const leftX = Math.cos(yaw) * laneOff;
      const leftZ = -Math.sin(yaw) * laneOff;

      const vx = pt.x + leftX;
      const vz = pt.z + leftZ;
      const v = createIndianVehicle({
        category: tpl.category,
        variant: tpl.variant,
        name: tpl.name,
        color,
        x: vx,
        z: vz,
        rotY: yaw,
        isTraffic: true
      });
      v.group.position.y = Math.max(0.3, getGroundHeight(vx, vz));
      v.routeIdx = rIdx;
      v.wpIdx = wpIdx;
      v.routeDir = routeDir;
      scene.add(v.group);
      vehicles.push(v);
    }
  }

  return vehicles;
}

/**
 * Curved-Spline NPC Traffic AI across the 12.4 km 3D Island!
 * Follows terrain slopes & bridges smoothly, streams distant traffic onto EVERY nearby road (highways + district streets),
 * activates left/right turn indicators on bends, brake lights when blocked, and hazard lights if stopped > 1.8s!
 */
export function updateTrafficAI(vehicles, playerPos, dt, blinkPhaseOn = true, trafficRoutes = [], timeIndex = 0) {
  if (!trafficRoutes || trafficRoutes.length === 0) return;
  const getLaneOffset = (route) => Math.max(2.45, Math.min(3.95, (route.width || 16) * 0.24));
  const RECYCLE_DIST_SQ = 440 * 440;
  const isNight = timeIndex === 2;
  const isSunset = timeIndex === 1;
  const isLowLight = isNight || isSunset;
  const envScale = isNight ? 1.0 : isSunset ? 0.68 : 0.14;

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.isTraffic || v.drivenByPlayer) continue;

    // Recycle distant NPC vehicles onto ANY nearby road waypoint 80m-330m around the player!
    const distPlayerSq = (v.group.position.x - playerPos.x) ** 2 + (v.group.position.z - playerPos.z) ** 2;
    if (distPlayerSq > RECYCLE_DIST_SQ) {
      let placed = false;
      for (let attempt = 0; attempt < 48 && !placed; attempt++) {
        const rIdx = Math.floor(Math.random() * trafficRoutes.length);
        const route = trafficRoutes[rIdx];
        if (v.category === 'truck' && (route.width || 16) <= 11.5) continue;
        const pts = route.points;
        const step = Math.max(1, Math.floor(pts.length / 28));
        const start = Math.floor(Math.random() * pts.length);
        const laneOff = getLaneOffset(route);
        for (let k = 0; k < pts.length; k += step) {
          const idx = (start + k) % pts.length;
          const pt = pts[idx];
          const dSq = (pt.x - playerPos.x) ** 2 + (pt.z - playerPos.z) ** 2;
          if (dSq > 80 * 80 && dSq < 330 * 330) {
            const dir = Math.random() < 0.5 ? 1 : -1;
            const nIdx = route.closed
              ? (idx + dir + pts.length) % pts.length
              : Math.max(0, Math.min(pts.length - 1, idx + dir));
            const nxt = pts[nIdx];
            const yaw = Math.atan2(nxt.x - pt.x, nxt.z - pt.z);
            const rx = pt.x + Math.cos(yaw) * laneOff;
            const rz = pt.z - Math.sin(yaw) * laneOff;
            // Ensure spawn point isn't overlapping another vehicle!
            let crowded = false;
            for (let j = 0; j < vehicles.length; j++) {
              if (j === i) continue;
              const o = vehicles[j];
              if ((o.group.position.x - rx) ** 2 + (o.group.position.z - rz) ** 2 < 16 * 16) {
                crowded = true;
                break;
              }
            }
            if (crowded) continue;
            v.routeIdx = rIdx;
            v.wpIdx = idx;
            v.routeDir = dir;
            v.blockedTimer = 0;
            v.setIndicatorMode('none');
            v.group.position.set(rx, Math.max(0.3, getGroundHeight(rx, rz)), rz);
            v.group.rotation.set(0, yaw, 0);
            placed = true;
            break;
          }
        }
      }
      continue;
    }

    const route = trafficRoutes[v.routeIdx || 0];
    const pts = route.points;
    const len = pts.length;
    const laneOff = getLaneOffset(route);

    // Target waypoint along curved spline
    let nextIdx = v.wpIdx + v.routeDir;
    if (route.closed) {
      nextIdx = (nextIdx + len) % len;
    } else if (nextIdx < 0 || nextIdx >= len) {
      v.routeDir *= -1;
      nextIdx = Math.max(0, Math.min(len - 1, v.wpIdx + v.routeDir));
    }

    const currPt = pts[v.wpIdx];
    const nextPt = pts[nextIdx];
    const segYaw = Math.atan2(nextPt.x - currPt.x, nextPt.z - currPt.z);

    // Indian left-hand lane target point scaled to road width!
    const targetX = nextPt.x + Math.cos(segYaw) * laneOff;
    const targetZ = nextPt.z - Math.sin(segYaw) * laneOff;
    const toX = targetX - v.group.position.x;
    const toZ = targetZ - v.group.position.z;
    const distToWp = Math.hypot(toX, toZ);

    if (distToWp < 9.5) {
      v.wpIdx = nextIdx;
    }

    const desiredYaw = distToWp > 1 ? Math.atan2(toX, toZ) : segYaw;

    // Check upcoming curve bend for automatic NPC left/right indicator signaling!
    let aheadIdx = nextIdx + v.routeDir * 2;
    if (route.closed) aheadIdx = (aheadIdx + len * 4) % len;
    else aheadIdx = Math.max(0, Math.min(len - 1, aheadIdx));
    const aheadPt = pts[aheadIdx];
    const aheadYaw = Math.atan2(aheadPt.x - nextPt.x, aheadPt.z - nextPt.z);
    let bendDiff = aheadYaw - segYaw;
    while (bendDiff > Math.PI) bendDiff -= Math.PI * 2;
    while (bendDiff < -Math.PI) bendDiff += Math.PI * 2;

    // Forward vector & obstacle check
    const fx = Math.sin(v.group.rotation.y);
    const fz = Math.cos(v.group.rotation.y);
    let blocked = false;
    const stopDist = v.halfLength + 7.2;

    const dpx = playerPos.x - v.group.position.x;
    const dpz = playerPos.z - v.group.position.z;
    const pForward = dpx * fx + dpz * fz;
    const pSide = Math.abs(dpx * fz - dpz * fx);
    if (pForward > 0.5 && pForward < stopDist && pSide < v.halfWidth + 1.6) {
      blocked = true;
    }

    if (!blocked) {
      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const o = vehicles[j];
        const dx = o.group.position.x - v.group.position.x;
        const dz = o.group.position.z - v.group.position.z;
        if (Math.abs(dx) > 18 || Math.abs(dz) > 18) continue;
        const fwd = dx * fx + dz * fz;
        const side = Math.abs(dx * fz - dz * fx);
        if (fwd > 0 && fwd < v.halfLength + o.halfLength + 4.8 && side < v.halfWidth + o.halfWidth + 0.8) {
          blocked = true;
          break;
        }
      }
    }

    // NPC Hazards if blocked > 1.8s; otherwise Left/Right indicators on curves!
    if (blocked) {
      v.blockedTimer += dt;
      if (v.blockedTimer > 1.8 && v.indicatorMode !== 'hazard') {
        v.setIndicatorMode('hazard');
      }
    } else {
      v.blockedTimer = 0;
      if (bendDiff > 0.22) v.setIndicatorMode('left');
      else if (bendDiff < -0.22) v.setIndicatorMode('right');
      else if (v.indicatorMode !== 'none') v.setIndicatorMode('none');
    }

    const desiredSpeed = blocked ? 0 : v.targetTrafficSpeed;
    v.speed = THREE.MathUtils.lerp(v.speed, desiredSpeed, dt * (blocked ? 5.5 : 2.2));
    // At Sunset/Night, traffic keeps realistic red running tail lights ON and brightens cleanly when braking!
    v.setBraking(blocked, isLowLight);
    if (v.category === 'bike') v.bikeLightDim = Math.max(0.45, Math.min(1.0, 0.45 + (v.speed / 10) * 0.55));

    // Smooth steering toward curved spline target
    let diff = desiredYaw - v.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    v.group.rotation.y += diff * Math.min(1, dt * 5.2);

    v.group.position.x += fx * v.speed * dt;
    v.group.position.z += fz * v.speed * dt;

    // Follow exact 3D road surface, sloped entry sliders & bridge deck in 100% road-touch state!
    const roadY = Math.max(0.3, getGroundHeight(v.group.position.x, v.group.position.z));
    if (roadY >= v.group.position.y) {
      v.group.position.y = roadY;
    } else {
      v.group.position.y = THREE.MathUtils.lerp(v.group.position.y, roadY, Math.min(1, dt * 18));
    }
    if (v.group.visible && v.bodyGroup.visible) {
      const span = v.category === 'truck' ? 2.4 : v.category === 'bike' ? 0.75 : 1.3;
      const hf = getGroundHeight(v.group.position.x + fx * span, v.group.position.z + fz * span);
      const hb = getGroundHeight(v.group.position.x - fx * span, v.group.position.z - fz * span);
      const npcPitch = THREE.MathUtils.clamp(-Math.atan2(hf - hb, span * 2), -0.32, 0.32);
      v.group.rotation.x = THREE.MathUtils.lerp(v.group.rotation.x, npcPitch, Math.min(1, dt * 12));

      // Real-time brake suspension dive & steerable front wheels/handlebars on visible NPC traffic too!
      v.updateSuspensionPhysics(dt, { brakeForce: blocked ? 0.95 : 0, throttleForce: blocked ? 0 : 0.45 });
      const targetNpcSteer = THREE.MathUtils.clamp(diff * 1.4, -v.suspProfile.maxSteer, v.suspProfile.maxSteer);
      v.applySteeringVisuals(THREE.MathUtils.lerp(v.steerAngle, targetNpcSteer, Math.min(1, dt * 8)));
      v.bodyGroup.rotation.x = v.suspPitch;
      v.bodyGroup.position.y = -v.suspComp;

      const spin = (v.speed * dt) / (v.wheelRadius || 0.36);
      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x += spin;
      }
      if (v.category === 'bike' && v.rearWheelPivot) {
        v.rearWheelPivot.position.y = v.rearWheelBaseY + v.suspComp;
      }
      v.updateInteriorAnim(v.speed * 3.6, v.speed / Math.max(1, v.maxSpeed), v.speed > 1 ? 2 : 0);
      v.updateIndicators(blinkPhaseOn);
    }
  }

  // --- LIGHT OVERLAP MANAGEMENT (Prevents washed-out white roads when multiple vehicles gather or face each other!) ---
  const litVisible = [];
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    v.envLightScale = envScale;
    if (v.group.visible && v.headlightsOn) {
      litVisible.push(v);
    } else if (!v.drivenByPlayer && v.headlightsOn) {
      v.overlapDamp = 1.0;
    }
  }

  for (let i = 0; i < litVisible.length; i++) {
    const a = litVisible[i];
    const afx = Math.sin(a.group.rotation.y);
    const afz = Math.cos(a.group.rotation.y);
    // Approximate center of vehicle A's forward light pool on the road
    const aPoolX = a.group.position.x + afx * a.lights.profile.poolZ;
    const aPoolZ = a.group.position.z + afz * a.lights.profile.poolZ;
    let overlapLoad = 0;

    for (let j = 0; j < litVisible.length; j++) {
      if (i === j) continue;
      const b = litVisible[j];
      const bfx = Math.sin(b.group.rotation.y);
      const bfz = Math.cos(b.group.rotation.y);
      const bPoolX = b.group.position.x + bfx * b.lights.profile.poolZ;
      const bPoolZ = b.group.position.z + bfz * b.lights.profile.poolZ;
      const dist = Math.hypot(aPoolX - bPoolX, aPoolZ - bPoolZ);
      if (dist < 17) {
        // Stronger damping when two vehicles' beams directly overlap or face each other head-on
        const facingDot = afx * bfx + afz * bfz;
        const headOnBoost = facingDot < -0.35 ? 1.35 : 0.85;
        overlapLoad += (1 - dist / 17) * headOnBoost;
      }
    }

    const targetDamp = 1 / (1 + overlapLoad * 0.58);
    a.overlapDamp = THREE.MathUtils.lerp(a.overlapDamp, Math.max(0.42, targetDamp), Math.min(1, dt * 8));
    a.syncHeadlightVisuals();
  }
}
