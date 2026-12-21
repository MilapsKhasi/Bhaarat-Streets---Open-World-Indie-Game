import * as THREE from 'three';
import { getWhiteHoodieTexture, getBlueJeansTexture, getClothFoldBumpTexture, getLeatherBumpTexture } from './textures.js';
import { buildMergedMesh } from './vehicleDetails.js';

// Shared geometry cache for NPCs (~20-25% simpler geometry than main player, fully human-shaped)
const npcGeo = {
  head: new THREE.SphereGeometry(0.115, 12, 10),
  neck: new THREE.CylinderGeometry(0.045, 0.052, 0.09, 8),
  hairCap: new THREE.SphereGeometry(0.121, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
  hairBun: new THREE.SphereGeometry(0.058, 10, 8),
  turban: new THREE.SphereGeometry(0.138, 12, 10),
  torsoUpper: new THREE.CylinderGeometry(0.18, 0.145, 0.42, 10),
  shoulderCap: new THREE.SphereGeometry(0.072, 8, 8),
  pelvis: new THREE.CylinderGeometry(0.142, 0.135, 0.16, 10),
  kurtaSkirt: new THREE.CylinderGeometry(0.145, 0.19, 0.28, 10),
  sareeLower: new THREE.CylinderGeometry(0.14, 0.21, 0.78, 12),
  upperArm: new THREE.CapsuleGeometry(0.046, 0.21, 5, 8),
  forearm: new THREE.CapsuleGeometry(0.038, 0.20, 5, 8),
  hand: new THREE.SphereGeometry(0.036, 7, 6),
  thigh: new THREE.CapsuleGeometry(0.068, 0.27, 5, 8),
  shin: new THREE.CapsuleGeometry(0.052, 0.28, 5, 8),
  foot: new THREE.CapsuleGeometry(0.042, 0.11, 4, 7),
  dupatta: new THREE.CylinderGeometry(0.045, 0.055, 0.48, 6)
};
Object.values(npcGeo).forEach((g) => { g.userData.shared = true; });

const SKIN_TONES = [0xd8a072, 0xc98b5b, 0xb57748, 0x9c6238, 0x86502d, 0xe0ae82];
const MEN_TOPS = [0x1d4ed8, 0xdc2626, 0x15803d, 0xf59e0b, 0xf8fafc, 0x7c3aed, 0x0f766e, 0xea580c, 0x334155, 0x0284c7];
const MEN_BOTTOMS = [0x1e293b, 0x1e3a5f, 0x3f3f46, 0x451a03, 0x475569, 0xf1f5f9];
const WOMEN_SAREES = [0xe11d48, 0xd97706, 0x9333ea, 0x059669, 0x2563eb, 0xdb2777, 0xdc2626, 0x0891b2, 0xea580c];
const HAIR_COLORS = [0x141210, 0x1e1815, 0x29211c];

function mat(color, roughness = 0.78, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/**
 * HIGHLY DETAILED PLAYER AVATAR
 * Wearing: White Hoodie (with draped hood, drawstrings, kangaroo pocket, ribbed cuffs/hem),
 *          Sleek Black Sunglasses (reflective dark lenses, frame, bridge, temples),
 *          Blue Jeans (denim texture, leather belt + metallic buckle, tapered legs),
 *          Stylish Sneakers & sculpted human anatomy.
 */
export function createPlayerAvatar() {
  const root = new THREE.Group();
  root.name = 'PlayerAvatar';

  const clothFoldBump = getClothFoldBumpTexture();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc98d5c, roughness: 0.58, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161311, roughness: 0.80, metalness: 0.06 });
  const hoodieMat = new THREE.MeshStandardMaterial({
    map: getWhiteHoodieTexture(),
    bumpMap: clothFoldBump,
    bumpScale: 0.024,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0
  });
  const hoodieTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf2,
    bumpMap: clothFoldBump,
    bumpScale: 0.015,
    roughness: 0.88
  });
  const hoodInnerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95 });
  const jeansMat = new THREE.MeshStandardMaterial({
    map: getBlueJeansTexture(),
    bumpMap: clothFoldBump,
    bumpScale: 0.018,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02
  });
  const leatherBump = getLeatherBumpTexture();
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x271911, bumpMap: leatherBump, bumpScale: 0.018, roughness: 0.48, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d8de, roughness: 0.18, metalness: 0.92 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.22, metalness: 0.45 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x090f1a,
    roughness: 0.05,
    metalness: 0.94
  });
  const shoeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, bumpMap: leatherBump, bumpScale: 0.010, roughness: 0.44 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, bumpMap: leatherBump, bumpScale: 0.010, roughness: 0.50 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, bumpMap: leatherBump, bumpScale: 0.022, roughness: 0.90 });

  // Master body pivot (hips height ~0.92m)
  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);

  // --- PELVIS / HIPS (Blue Jeans) ---
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.148, 0.18, 18), jeansMat);
  pelvis.position.y = 0.0;
  pelvis.scale.set(1.12, 1, 0.78);
  pelvis.castShadow = true;
  body.add(pelvis);

  // Leather belt & silver buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.166, 0.042, 20), beltMat);
  belt.position.y = 0.075;
  belt.scale.set(1.13, 1, 0.8);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.046, 0.025), metalMat);
  buckle.position.set(0, 0.075, 0.13);
  body.add(buckle);

  // --- TORSO (White Hoodie / Layered Jacket — static hoodie shell merged for performance!) ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.1;
  body.add(torsoGroup);

  const hoodieMainParts = [
    // Sculpted upper hoodie torso (broad chest, natural waist taper)
    { geo: new THREE.CylinderGeometry(0.205, 0.165, 0.44, 20), pos: [0, 0.275, 0], scale: [1.15, 1, 0.76] },
    // Rounded upper shoulders / trapezius slope
    { geo: new THREE.CapsuleGeometry(0.115, 0.27, 8, 14), pos: [0, 0.47, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.88] },
    // Collar ring + draped hood behind neck
    { geo: new THREE.TorusGeometry(0.095, 0.036, 10, 20), pos: [0, 0.535, -0.01], rot: [Math.PI / 2 + 0.15, 0, 0] },
    { geo: new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), pos: [0, 0.495, -0.095], rot: [-0.9, 0, 0], scale: [1.15, 0.9, 1.05] },
    // Front kangaroo pocket top seam
    { geo: new THREE.BoxGeometry(0.26, 0.018, 0.05), pos: [0, 0.22, 0.126] }
  ];
  torsoGroup.add(buildMergedMesh(hoodieMainParts, hoodieMat, { name: 'PlayerHoodieShell' }));
  hoodieMainParts.forEach((p) => p.geo.dispose());

  // Layered trim parts merged (ribbed hem, kangaroo pocket, drawstrings, inner zipper placket)
  const hoodieTrimParts = [
    { geo: new THREE.CylinderGeometry(0.168, 0.164, 0.065, 20), pos: [0, 0.03, 0], scale: [1.14, 1, 0.82] },
    { geo: new THREE.BoxGeometry(0.25, 0.15, 0.045), pos: [0, 0.145, 0.125] },
    { geo: new THREE.CylinderGeometry(0.0055, 0.0055, 0.17, 6), pos: [-0.042, 0.425, 0.145], rot: [0, 0, 0.05] },
    { geo: new THREE.CylinderGeometry(0.0055, 0.0055, 0.17, 6), pos: [0.042, 0.425, 0.145], rot: [0, 0, -0.05] }
  ];
  torsoGroup.add(buildMergedMesh(hoodieTrimParts, hoodieTrimMat, { name: 'PlayerHoodieTrim' }));
  hoodieTrimParts.forEach((p) => p.geo.dispose());

  // Hood inner fold & metallic drawstring aglets + center jacket zip pull
  const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.028, 8, 16, Math.PI * 1.25), hoodInnerMat);
  hoodFold.position.set(0, 0.50, -0.11);
  hoodFold.rotation.set(0.45, 0, Math.PI * 0.88);
  torsoGroup.add(hoodFold);

  const agletParts = [
    { geo: new THREE.CylinderGeometry(0.0065, 0.006, 0.022, 6), pos: [-0.045, 0.335, 0.147] },
    { geo: new THREE.CylinderGeometry(0.0065, 0.006, 0.022, 6), pos: [0.045, 0.335, 0.147] },
    { geo: new THREE.BoxGeometry(0.012, 0.44, 0.012), pos: [0, 0.28, 0.148] } // Center metal jacket zipper strip
  ];
  torsoGroup.add(buildMergedMesh(agletParts, metalMat, { castShadow: false, name: 'PlayerHoodieMetal' }));
  agletParts.forEach((p) => p.geo.dispose());

  // --- NECK & HIGH-DETAIL SCULPTED HEAD (Jawline, Chin, Nose Bridge/Tip, Ears, Eyebrows, Layered Hair & Sunglasses!) ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.11, 14), skinMat);
  neck.position.set(0, 0.57, 0.005);
  neck.castShadow = true;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.695, 0.01);
  torsoGroup.add(headGroup);

  // Merged sculpted head skin anatomy (cranium, angular jawline, rounded chin, nose bridge+tip, detailed ears!)
  const headSkinParts = [
    { geo: new THREE.SphereGeometry(0.118, 20, 16), scale: [0.94, 1.08, 1.02] },
    { geo: new THREE.CylinderGeometry(0.088, 0.054, 0.092, 14), pos: [0, -0.082, 0.014], scale: [1.02, 1, 0.96] },
    { geo: new THREE.SphereGeometry(0.036, 10, 8), pos: [0, -0.118, 0.042], scale: [1.05, 0.72, 0.90] }, // Sculpted chin
    { geo: new THREE.BoxGeometry(0.020, 0.042, 0.024), pos: [0, 0.004, 0.114], rot: [-0.14, 0, 0] }, // Nose bridge
    { geo: new THREE.SphereGeometry(0.016, 10, 8), pos: [0, -0.018, 0.125], scale: [1.05, 0.82, 0.95] }, // Nose tip
    { geo: new THREE.SphereGeometry(0.025, 10, 8), pos: [-0.109, -0.008, -0.005], scale: [0.42, 1.18, 0.80] }, // Right ear
    { geo: new THREE.SphereGeometry(0.025, 10, 8), pos: [0.109, -0.008, -0.005], scale: [0.42, 1.18, 0.80] }   // Left ear
  ];
  headGroup.add(buildMergedMesh(headSkinParts, skinMat, { name: 'PlayerHeadSkin' }));
  headSkinParts.forEach((p) => p.geo.dispose());

  // Subtle lips
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.012), mat(0x7c4632, 0.78));
  mouth.position.set(0, -0.064, 0.103);
  headGroup.add(mouth);

  // Merged sculpted dark Indian hair (layered volume + quiff + side fades + nape taper + expressive eyebrows!)
  const headHairParts = [
    { geo: new THREE.SphereGeometry(0.124, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), pos: [0, 0.014, -0.008], scale: [0.96, 1.06, 1.05] },
    { geo: new THREE.CapsuleGeometry(0.046, 0.095, 6, 10), pos: [0.005, 0.108, 0.055], rot: [0, 0, Math.PI / 2 - 0.14], scale: [1, 1, 0.85] },
    { geo: new THREE.SphereGeometry(0.112, 14, 10), pos: [0, -0.012, -0.032], scale: [0.95, 0.92, 0.86] },
    // Expressive eyebrows above sunglasses brow bar
    { geo: new THREE.BoxGeometry(0.042, 0.009, 0.012), pos: [-0.044, 0.040, 0.106], rot: [0, 0.12, -0.08] },
    { geo: new THREE.BoxGeometry(0.042, 0.009, 0.012), pos: [0.044, 0.040, 0.106], rot: [0, -0.12, 0.08] }
  ];
  headGroup.add(buildMergedMesh(headHairParts, hairMat, { name: 'PlayerHairAndBrows' }));
  headHairParts.forEach((p) => p.geo.dispose());

  // --- SLEEK BLACK SUNGLASSES (Merged Frame + Reflective Lenses!) ---
  const sunglasses = new THREE.Group();
  sunglasses.position.set(0, 0.012, 0.106);
  headGroup.add(sunglasses);

  const sgFrameParts = [
    { geo: new THREE.BoxGeometry(0.068, 0.042, 0.014), pos: [-0.046, 0, 0], rot: [0, 0.14, 0] },
    { geo: new THREE.BoxGeometry(0.068, 0.042, 0.014), pos: [0.046, 0, 0], rot: [0, -0.14, 0] },
    { geo: new THREE.BoxGeometry(0.165, 0.010, 0.014), pos: [0, 0.018, 0.002] },
    { geo: new THREE.BoxGeometry(0.032, 0.010, 0.012), pos: [0, 0.006, 0.004] },
    { geo: new THREE.BoxGeometry(0.010, 0.012, 0.125), pos: [-0.088, 0.008, -0.062], rot: [0, -0.14, 0] },
    { geo: new THREE.BoxGeometry(0.010, 0.012, 0.125), pos: [0.088, 0.008, -0.062], rot: [0, 0.14, 0] }
  ];
  sunglasses.add(buildMergedMesh(sgFrameParts, frameMat, { castShadow: false, name: 'SunglassesFrame' }));
  sgFrameParts.forEach((p) => p.geo.dispose());

  const sgLensParts = [
    { geo: new THREE.BoxGeometry(0.056, 0.032, 0.016), pos: [-0.046, 0, 0.002], rot: [0, 0.14, 0] },
    { geo: new THREE.BoxGeometry(0.056, 0.032, 0.016), pos: [0.046, 0, 0.002], rot: [0, -0.14, 0] }
  ];
  sunglasses.add(buildMergedMesh(sgLensParts, lensMat, { castShadow: false, name: 'SunglassesLenses' }));
  sgLensParts.forEach((p) => p.geo.dispose());

  // --- ARTICULATED ARMS (White Hoodie Sleeves + Ribbed Cuffs + Sculpted Hands) ---
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.455, 0);
    torsoGroup.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), hoodieMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 8, 12), hoodieMat);
    upperArm.position.y = -0.145;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.285;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.21, 8, 12), hoodieMat);
    forearm.position.y = -0.125;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.048, 12), hoodieTrimMat);
    cuff.position.y = -0.245;
    elbow.add(cuff);

    // Sculpted Hand (palm + articulated 4-finger clutch/brake lever pivot + thumb!)
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.295;
    elbow.add(handGroup);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.068, 0.044), skinMat);
    palm.position.set(0, -0.012, 0);
    handGroup.add(palm);

    const fingerPivot = new THREE.Group();
    fingerPivot.position.set(0, -0.042, 0.004);
    handGroup.add(fingerPivot);
    [-0.021, -0.007, 0.007, 0.021].forEach((fx, fi) => {
      const fLen = fi === 1 || fi === 2 ? 0.042 : 0.036;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, fLen, 4, 6), skinMat);
      finger.position.set(fx, -fLen * 0.52, 0);
      fingerPivot.add(finger);
    });
    fingerPivot.rotation.x = 0.25;

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.030, 4, 6), skinMat);
    thumb.position.set(-side * 0.032, -0.014, -0.012);
    thumb.rotation.set(0.35, 0, side * 0.45);
    handGroup.add(thumb);

    return { shoulder, elbow, hand: handGroup, fingers: fingerPivot };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  leftArm.shoulder.rotation.order = 'YXZ';
  rightArm.shoulder.rotation.order = 'YXZ';

  // Reusable math scratch objects (zero per-frame allocations)
  const _ikGripL = new THREE.Vector3();
  const _ikGripR = new THREE.Vector3();
  const _ikEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const _ikInvQ = new THREE.Quaternion();

  // Exact analytical 2-bone Bike Leg IK in body local space for BOTH Left (side=+1) and Right (side=-1) legs!
  // Places ankle (`knee` -> `(0, -0.425, 0)`) at exact `(ax, ay, az)` so shoe HARD-TOUCHES gear/brake pedals with 0.000m error!
  function solveBikeLegIK(side, ax, ay, az) {
    const hx = side * 0.102, hy = -0.05, hz = 0;
    const L1 = 0.415, L2 = 0.425;
    const dx = ax - hx;
    const dy = ay - hy;
    const dz = az - hz;
    // Roll angle around Z tilts the leg plane (+X for left leg, -X for right leg)
    const hipZ = Math.atan2(dx, Math.max(0.05, -dy));
    const py = -Math.hypot(dx, dy);
    const d = THREE.MathUtils.clamp(Math.hypot(py, dz), 0.18, L1 + L2 - 0.005);

    const cosKnee = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
    const gamma = Math.acos(cosKnee);
    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const alpha = Math.acos(cosAlpha);

    // Knee bends BACKWARD (+kneeX), thigh lifts FORWARD (-hipX)
    const targetPitch = Math.atan2(dz, -py);
    const hipX = -(targetPitch + alpha);
    const kneeX = Math.PI - gamma;
    return { hipX, hipZ, kneeX };
  }

  // Solves exact (hipX, hipZ, kneeX, shoeX) so shoe's contact point `(0, localY, localZ)` hits `(targetX, targetY, targetZ)` in bike.bodyGroup!
  function solveBikeFootOnPedal(side, contactX, contactY, contactZ, localY, localZ, shoeWorldPitch, bodyPosY, bodyPosX = 0) {
    const relContactX = contactX - bodyPosX;
    const hipY = 0.16 + bodyPosY - 0.05;
    const estHipZ = Math.atan2(relContactX - side * 0.102, Math.max(0.1, hipY - contactY));
    const cosHZ = Math.cos(estHipZ);
    const cP = Math.cos(shoeWorldPitch);
    const sP = Math.sin(shoeWorldPitch);
    const contactYOff = (localY * cP - localZ * sP) * cosHZ;
    const contactZOff = localY * sP + localZ * cP;
    const sx = relContactX;
    const sy = contactY - contactYOff;
    const sz = contactZ - contactZOff;
    const bodyOffY = 0.16 + bodyPosY;

    let legIK = solveBikeLegIK(side, sx, sy - bodyOffY, sz + 0.18 - 0.04);
    for (let pass = 0; pass < 2; pass++) {
      const sp = legIK.hipX + legIK.kneeX;
      const ankleOffY = (-0.04 * Math.sin(sp)) * Math.cos(legIK.hipZ);
      const ankleOffZ = 0.04 * Math.cos(sp);
      legIK = solveBikeLegIK(side, sx, (sy - ankleOffY) - bodyOffY, (sz - ankleOffZ) + 0.18);
    }
    const shinWorldPitch = legIK.hipX + legIK.kneeX;
    return {
      hipX: legIK.hipX,
      hipZ: legIK.hipZ,
      kneeX: legIK.kneeX,
      shoeX: shoeWorldPitch - shinWorldPitch
    };
  }

  // Exact analytical 2-bone Arm IK in torsoGroup local space:
  // Keeps hands locked precisely onto bike handlebar grips & circular car steering-wheel rim!
  function solveArmIK(arm, side, tx, ty, tz, smooth) {
    const sx = side * 0.245;
    const sy = 0.455;
    const sz = 0;
    const L1 = 0.285;
    const L2 = 0.295;
    const dx = tx - sx;
    const dy = ty - sy;
    const dz = tz - sz;
    const rawD = Math.hypot(dx, dy, dz);
    const d = THREE.MathUtils.clamp(rawD, 0.14, L1 + L2 - 0.006);
    const horiz = Math.hypot(dx, dz);

    const cosElbow = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
    const gamma = Math.acos(cosElbow);
    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const alpha = Math.acos(cosAlpha);

    const pitchToTarget = Math.atan2(horiz, -dy);
    const targetShY = Math.atan2(dx, Math.abs(dz) < 0.001 && Math.abs(dx) < 0.001 ? 0.01 : dz);
    const targetShX = -(pitchToTarget - alpha);
    const targetElX = -(Math.PI - gamma);

    if (smooth >= 0.999) {
      arm.shoulder.rotation.set(targetShX, targetShY, 0);
      arm.elbow.rotation.x = targetElX;
    } else {
      arm.shoulder.rotation.x = THREE.MathUtils.lerp(arm.shoulder.rotation.x, targetShX, smooth);
      arm.shoulder.rotation.y = THREE.MathUtils.lerp(arm.shoulder.rotation.y, targetShY, smooth);
      arm.shoulder.rotation.z = THREE.MathUtils.lerp(arm.shoulder.rotation.z, 0, smooth);
      arm.elbow.rotation.x = THREE.MathUtils.lerp(arm.elbow.rotation.x, targetElX, smooth);
    }
    return rawD;
  }

  // Helper: computes exact max shoulder-to-grip distance for candidate torso rotation (tx, ty, tz)
  function evalBikeReach(tX, tY, tZ, gLx, gLy, gLz, gRx, gRy, gRz) {
    _ikEuler.set(tX, tY, tZ, 'XYZ');
    _ikInvQ.setFromEuler(_ikEuler).invert();
    _ikGripL.set(gLx, gLy, gLz).applyQuaternion(_ikInvQ);
    _ikGripR.set(gRx, gRy, gRz).applyQuaternion(_ikInvQ);
    const dL = Math.hypot(_ikGripL.x - 0.245, _ikGripL.y - 0.455, _ikGripL.z);
    const dR = Math.hypot(_ikGripR.x + 0.245, _ikGripR.y - 0.455, _ikGripR.z);
    return { dL, dR, maxD: Math.max(dL, dR) };
  }

  // Helper: animates articulated hand & fingers reaching forward to touch a handlebar lever & pulling it backward!
  function animateLeverFingers(arm, pullAmt, smooth) {
    let targetFingerX = 1.02; // Natural wrap around rubber handlebar grip
    let targetWristX = 0.14;
    if (pullAmt > 0.01) {
      if (pullAmt < 0.30) {
        // Phase 1: Fingers extend forward off grip to touch the chrome lever blade!
        const t = pullAmt / 0.30;
        targetFingerX = THREE.MathUtils.lerp(1.02, 0.10, t);
        targetWristX = THREE.MathUtils.lerp(0.14, -0.16, t);
      } else {
        // Phase 2: Fingers hook & pull the lever blade smoothly backwards toward the grip!
        const t = (pullAmt - 0.30) / 0.70;
        targetFingerX = THREE.MathUtils.lerp(0.10, 1.48, t);
        targetWristX = THREE.MathUtils.lerp(-0.16, 0.12, t);
      }
    }
    arm.fingers.rotation.x = THREE.MathUtils.lerp(arm.fingers.rotation.x, targetFingerX, smooth);
    arm.hand.rotation.x = THREE.MathUtils.lerp(arm.hand.rotation.x, targetWristX, smooth);
  }

  // --- ARTICULATED LEGS (Blue Jeans + Tapered Denim + Detailed Sneakers) ---
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.102, -0.05, 0);
    body.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.31, 8, 14), jeansMat);
    thigh.position.y = -0.20;
    thigh.scale.set(0.96, 1, 1.02);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.415;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.31, 8, 14), jeansMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    // Subtle folded denim cuff above sneaker
    const jeanCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.065, 0.04, 14), mat(0x3a6494, 0.9));
    jeanCuff.position.y = -0.365;
    knee.add(jeanCuff);

    // Detailed Sneaker
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.425, 0.04);
    knee.add(shoeGroup);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.255), soleMat);
    sole.position.set(0, -0.02, 0.01);
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.068, 0.21), shoeWhiteMat);
    upper.position.set(0, 0.022, -0.005);
    upper.castShadow = true;
    shoeGroup.add(upper);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), shoeWhiteMat);
    toeCap.scale.set(1.0, 0.65, 1.15);
    toeCap.position.set(0, 0.016, 0.095);
    shoeGroup.add(toeCap);

    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.025, 0.085), shoeAccentMat);
    sideStripe.position.set(0, 0.025, -0.01);
    shoeGroup.add(sideStripe);

    // Sculpted sneaker laces & toe guard (layered athletic shoe detail!)
    const laceParts = [
      { geo: new THREE.BoxGeometry(0.052, 0.008, 0.012), pos: [0, 0.062, 0.045] },
      { geo: new THREE.BoxGeometry(0.052, 0.008, 0.012), pos: [0, 0.056, 0.072] },
      { geo: new THREE.BoxGeometry(0.050, 0.008, 0.012), pos: [0, 0.048, 0.098] }
    ];
    shoeGroup.add(buildMergedMesh(laceParts, hoodieTrimMat, { castShadow: false }));
    laceParts.forEach((p) => p.geo.dispose());

    return { hip, knee, shoe: shoeGroup };
  }

  // Lightweight Distant LOD Proxy (switches in seamlessly when camera is > 46m away, e.g. wide/aerial views!)
  const lowLodParts = [
    { geo: new THREE.CylinderGeometry(0.17, 0.15, 0.72, 8), pos: [0, 1.18, 0] },
    { geo: new THREE.SphereGeometry(0.125, 8, 6), pos: [0, 1.66, 0] },
    { geo: new THREE.CylinderGeometry(0.14, 0.12, 0.84, 8), pos: [0, 0.44, 0] }
  ];
  const lowLodMesh = buildMergedMesh(lowLodParts, hoodieMat, { castShadow: false, receiveShadow: false, name: 'PlayerLowLOD' });
  lowLodParts.forEach((p) => p.geo.dispose());
  lowLodMesh.visible = false;
  root.add(lowLodMesh);

  function updateLOD(camDistSq) {
    const useHigh = camDistSq <= 46 * 46;
    if (body.visible !== useHigh) {
      body.visible = useHigh;
      lowLodMesh.visible = !useHigh;
    }
  }

  const leftLeg = buildLeg(-1);  // Character's anatomical RIGHT leg (-X when facing +Z)
  const rightLeg = buildLeg(1);  // Character's anatomical LEFT leg (+X when facing +Z)
  leftLeg.hip.rotation.order = 'ZYX';
  rightLeg.hip.rotation.order = 'ZYX';

  let animPhase = 0;
  let gaitPhase = 0;
  let moveBlend = 0;
  let runBlend = 0;
  let landingDip = 0;
  let wasAirborne = false;

  // 1) CONFIDENT MAN'S WALK (Grounded, upright, smooth heel-to-toe glide — ZERO bouncy mild jump!)
  const WALK_KEYS = [
    // [t, hipX, kneeX, shoeX]
    [0.00, -0.38, 0.06, -0.20], // Crisp heel-strike ahead
    [0.16, -0.18, 0.14,  0.02], // Grounded flat-foot stance
    [0.36,  0.08, 0.05,  0.01], // Tall straight-leg pass-through
    [0.52,  0.34, 0.22,  0.36], // Smooth rolling toe-off
    [0.74, -0.10, 0.72, -0.04], // Low natural swing clearance
    [0.88, -0.40, 0.14, -0.18]  // Reach into next heel-strike
  ];
  // 2) DISTINCT ATHLETIC SPRINTING RUN (High-knee drive, deep heel-kick fold, explosive forefoot push — NOT a sped-up walk!)
  const RUN_KEYS = [
    // [t, hipX, kneeX, shoeX]
    [0.00, -0.84, 0.34, -0.06], // Forefoot/midfoot strike
    [0.13, -0.36, 0.62,  0.10], // Deep impact absorption crouch
    [0.28,  0.22, 0.30,  0.20], // Powerful drive phase
    [0.45,  0.80, 0.42,  0.64], // Explosive rear toe-off extension
    [0.67, -0.12, 1.92,  0.24], // Deep sprinter heel-kick recovery fold
    [0.85, -1.14, 0.46, -0.14]  // High-knee forward sprint drive!
  ];

  function sampleCyclicKeys(keys, phaseRad) {
    const TWO_PI = Math.PI * 2;
    const u = (((phaseRad % TWO_PI) + TWO_PI) % TWO_PI) / TWO_PI;
    const n = keys.length;
    let i0 = n - 1;
    for (let i = 0; i < n; i++) {
      if (u >= keys[i][0]) i0 = i;
    }
    const i1 = (i0 + 1) % n;
    const k0 = keys[i0];
    const k1 = keys[i1];
    const t0 = k0[0];
    const t1 = i1 === 0 ? 1.0 : k1[0];
    const raw = (u - t0) / Math.max(0.0001, t1 - t0);
    // Smoothstep C1 blend between biomechanical phases (zero stiff robotic reversals!)
    const s = raw * raw * (3 - 2 * raw);
    return {
      hipX: k0[1] + (k1[1] - k0[1]) * s,
      kneeX: k0[2] + (k1[2] - k0[2]) * s,
      shoeX: k0[3] + (k1[3] - k0[3]) * s
    };
  }

  function evalLegGait(phaseRad, rBlend) {
    const w = sampleCyclicKeys(WALK_KEYS, phaseRad);
    if (rBlend <= 0.001) return w;
    const r = sampleCyclicKeys(RUN_KEYS, phaseRad);
    if (rBlend >= 0.999) return r;
    return {
      hipX: THREE.MathUtils.lerp(w.hipX, r.hipX, rBlend),
      kneeX: THREE.MathUtils.lerp(w.kneeX, r.kneeX, rBlend),
      shoeX: THREE.MathUtils.lerp(w.shoeX, r.shoeX, rBlend)
    };
  }

  function animate(dt, {
    speed = 0,
    sprinting = false,
    airborne = false,
    turnRate = 0,
    driving = false,
    vehicleType = 'car',
    // Bike realistic leg/kick/gear/lever animation parameters
    bikeMoving = false,
    bikeReversing = false,
    bikeReversePhase = 0,
    clutchHeld = false,
    clutchPull = 0, // 0..1 smooth left-hand clutch lever squeeze
    frontBrakePull = 0, // 0..1 smooth right-hand front brake lever squeeze
    rearBrakePull = 0, // 0..1 progressive right-foot rear brake pedal press (scales with Spacebar hold duration!)
    chokeProgress = 0, // 0 = idle, 0..1 = bend forward-left & turn choke/reserve nozzle upward!
    refuelCloseCapProgress = 0, // 0 = idle, 0..1 = player lifts right hand ABOVE fuel tank & pushes cap closed from upside!
    refuelWaiting = false, // true during petrol filling cutscene so rider watches meter calmly
    kickProgress = 0, // 0 = idle, 0..1 = kick-start animation progress
    kickUnfold = 0, // 0 = kick pedal folded closed, 1 = rotated 90° outward to right side!
    kickShaftAngle = 0, // 0 = resting upright, -2.05 rad = kicked all the way down & back!
    gearShiftDir = 0, // +1 = forward click (1st gear), -1 = backward click (2-5 gears), 0 = neutral
    gearShiftProgress = 0, // 0..1 animation pulse
    dismountProgress = 0, // 0 = idle, 0..1 = realistic bike exit animation
    dismountOffsetX = 0, // local X shift of player during bike dismount for exact handlebar grip tracking
    dismountOffsetZ = 0, // local Z shift of player during bike dismount
    carEnterProgress = 0, // 0 = idle, 0..1 = realistic 6-phase car door entry animation
    shootProgress = 0, // 0 = idle, 0..1 = aiming & shooting recoil animation
    stairClimb = null, // { stepFloat, goingUp, moving } = alternating 1-foot-per-step stair climbing loop!
    doorOpen = null, // { mode: 'push'|'pull', progress, handleLocal: Vector3, walking } = 1-hand finger-gripped door open!
    bikeCrashAnim = null, // { phase: 'panic_wobble'|'hard_drop'|'recover_getup', progress, side, steerAngle, detached }
    steerAngle = 0, // + left turn, - right turn (works even when stopped!)
    brakeDive = 0 // real-time suspension brake dive pitch (radians)
  } = {}) {
    // --- BIKE DISBALANCE PANIC -> HARD FALL-OFF -> GROUND GET-UP ANIMATION ---
    if (bikeCrashAnim) {
      const { phase, progress: p, side = 1, steerAngle: cSteer = 0, detached = false } = bikeCrashAnim;
      const riderLeft = rightLeg;   // +X side
      const riderRight = leftLeg;   // -X side
      const riderLeftArm = rightArm;
      const riderRightArm = leftArm;
      const sm = Math.min(1, dt * 18);

      if (phase === 'panic_wobble') {
        // Rider panics & fights desperately to save the heavy tilting bike!
        const panicJitter = Math.sin(p * Math.PI * 9.0);
        const scramble = Math.sin(p * Math.PI * 7.5);
        body.position.set(-side * 0.06 * p, 0.85, 0);
        body.rotation.set(0, 0, 0);

        // Desperate counter-lean away from falling side while looking down in panic
        const counterZ = side * (0.24 + 0.24 * p + 0.08 * panicJitter);
        torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, 0.42 + 0.14 * p, sm);
        torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, side * 0.28 + 0.10 * panicJitter, sm);
        torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, counterZ, sm);
        headGroup.rotation.set(0.32, side * 0.58 + 0.12 * panicJitter, -side * 0.18);

        // Falling-side leg shoots out scrambling desperately for the road; opposite leg flails off peg!
        const fallLeg = side > 0 ? riderLeft : riderRight;
        const oppLeg = side > 0 ? riderRight : riderLeft;
        fallLeg.hip.rotation.set(-0.34 + 0.22 * scramble, 0, side * (0.58 + 0.16 * p));
        fallLeg.knee.rotation.x = 0.28 + 0.26 * Math.abs(scramble);
        fallLeg.shoe.rotation.x = 0.18;

        oppLeg.hip.rotation.set(-0.62 - 0.18 * scramble, 0, -side * (0.44 + 0.14 * Math.abs(scramble)));
        oppLeg.knee.rotation.x = 0.85 + 0.25 * scramble;
        oppLeg.shoe.rotation.x = -0.15;

        // Keep BOTH hands desperately fighting the violently shaking handlebar via 2-bone IK!
        const cosS = Math.cos(cSteer);
        const sinS = Math.sin(cSteer);
        const torsoPivotY = 0.16 + body.position.y + 0.10;
        evalBikeReach(
          torsoGroup.rotation.x, torsoGroup.rotation.y, torsoGroup.rotation.z,
          0.32 * cosS, 1.08 - torsoPivotY, 0.62 - 0.32 * sinS,
          -0.32 * cosS, 1.08 - torsoPivotY, 0.62 + 0.32 * sinS
        );
        solveArmIK(riderLeftArm, 1, _ikGripL.x, _ikGripL.y, _ikGripL.z, 1);
        solveArmIK(riderRightArm, -1, _ikGripR.x, _ikGripR.y, _ikGripR.z, 1);
        riderLeftArm.fingers.rotation.x = 1.25;
        riderRightArm.fingers.rotation.x = 1.25;
      } else if (phase === 'hard_drop') {
        if (!detached) {
          // Losing grip mid-slam: falling-side arm throws out to break impact!
          const t = THREE.MathUtils.clamp(p / 0.36, 0, 1);
          body.position.set(side * 0.12 * t, 0.84 - 0.14 * t, 0);
          body.rotation.set(0, 0, 0);
          torsoGroup.rotation.set(0.50, side * 0.35, -side * 0.32 * t);
          headGroup.rotation.set(0.38, side * 0.62, -side * 0.25);

          const fallArm = side > 0 ? riderLeftArm : riderRightArm;
          const oppArm = side > 0 ? riderRightArm : riderLeftArm;
          fallArm.shoulder.rotation.set(-1.35, 0, side * 1.10);
          fallArm.elbow.rotation.x = -0.25;
          fallArm.fingers.rotation.x = 0.10;
          oppArm.shoulder.rotation.set(-0.95, 0, -side * 0.55);
          oppArm.elbow.rotation.x = -0.65;

          riderLeft.hip.rotation.set(-0.45, 0, 0.55);
          riderLeft.knee.rotation.x = 0.52;
          riderRight.hip.rotation.set(-0.45, 0, -0.55);
          riderRight.knee.rotation.x = 0.52;
        } else {
          // Thrown off bike & slamming HARD onto the asphalt with painful impact rebound!
          const t = THREE.MathUtils.clamp((p - 0.34) / 0.66, 0, 1);
          const ease = 1 - Math.pow(1 - t, 2.4);
          const bounce = t > 0.65 ? Math.sin(((t - 0.65) / 0.35) * Math.PI) * 0.055 : 0;
          body.position.set(0, THREE.MathUtils.lerp(0.62, 0.18, ease) + bounce, 0);
          body.rotation.set(0.24 * ease, 0, -side * 1.46 * ease);
          torsoGroup.rotation.set(0.18 * ease, -side * 0.22 * ease, side * 0.14 * ease);
          headGroup.rotation.set(-0.18 * ease, side * 0.42 * ease, -side * 0.22 * ease);

          // Sprawled / braced impact limbs on the asphalt
          riderLeft.hip.rotation.set(-0.55 * ease, 0, 0.24);
          riderLeft.knee.rotation.x = 0.92 * ease;
          riderLeft.shoe.rotation.x = 0.22;
          riderRight.hip.rotation.set(-0.22 * ease, 0, -0.32);
          riderRight.knee.rotation.x = 0.55 * ease;
          riderRight.shoe.rotation.x = 0.28;

          riderLeftArm.shoulder.rotation.set(-1.15, 0.25, 0.78);
          riderLeftArm.elbow.rotation.x = -0.55;
          riderRightArm.shoulder.rotation.set(-0.85, -0.25, -0.92);
          riderRightArm.elbow.rotation.x = -0.78;
        }
      } else if (phase === 'recover_getup') {
        // Wince on asphalt (0..0.32) -> push up to knee (0.32..0.72) -> stand back up (0.72..1.0)!
        if (p < 0.32) {
          const wince = Math.sin((p / 0.32) * Math.PI);
          body.position.set(0, 0.18, 0);
          body.rotation.set(0.24, 0, -side * 1.46);
          torsoGroup.rotation.set(0.20 + 0.12 * wince, -side * 0.18, side * 0.12);
          headGroup.rotation.set(-0.15 + 0.18 * wince, side * 0.35, -side * 0.18);
          riderLeft.hip.rotation.set(-0.58, 0, 0.20);
          riderLeft.knee.rotation.x = 0.98;
          riderRight.hip.rotation.set(-0.28, 0, -0.26);
          riderRight.knee.rotation.x = 0.62;
          riderLeftArm.shoulder.rotation.set(-1.10, 0.20, 0.62);
          riderLeftArm.elbow.rotation.x = -0.75;
          riderRightArm.shoulder.rotation.set(-0.90, -0.20, -0.75);
          riderRightArm.elbow.rotation.x = -0.88;
        } else if (p < 0.72) {
          const t = (p - 0.32) / 0.40;
          const ease = t * t * (3 - 2 * t);
          body.position.set(0, THREE.MathUtils.lerp(0.18, 0.56, ease), 0);
          body.rotation.set(THREE.MathUtils.lerp(0.24, 0.06, ease), 0, THREE.MathUtils.lerp(-side * 1.46, 0, ease));
          torsoGroup.rotation.set(THREE.MathUtils.lerp(0.22, 0.58, ease), THREE.MathUtils.lerp(-side * 0.18, 0, ease), 0);
          headGroup.rotation.set(-0.25 * ease, 0, 0);
          // Push up onto one knee & hand brace
          riderLeft.hip.rotation.set(THREE.MathUtils.lerp(-0.58, -1.25, ease), 0, 0.08);
          riderLeft.knee.rotation.x = THREE.MathUtils.lerp(0.98, 1.42, ease);
          riderRight.hip.rotation.set(THREE.MathUtils.lerp(-0.28, -0.45, ease), 0, -0.08);
          riderRight.knee.rotation.x = THREE.MathUtils.lerp(0.62, 1.25, ease);
          riderLeftArm.shoulder.rotation.set(THREE.MathUtils.lerp(-1.10, -0.88, ease), 0, 0.22);
          riderLeftArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.75, -0.45, ease);
          riderRightArm.shoulder.rotation.set(THREE.MathUtils.lerp(-0.90, -0.82, ease), 0, -0.22);
          riderRightArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.88, -0.45, ease);
        } else {
          const t = (p - 0.72) / 0.28;
          const ease = t * t * (3 - 2 * t);
          body.position.set(0, THREE.MathUtils.lerp(0.56, 0.92, ease), 0);
          body.rotation.set(THREE.MathUtils.lerp(0.06, 0, ease), 0, 0);
          torsoGroup.rotation.set(THREE.MathUtils.lerp(0.58, 0, ease), 0, 0);
          headGroup.rotation.set(THREE.MathUtils.lerp(-0.25, 0, ease), 0, 0);
          riderLeft.hip.rotation.set(THREE.MathUtils.lerp(-1.25, 0, ease), 0, THREE.MathUtils.lerp(0.08, 0.02, ease));
          riderLeft.knee.rotation.x = THREE.MathUtils.lerp(1.42, 0, ease);
          riderLeft.shoe.rotation.x = 0;
          riderRight.hip.rotation.set(THREE.MathUtils.lerp(-0.45, 0, ease), 0, THREE.MathUtils.lerp(-0.08, -0.02, ease));
          riderRight.knee.rotation.x = THREE.MathUtils.lerp(1.25, 0, ease);
          riderRight.shoe.rotation.x = 0;
          riderLeftArm.shoulder.rotation.set(THREE.MathUtils.lerp(-0.88, 0, ease), 0, THREE.MathUtils.lerp(0.22, 0.08, ease));
          riderLeftArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.45, -0.12, ease);
          riderRightArm.shoulder.rotation.set(THREE.MathUtils.lerp(-0.82, 0, ease), 0, THREE.MathUtils.lerp(-0.22, -0.08, ease));
          riderRightArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.45, -0.12, ease);
        }
      }
      return;
    }

    // Reset pelvis sway/twist cleanly whenever non-locomotion states take over!
    if (carEnterProgress > 0 || dismountProgress > 0 || driving || doorOpen || stairClimb) {
      body.position.x = THREE.MathUtils.lerp(body.position.x, 0, Math.min(1, dt * 16));
      body.rotation.set(0, 0, 0);
    }

    if (carEnterProgress > 0) {
      // --- REALISTIC 6-PHASE CAR DRIVER-SIDE ENTRY ANIMATION ---
      // Facing +Z: rightLeg (+X) = player's LEFT leg, leftLeg (-X) = player's RIGHT leg,
      //            rightArm (+X) = player's LEFT arm, leftArm (-X) = player's RIGHT arm!
      const pLeftLeg = rightLeg;
      const pRightLeg = leftLeg;
      const pLeftArm = rightArm;
      const pRightArm = leftArm;
      const smooth = Math.min(1, dt * 18);

      let targetBodyY = 0.92;
      let tTorsoX = 0, tTorsoY = 0, tTorsoZ = 0;
      let tHeadX = 0, tHeadY = 0;
      let lHipX = 0, lHipZ = 0, lKneeX = 0.05;
      let rHipX = 0, rHipZ = 0, rKneeX = 0.05;
      let lShX = 0, lShY = 0, lShZ = 0.08, lElX = -0.15;
      let rShX = 0, rShY = 0, rShZ = -0.08, rElX = -0.15;

      if (carEnterProgress < 0.22) {
        // PHASE 1 (0.00 -> 0.22): Stand by driver door, reach with RIGHT hand & pull gate OPEN!
        const p = carEnterProgress / 0.22;
        const reach = Math.sin(p * Math.PI);
        const openPull = p * p * (3 - 2 * p);
        targetBodyY = 0.92;
        tTorsoX = 0.08 * reach;
        tTorsoY = -0.14 * openPull;
        // Right hand reaches forward to grab exterior chrome handle and swings back opening door!
        rShX = THREE.MathUtils.lerp(-0.15, -1.28, Math.min(1, p * 2.2)) + 0.35 * Math.max(0, p - 0.45);
        rShY = THREE.MathUtils.lerp(0, -0.35, openPull);
        rShZ = -0.08;
        rElX = THREE.MathUtils.lerp(-0.18, -0.62, openPull);
        lShX = -0.08;
        lElX = -0.18;
      } else if (carEnterProgress < 0.44) {
        // PHASE 2 (0.22 -> 0.44): Step LEFT leg FIRST into car footwell + bend torso slightly forward under roof!
        const p = (carEnterProgress - 0.22) / 0.22;
        const ease = p * p * (3 - 2 * p);
        const lift = Math.sin(p * Math.PI);
        targetBodyY = THREE.MathUtils.lerp(0.92, 0.78, ease);
        tTorsoX = THREE.MathUtils.lerp(0.06, 0.36, ease); // Bend slightly forward to clear car roof!
        tHeadX = 0.16 * ease;
        // LEFT leg lifts over door sill and plants inside cabin FIRST!
        lHipX = THREE.MathUtils.lerp(0, -1.22, ease) - 0.25 * lift;
        lHipZ = 0.16 * lift;
        lKneeX = THREE.MathUtils.lerp(0.05, 1.12, ease) + 0.22 * lift;
        // RIGHT leg remains planted outside on ground!
        rHipX = THREE.MathUtils.lerp(0, -0.22, ease);
        rKneeX = THREE.MathUtils.lerp(0.05, 0.32, ease);
        // Right hand holds open door edge, left hand guides toward wheel/roof frame
        rShX = THREE.MathUtils.lerp(-0.95, -0.78, ease);
        rShY = -0.38;
        rElX = -0.45;
        lShX = THREE.MathUtils.lerp(-0.1, -0.82, ease);
        lElX = -0.42;
      } else if (carEnterProgress < 0.64) {
        // PHASE 3 (0.44 -> 0.64): Sit down cleanly onto seat while staying bent forward inside cabin!
        const p = (carEnterProgress - 0.44) / 0.20;
        const ease = p * p * (3 - 2 * p);
        targetBodyY = THREE.MathUtils.lerp(0.78, 0.54, ease);
        tTorsoX = THREE.MathUtils.lerp(0.36, 0.24, ease);
        tHeadX = THREE.MathUtils.lerp(0.16, 0.08, ease);
        // Left leg settles seated inside footwell
        lHipX = THREE.MathUtils.lerp(-1.22, -1.42, ease);
        lHipZ = THREE.MathUtils.lerp(0.12, 0.06, ease);
        lKneeX = THREE.MathUtils.lerp(1.12, 1.32, ease);
        // Right leg starts lifting off the ground ready to cross inside last
        rHipX = THREE.MathUtils.lerp(-0.22, -0.58, ease);
        rHipZ = THREE.MathUtils.lerp(0, -0.42, ease);
        rKneeX = THREE.MathUtils.lerp(0.32, 0.72, ease);
        // Arms tuck comfortably inside cabin
        lShX = THREE.MathUtils.lerp(-0.82, -1.02, ease);
        lElX = -0.52;
        rShX = THREE.MathUtils.lerp(-0.78, -0.86, ease);
        rShY = -0.35;
        rElX = -0.48;
      } else if (carEnterProgress < 0.78) {
        // PHASE 4 (0.64 -> 0.78): RIGHT leg crosses cleanly inside the car LAST!
        const p = (carEnterProgress - 0.64) / 0.14;
        const ease = p * p * (3 - 2 * p);
        const arc = Math.sin(p * Math.PI);
        targetBodyY = 0.54;
        tTorsoX = THREE.MathUtils.lerp(0.24, 0.14, ease);
        lHipX = -1.42;
        lHipZ = 0.06;
        lKneeX = 1.32;
        // Right leg swings over the door sill & settles into the footwell!
        rHipX = THREE.MathUtils.lerp(-0.58, -1.42, ease) - 0.18 * arc;
        rHipZ = THREE.MathUtils.lerp(-0.42, -0.06, ease);
        rKneeX = THREE.MathUtils.lerp(0.72, 1.32, ease) + 0.22 * arc;
        lShX = -1.04;
        lElX = -0.55;
        rShX = -0.92;
        rShY = THREE.MathUtils.lerp(-0.35, -0.55, ease);
        rElX = -0.42;
      } else if (carEnterProgress < 0.94) {
        // PHASE 5 (0.78 -> 0.94): Move/lean slightly forward toward gate, catch door handle with RIGHT hand & close door!
        const p = (carEnterProgress - 0.78) / 0.16;
        const reachOut = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
        const pullShut = Math.max(0, (p - 0.25) / 0.75);
        const shutEase = pullShut * pullShut * (3 - 2 * pullShut);
        targetBodyY = 0.54;
        // Lean slightly forward & right toward open gate, then return as door pulls shut!
        tTorsoX = THREE.MathUtils.lerp(0.14, 0.26, reachOut * (1 - shutEase * 0.7));
        tTorsoY = THREE.MathUtils.lerp(0, -0.36, reachOut * (1 - shutEase * 0.75));
        tTorsoZ = THREE.MathUtils.lerp(0, 0.12, reachOut * (1 - shutEase * 0.8));
        tHeadY = tTorsoY * 0.5;
        lHipX = -1.42; lHipZ = 0.06; lKneeX = 1.32;
        rHipX = -1.42; rHipZ = -0.06; rKneeX = 1.32;
        // RIGHT hand reaches out to grab interior door handle and pulls it inward shutting the door!
        rShX = THREE.MathUtils.lerp(-1.26, -0.82, shutEase);
        rShY = THREE.MathUtils.lerp(-0.78, -0.22, shutEase);
        rShZ = 0;
        rElX = THREE.MathUtils.lerp(-0.24, -0.95, shutEase);
        // Left hand already resting on steering wheel
        lShX = -1.04; lShY = -0.14; lElX = -0.62;
      } else {
        // PHASE 6 (0.94 -> 1.00): Settle comfortably inside seat & hold steering wheel with both hands!
        const p = (carEnterProgress - 0.94) / 0.06;
        const ease = p * p * (3 - 2 * p);
        targetBodyY = 0.54;
        tTorsoX = THREE.MathUtils.lerp(0.12, 0.04, ease);
        tTorsoY = THREE.MathUtils.lerp(-0.08, 0, ease);
        tTorsoZ = 0;
        lHipX = -1.42; lHipZ = 0.06; lKneeX = 1.32;
        rHipX = -1.42; rHipZ = -0.06; rKneeX = 1.32;
        lShX = -1.02; lShY = -0.16; lElX = -0.68;
        rShX = -1.02; rShY = 0.16; rElX = -0.68;
      }

      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, smooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, tTorsoX, smooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, tTorsoY, smooth);
      torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, tTorsoZ, smooth);
      headGroup.rotation.set(
        THREE.MathUtils.lerp(headGroup.rotation.x, tHeadX, smooth),
        THREE.MathUtils.lerp(headGroup.rotation.y, tHeadY, smooth),
        0
      );

      pLeftLeg.hip.rotation.set(
        THREE.MathUtils.lerp(pLeftLeg.hip.rotation.x, lHipX, smooth),
        0,
        THREE.MathUtils.lerp(pLeftLeg.hip.rotation.z, lHipZ, smooth)
      );
      pLeftLeg.knee.rotation.x = THREE.MathUtils.lerp(pLeftLeg.knee.rotation.x, lKneeX, smooth);
      pLeftLeg.shoe.rotation.x = 0;

      pRightLeg.hip.rotation.set(
        THREE.MathUtils.lerp(pRightLeg.hip.rotation.x, rHipX, smooth),
        0,
        THREE.MathUtils.lerp(pRightLeg.hip.rotation.z, rHipZ, smooth)
      );
      pRightLeg.knee.rotation.x = THREE.MathUtils.lerp(pRightLeg.knee.rotation.x, rKneeX, smooth);
      pRightLeg.shoe.rotation.x = 0;

      pLeftArm.shoulder.rotation.set(
        THREE.MathUtils.lerp(pLeftArm.shoulder.rotation.x, lShX, smooth),
        THREE.MathUtils.lerp(pLeftArm.shoulder.rotation.y, lShY, smooth),
        THREE.MathUtils.lerp(pLeftArm.shoulder.rotation.z, lShZ, smooth)
      );
      pLeftArm.elbow.rotation.x = THREE.MathUtils.lerp(pLeftArm.elbow.rotation.x, lElX, smooth);

      pRightArm.shoulder.rotation.set(
        THREE.MathUtils.lerp(pRightArm.shoulder.rotation.x, rShX, smooth),
        THREE.MathUtils.lerp(pRightArm.shoulder.rotation.y, rShY, smooth),
        THREE.MathUtils.lerp(pRightArm.shoulder.rotation.z, rShZ, smooth)
      );
      pRightArm.elbow.rotation.x = THREE.MathUtils.lerp(pRightArm.elbow.rotation.x, rElX, smooth);
      return;
    }
    if (dismountProgress > 0) {
      // --- REALISTIC BIKE DISMOUNT ANIMATION ---
      // Facing +Z: riderLeft (+X) handles side stand & supports on ground;
      //            riderRight (-X) lifts UPWARDS & swings BACK over the rear seat!
      const riderLeft = rightLeg;
      const riderRight = leftLeg;
      const riderLeftArm = rightArm;
      const riderRightArm = leftArm;
      const smooth = Math.min(1, dt * 16);

      let targetBodyY = 0.86;
      let targetTorsoX = 0.24;
      let targetTorsoY = 0;
      let targetTorsoZ = 0;
      let lHipX = -0.22, lHipY = 0, lHipZ = 0.36, lKneeX = 0.22, lShoeX = 0.05;
      let rHipX = -0.22, rHipY = 0, rHipZ = -0.36, rKneeX = 0.22, rShoeX = 0.05;
      let lShX = -1.05, lShZ = 0.18, lElX = -0.35;
      let rShX = -1.05, rShZ = -0.18, rElX = -0.35;

      if (dismountProgress < 0.28) {
        // PHASE 1 (0 -> 0.28): Turn LEFT leg outward & back/down to flip the Side Stand!
        const p = dismountProgress / 0.28;
        const ease = Math.sin(p * Math.PI); // Out & kick stand down
        const down = p * p * (3 - 2 * p);
        lHipX = THREE.MathUtils.lerp(-0.22, 0.24, ease);
        lHipY = 0.42 * ease; // Turn left leg/foot outward to catch side stand!
        lHipZ = THREE.MathUtils.lerp(0.36, 0.52, ease);
        lKneeX = THREE.MathUtils.lerp(0.22, 0.48, ease);
        lShoeX = 0.32 * ease;
        // Right leg stays resting lightly on right side while flipping side stand
        rHipX = -0.26;
        rHipZ = -0.34;
        rKneeX = 0.28;
        targetTorsoZ = -0.06 * down;
      } else if (dismountProgress < 0.48) {
        // PHASE 2 (0.28 -> 0.48): Rest LEFT leg firmly to the ground as bike leans onto Side Stand!
        const p = (dismountProgress - 0.28) / 0.20;
        const ease = p * p * (3 - 2 * p);
        targetBodyY = THREE.MathUtils.lerp(0.86, 0.90, ease);
        lHipX = THREE.MathUtils.lerp(0.05, -0.08, ease);
        lHipY = THREE.MathUtils.lerp(0.18, 0.05, ease);
        lHipZ = THREE.MathUtils.lerp(0.42, 0.24, ease);
        lKneeX = THREE.MathUtils.lerp(0.32, 0.10, ease);
        lShoeX = 0.04;
        // Right leg begins lifting off right side
        rHipX = THREE.MathUtils.lerp(-0.26, 0.15, ease);
        rHipZ = THREE.MathUtils.lerp(-0.34, -0.45, ease);
        rKneeX = THREE.MathUtils.lerp(0.28, 0.65, ease);
        // Right hand starts releasing handlebar
        rShX = THREE.MathUtils.lerp(-1.05, -0.55, ease);
        rShZ = THREE.MathUtils.lerp(-0.18, -0.32, ease);
        targetTorsoX = THREE.MathUtils.lerp(0.24, 0.18, ease);
        targetTorsoY = -0.22 * ease;
      } else if (dismountProgress < 0.82) {
        // PHASE 3 (0.48 -> 0.82): RIGHT leg lifts UPWARDS & swings BACK over the rear seat!
        const p = (dismountProgress - 0.48) / 0.34;
        const arc = Math.sin(p * Math.PI); // Peaks right over the rear saddle!
        const ease = p * p * (3 - 2 * p);
        targetBodyY = THREE.MathUtils.lerp(0.90, 0.92, ease);

        // Left leg remains solidly planted on ground supporting full body weight!
        lHipX = -0.04;
        lHipY = 0;
        lHipZ = THREE.MathUtils.lerp(0.24, 0.04, ease);
        lKneeX = 0.06;
        lShoeX = 0;

        // Right leg sweeps UPWARDS & BACK behind the seat! (+X hip rotation swings thigh BACK & UP!)
        rHipX = THREE.MathUtils.lerp(0.15, 0.04, ease) + 1.32 * arc;
        rHipY = -0.28 * arc;
        rHipZ = THREE.MathUtils.lerp(-0.45, -0.04, ease) - 0.58 * arc;
        rKneeX = THREE.MathUtils.lerp(0.65, 0.08, ease) + 0.52 * arc;
        rShoeX = -0.25 * arc;

        // Slight forward torso counter-lean as right leg swings high back over the seat
        targetTorsoX = 0.18 + 0.18 * arc;
        targetTorsoY = -0.22 - 0.18 * arc;
        targetTorsoZ = 0.12 * arc;

        // Arms smoothly release handlebars for balance
        lShX = THREE.MathUtils.lerp(-1.05, -0.22, ease);
        lShZ = THREE.MathUtils.lerp(0.18, 0.22, ease);
        lElX = THREE.MathUtils.lerp(-0.35, -0.22, ease);
        rShX = THREE.MathUtils.lerp(-0.55, -0.12, ease);
        rShZ = THREE.MathUtils.lerp(-0.32, -0.28, ease) - 0.2 * arc;
        rElX = THREE.MathUtils.lerp(-0.35, -0.2, ease);
      } else {
        // PHASE 4 (0.82 -> 1.00): Right leg settles cleanly onto ground beside left leg!
        const p = (dismountProgress - 0.82) / 0.18;
        const ease = p * p * (3 - 2 * p);
        targetBodyY = 0.92;
        lHipX = THREE.MathUtils.lerp(-0.04, 0, ease);
        lHipZ = THREE.MathUtils.lerp(0.04, 0, ease);
        lKneeX = THREE.MathUtils.lerp(0.06, 0, ease);
        rHipX = THREE.MathUtils.lerp(0.04, 0, ease);
        rHipZ = THREE.MathUtils.lerp(-0.04, 0, ease);
        rKneeX = THREE.MathUtils.lerp(0.08, 0, ease);
        targetTorsoX = THREE.MathUtils.lerp(0.18, 0, ease);
        targetTorsoY = THREE.MathUtils.lerp(-0.22, 0, ease);
        targetTorsoZ = 0;
        lShX = THREE.MathUtils.lerp(-0.22, 0, ease);
        lShZ = THREE.MathUtils.lerp(0.22, 0.08, ease);
        lElX = THREE.MathUtils.lerp(-0.22, -0.14, ease);
        rShX = THREE.MathUtils.lerp(-0.12, 0, ease);
        rShZ = THREE.MathUtils.lerp(-0.28, -0.08, ease);
        rElX = THREE.MathUtils.lerp(-0.2, -0.14, ease);
      }

      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, smooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, targetTorsoX, smooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, targetTorsoY, smooth);
      torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, targetTorsoZ, smooth);
      headGroup.rotation.set(0, 0, 0);

      riderLeft.hip.rotation.x = THREE.MathUtils.lerp(riderLeft.hip.rotation.x, lHipX, smooth);
      riderLeft.hip.rotation.y = THREE.MathUtils.lerp(riderLeft.hip.rotation.y, lHipY, smooth);
      riderLeft.hip.rotation.z = THREE.MathUtils.lerp(riderLeft.hip.rotation.z, lHipZ, smooth);
      riderLeft.knee.rotation.x = THREE.MathUtils.lerp(riderLeft.knee.rotation.x, lKneeX, smooth);
      riderLeft.shoe.rotation.x = THREE.MathUtils.lerp(riderLeft.shoe.rotation.x, lShoeX, smooth);

      riderRight.hip.rotation.x = THREE.MathUtils.lerp(riderRight.hip.rotation.x, rHipX, smooth);
      riderRight.hip.rotation.y = THREE.MathUtils.lerp(riderRight.hip.rotation.y, rHipY, smooth);
      riderRight.hip.rotation.z = THREE.MathUtils.lerp(riderRight.hip.rotation.z, rHipZ, smooth);
      riderRight.knee.rotation.x = THREE.MathUtils.lerp(riderRight.knee.rotation.x, rKneeX, smooth);
      riderRight.shoe.rotation.x = THREE.MathUtils.lerp(riderRight.shoe.rotation.x, rShoeX, smooth);

      // Keep rider's hands locked onto the exact held handlebar angle while flipping side stand (0..0.28)
      // and left hand steadying the held left grip while leaning bike onto side stand (0.28..0.48)!
      if (dismountProgress < 0.48) {
        const cosS = Math.cos(steerAngle);
        const sinS = Math.sin(steerAngle);
        const torsoPivotY = 0.16 + body.position.y + 0.10;
        const gLx = 0.32 * cosS - dismountOffsetX;
        const gLy = 1.08 - torsoPivotY;
        const gLz = (0.62 - 0.32 * sinS) - dismountOffsetZ;
        const gRx = -0.32 * cosS - dismountOffsetX;
        const gRy = 1.08 - torsoPivotY;
        const gRz = (0.62 + 0.32 * sinS) - dismountOffsetZ;

        // Bend torso slightly forward if needed during Phase 1 so BOTH hands stay locked onto held grips!
        if (dismountProgress < 0.28) {
          for (let iter = 0; iter < 5; iter++) {
            const curR = evalBikeReach(torsoGroup.rotation.x, torsoGroup.rotation.y, torsoGroup.rotation.z, gLx, gLy, gLz, gRx, gRy, gRz);
            if (curR.maxD <= 0.562) break;
            torsoGroup.rotation.x = THREE.MathUtils.clamp(torsoGroup.rotation.x + (curR.maxD - 0.562) * 2.5, 0.24, 1.05);
            torsoGroup.rotation.y = THREE.MathUtils.clamp(torsoGroup.rotation.y + (curR.dR - curR.dL) * 0.9, -0.65, 0.65);
          }
        }
        evalBikeReach(torsoGroup.rotation.x, torsoGroup.rotation.y, torsoGroup.rotation.z, gLx, gLy, gLz, gRx, gRy, gRz);
        // Left hand stays on held left grip through Phase 1 & 2!
        solveArmIK(riderLeftArm, 1, _ikGripL.x, _ikGripL.y, _ikGripL.z, 1);
        riderLeftArm.hand.rotation.x = 0.14;
        riderLeftArm.fingers.rotation.x = 1.02;

        if (dismountProgress < 0.28) {
          // Right hand stays on held right grip while kicking side stand down!
          solveArmIK(riderRightArm, -1, _ikGripR.x, _ikGripR.y, _ikGripR.z, 1);
          riderRightArm.hand.rotation.x = 0.14;
          riderRightArm.fingers.rotation.x = 1.02;
        } else {
          // Right hand releases smoothly during Phase 2 as bike leans onto side stand!
          riderRightArm.shoulder.rotation.x = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.x, rShX, smooth);
          riderRightArm.shoulder.rotation.y = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.y, 0, smooth);
          riderRightArm.shoulder.rotation.z = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.z, rShZ, smooth);
          riderRightArm.elbow.rotation.x = THREE.MathUtils.lerp(riderRightArm.elbow.rotation.x, rElX, smooth);
          riderRightArm.hand.rotation.x = THREE.MathUtils.lerp(riderRightArm.hand.rotation.x, 0, smooth);
          riderRightArm.fingers.rotation.x = THREE.MathUtils.lerp(riderRightArm.fingers.rotation.x, 0.25, smooth);
        }
      } else {
        riderLeftArm.shoulder.rotation.x = THREE.MathUtils.lerp(riderLeftArm.shoulder.rotation.x, lShX, smooth);
        riderLeftArm.shoulder.rotation.y = THREE.MathUtils.lerp(riderLeftArm.shoulder.rotation.y, 0, smooth);
        riderLeftArm.shoulder.rotation.z = THREE.MathUtils.lerp(riderLeftArm.shoulder.rotation.z, lShZ, smooth);
        riderLeftArm.elbow.rotation.x = THREE.MathUtils.lerp(riderLeftArm.elbow.rotation.x, lElX, smooth);
        riderLeftArm.hand.rotation.x = THREE.MathUtils.lerp(riderLeftArm.hand.rotation.x, 0, smooth);
        riderLeftArm.fingers.rotation.x = THREE.MathUtils.lerp(riderLeftArm.fingers.rotation.x, 0.25, smooth);

        riderRightArm.shoulder.rotation.x = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.x, rShX, smooth);
        riderRightArm.shoulder.rotation.y = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.y, 0, smooth);
        riderRightArm.shoulder.rotation.z = THREE.MathUtils.lerp(riderRightArm.shoulder.rotation.z, rShZ, smooth);
        riderRightArm.elbow.rotation.x = THREE.MathUtils.lerp(riderRightArm.elbow.rotation.x, rElX, smooth);
        riderRightArm.hand.rotation.x = THREE.MathUtils.lerp(riderRightArm.hand.rotation.x, 0, smooth);
        riderRightArm.fingers.rotation.x = THREE.MathUtils.lerp(riderRightArm.fingers.rotation.x, 0.25, smooth);
      }
      return;
    }

    // Reset hip Y yaw when not dismounting
    leftLeg.hip.rotation.y = 0;
    rightLeg.hip.rotation.y = 0;

    if (driving) {
      const smooth = Math.min(1, dt * 13);
      // Note: Facing +Z, +X is the rider's LEFT side (gear pedal) and -X is the rider's RIGHT side (kick-start lever)!
      const riderLeft = rightLeg;
      const riderRight = leftLeg;

      if (vehicleType === 'bike') {
        // Compute Choke ("Chalk") Start blend envelope (0 -> 1 -> 0):
        // Phase 1 (0..0.32): bend forward-left & reach left hand to under-tank choke nozzle
        // Phase 2 (0.32..0.72): grip & turn nozzle smoothly UPWARD
        // Phase 3 (0.72..1.00): release nozzle & return left hand cleanly to handlebar grip!
        let chokeBlend = 0;
        let chokeTurnEase = 0;
        if (chokeProgress > 0) {
          if (chokeProgress < 0.32) {
            const t = chokeProgress / 0.32;
            chokeBlend = t * t * (3 - 2 * t);
          } else if (chokeProgress < 0.72) {
            chokeBlend = 1;
            const t = (chokeProgress - 0.32) / 0.40;
            chokeTurnEase = t * t * (3 - 2 * t);
          } else {
            const t = 1 - (chokeProgress - 0.72) / 0.28;
            chokeBlend = t * t * (3 - 2 * t);
            chokeTurnEase = 1;
          }
        }

        // Compute Tank Cap Close-From-Upside blend envelope (0 -> 1 -> 0):
        // Phase 1 (0..0.34): lift RIGHT hand up ABOVE open fuel tank cap (from upside!)
        // Phase 2 (0.34..0.72): press palm firmly DOWNWARD from upside closing cap flush onto tank!
        // Phase 3 (0.72..1.00): lift slightly & return RIGHT hand back to right handlebar grip!
        let closeCapBlend = 0;
        let closeCapPush = 0;
        if (refuelCloseCapProgress > 0) {
          if (refuelCloseCapProgress < 0.34) {
            const t = refuelCloseCapProgress / 0.34;
            closeCapBlend = t * t * (3 - 2 * t);
          } else if (refuelCloseCapProgress < 0.72) {
            closeCapBlend = 1;
            const t = (refuelCloseCapProgress - 0.34) / 0.38;
            closeCapPush = t * t * (3 - 2 * t);
          } else {
            const t = 1 - (refuelCloseCapProgress - 0.72) / 0.28;
            closeCapBlend = t * t * (3 - 2 * t);
            closeCapPush = 1;
          }
        }

        // Compute realistic Kick-Start Slight Stand-Up & Right-Side Weight Transfer onto Kick Foot!
        // Phase 1 (0..0.24): Right foot hooks & rotates kick pedal outward to right side (-X), plants sole on black rubber pad
        // Phase 2 (0.24..0.42): Rider stands up slightly off the bike seat (+0.13m) & shifts weight right (-X) onto kick foot
        // Phase 3 (0.42..0.74): Rider drives kick ALL THE WAY BACK & DOWN while body weight drops firmly onto that kick foot!
        // Phase 4 (0.74..1.00): Spring returns kick upward, rider settles back onto seat & foot returns to ground!
        let kickStandLift = 0;
        let kickBodyShiftX = 0;
        let kickTorsoExtraX = 0;
        let kickTorsoLeanZ = 0;
        if (kickProgress > 0) {
          if (kickProgress < 0.24) {
            const t = kickProgress / 0.24;
            const e = t * t * (3 - 2 * t);
            kickStandLift = 0.025 * e;
            kickBodyShiftX = -0.018 * e;
            kickTorsoExtraX = 0.04 * e;
            kickTorsoLeanZ = 0.05 * e; // +Z leans slightly toward rider's RIGHT (-X) over kick leg!
          } else if (kickProgress < 0.42) {
            // Stand up very slightly off the seat so the rest of the body relies on the right kick foot!
            const t = (kickProgress - 0.24) / 0.18;
            const e = t * t * (3 - 2 * t);
            kickStandLift = THREE.MathUtils.lerp(0.025, 0.13, e);
            kickBodyShiftX = THREE.MathUtils.lerp(-0.018, -0.058, e);
            kickTorsoExtraX = THREE.MathUtils.lerp(0.04, 0.12, e);
            kickTorsoLeanZ = THREE.MathUtils.lerp(0.05, 0.14, e);
          } else if (kickProgress < 0.56) {
            // FAST explosive body weight plunge downward & right as boot slams kick ALL THE WAY BACK!
            const t = (kickProgress - 0.42) / 0.14;
            const drive = 1 - Math.pow(1 - t, 2.4);
            kickStandLift = THREE.MathUtils.lerp(0.13, -0.03, drive);
            kickBodyShiftX = THREE.MathUtils.lerp(-0.058, -0.072, drive);
            kickTorsoExtraX = THREE.MathUtils.lerp(0.12, 0.22, drive);
            kickTorsoLeanZ = THREE.MathUtils.lerp(0.14, 0.19, drive);
          } else if (kickProgress < 0.63) {
            // Brief weighty follow-through at bottom of kick stroke
            kickStandLift = -0.03;
            kickBodyShiftX = -0.072;
            kickTorsoExtraX = 0.22;
            kickTorsoLeanZ = 0.19;
          } else {
            // Settle smoothly back down onto the bike seat!
            const t = (kickProgress - 0.63) / 0.37;
            const e = t * t * (3 - 2 * t);
            kickStandLift = THREE.MathUtils.lerp(-0.03, 0, e);
            kickBodyShiftX = THREE.MathUtils.lerp(-0.072, 0, e);
            kickTorsoExtraX = THREE.MathUtils.lerp(0.22, 0, e);
            kickTorsoLeanZ = THREE.MathUtils.lerp(0.19, 0, e);
          }
        }

        const targetBodyY = 0.86 - 0.055 * chokeBlend + kickStandLift;
        const bodyLerp = kickProgress >= 0.42 && kickProgress <= 0.63 ? Math.min(1, dt * 36) : (kickProgress > 0 ? Math.min(1, dt * 20) : smooth);
        body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, bodyLerp);
        body.position.x = THREE.MathUtils.lerp(body.position.x, kickBodyShiftX, bodyLerp);
        let targetTorsoX = (bikeReversing ? 0.34 : 0.44) + kickTorsoExtraX;
        let targetTorsoZ = kickTorsoLeanZ;

        // Default riding posture: BOTH sneaker soles HARD-TOUCHED to top of left & right footrests via exact 2-bone IK (zero floating!)
        const restPegL = solveBikeFootOnPedal(1, 0.275, 0.276, 0.05, -0.036, 0.0, 0, body.position.y, body.position.x);
        const restPegR = solveBikeFootOnPedal(-1, -0.275, 0.276, 0.05, -0.036, 0.0, 0, body.position.y, body.position.x);
        let lHipX = restPegL.hipX, lHipZ = restPegL.hipZ, lKneeX = restPegL.kneeX, lShoeX = restPegL.shoeX;
        let rHipX = restPegR.hipX, rHipZ = restPegR.hipZ, rKneeX = restPegR.kneeX, rShoeX = restPegR.shoeX;

        let useExactRightLeg = false;
        if (bikeReversing && kickProgress <= 0) {
          // --- MANUAL FOOT-WALK REVERSE ON BIKE (up to 3 km/h) ---
          // Both legs straddle the bike on the ground and alternate pushing backward slowly!
          // Cycle: step forward off ground -> plant heel forward -> push sole smoothly backward propelling bike!
          const evalBikeBackWalk = (ph) => {
            const s = Math.sin(ph);        // +1 = leg reaching forward to plant, -1 = leg finished pushing backward
            const lift = Math.max(0, Math.cos(ph)); // Foot lifts slightly while repositioning forward
            return {
              hipX: -0.26 - s * 0.30,                // -0.56 (forward plant) -> +0.04 (backward push-off)
              kneeX: 0.26 + lift * 0.40 + Math.max(0, s) * 0.14, // Bends cleanly when stepping forward, extends on push!
              shoeX: 0.06 - s * 0.14 + lift * 0.08
            };
          };
          const revL = evalBikeBackWalk(bikeReversePhase);
          const revR = evalBikeBackWalk(bikeReversePhase + Math.PI);
          lHipX = revL.hipX; lHipZ = 0.38; lKneeX = revL.kneeX; lShoeX = revL.shoeX;
          rHipX = revR.hipX; rHipZ = -0.38; rKneeX = revR.kneeX; rShoeX = revR.shoeX;
          // Subtle natural weight sway as rider pushes off alternating left/right feet
          targetTorsoZ = Math.sin(bikeReversePhase) * 0.045;
        } else if (kickProgress > 0) {
          // --- REALISTIC INDIAN BIKE KICK-START ANIMATION (Shift + Hold K) ---
          // Left leg stays planted firmly on the ground (+X), straightening naturally as rider stands slightly off the seat!
          const leftGroundIK = solveBikeFootOnPedal(1, 0.37, 0.036, -0.06, -0.036, 0.0, 0.0, body.position.y, body.position.x);
          lHipX = leftGroundIK.hipX;
          lHipZ = leftGroundIK.hipZ;
          lKneeX = leftGroundIK.kneeX;
          lShoeX = leftGroundIK.shoeX;

          // Compute EXACT live 3D top surface of the folding black rubber kick pad in bike.bodyGroup space!
          // kickLever pivot = (-0.22, 0.40, -0.18); kickPadPivot = (-0.045, 0.26, -0.04); pad center = (0, 0, +0.072) rotated by -kickUnfold*PI/2
          const foldRad = -kickUnfold * (Math.PI * 0.5);
          const pxL = -0.045 + 0.072 * Math.sin(foldRad);
          const pyL = 0.26;
          const pzL = -0.04 + 0.072 * Math.cos(foldRad);
          const cK = Math.cos(kickShaftAngle);
          const sK = Math.sin(kickShaftAngle);
          const padTopX = -0.22 + pxL;
          const padTopY = 0.40 + (pyL * cK - pzL * sK) + 0.024;
          const padTopZ = -0.18 + (pyL * sK + pzL * cK);

          // Ground rest target for right foot before/after kick
          const groundRX = -0.36;
          const groundRY = 0.036;
          const groundRZ = -0.08;

          let targetX = padTopX;
          let targetY = padTopY;
          let targetZ = padTopZ;
          let footPitch = 0.04;

          if (kickProgress < 0.14) {
            // Reach smoothly from ground up onto the black rubber kick pad so foot rotates it outward!
            const t = kickProgress / 0.14;
            const e = t * t * (3 - 2 * t);
            targetX = THREE.MathUtils.lerp(groundRX, padTopX, e);
            targetY = THREE.MathUtils.lerp(groundRY, padTopY, e) + Math.sin(e * Math.PI) * 0.07;
            targetZ = THREE.MathUtils.lerp(groundRZ, padTopZ, e);
            footPitch = THREE.MathUtils.lerp(0, 0.08, e);
          } else if (kickProgress < 0.72) {
            // HARD-TOUCHED directly on top of the black rubber kick pad while rotating it right,
            // standing slightly up on it, and snapping ALL THE WAY BACK & DOWN!
            targetX = padTopX;
            targetY = padTopY;
            targetZ = padTopZ;
            const strokeT = THREE.MathUtils.clamp((kickProgress - 0.42) / 0.14, 0, 1);
            footPitch = THREE.MathUtils.lerp(0.08, -0.30, strokeT);
          } else {
            // Smoothly step right foot off returning kick pad back down to the ground!
            const t = (kickProgress - 0.72) / 0.28;
            const e = t * t * (3 - 2 * t);
            targetX = THREE.MathUtils.lerp(padTopX, groundRX, e);
            targetY = THREE.MathUtils.lerp(padTopY, groundRY, e) + Math.sin(e * Math.PI) * 0.05;
            targetZ = THREE.MathUtils.lerp(padTopZ, groundRZ, e);
            footPitch = THREE.MathUtils.lerp(-0.14, 0, e);
          }

          const kickFootIK = solveBikeFootOnPedal(-1, targetX, targetY, targetZ, -0.036, 0.015, footPitch, body.position.y, body.position.x);
          rHipX = kickFootIK.hipX;
          rHipZ = kickFootIK.hipZ;
          rKneeX = kickFootIK.kneeX;
          rShoeX = kickFootIK.shoeX;
          useExactRightLeg = true;
        } else if (!bikeMoving) {
          // Bike is stationary -> feet rest on the ground unless actively using pedals!
          if (rearBrakePull > 0.02) {
            // Holding Spacebar rear brake -> lift right foot onto right footrest / rear brake pedal!
            rHipX = restPegR.hipX;
            rHipZ = restPegR.hipZ;
            rKneeX = restPegR.kneeX;
            rShoeX = restPegR.shoeX;
          } else {
            rHipX = -0.22;
            rHipZ = -0.36;
            rKneeX = 0.22;
            rShoeX = 0.05;
          }

          if (clutchHeld || gearShiftProgress > 0) {
            // Pressing Shift (clutch) or shifting gear -> place LEFT leg up onto left footrest!
            lHipX = restPegL.hipX;
            lHipZ = restPegL.hipZ;
            lKneeX = restPegL.kneeX;
            lShoeX = restPegL.shoeX;
          } else {
            // Left leg also firmly planted on the ground!
            lHipX = -0.22;
            lHipZ = 0.36;
            lKneeX = 0.22;
            lShoeX = 0.05;
          }
        }

        // --- EXACT HARD-TOUCH RIGHT FOOT ON REAR BRAKE PEDAL (Spacebar hold duration — ZERO floating!) ---
        // Bike rearBrakePedal pivot = (-0.23, 0.278, 0.04), rubber pad top at local (-0.045, +0.022, +0.185)!
        if (kickProgress <= 0 && rearBrakePull > 0.01) {
          const brakeAng = rearBrakePull * 0.44;
          const cB = Math.cos(brakeAng);
          const sB = Math.sin(brakeAng);
          // Exact live 3D top surface of rear brake rubber pad in bike.bodyGroup space:
          const padX = -0.275;
          const padY = 0.278 + (0.022 * cB - 0.185 * sB);
          const padZ = 0.040 + (0.022 * sB + 0.185 * cB);

          // Blend smoothly from right footpeg onto rear brake pad top surface (sole stays HARD-TOUCHED to pad!)
          const engage = Math.min(1, rearBrakePull * 3.6);
          const restX = -0.275, restY = 0.276, restZ = 0.155;
          const cx = THREE.MathUtils.lerp(restX, padX, engage);
          const cy = THREE.MathUtils.lerp(restY, padY, engage);
          const cz = THREE.MathUtils.lerp(restZ, padZ, engage);
          const targetPitch = THREE.MathUtils.lerp(0, 0.08 + 0.40 * rearBrakePull, engage);
          const rIK = solveBikeFootOnPedal(-1, cx, cy, cz, -0.036, 0.105, targetPitch, body.position.y);
          rHipX = rIK.hipX;
          rHipZ = rIK.hipZ;
          rKneeX = rIK.kneeX;
          rShoeX = rIK.shoeX;
          useExactRightLeg = true;
        }

        // --- EXACT HARD-TOUCH LEFT FOOT ON HEEL-TOE GEAR SHIFTER (ZERO pass-through, ZERO air gap!) ---
        // Bike gearPedal pivot = (0.24, 0.278, 0.06):
        //  - CLICK DOWN (dir > 0): Front TOE SOLE presses TOP of front toePad (+0.295, +0.016, +0.155)
        //      (Splendor all-up: downshifts & Neutral; Other bikes 1-down/5-up: N->1 & downshifts from 2..5)
        //  - CLICK BACKWARD (dir < 0): HEEL presses TOP of back heelPad (+0.295, +0.016, -0.155)
        //      (Splendor all-up: N->1 via Shift+1 & 1->2->3->4; Other bikes 1-down/5-up: 1->N & 1->2->3->4->5)
        // Foot sole ALWAYS stays strictly ON TOP of the lever — NEVER passes through the stick!
        let useExactLeftLeg = false;
        if (gearShiftProgress > 0 && gearShiftDir !== 0) {
          const gp = THREE.MathUtils.clamp(gearShiftProgress, 0, 1);
          let engageBlend = 0;
          let leverClick = 0;
          if (gp < 0.24) {
            const t = gp / 0.24;
            engageBlend = t * t * (3 - 2 * t);
          } else if (gp < 0.66) {
            engageBlend = 1;
            const t = (gp - 0.24) / 0.42;
            leverClick = Math.sin(t * Math.PI);
          } else {
            const t = 1 - (gp - 0.66) / 0.34;
            engageBlend = t * t * (3 - 2 * t);
          }

          const leverAngle = gearShiftDir > 0 ? (0.34 * leverClick) : (-0.34 * leverClick);
          const cL = Math.cos(leverAngle);
          const sL = Math.sin(leverAngle);
          const padR = 0.018;
          const padX = 0.295;

          if (gearShiftDir > 0) {
            // FRONT TOE DOWN CLICK: toe sole (0, -0.036, +0.105) HARD-TOUCHES TOP of front toePad (+0.016, +0.155)!
            const padY = 0.278 + (0.016 * cL - 0.155 * sL) + padR;
            const padZ = 0.060 + (0.016 * sL + 0.155 * cL);
            // Smoothly lift toe slightly while sliding over front peg so it clears cleanly and lands on TOP!
            const hopY = gp < 0.24 ? Math.sin((gp / 0.24) * Math.PI) * 0.032 : (gp > 0.66 ? Math.sin(((gp - 0.66) / 0.34) * Math.PI) * 0.025 : 0);
            const cx = THREE.MathUtils.lerp(0.275, padX, engageBlend);
            const cy = THREE.MathUtils.lerp(0.276, padY, engageBlend) + hopY;
            const cz = THREE.MathUtils.lerp(0.175, padZ, engageBlend);
            const pitch = THREE.MathUtils.lerp(0, 0.06 + 0.28 * leverClick, engageBlend);
            const lIK = solveBikeFootOnPedal(1, cx, cy, cz, -0.036, 0.105, pitch, body.position.y);
            lHipX = lIK.hipX;
            lHipZ = lIK.hipZ;
            lKneeX = lIK.kneeX;
            lShoeX = lIK.shoeX;
          } else {
            // BACK-SIDED HEEL CLICK (Upshifting 1->2->3->4->5):
            // Heel bottom (0, -0.036, -0.100) HARD-TOUCHES TOP of back-sided heelPad (+0.016, -0.155) & presses it DOWN!
            const padY = 0.278 + (0.016 * cL - (-0.155) * sL) + padR;
            const padZ = 0.060 + (0.016 * sL + (-0.155) * cL);
            const hopY = gp < 0.24 ? Math.sin((gp / 0.24) * Math.PI) * 0.032 : (gp > 0.66 ? Math.sin(((gp - 0.66) / 0.34) * Math.PI) * 0.025 : 0);
            const cx = THREE.MathUtils.lerp(0.275, padX, engageBlend);
            const cy = THREE.MathUtils.lerp(0.276, padY, engageBlend) + hopY;
            const cz = THREE.MathUtils.lerp(-0.028, padZ, engageBlend);
            // Heel pushes down while front toe tilts UPWARD cleanly away from the front stick!
            const pitch = THREE.MathUtils.lerp(0, -0.10 - 0.26 * leverClick, engageBlend);
            const lIK = solveBikeFootOnPedal(1, cx, cy, cz, -0.036, -0.100, pitch, body.position.y);
            lHipX = lIK.hipX;
            lHipZ = lIK.hipZ;
            lKneeX = lIK.kneeX;
            lShoeX = lIK.shoeX;
          }
          useExactLeftLeg = true;
        }

        // --- EXACT HANDLEBAR GRIP COORDINATES + CHOKE NOZZLE TARGET + DYNAMIC FORWARD TORSO BEND ---
        // Bike steeringAssembly pivot = (0, 0.96, 0.44), grips at (±0.32, 0.12, 0) in steeringAssembly,
        // under-tank left choke nozzle at (+0.19, 0.76, 0.16), seatPos = (0, 0.16, -0.18)!
        const cosS = Math.cos(steerAngle);
        const sinS = Math.sin(steerAngle);
        const torsoPivotY = 0.16 + body.position.y + 0.10;
        let gLx = 0.32 * cosS - body.position.x;
        let gLy = 1.08 - torsoPivotY;
        let gLz = 0.62 - 0.32 * sinS;
        let gRx = -0.32 * cosS - body.position.x;
        let gRy = 1.08 - torsoPivotY;
        let gRz = 0.62 + 0.32 * sinS;

        if (chokeBlend > 0.001) {
          // Left hand leaves left handlebar grip to grasp & rotate the left-side choke nozzle UPWARD!
          const nzX = 0.22;
          const nzY = (0.725 + 0.085 * chokeTurnEase) - torsoPivotY;
          const nzZ = (0.16 + 0.036 * Math.sin(chokeTurnEase * Math.PI)) + 0.18;
          gLx = THREE.MathUtils.lerp(gLx, nzX, chokeBlend);
          gLy = THREE.MathUtils.lerp(gLy, nzY, chokeBlend);
          gLz = THREE.MathUtils.lerp(gLz, nzZ, chokeBlend);
        }

        if (closeCapBlend > 0.001) {
          // Right hand lifts ABOVE the open tank cap (y=1.26) & presses firmly DOWNWARD from upside (y=1.085)!
          const capX = -0.01;
          const capY = (1.26 - 0.175 * closeCapPush) - torsoPivotY;
          const capZ = 0.225 + 0.18;
          gRx = THREE.MathUtils.lerp(gRx, capX, closeCapBlend);
          gRy = THREE.MathUtils.lerp(gRy, capY, closeCapBlend);
          gRz = THREE.MathUtils.lerp(gRz, capZ, closeCapBlend);
        }

        const steerNorm = THREE.MathUtils.clamp(steerAngle / 0.56, -1, 1);
        const brakeLean = THREE.MathUtils.clamp(brakeDive * 0.65, -0.06, 0.18);

        // Compute dynamic torso forward bend & turn-in twist automatically so BOTH hands ALWAYS hold their targets!
        let desiredTorsoX = THREE.MathUtils.lerp(targetTorsoX + brakeLean, 1.06, chokeBlend);
        if (closeCapBlend > 0.001) {
          desiredTorsoX = THREE.MathUtils.lerp(desiredTorsoX, 0.72 + 0.08 * closeCapPush, closeCapBlend);
        }
        let desiredTorsoY = THREE.MathUtils.lerp(steerAngle * 0.58, 0.22, chokeBlend);
        if (bikeReversing) {
          // Subtle natural right-shoulder torso twist (-Y = right) while both hands stay locked on handlebar grips!
          desiredTorsoY = THREE.MathUtils.clamp(steerAngle * 0.35 - 0.26, -0.52, 0.42);
        }
        const desiredTorsoZ = THREE.MathUtils.lerp(targetTorsoZ, -0.22, chokeBlend); // -Z tilts torso toward LEFT (+X)!
        const COMFORT_REACH = 0.535;
        const HARD_MAX_REACH = 0.566; // Strictly below arm length L1+L2 = 0.580m!

        for (let iter = 0; iter < 6; iter++) {
          const r = evalBikeReach(desiredTorsoX, desiredTorsoY, desiredTorsoZ, gLx, gLy, gLz, gRx, gRy, gRz);
          if (r.maxD <= COMFORT_REACH) break;
          const excess = r.maxD - COMFORT_REACH;
          desiredTorsoX = THREE.MathUtils.clamp(desiredTorsoX + excess * 2.45, 0.36, 1.18);
          desiredTorsoY = THREE.MathUtils.clamp(desiredTorsoY + (r.dR - r.dL) * 1.10, -0.68, 0.68);
        }

        const torsoSmooth = Math.min(1, dt * 18);
        torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, desiredTorsoX, torsoSmooth);
        torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, desiredTorsoY, torsoSmooth);
        torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, desiredTorsoZ, torsoSmooth);

        // Safety clamp: if sudden handlebar snap momentarily outruns torso lerp, bend immediately enough to keep hands locked!
        for (let iter = 0; iter < 4; iter++) {
          const curR = evalBikeReach(torsoGroup.rotation.x, torsoGroup.rotation.y, torsoGroup.rotation.z, gLx, gLy, gLz, gRx, gRy, gRz);
          if (curR.maxD <= HARD_MAX_REACH) break;
          torsoGroup.rotation.x = THREE.MathUtils.clamp(torsoGroup.rotation.x + (curR.maxD - HARD_MAX_REACH) * 2.6, 0.36, 1.22);
          torsoGroup.rotation.y = THREE.MathUtils.clamp(torsoGroup.rotation.y + (curR.dR - curR.dL) * 0.9, -0.72, 0.72);
        }

        // Lift head slightly as torso bends forward (or human-style right look-back tilt during manual bike reverse!)
        let targetHeadX = THREE.MathUtils.lerp(-torsoGroup.rotation.x * 0.62, -0.22, chokeBlend);
        let targetHeadY = THREE.MathUtils.lerp(steerNorm * 0.24 - torsoGroup.rotation.y * 0.35, 0.36, chokeBlend);
        let targetHeadZ = 0;
        if (bikeReversing) {
          // Authentic human-style right shoulder glance back (~52° head yaw + ~15° torso twist, subtle chin tilt — NOT 180°!)
          targetHeadX = -torsoGroup.rotation.x * 0.52 + 0.06;
          targetHeadY = -0.92; // -Y looks to rider's RIGHT (-X) over his right shoulder!
          targetHeadZ = 0.14;  // Natural slight head tilt while looking behind!
        } else if (kickProgress > 0.05 && kickProgress < 0.85) {
          // Glance slightly down & right toward the kick-start lever while setting foot & kicking!
          const glance = Math.sin(THREE.MathUtils.clamp((kickProgress - 0.05) / 0.80, 0, 1) * Math.PI);
          targetHeadX = THREE.MathUtils.lerp(targetHeadX, 0.22, glance * 0.80);
          targetHeadY = THREE.MathUtils.lerp(targetHeadY, -0.36, glance * 0.80);
        } else if (closeCapBlend > 0.001) {
          targetHeadX = THREE.MathUtils.lerp(targetHeadX, 0.16, closeCapBlend);
          targetHeadY = THREE.MathUtils.lerp(targetHeadY, 0.0, closeCapBlend);
        } else if (refuelWaiting) {
          targetHeadX = -0.24;
          targetHeadY = 0.42; // Watch the petrol pump meter & attendant!
        }
        const headSmooth = Math.min(1, dt * 8.5);
        headGroup.rotation.set(
          THREE.MathUtils.lerp(headGroup.rotation.x, targetHeadX, headSmooth),
          THREE.MathUtils.lerp(headGroup.rotation.y, targetHeadY, headSmooth),
          THREE.MathUtils.lerp(headGroup.rotation.z, targetHeadZ, headSmooth)
        );

        const leftLegSmooth = useExactLeftLeg ? 1 : smooth;
        riderLeft.hip.rotation.x = THREE.MathUtils.lerp(riderLeft.hip.rotation.x, lHipX, leftLegSmooth);
        riderLeft.hip.rotation.z = THREE.MathUtils.lerp(riderLeft.hip.rotation.z, lHipZ, leftLegSmooth);
        riderLeft.knee.rotation.x = THREE.MathUtils.lerp(riderLeft.knee.rotation.x, lKneeX, leftLegSmooth);
        riderLeft.shoe.rotation.x = THREE.MathUtils.lerp(riderLeft.shoe.rotation.x, lShoeX, leftLegSmooth);

        const rightLegSmooth = useExactRightLeg ? 1 : smooth;
        riderRight.hip.rotation.x = THREE.MathUtils.lerp(riderRight.hip.rotation.x, rHipX, rightLegSmooth);
        riderRight.hip.rotation.z = THREE.MathUtils.lerp(riderRight.hip.rotation.z, rHipZ, rightLegSmooth);
        riderRight.knee.rotation.x = THREE.MathUtils.lerp(riderRight.knee.rotation.x, rKneeX, rightLegSmooth);
        riderRight.shoe.rotation.x = THREE.MathUtils.lerp(riderRight.shoe.rotation.x, rShoeX, rightLegSmooth);

        // --- EXACT 2-BONE ARM IK LOCKING BOTH HANDS (Right Hand on Grip; Left Hand on Grip OR Turning Choke Nozzle!) ---
        evalBikeReach(torsoGroup.rotation.x, torsoGroup.rotation.y, torsoGroup.rotation.z, gLx, gLy, gLz, gRx, gRy, gRz);
        solveArmIK(rightArm, 1, _ikGripL.x, _ikGripL.y, _ikGripL.z, 1);
        solveArmIK(leftArm, -1, _ikGripR.x, _ikGripR.y, _ikGripR.z, 1);

        // Articulated hand fingers: Left hand turns Choke Nozzle UPWARD when choking, else pulls Clutch; Right hand pulls Front Brake!
        const fingerSmooth = Math.min(1, dt * 24);
        if (chokeBlend > 0.2) {
          const pinchFingers = chokeProgress >= 0.30 && chokeProgress <= 0.74 ? 1.32 : 0.42;
          const wristTurn = THREE.MathUtils.lerp(0.32, -0.48, chokeTurnEase);
          rightArm.fingers.rotation.x = THREE.MathUtils.lerp(rightArm.fingers.rotation.x, pinchFingers, fingerSmooth);
          rightArm.hand.rotation.x = THREE.MathUtils.lerp(rightArm.hand.rotation.x, wristTurn, fingerSmooth);
        } else {
          animateLeverFingers(rightArm, clutchPull, fingerSmooth);
        }
        if (closeCapBlend > 0.2) {
          // Flat palm pressing cap downward from upside!
          leftArm.fingers.rotation.x = THREE.MathUtils.lerp(leftArm.fingers.rotation.x, 0.12, fingerSmooth);
          leftArm.hand.rotation.x = THREE.MathUtils.lerp(leftArm.hand.rotation.x, -0.35, fingerSmooth);
        } else {
          animateLeverFingers(leftArm, frontBrakePull, fingerSmooth);
        }
        return;
      }

      // Seated car / truck / auto driving posture — 100% INSIDE cabin with hands locked strictly onto steering wheel rim!
      const isAuto = vehicleType === 'auto';
      const isTruck = vehicleType === 'truck';
      const steerNorm = THREE.MathUtils.clamp(steerAngle / (isAuto ? 0.54 : 0.48), -1, 1);
      const brakeLean = THREE.MathUtils.clamp(brakeDive * 0.55, -0.04, 0.12);

      // Properly seated low inside car/truck cushion (`0.54`) so head has generous headroom below roof!
      body.position.y = THREE.MathUtils.lerp(body.position.y, isAuto ? 0.70 : 0.54, smooth);
      body.position.x = THREE.MathUtils.lerp(body.position.x, 0, smooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, (isAuto ? 0.08 : 0.04) + brakeLean, smooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, isAuto ? steerNorm * 0.10 : steerNorm * 0.04, smooth);
      torsoGroup.rotation.z = 0;
      headGroup.rotation.set(0, THREE.MathUtils.lerp(headGroup.rotation.y, steerNorm * 0.22, smooth), 0);

      leftLeg.hip.rotation.x = -1.42;
      rightLeg.hip.rotation.x = -1.42;
      leftLeg.hip.rotation.z = -0.05;
      rightLeg.hip.rotation.z = 0.05;
      leftLeg.knee.rotation.x = 1.32;
      rightLeg.knee.rotation.x = 1.32;
      leftLeg.shoe.rotation.x = 0;
      rightLeg.shoe.rotation.x = 0;

      if (isAuto) {
        // Auto-rickshaw handlebar grip exact 2-bone IK + dynamic torso bend
        const cosS = Math.cos(steerAngle);
        const sinS = Math.sin(steerAngle);
        const torsoPivotY = 0.18 + body.position.y + 0.10;
        const gLx = 0.29 * cosS;
        const gLy = 1.08 - torsoPivotY;
        const gLz = 0.40 - 0.29 * sinS;
        const gRx = -0.29 * cosS;
        const gRy = 1.08 - torsoPivotY;
        const gRz = 0.40 + 0.29 * sinS;

        let dTX = 0.16 + brakeLean;
        let dTY = steerAngle * 0.42;
        for (let iter = 0; iter < 4; iter++) {
          const r = evalBikeReach(dTX, dTY, 0, gLx, gLy, gLz, gRx, gRy, gRz);
          if (r.maxD <= 0.53) break;
          dTX = THREE.MathUtils.clamp(dTX + (r.maxD - 0.53) * 2.2, 0.12, 0.95);
          dTY = THREE.MathUtils.clamp(dTY + (r.dR - r.dL) * 0.9, -0.55, 0.55);
        }
        torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, dTX, smooth);
        torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, dTY, smooth);
        evalBikeReach(torsoGroup.rotation.x, torsoGroup.rotation.y, 0, gLx, gLy, gLz, gRx, gRy, gRz);
        solveArmIK(rightArm, 1, _ikGripL.x, _ikGripL.y, _ikGripL.z, 1);
        solveArmIK(leftArm, -1, _ikGripR.x, _ikGripR.y, _ikGripR.z, 1);
        rightArm.hand.rotation.x = 0.14;
        leftArm.hand.rotation.x = 0.14;
        rightArm.fingers.rotation.x = 1.02;
        leftArm.fingers.rotation.x = 1.02;
      } else {
        // EXACT 2-BONE ARM IK LOCKED STRICTLY ONTO THE CIRCULAR STEERING WHEEL RIM!
        // Hands ONLY move along the circular base of the steering wheel while holding it (ZERO clipping outside car!)
        const wheelR = isTruck ? 0.21 : 0.16;
        const wheelY = isTruck ? 0.42 : 0.43;
        const wheelZ = 0.41;
        const wheelTilt = isTruck ? 0.52 : 0.42;
        const rimRot = THREE.MathUtils.clamp(-steerAngle * 1.45, -0.72, 0.72);
        const cosR = Math.cos(rimRot);
        const sinR = Math.sin(rimRot);

        // Rider LEFT hand (rightArm, +X): grips 9 o'clock (+wheelR) rotating cleanly along steering wheel rim!
        const lGx = wheelR * cosR;
        const lGy = wheelY + wheelR * sinR * Math.cos(wheelTilt);
        const lGz = wheelZ - wheelR * sinR * Math.sin(wheelTilt);

        // Rider RIGHT hand (leftArm, -X): grips 3 o'clock (-wheelR) rotating cleanly along steering wheel rim!
        const rGx = -wheelR * cosR;
        const rGy = wheelY - wheelR * sinR * Math.cos(wheelTilt);
        const rGz = wheelZ + wheelR * sinR * Math.sin(wheelTilt);

        solveArmIK(rightArm, 1, lGx, lGy, lGz, smooth);
        solveArmIK(leftArm, -1, rGx, rGy, rGz, smooth);
        rightArm.hand.rotation.x = 0.1;
        leftArm.hand.rotation.x = 0.1;
        rightArm.fingers.rotation.x = 0.95;
        leftArm.fingers.rotation.x = 0.95;
      }
      return;
    }

    // Reset hip splay, torso yaw, arm yaw, wrist/fingers & shoe pitch when on foot
    torsoGroup.rotation.y = 0;
    torsoGroup.rotation.z = 0;
    headGroup.rotation.x = 0;
    leftArm.shoulder.rotation.y = 0;
    rightArm.shoulder.rotation.y = 0;
    leftArm.hand.rotation.set(0, 0, 0);
    rightArm.hand.rotation.set(0, 0, 0);
    leftArm.fingers.rotation.x = 0.25;
    rightArm.fingers.rotation.x = 0.25;
    leftLeg.hip.rotation.z = 0;
    rightLeg.hip.rotation.z = 0;
    leftLeg.shoe.rotation.x = 0;
    rightLeg.shoe.rotation.x = 0;

    // --- 1-HAND FINGER-GRIPPED DOOR OPENING (PUSH INWARD INTO ROOM / PULL TOWARD SELF GOING OUTSIDE!) ---
    if (doorOpen) {
      const smooth = Math.min(1, dt * 18);
      const p = THREE.MathUtils.clamp(doorOpen.progress || 0, 0, 1);
      const isPull = doorOpen.mode === 'pull';

      // Blend hand reach to exact 3D door handle: 0..0.24 reach, 0.24..0.82 hold & push/pull, 0.82..1.00 release!
      let reachAmt = 0;
      let gripFingers = 0.25;
      if (p < 0.24) {
        const t = p / 0.24;
        reachAmt = t * t * (3 - 2 * t);
        gripFingers = THREE.MathUtils.lerp(0.25, 0.55, reachAmt);
      } else if (p < 0.82) {
        reachAmt = 1;
        const t = (p - 0.24) / 0.58;
        gripFingers = THREE.MathUtils.lerp(0.95, 1.38, Math.min(1, t * 2.5));
      } else {
        const t = 1 - (p - 0.82) / 0.18;
        reachAmt = t * t * (3 - 2 * t);
        gripFingers = THREE.MathUtils.lerp(0.25, 0.85, reachAmt);
      }

      const targetTorsoX = isPull ? -0.05 * reachAmt : 0.14 * reachAmt;
      const targetTorsoY = isPull ? -0.22 * reachAmt : 0.15 * reachAmt;
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.92, smooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, targetTorsoX, smooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, targetTorsoY, smooth);
      torsoGroup.rotation.z = 0;
      headGroup.rotation.set(0, THREE.MathUtils.lerp(headGroup.rotation.y, -targetTorsoY * 0.5, smooth), 0);

      // Gentle stepping legs while stepping back (pull) or stepping through (push)
      if (doorOpen.walking) {
        animPhase += dt * 7.8;
        const s = Math.sin(animPhase);
        const c = Math.cos(animPhase);
        leftLeg.hip.rotation.x = s * 0.36;
        rightLeg.hip.rotation.x = -s * 0.36;
        leftLeg.knee.rotation.x = Math.max(0, -c * 0.45);
        rightLeg.knee.rotation.x = Math.max(0, c * 0.45);
      } else {
        leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, 0.06, smooth);
        rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, -0.06, smooth);
        leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, 0.08, smooth);
        rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, 0.08, smooth);
      }

      // Relaxed LEFT arm (rightArm, +X) for balance
      rightArm.shoulder.rotation.set(0.05, 0, 0.10);
      rightArm.elbow.rotation.x = -0.18;

      // Exact 2-Bone Arm IK for RIGHT hand (leftArm, -X) gripping the live swinging door handle!
      if (doorOpen.handleLocal && reachAmt > 0.02) {
        const torsoPivotY = body.position.y + 0.10;
        const relX = doorOpen.handleLocal.x;
        const relY = doorOpen.handleLocal.y - torsoPivotY;
        const relZ = doorOpen.handleLocal.z;
        // Blend between relaxed arm target & live door handle target in torso-local space
        _ikEuler.set(torsoGroup.rotation.x, torsoGroup.rotation.y, 0, 'XYZ');
        _ikInvQ.setFromEuler(_ikEuler).invert();
        _ikGripR.set(relX, relY, relZ).applyQuaternion(_ikInvQ);
        const bx = THREE.MathUtils.lerp(-0.26, _ikGripR.x, reachAmt);
        const by = THREE.MathUtils.lerp(-0.08, _ikGripR.y, reachAmt);
        const bz = THREE.MathUtils.lerp(0.12, _ikGripR.z, reachAmt);
        solveArmIK(leftArm, -1, bx, by, bz, 1);
        leftArm.hand.rotation.x = isPull ? 0.28 * reachAmt : -0.22 * reachAmt;
        leftArm.fingers.rotation.x = THREE.MathUtils.lerp(leftArm.fingers.rotation.x, gripFingers, smooth);
      } else {
        leftArm.shoulder.rotation.set(0, 0, -0.08);
        leftArm.elbow.rotation.x = -0.15;
      }
      return;
    }

    // --- AUTHENTIC STEP-BY-STEP STAIRCASE CLIMBING LOOP (1 foot per step -> body rests on 1st leg -> 2nd leg climbs!) ---
    if (stairClimb && stairClimb.active) {
      const smooth = Math.min(1, dt * 16);
      const goingUp = stairClimb.goingUp !== false;
      // Continuous 2-step alternating cycle tied directly to the discrete marble stair index `stepFloat` (0..15)!
      const cycle = ((stairClimb.stepFloat % 2) + 2) % 2;

      // Facing +Z: rightLeg (+X) = player's LEFT leg, leftLeg (-X) = player's RIGHT leg
      const pLeft = rightLeg;
      const pRight = leftLeg;

      let lHipX = 0, lKneeX = 0.08, lShoeX = 0;
      let rHipX = 0, rKneeX = 0.08, rShoeX = 0;
      let targetBodyY = 0.90;
      let targetTorsoX = goingUp ? 0.16 : 0.05;
      let targetTorsoZ = 0;
      let armSwing = 0;

      if (cycle < 1.0) {
        // STEP CYCLE A (0 -> 1):
        //  0.00..0.52: RIGHT foot stays planted supporting body; LEFT foot lifts high & touches cleanly onto NEXT stair!
        //  0.52..1.00: Body shifts weight & rises smoothly RESTING ON LEFT LEG while RIGHT foot lifts off lower stair!
        if (cycle < 0.52) {
          const t = cycle / 0.52;
          const ease = t * t * (3 - 2 * t);
          const arc = Math.sin(t * Math.PI);
          // Supporting RIGHT leg (planted solidly on current stair)
          rHipX = THREE.MathUtils.lerp(0.06, 0.24, ease);
          rKneeX = THREE.MathUtils.lerp(0.10, 0.08, ease);
          rShoeX = 0.06 * ease;
          // Stepping LEFT leg (high knee lift -> exact foot touch onto next stair!)
          lHipX = THREE.MathUtils.lerp(0.24, -0.94, ease) - 0.18 * arc;
          lKneeX = THREE.MathUtils.lerp(0.32, 1.02, ease) + 0.42 * arc;
          lShoeX = -0.14 * ease;
          targetBodyY = 0.88 - 0.025 * arc;
          targetTorsoZ = 0.055 * (1 - ease); // Body resting over supporting right leg
          armSwing = ease;
        } else {
          const t = (cycle - 0.52) / 0.48;
          const ease = t * t * (3 - 2 * t);
          // Body rises cleanly RESTING ON planted LEFT leg!
          lHipX = THREE.MathUtils.lerp(-0.94, 0.06, ease);
          lKneeX = THREE.MathUtils.lerp(1.02, 0.10, ease);
          lShoeX = THREE.MathUtils.lerp(-0.14, 0.04, ease);
          // Trailing RIGHT leg pushes off lower stair ready for next step
          rHipX = THREE.MathUtils.lerp(0.24, 0.30, ease);
          rKneeX = THREE.MathUtils.lerp(0.08, 0.38, ease);
          rShoeX = 0.14 * ease;
          targetBodyY = THREE.MathUtils.lerp(0.86, 0.92, ease);
          targetTorsoZ = -0.055 * ease; // Weight shifted smoothly onto planted left leg!
          armSwing = 1 - ease * 0.35;
        }
      } else {
        // STEP CYCLE B (1 -> 2): Exact mirror!
        //  1.00..1.52: LEFT foot stays planted supporting body; RIGHT foot lifts high & touches cleanly onto NEXT stair!
        //  1.52..2.00: Body shifts weight & rises smoothly RESTING ON RIGHT LEG while LEFT foot prepares for next stair!
        const c2 = cycle - 1.0;
        if (c2 < 0.52) {
          const t = c2 / 0.52;
          const ease = t * t * (3 - 2 * t);
          const arc = Math.sin(t * Math.PI);
          // Supporting LEFT leg (planted solidly on current stair)
          lHipX = THREE.MathUtils.lerp(0.06, 0.24, ease);
          lKneeX = THREE.MathUtils.lerp(0.10, 0.08, ease);
          lShoeX = 0.06 * ease;
          // Stepping RIGHT leg (high knee lift -> exact foot touch onto next stair!)
          rHipX = THREE.MathUtils.lerp(0.24, -0.94, ease) - 0.18 * arc;
          rKneeX = THREE.MathUtils.lerp(0.32, 1.02, ease) + 0.42 * arc;
          rShoeX = -0.14 * ease;
          targetBodyY = 0.88 - 0.025 * arc;
          targetTorsoZ = -0.055 * (1 - ease); // Body resting over supporting left leg
          armSwing = -ease;
        } else {
          const t = (c2 - 0.52) / 0.48;
          const ease = t * t * (3 - 2 * t);
          // Body rises cleanly RESTING ON planted RIGHT leg!
          rHipX = THREE.MathUtils.lerp(-0.94, 0.06, ease);
          rKneeX = THREE.MathUtils.lerp(1.02, 0.10, ease);
          rShoeX = THREE.MathUtils.lerp(-0.14, 0.04, ease);
          // Trailing LEFT leg pushes off lower stair
          lHipX = THREE.MathUtils.lerp(0.24, 0.30, ease);
          lKneeX = THREE.MathUtils.lerp(0.08, 0.38, ease);
          lShoeX = 0.14 * ease;
          targetBodyY = THREE.MathUtils.lerp(0.86, 0.92, ease);
          targetTorsoZ = 0.055 * ease; // Weight shifted smoothly onto planted right leg!
          armSwing = -(1 - ease * 0.35);
        }
      }

      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, smooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, targetTorsoX, smooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, armSwing * 0.08, smooth);
      torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, targetTorsoZ, smooth);
      headGroup.rotation.set(goingUp ? -0.10 : 0.14, 0, 0);

      pLeft.hip.rotation.x = THREE.MathUtils.lerp(pLeft.hip.rotation.x, lHipX, smooth);
      pLeft.knee.rotation.x = THREE.MathUtils.lerp(pLeft.knee.rotation.x, lKneeX, smooth);
      pLeft.shoe.rotation.x = THREE.MathUtils.lerp(pLeft.shoe.rotation.x, lShoeX, smooth);

      pRight.hip.rotation.x = THREE.MathUtils.lerp(pRight.hip.rotation.x, rHipX, smooth);
      pRight.knee.rotation.x = THREE.MathUtils.lerp(pRight.knee.rotation.x, rKneeX, smooth);
      pRight.shoe.rotation.x = THREE.MathUtils.lerp(pRight.shoe.rotation.x, rShoeX, smooth);

      // Opposite arm balance swing while climbing stairs
      leftArm.shoulder.rotation.set(-armSwing * 0.42, 0, -0.08);
      rightArm.shoulder.rotation.set(armSwing * 0.42, 0, 0.08);
      leftArm.elbow.rotation.x = -0.35 - Math.max(0, armSwing) * 0.25;
      rightArm.elbow.rotation.x = -0.35 - Math.max(0, -armSwing) * 0.25;
      return;
    }

    // Reset leg yaw & hip spread smoothly during on-foot locomotion
    const smoothLoc = Math.min(1, dt * 14);
    leftLeg.hip.rotation.z = THREE.MathUtils.lerp(leftLeg.hip.rotation.z, -0.02, smoothLoc);
    rightLeg.hip.rotation.z = THREE.MathUtils.lerp(rightLeg.hip.rotation.z, 0.02, smoothLoc);

    // Detect landing moment from jump -> trigger smooth knee/hip impact cushion!
    if (wasAirborne && !airborne) {
      landingDip = 1.0;
    }
    wasAirborne = airborne;
    if (landingDip > 0) {
      landingDip = Math.max(0, landingDip - dt * 4.8);
    }
    const landCurve = Math.sin(landingDip * Math.PI);

    if (airborne) {
      const airSmooth = Math.min(1, dt * 10);
      body.position.x = THREE.MathUtils.lerp(body.position.x, 0, airSmooth);
      body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, 0, airSmooth);
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 0, airSmooth);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, 0.14, airSmooth);
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, 0, airSmooth);
      torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, 0, airSmooth);
      leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, -0.52, airSmooth);
      leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, 0.78, airSmooth);
      leftLeg.shoe.rotation.x = THREE.MathUtils.lerp(leftLeg.shoe.rotation.x, 0.22, airSmooth);
      rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, 0.26, airSmooth);
      rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, 0.45, airSmooth);
      rightLeg.shoe.rotation.x = THREE.MathUtils.lerp(rightLeg.shoe.rotation.x, 0.28, airSmooth);
      leftArm.shoulder.rotation.set(
        THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, -0.68, airSmooth),
        0,
        THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, -0.34, airSmooth)
      );
      rightArm.shoulder.rotation.set(
        THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, -0.52, airSmooth),
        0,
        THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, 0.34, airSmooth)
      );
      leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, -0.62, airSmooth);
      rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, -0.55, airSmooth);
      return;
    }

    // --- DISTINCT CONFIDENT MAN'S WALK vs ATHLETIC SPRINTING RUN ENGINE ---
    const isMoving = speed > 0.15;
    const targetMoveBlend = isMoving ? THREE.MathUtils.clamp(speed / 2.2, 0.28, 1.0) : 0;
    const targetRunBlend = (isMoving && sprinting) ? THREE.MathUtils.clamp((speed - 3.2) / 5.4, 0, 1) : 0;

    moveBlend = THREE.MathUtils.lerp(moveBlend, targetMoveBlend, Math.min(1, dt * (isMoving ? 10 : 9)));
    runBlend = THREE.MathUtils.lerp(runBlend, targetRunBlend, Math.min(1, dt * 8.5));

    // Distinct cadence: unhurried confident walk (~1.05 cycles/sec) vs athletic sprint stride (~2.75 cycles/sec)
    if (moveBlend > 0.02) {
      const strideMeters = THREE.MathUtils.lerp(4.25, 3.55, runBlend);
      const cyclesPerSec = Math.max(0.42, speed / strideMeters);
      gaitPhase = (gaitPhase + dt * cyclesPerSec * Math.PI * 2) % (Math.PI * 2);
    }

    // Idle breathing phase
    animPhase += dt * 2.05;
    const breath = Math.sin(animPhase);

    // Evaluate both legs 180 degrees out of phase (leftLeg = anatomical RIGHT -X, rightLeg = anatomical LEFT +X)
    const legR = evalLegGait(gaitPhase, runBlend);
    const legL = evalLegGait(gaitPhase + Math.PI, runBlend);

    const s1 = Math.sin(gaitPhase);
    const c1 = Math.cos(gaitPhase);
    const c2 = Math.cos(gaitPhase * 2 - 0.55);

    // === 1. CONFIDENT MAN'S WALK PROFILE (ZERO MILD JUMP! Always grounded <= 0.920, tall upright chest, relaxed low arms!) ===
    // Pelvis ONLY dips subtly (-1.1cm) at wide double-support and glides level at 0.919m — NEVER hops above standing height!
    const walkBodyY = 0.919 - 0.011 * (0.5 - 0.5 * c2);
    const walkBodyX = Math.sin(gaitPhase - 0.35) * 0.014;      // Grounded, controlled masculine weight transfer
    const walkPelvisYaw = -c1 * 0.085;
    const walkPelvisRoll = s1 * 0.022;
    const walkTorsoX = -0.015 + 0.008 * c2;                     // Tall, proud, open-chest upright posture (zero slouch!)
    const walkTorsoY = c1 * 0.155;                              // Confident masculine shoulder swagger counter-twist
    const walkTorsoZ = -s1 * 0.020;
    const walkArmLag = gaitPhase - 0.14;
    const walkArmR = Math.cos(walkArmLag);
    const walkArmL = Math.cos(walkArmLag + Math.PI);
    const walkShXR = -walkArmR * 0.28 - 0.02;                   // Easy, unhurried low swing from broad shoulders
    const walkShXL = -walkArmL * 0.28 - 0.02;
    const walkShYR = Math.max(0, walkArmR) * 0.04;
    const walkShYL = -Math.max(0, walkArmL) * 0.04;
    const walkShZ = 0.095;                                      // Slightly broader confident stance at shoulders
    const walkElR = -0.08 - Math.max(0, walkArmR) * 0.20;       // Arms hang long & relaxed, slight natural elbow bend!
    const walkElL = -0.08 - Math.max(0, walkArmL) * 0.20;
    const walkFingers = 0.22;                                   // Relaxed open hands
    const walkHipSpread = 0.032;                                // Grounded masculine leg stance

    // === 2. COMPLETELY DIFFERENT ATHLETIC RUNNING PROFILE (Deep forward lean, 95° pumping fists across chest, true flight spring!) ===
    const runBodyY = 0.872 + c2 * 0.058;                        // True athletic spring: crouch on strike -> flight push-off!
    const runBodyX = Math.sin(gaitPhase - 0.50) * 0.012;
    const runPelvisYaw = -c1 * 0.22;
    const runPelvisRoll = s1 * 0.068;
    const runTorsoX = 0.34 + c2 * 0.045;                        // Aggressive forward athletic sprint lean!
    const runTorsoY = c1 * 0.40;                                // Powerful sprinter shoulder counter-rotation!
    const runTorsoZ = -s1 * 0.048;
    const runArmLag = gaitPhase - 0.10;
    const runArmR = Math.cos(runArmLag);
    const runArmL = Math.cos(runArmLag + Math.PI);
    const runShXR = -runArmR * 0.94 - 0.18;                     // High driving forward arm punch + strong back-drive!
    const runShXL = -runArmL * 0.94 - 0.18;
    const runShYR = Math.max(0, runArmR) * 0.32;                // Arms drive diagonally across chest toward chin!
    const runShYL = -Math.max(0, runArmL) * 0.32;
    const runShZ = 0.135;                                       // Elbows tucked athletically out while pumping
    const runElR = -1.44 - Math.max(0, runArmR) * 0.34;         // Distinct tight ~95°-115° bent running arms!
    const runElL = -1.44 - Math.max(0, runArmL) * 0.34;
    const runFingers = 1.18;                                    // Firmly clenched running fists!
    const runHipSpread = 0.014;                                 // Narrow inline sprinter foot track

    // Smooth crossfade ONLY during Idle <-> Walk <-> Run transitions
    const locBodyY = THREE.MathUtils.lerp(walkBodyY, runBodyY, runBlend) - landCurve * 0.085;
    const targetBodyY = THREE.MathUtils.lerp(0.92 + breath * 0.006 - landCurve * 0.085, locBodyY, moveBlend);
    const targetBodyX = THREE.MathUtils.lerp(walkBodyX, runBodyX, runBlend) * moveBlend;
    const targetPelvisYaw = THREE.MathUtils.lerp(walkPelvisYaw, runPelvisYaw, runBlend) * moveBlend;
    const targetPelvisRoll = THREE.MathUtils.lerp(walkPelvisRoll, runPelvisRoll, runBlend) * moveBlend;

    const turnBank = THREE.MathUtils.clamp(turnRate, -1, 1) * THREE.MathUtils.lerp(0.03, 0.16, runBlend) * moveBlend;
    const targetTorsoX = THREE.MathUtils.lerp(walkTorsoX, runTorsoX, runBlend) * moveBlend + landCurve * 0.12;
    const targetTorsoY = THREE.MathUtils.lerp(walkTorsoY, runTorsoY, runBlend) * moveBlend;
    const targetTorsoZ = THREE.MathUtils.lerp(walkTorsoZ, runTorsoZ, runBlend) * moveBlend - turnBank;

    // Stabilized confident head gaze (level steady eyes walking; lifted focused sight-line while leaning into sprint!)
    const idleHeadYaw = Math.sin(animPhase * 0.45) * 0.07;
    const targetHeadY = THREE.MathUtils.lerp(idleHeadYaw, -targetTorsoY * 0.76 - targetPelvisYaw * 0.55 + THREE.MathUtils.clamp(turnRate, -1, 1) * 0.18, moveBlend);
    const targetHeadX = THREE.MathUtils.lerp(0, THREE.MathUtils.lerp(0.01, -targetTorsoX * 0.74, runBlend), moveBlend);

    const idleShZ = 0.085 + breath * 0.012;
    const activeShZ = THREE.MathUtils.lerp(walkShZ, runShZ, runBlend);
    const rArmShX = THREE.MathUtils.lerp(walkShXR, runShXR, runBlend) * moveBlend;
    const lArmShX = THREE.MathUtils.lerp(walkShXL, runShXL, runBlend) * moveBlend;
    const rArmShY = THREE.MathUtils.lerp(walkShYR, runShYR, runBlend) * moveBlend;
    const lArmShY = THREE.MathUtils.lerp(walkShYL, runShYL, runBlend) * moveBlend;
    const targetElR = THREE.MathUtils.lerp(-0.12, THREE.MathUtils.lerp(walkElR, runElR, runBlend), moveBlend);
    const targetElL = THREE.MathUtils.lerp(-0.12, THREE.MathUtils.lerp(walkElL, runElL, runBlend), moveBlend);
    const targetFingerCurl = THREE.MathUtils.lerp(0.24, THREE.MathUtils.lerp(walkFingers, runFingers, runBlend), moveBlend);
    const activeHipSpread = THREE.MathUtils.lerp(0.025, THREE.MathUtils.lerp(walkHipSpread, runHipSpread, runBlend), moveBlend);

    // Apply everything smoothly with zero pop or jitter!
    const blendRate = Math.min(1, dt * 16);
    body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, blendRate);
    body.position.x = THREE.MathUtils.lerp(body.position.x, targetBodyX, blendRate);
    body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, targetPelvisYaw, blendRate);
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, targetPelvisRoll, blendRate);

    torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, targetTorsoX, blendRate);
    torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, targetTorsoY, blendRate);
    torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, targetTorsoZ, blendRate);

    headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, targetHeadX, blendRate);
    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, targetHeadY, blendRate);
    headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, -targetTorsoZ * 0.5, blendRate);

    // Legs & articulated ankle/shoe roll
    const landKnee = landCurve * 0.48;
    const landHip = -landCurve * 0.26;
    leftLeg.hip.rotation.z = THREE.MathUtils.lerp(leftLeg.hip.rotation.z, -activeHipSpread, blendRate);
    rightLeg.hip.rotation.z = THREE.MathUtils.lerp(rightLeg.hip.rotation.z, activeHipSpread, blendRate);
    leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, legR.hipX * moveBlend + landHip, blendRate);
    leftLeg.knee.rotation.x = THREE.MathUtils.lerp(leftLeg.knee.rotation.x, legR.kneeX * moveBlend + landKnee, blendRate);
    leftLeg.shoe.rotation.x = THREE.MathUtils.lerp(leftLeg.shoe.rotation.x, legR.shoeX * moveBlend - landKnee * 0.35, blendRate);

    rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, legL.hipX * moveBlend + landHip, blendRate);
    rightLeg.knee.rotation.x = THREE.MathUtils.lerp(rightLeg.knee.rotation.x, legL.kneeX * moveBlend + landKnee, blendRate);
    rightLeg.shoe.rotation.x = THREE.MathUtils.lerp(rightLeg.shoe.rotation.x, legL.shoeX * moveBlend - landKnee * 0.35, blendRate);

    // Arms & hands (leftArm = anatomical RIGHT -X, rightArm = anatomical LEFT +X)
    leftArm.shoulder.rotation.set(
      THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, rArmShX, blendRate),
      THREE.MathUtils.lerp(leftArm.shoulder.rotation.y, rArmShY, blendRate),
      THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, -THREE.MathUtils.lerp(idleShZ, activeShZ, moveBlend), blendRate)
    );
    leftArm.elbow.rotation.x = THREE.MathUtils.lerp(leftArm.elbow.rotation.x, targetElR, blendRate);
    leftArm.hand.rotation.x = THREE.MathUtils.lerp(leftArm.hand.rotation.x, THREE.MathUtils.lerp(0.06, -0.10, runBlend) * moveBlend, blendRate);
    leftArm.fingers.rotation.x = THREE.MathUtils.lerp(leftArm.fingers.rotation.x, targetFingerCurl, blendRate);

    rightArm.shoulder.rotation.set(
      THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, lArmShX, blendRate),
      THREE.MathUtils.lerp(rightArm.shoulder.rotation.y, lArmShY, blendRate),
      THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, THREE.MathUtils.lerp(idleShZ, activeShZ, moveBlend), blendRate)
    );
    rightArm.elbow.rotation.x = THREE.MathUtils.lerp(rightArm.elbow.rotation.x, targetElL, blendRate);
    rightArm.hand.rotation.x = THREE.MathUtils.lerp(rightArm.hand.rotation.x, THREE.MathUtils.lerp(0.06, -0.10, runBlend) * moveBlend, blendRate);
    rightArm.fingers.rotation.x = THREE.MathUtils.lerp(rightArm.fingers.rotation.x, targetFingerCurl, blendRate);

    // Shoot arm aim + crisp recoil overlay (works standing, walking, or running!)
    if (shootProgress > 0) {
      const recoil = Math.sin(shootProgress * Math.PI) * 0.24;
      leftArm.shoulder.rotation.set(-1.52 - recoil, 0.08, -0.06);
      leftArm.elbow.rotation.x = -0.08 - recoil * 0.5;
    }
  }

  return { group: root, animate, updateLOD };
}

/**
 * DETAILED HUMAN NPC (~20-25% leaner than player avatar, anatomically human-shaped, zero boxes!)
 * Supports authentic Indian outfits: Saree, Salwar-Kurta, Kurta-Pajama, Shirt-Trouser, Sikh Turban.
 * Roles: 'walker', 'vendor', 'driver'
 */
export function createHumanNPC({
  seed = Math.random() * 1000,
  role = 'walker',
  gender = null,
  forcedTopColor = null,
  helmet = false
} = {}) {
  const rand = (offset = 0) => {
    const x = Math.sin(seed * 12.9898 + offset * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const isFemale = gender ? gender === 'female' : rand(1) < 0.42;
  const skinColor = SKIN_TONES[Math.floor(rand(2) * SKIN_TONES.length)];
  const hairColor = HAIR_COLORS[Math.floor(rand(3) * HAIR_COLORS.length)];
  const topColor = forcedTopColor || (isFemale
    ? WOMEN_SAREES[Math.floor(rand(4) * WOMEN_SAREES.length)]
    : MEN_TOPS[Math.floor(rand(4) * MEN_TOPS.length)]);
  const bottomColor = isFemale
    ? topColor
    : MEN_BOTTOMS[Math.floor(rand(5) * MEN_BOTTOMS.length)];

  const hasTurban = !isFemale && !helmet && rand(6) < 0.14;
  const isKurta = !isFemale && rand(7) < 0.48;
  const isSaree = isFemale && rand(8) < 0.65;

  const skinMat = mat(skinColor, 0.68);
  const hairMat = mat(hairColor, 0.85);
  const topMat = mat(topColor, 0.82);
  const bottomMat = mat(bottomColor, 0.86);
  const accentMat = mat(WOMEN_SAREES[Math.floor(rand(9) * WOMEN_SAREES.length)], 0.78);
  const shoeMat = mat(0x27272a, 0.9);

  const root = new THREE.Group();
  const scaleH = isFemale ? 0.93 + rand(10) * 0.06 : 0.97 + rand(10) * 0.08;
  root.scale.setScalar(scaleH);

  const body = new THREE.Group();
  body.position.y = 0.88;
  root.add(body);

  // Pelvis
  const pelvis = new THREE.Mesh(npcGeo.pelvis, isSaree ? topMat : bottomMat);
  pelvis.scale.set(isFemale ? 1.08 : 1.04, 1, 0.78);
  body.add(pelvis);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  body.add(torso);

  const torsoMesh = new THREE.Mesh(npcGeo.torsoUpper, topMat);
  torsoMesh.position.y = 0.22;
  torsoMesh.scale.set(isFemale ? 0.96 : 1.08, 1, 0.76);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  if (isKurta) {
    const kurta = new THREE.Mesh(npcGeo.kurtaSkirt, topMat);
    kurta.position.y = -0.05;
    kurta.scale.set(1.06, 1, 0.82);
    torso.add(kurta);
  }

  if (isFemale) {
    // Diagonal saree pallu or dupatta drape for authentic Indian silhouette
    const drape = new THREE.Mesh(npcGeo.dupatta, isSaree ? accentMat : accentMat);
    drape.position.set(0.02, 0.24, 0.08);
    drape.rotation.z = -0.52;
    torso.add(drape);
  }

  // Neck & Head
  const neck = new THREE.Mesh(npcGeo.neck, skinMat);
  neck.position.y = 0.46;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.58;
  torso.add(head);

  const cranium = new THREE.Mesh(npcGeo.head, skinMat);
  cranium.scale.set(0.94, 1.06, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  if (helmet) {
    const helm = new THREE.Mesh(npcGeo.turban, mat(0x111827, 0.25, 0.35));
    helm.position.y = 0.015;
    head.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.065, 0.08), mat(0x0f172a, 0.1, 0.85));
    visor.position.set(0, 0.005, 0.095);
    head.add(visor);
  } else if (hasTurban) {
    const turb = new THREE.Mesh(npcGeo.turban, accentMat);
    turb.position.set(0, 0.045, -0.005);
    turb.scale.set(1.02, 0.88, 1.06);
    head.add(turb);
  } else {
    const hair = new THREE.Mesh(npcGeo.hairCap, hairMat);
    hair.position.set(0, 0.012, -0.006);
    head.add(hair);
    if (isFemale) {
      const bun = new THREE.Mesh(npcGeo.hairBun, hairMat);
      bun.position.set(0, -0.02, -0.118);
      head.add(bun);
    }
  }

  // Arms (Human capsules + shoulder caps + hands)
  function makeNpcArm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * (isFemale ? 0.195 : 0.22), 0.39, 0);
    torso.add(sh);

    const cap = new THREE.Mesh(npcGeo.shoulderCap, topMat);
    sh.add(cap);

    const up = new THREE.Mesh(npcGeo.upperArm, topMat);
    up.position.y = -0.13;
    sh.add(up);

    const el = new THREE.Group();
    el.position.y = -0.25;
    sh.add(el);

    const fore = new THREE.Mesh(npcGeo.forearm, isFemale ? skinMat : topMat);
    fore.position.y = -0.11;
    el.add(fore);

    const hand = new THREE.Mesh(npcGeo.hand, skinMat);
    hand.position.y = -0.23;
    el.add(hand);

    return { sh, el };
  }

  const lArm = makeNpcArm(-1);
  const rArm = makeNpcArm(1);

  // Legs (Saree draped skirt OR articulated legs)
  let lLeg = null;
  let rLeg = null;
  if (isSaree && role !== 'driver') {
    const skirt = new THREE.Mesh(npcGeo.sareeLower, topMat);
    skirt.position.y = -0.43;
    skirt.castShadow = true;
    body.add(skirt);
    // Feet peeking slightly below saree
    [-0.07, 0.07].forEach((fx) => {
      const f = new THREE.Mesh(npcGeo.foot, shoeMat);
      f.rotation.x = Math.PI / 2;
      f.position.set(fx, -0.84, 0.04);
      body.add(f);
    });
  } else {
    function makeNpcLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.092, -0.05, 0);
      body.add(hip);

      const thigh = new THREE.Mesh(npcGeo.thigh, bottomMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.39;
      hip.add(knee);

      const shin = new THREE.Mesh(npcGeo.shin, bottomMat);
      shin.position.y = -0.19;
      knee.add(shin);

      const foot = new THREE.Mesh(npcGeo.foot, shoeMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -0.39, 0.04);
      knee.add(foot);

      return { hip, knee };
    }
    lLeg = makeNpcLeg(-1);
    rLeg = makeNpcLeg(1);
  }

  // Pose immediately if driver
  if (role === 'driver') {
    body.position.y = 0.72;
    if (lLeg && rLeg) {
      lLeg.hip.rotation.x = -1.35;
      rLeg.hip.rotation.x = -1.35;
      lLeg.knee.rotation.x = 1.25;
      rLeg.knee.rotation.x = 1.25;
    }
    lArm.sh.rotation.set(-1.0, 0, -0.15);
    rArm.sh.rotation.set(-1.0, 0, 0.15);
    lArm.el.rotation.x = -0.35;
    rArm.el.rotation.x = -0.35;
  }

  let phase = rand(11) * Math.PI * 2;
  const MALE_NAMES = ['Rahul', 'Amit', 'Vikram', 'Bunty', 'Sonu', 'Deepak', 'Rohan', 'Karan', 'Monu', 'Suraj', 'Ajay', 'Nikhil'];
  const npcName = isFemale ? 'Didi' : MALE_NAMES[Math.floor(rand(23) * MALE_NAMES.length)];

  function animate(dt, mode = role, speed = 1.4, params = null) {
    if (mode === 'driver') return;

    const smooth = Math.min(1, dt * 15);

    if (mode === 'react_accept' || mode === 'react_decline') {
      // Friendly wave + nod on accept, or polite head shake on decline!
      phase += dt * 7.5;
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.88, smooth);
      torso.rotation.set(0, 0, 0);
      if (lLeg && rLeg) {
        lLeg.hip.rotation.set(0, 0, 0);
        rLeg.hip.rotation.set(0, 0, 0);
        lLeg.knee.rotation.x = 0.05;
        rLeg.knee.rotation.x = 0.05;
      }
      if (mode === 'react_accept') {
        head.rotation.set(Math.sin(phase * 1.1) * 0.18, 0, 0);
        // Right hand (lArm, -X) waves cheerfully!
        lArm.sh.rotation.set(-2.35, 0, -0.35 + Math.sin(phase * 1.4) * 0.25);
        lArm.el.rotation.x = -0.45 + Math.sin(phase * 1.4) * 0.25;
        rArm.sh.rotation.set(0, 0, 0.12);
        rArm.el.rotation.x = -0.15;
      } else {
        head.rotation.set(0, Math.sin(phase * 1.3) * 0.34, 0);
        lArm.sh.rotation.set(-0.75, 0, -0.22 + Math.sin(phase) * 0.12);
        lArm.el.rotation.x = -0.65;
        rArm.sh.rotation.set(0, 0, 0.1);
        rArm.el.rotation.x = -0.15;
      }
      return;
    }

    if (mode === 'idle') {
      phase += dt * 2.0;
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.88 + Math.sin(phase) * 0.006, smooth);
      torso.rotation.set(0, 0, 0);
      head.rotation.set(0, Math.sin(phase * 0.5) * 0.12, 0);
      lArm.sh.rotation.set(0, 0, -0.08);
      rArm.sh.rotation.set(0, 0, 0.08);
      lArm.el.rotation.x = -0.15;
      rArm.el.rotation.x = -0.15;
      if (lLeg && rLeg) {
        lLeg.hip.rotation.set(0, 0, 0);
        rLeg.hip.rotation.set(0, 0, 0);
        lLeg.knee.rotation.x = 0.04;
        rLeg.knee.rotation.x = 0.04;
      }
      return;
    }

    if (mode === 'pillion_mount' && params) {
      // --- REALISTIC 4-PHASE BACK-SEAT BIKE BOARDING ANIMATION ---
      // Facing +Z: rArm/rLeg (+X) = NPC's LEFT arm/leg; lArm/lLeg (-X) = NPC's RIGHT arm/leg!
      const p = THREE.MathUtils.clamp(params.progress || 0, 0, 1);
      const npcLeftArm = rArm;
      const npcRightArm = lArm;
      const npcLeftLeg = rLeg;
      const npcRightLeg = lLeg;

      let targetBodyY = 0.88;
      let tTorsoX = 0, tTorsoY = 0, tTorsoZ = 0;
      let lHipX = 0, lHipY = 0, lHipZ = 0.04, lKneeX = 0.08;
      let rHipX = 0, rHipY = 0, rHipZ = -0.04, rKneeX = 0.08;
      let lShX = 0, lShZ = 0.08, lElX = -0.18;
      let rShX = 0, rShZ = -0.08, rElX = -0.18;

      if (p < 0.24) {
        // PHASE 1 (0.00 -> 0.24): Standing by back seat, resting LEFT HAND firmly onto the seat!
        const t = p / 0.24;
        const ease = t * t * (3 - 2 * t);
        targetBodyY = 0.88;
        tTorsoX = 0.22 * ease;
        tTorsoY = 0.14 * ease;
        // LEFT hand reaches down & inward onto the bike back seat cushion!
        lShX = THREE.MathUtils.lerp(0, -0.78, ease);
        lShZ = THREE.MathUtils.lerp(0.08, -0.32, ease);
        lElX = THREE.MathUtils.lerp(-0.18, -0.34, ease);
        // Right hand poised for balance
        rShX = -0.22 * ease;
        rShZ = -0.18 * ease;
        rElX = -0.25;
        // Both feet planted on ground beside bike
        lHipX = -0.08 * ease; lHipZ = 0.12 * ease; lKneeX = 0.14 * ease;
        rHipX = 0.06 * ease; rHipZ = -0.12 * ease; rKneeX = 0.12 * ease;
      } else if (p < 0.58) {
        // PHASE 2 (0.24 -> 0.58): LEFT hand stays on seat; RIGHT LEG swings UP & OVER the seat onto the right-side footrest!
        const t = (p - 0.24) / 0.34;
        const arc = Math.sin(t * Math.PI); // High clearance arc over the seat!
        const ease = t * t * (3 - 2 * t);
        targetBodyY = THREE.MathUtils.lerp(0.88, 0.86, ease) + 0.05 * arc;
        tTorsoX = 0.24 + 0.14 * arc;
        tTorsoZ = 0.12 * arc;
        // LEFT hand remains firmly resting on the seat!
        lShX = THREE.MathUtils.lerp(-0.78, -0.52, ease);
        lShZ = THREE.MathUtils.lerp(-0.32, 0.16, ease);
        lElX = -0.42;
        // Right hand reaches down toward right side of seat as he crosses over
        rShX = THREE.MathUtils.lerp(-0.22, -0.45, ease);
        rShZ = THREE.MathUtils.lerp(-0.18, -0.28, ease);
        rElX = -0.38;
        // LEFT leg stays planted on ground supporting his weight
        lHipX = THREE.MathUtils.lerp(-0.08, -0.22, ease);
        lHipZ = THREE.MathUtils.lerp(0.12, 0.36, ease);
        lKneeX = THREE.MathUtils.lerp(0.14, 0.24, ease);
        // RIGHT leg swings UP & OVER the back seat and rests onto the OTHER (-X) footrest!
        rHipX = THREE.MathUtils.lerp(0.06, -0.82, ease) + 1.32 * arc;
        rHipY = -0.26 * arc;
        rHipZ = THREE.MathUtils.lerp(-0.12, -0.26, ease) - 0.62 * arc;
        rKneeX = THREE.MathUtils.lerp(0.12, 1.42, ease) + 0.35 * arc;
      } else if (p < 0.80) {
        // PHASE 3 (0.58 -> 0.80): Adjusts himself onto the middle of the seat with BOTH HANDS resting on the seat!
        const t = (p - 0.58) / 0.22;
        const scoot = Math.sin(t * Math.PI); // Natural seat-scoot adjustment lift & settle!
        const ease = t * t * (3 - 2 * t);
        targetBodyY = 0.84 + 0.075 * scoot;
        tTorsoX = THREE.MathUtils.lerp(0.24, 0.14, ease) + 0.08 * scoot;
        tTorsoZ = 0.05 * Math.sin(t * Math.PI * 2);
        // BOTH hands firmly pressing down on left & right sides of the seat cushion while scooting to center!
        lShX = -0.28 - 0.12 * scoot;
        lShZ = 0.34;
        lElX = -0.52 + 0.16 * scoot;
        rShX = -0.28 - 0.12 * scoot;
        rShZ = -0.34;
        rElX = -0.52 + 0.16 * scoot;
        // Right leg is already planted on right (-X) footrest!
        rHipX = -0.82; rHipZ = -0.26; rKneeX = 1.42;
        // Left leg still resting on ground on left (+X) side while adjusting hips to center
        lHipX = -0.24; lHipZ = 0.36; lKneeX = 0.26;
      } else {
        // PHASE 4 (0.80 -> 1.00): Lastly, LEFT LEG lifts onto the left footrest while seated squarely on the middle of the seat!
        const t = (p - 0.80) / 0.20;
        const ease = t * t * (3 - 2 * t);
        const lift = Math.sin(t * Math.PI);
        targetBodyY = 0.84;
        tTorsoX = THREE.MathUtils.lerp(0.14, 0.16, ease);
        // Hands transition smoothly from seat edges to relaxed riding grip on seat/grab-rail!
        lShX = THREE.MathUtils.lerp(-0.28, -0.55, ease);
        lShZ = THREE.MathUtils.lerp(0.34, 0.22, ease);
        lElX = THREE.MathUtils.lerp(-0.52, -0.58, ease);
        rShX = THREE.MathUtils.lerp(-0.28, -0.55, ease);
        rShZ = THREE.MathUtils.lerp(-0.34, -0.22, ease);
        rElX = THREE.MathUtils.lerp(-0.52, -0.58, ease);
        // Right leg stays solidly on right footrest
        rHipX = -0.82; rHipZ = -0.26; rKneeX = 1.42;
        // LEFT leg lifts cleanly off ground & settles onto LEFT (+X) footrest!
        lHipX = THREE.MathUtils.lerp(-0.24, -0.82, ease) - 0.18 * lift;
        lHipZ = THREE.MathUtils.lerp(0.36, 0.26, ease);
        lKneeX = THREE.MathUtils.lerp(0.26, 1.42, ease) + 0.22 * lift;
      }

      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, smooth);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, tTorsoX, smooth);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, tTorsoY, smooth);
      torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, tTorsoZ, smooth);
      head.rotation.set(0, 0, 0);

      if (npcLeftLeg && npcRightLeg) {
        npcLeftLeg.hip.rotation.set(
          THREE.MathUtils.lerp(npcLeftLeg.hip.rotation.x, lHipX, smooth),
          THREE.MathUtils.lerp(npcLeftLeg.hip.rotation.y, lHipY, smooth),
          THREE.MathUtils.lerp(npcLeftLeg.hip.rotation.z, lHipZ, smooth)
        );
        npcLeftLeg.knee.rotation.x = THREE.MathUtils.lerp(npcLeftLeg.knee.rotation.x, lKneeX, smooth);

        npcRightLeg.hip.rotation.set(
          THREE.MathUtils.lerp(npcRightLeg.hip.rotation.x, rHipX, smooth),
          THREE.MathUtils.lerp(npcRightLeg.hip.rotation.y, rHipY, smooth),
          THREE.MathUtils.lerp(npcRightLeg.hip.rotation.z, rHipZ, smooth)
        );
        npcRightLeg.knee.rotation.x = THREE.MathUtils.lerp(npcRightLeg.knee.rotation.x, rKneeX, smooth);
      }
      npcLeftArm.sh.rotation.set(
        THREE.MathUtils.lerp(npcLeftArm.sh.rotation.x, lShX, smooth),
        0,
        THREE.MathUtils.lerp(npcLeftArm.sh.rotation.z, lShZ, smooth)
      );
      npcLeftArm.el.rotation.x = THREE.MathUtils.lerp(npcLeftArm.el.rotation.x, lElX, smooth);

      npcRightArm.sh.rotation.set(
        THREE.MathUtils.lerp(npcRightArm.sh.rotation.x, rShX, smooth),
        0,
        THREE.MathUtils.lerp(npcRightArm.sh.rotation.z, rShZ, smooth)
      );
      npcRightArm.el.rotation.x = THREE.MathUtils.lerp(npcRightArm.el.rotation.x, rElX, smooth);
      return;
    }

    if (mode === 'pillion') {
      // Comfortably seated in the middle of the back seat with BOTH feet on rear footrests & hands bracing!
      phase += dt * 2.4;
      const brakeLean = params ? THREE.MathUtils.clamp((params.brakeDive || 0) * 0.75, -0.08, 0.20) : 0;
      const turnYaw = params ? THREE.MathUtils.clamp((params.steerAngle || 0) * 0.32, -0.25, 0.25) : 0;
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.84, smooth);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.16 + brakeLean, smooth);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, turnYaw * 0.4, smooth);
      torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, 0, smooth);
      head.rotation.set(0, THREE.MathUtils.lerp(head.rotation.y, turnYaw + Math.sin(phase * 0.6) * 0.12, smooth), 0);

      if (lLeg && rLeg) {
        lLeg.hip.rotation.set(-0.82, 0, -0.26);
        rLeg.hip.rotation.set(-0.82, 0, 0.26);
        lLeg.knee.rotation.x = 1.42;
        rLeg.knee.rotation.x = 1.42;
      }
      // Hands holding seat / bracing behind rider
      lArm.sh.rotation.set(-0.58 - brakeLean * 0.6, 0, -0.22);
      rArm.sh.rotation.set(-0.58 - brakeLean * 0.6, 0, 0.22);
      lArm.el.rotation.x = -0.58;
      rArm.el.rotation.x = -0.58;
      return;
    }

    if (mode === 'petrol_attendant' && params) {
      // Petrol Pump Attendant Cutscene Poses (Reset Meter / Grab Nozzle / Squeeze Trigger Upward / Return Nozzle / Wave!)
      const action = params.action || 'idle';
      const p = THREE.MathUtils.clamp(params.progress || 0, 0, 1);
      phase += dt * 4.5;
      body.position.y = THREE.MathUtils.lerp(body.position.y, 0.88, smooth);
      if (lLeg && rLeg) {
        const walkAmt = params.walking ? 1 : 0;
        const s = Math.sin(phase * 1.8) * 0.38 * walkAmt;
        lLeg.hip.rotation.set(s, 0, 0);
        rLeg.hip.rotation.set(-s, 0, 0);
        lLeg.knee.rotation.x = Math.max(0, -s * 0.8);
        rLeg.knee.rotation.x = Math.max(0, s * 0.8);
      }

      let tTorsoX = 0, tTorsoY = 0, tHeadX = 0, tHeadY = 0;
      let rShX = -0.1, rShZ = -0.1, rElX = -0.2; // lArm = anatomical RIGHT arm (-X)
      let lShX = -0.1, lShZ = 0.1, lElX = -0.2;  // rArm = anatomical LEFT arm (+X)

      if (action === 'press_reset') {
        const press = Math.sin(p * Math.PI);
        tTorsoX = 0.12 * press;
        tHeadX = -0.15;
        rShX = THREE.MathUtils.lerp(-0.2, -1.42, press);
        rShZ = -0.05;
        rElX = THREE.MathUtils.lerp(-0.25, -0.35, press);
        lShX = -0.18; lElX = -0.3;
      } else if (action === 'grab_nozzle') {
        const reach = Math.sin(p * Math.PI);
        tTorsoX = 0.14 * reach;
        rShX = THREE.MathUtils.lerp(-0.35, -1.32, Math.min(1, p * 1.4));
        rShZ = -0.12;
        rElX = -0.45;
        lShX = -0.55 * reach;
        lElX = -0.4;
      } else if (action === 'insert_nozzle') {
        const ease = p * p * (3 - 2 * p);
        tTorsoX = 0.16 + 0.14 * ease;
        tHeadX = 0.18 * ease;
        rShX = THREE.MathUtils.lerp(-1.15, -1.02, ease);
        rShZ = -0.12;
        rElX = THREE.MathUtils.lerp(-0.45, -0.58, ease);
        lShX = -0.58; lShZ = 0.14; lElX = -0.52;
      } else if (action === 'hold_filling') {
        // Holding nozzle inside tank while squeezing trigger lever UPWARD + glancing at digital count meter!
        tTorsoX = 0.24;
        tHeadX = -0.06;
        tHeadY = -0.42 + Math.sin(phase * 0.45) * 0.14; // Checking the 3D pump meter!
        rShX = -0.98 + Math.sin(phase * 0.9) * 0.02;
        rShZ = -0.12;
        rElX = -0.64; // Firm upward trigger grip!
        lShX = -0.62; lShZ = 0.18; lElX = -0.58;
      } else if (action === 'return_nozzle') {
        const ease = p * p * (3 - 2 * p);
        tTorsoX = THREE.MathUtils.lerp(0.22, 0.08, ease);
        rShX = THREE.MathUtils.lerp(-1.02, -1.26, Math.sin(p * Math.PI * 0.85));
        rShZ = -0.10;
        rElX = -0.42;
        lShX = -0.25 * (1 - ease); lElX = -0.25;
      } else if (action === 'wave_done') {
        tHeadY = 0;
        rShX = -2.25;
        rShZ = -0.35 + Math.sin(phase * 2.2) * 0.24;
        rElX = -0.45 + Math.sin(phase * 2.2) * 0.22;
        lShX = -0.1; lElX = -0.2;
      }

      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, tTorsoX, smooth);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, tTorsoY, smooth);
      torso.rotation.z = 0;
      head.rotation.set(
        THREE.MathUtils.lerp(head.rotation.x, tHeadX, smooth),
        THREE.MathUtils.lerp(head.rotation.y, tHeadY, smooth),
        0
      );
      lArm.sh.rotation.set(
        THREE.MathUtils.lerp(lArm.sh.rotation.x, rShX, smooth),
        0,
        THREE.MathUtils.lerp(lArm.sh.rotation.z, rShZ, smooth)
      );
      lArm.el.rotation.x = THREE.MathUtils.lerp(lArm.el.rotation.x, rElX, smooth);
      rArm.sh.rotation.set(
        THREE.MathUtils.lerp(rArm.sh.rotation.x, lShX, smooth),
        0,
        THREE.MathUtils.lerp(rArm.sh.rotation.z, lShZ, smooth)
      );
      rArm.el.rotation.x = THREE.MathUtils.lerp(rArm.el.rotation.x, lElX, smooth);
      return;
    }

    if (mode === 'vendor') {
      phase += dt * 1.9;
      head.rotation.y = Math.sin(phase * 0.7) * 0.25;
      torso.rotation.y = Math.sin(phase * 0.5) * 0.08;
      // Friendly vendor gesturing / tending stall
      rArm.sh.rotation.x = -0.45 + Math.sin(phase * 1.4) * 0.28;
      rArm.el.rotation.x = -0.65 + Math.cos(phase * 1.4) * 0.2;
      lArm.sh.rotation.x = -0.25 + Math.cos(phase * 1.1) * 0.14;
      lArm.el.rotation.x = -0.45;
      return;
    }

    // Walking human gait (reset any hip Y/Z splay cleanly)
    phase += dt * (4.2 + speed * 2.2);
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    body.position.y = 0.88 + Math.abs(c) * 0.022;
    torso.rotation.set(0, s * 0.06, 0);
    head.rotation.set(0, 0, 0);

    lArm.sh.rotation.set(-s * 0.46, 0, -0.06);
    rArm.sh.rotation.set(s * 0.46, 0, 0.06);
    lArm.el.rotation.x = -0.22;
    rArm.el.rotation.x = -0.22;

    if (lLeg && rLeg) {
      lLeg.hip.rotation.set(s * 0.48, 0, 0);
      rLeg.hip.rotation.set(-s * 0.48, 0, 0);
      lLeg.knee.rotation.x = Math.max(0, -c * 0.55);
      rLeg.knee.rotation.x = Math.max(0, c * 0.55);
    }
  }

  return { group: root, animate, gender: isFemale ? 'female' : 'male', name: npcName };
}
