import * as THREE from 'three';
import { getGroundHeight } from './islandTerrain.js';
import { WORLD_BOUNDS } from './cityData.js';

/**
 * BHAARAT STREETS — UNIFIED HITBOX, DYNAMIC PROP & PROPORTIONAL HITBACK PHYSICS ENGINE
 *
 * - Gives EVERY little-to-big world component a real physical hitbox inside an O(1) spatial hash.
 * - Little & medium props (dustbins, crates, sacks, benches, bollards, road signs, planters,
 *   street lamps, bushes) react with realistic, proportional rigid-body / bend / topple / sway
 *   physics directly on their existing InstancedMesh matrices (ZERO extra draw calls!).
 * - Big components (buildings, compound walls, trees, rocks, electric poles, bus shelters,
 *   containers, fuel tanks, parked/traffic vehicles) deliver realistic proportional HITBACK
 *   recoil onto the player & vehicles — never extreme, strictly scaled to impact force!
 */

const PHYS_CELL = 24;
const propGrid = new Map();
const propById = new Map();
const awakeProps = new Set();
let nextPropId = 1;

const _dummy = new THREE.Object3D();

// Real-world calibrated prop physics profiles ("Not extreme, reacted as hard as hitted")
export const PROP_PROFILES = {
  dustbin:     { radius: 0.36, halfH: 0.45, mass: 12,  mode: 'loose',          material: 'metal', friction: 6.2, bounce: 0.28, tumble: 1.55 },
  crate:       { radius: 0.64, halfH: 0.48, mass: 20,  mode: 'loose',          material: 'wood',  friction: 7.4, bounce: 0.20, tumble: 1.25 },
  sack:        { radius: 0.58, halfH: 0.36, mass: 26,  mode: 'loose',          material: 'soft',  friction: 9.2, bounce: 0.10, tumble: 0.90 },
  bench:       { radius: 0.96, halfH: 0.55, mass: 68,  mode: 'loose',          material: 'wood',  friction: 8.8, bounce: 0.14, tumble: 0.85 },
  bollard:     { radius: 0.24, halfH: 0.46, mass: 42,  mode: 'breakable_post', material: 'metal', breakSpeed: 5.8, toppleDrag: 5.5 },
  road_sign:   { radius: 0.28, halfH: 1.55, mass: 34,  mode: 'breakable_post', material: 'metal', breakSpeed: 4.8, toppleDrag: 5.0 },
  lamp:        { radius: 0.32, halfH: 3.80, mass: 115, mode: 'breakable_post', material: 'metal', breakSpeed: 9.8, toppleDrag: 6.4 },
  twin_lamp:   { radius: 0.36, halfH: 4.20, mass: 145, mode: 'breakable_post', material: 'metal', breakSpeed: 11.2, toppleDrag: 6.8 },
  planter:     { radius: 1.08, halfH: 0.55, mass: 190, mode: 'heavy_sway',     material: 'stone', nudgeThreshold: 4.5, friction: 12.0 },
  bus_shelter: { radius: 1.85, halfH: 1.35, mass: 520, mode: 'heavy_sway',     material: 'metal', nudgeThreshold: 99,  friction: 14.0 },
  elec_pole:   { radius: 0.30, halfH: 4.40, mass: 420, mode: 'heavy_sway',     material: 'stone', nudgeThreshold: 99,  friction: 14.0 },
  tree:        { radius: 0.56, halfH: 4.50, mass: 850, mode: 'heavy_sway',     material: 'wood',  nudgeThreshold: 99,  friction: 16.0 },
  palm:        { radius: 0.48, halfH: 4.20, mass: 680, mode: 'heavy_sway',     material: 'wood',  nudgeThreshold: 99,  friction: 16.0 },
  rock:        { radius: 1.75, halfH: 1.15, mass: 2400, mode: 'solid_big',     material: 'stone' },
  bush:        { radius: 0.88, halfH: 0.55, mass: 8,   mode: 'foliage',        material: 'soft' }
};

export const VEHICLE_MASS = {
  bike: 165,
  auto: 380,
  car: 1280,
  taxi: 1280,
  truck: 6200,
  bus: 7200
};

function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

function insertPropCell(body) {
  const cx = Math.floor(body.x / PHYS_CELL);
  const cz = Math.floor(body.z / PHYS_CELL);
  body.cellX = cx;
  body.cellZ = cz;
  const k = cellKey(cx, cz);
  let list = propGrid.get(k);
  if (!list) {
    list = [];
    propGrid.set(k, list);
  }
  list.push(body);
}

function removePropCell(body) {
  const k = cellKey(body.cellX, body.cellZ);
  const list = propGrid.get(k);
  if (!list) return;
  const idx = list.indexOf(body);
  if (idx !== -1) list.splice(idx, 1);
  if (list.length === 0) propGrid.delete(k);
}

function relocatePropCellIfNeeded(body) {
  const cx = Math.floor(body.x / PHYS_CELL);
  const cz = Math.floor(body.z / PHYS_CELL);
  if (cx === body.cellX && cz === body.cellZ) return;
  removePropCell(body);
  insertPropCell(body);
}

export function clearPhysicsWorld() {
  propGrid.clear();
  propById.clear();
  awakeProps.clear();
  nextPropId = 1;
}

/**
 * Registers an instanced prop (or multi-part linked instanced prop like bench seat+back,
 * street lamp pole+arm+bulb, road sign pole+board, or tree trunk+crown) into the hitbox grid.
 */
export function registerDynamicProp({
  kind,
  x,
  y,
  z,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  radius = null,
  meshes = [],
  instanceIndex = 0
}) {
  const prof = PROP_PROFILES[kind] || PROP_PROFILES.crate;
  const id = nextPropId++;
  const scaleAvg = (sx + sz) * 0.5;
  const body = {
    id,
    kind,
    prof,
    x, y, z,
    baseY: y,
    rx, ry, rz,
    baseRx: rx,
    baseRy: ry,
    baseRz: rz,
    sx, sy, sz,
    radius: radius !== null ? radius : prof.radius * scaleAvg,
    vx: 0, vy: 0, vz: 0,
    avx: 0, avy: 0, avz: 0,
    swayX: 0, swayZ: 0,
    swayVx: 0, swayVz: 0,
    toppled: false,
    toppleAngle: 0,
    toppleVel: 0,
    toppleDirX: 0,
    toppleDirZ: 1,
    hitCooldown: 0,
    meshes,
    instanceIndex,
    cellX: 0,
    cellZ: 0
  };
  propById.set(id, body);
  insertPropCell(body);
  return id;
}

export function unregisterDynamicProps(ids) {
  if (!ids || !ids.length) return;
  for (let i = 0; i < ids.length; i++) {
    const body = propById.get(ids[i]);
    if (!body) continue;
    awakeProps.delete(body);
    removePropCell(body);
    propById.delete(body.id);
  }
}

function syncBodyToMeshes(body) {
  if (!body.meshes || !body.meshes.length) return;
  _dummy.position.set(body.x, body.y, body.z);
  _dummy.rotation.order = 'YXZ';
  _dummy.rotation.set(body.rx + body.swayZ, body.ry, body.rz - body.swayX);
  _dummy.scale.set(body.sx, body.sy, body.sz);
  _dummy.updateMatrix();
  for (let i = 0; i < body.meshes.length; i++) {
    const m = body.meshes[i];
    if (!m || !m.isInstancedMesh) continue;
    m.setMatrixAt(body.instanceIndex, _dummy.matrix);
    m.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Applies a realistic, proportional impulse to a dynamic world prop when struck by the player,
 * a vehicle, or a bullet. Returns the reactive slowdown/hitback factor for the striker!
 */
export function applyImpactToProp(body, dirX, dirZ, impactSpeed, strikerMass = 165) {
  const p = body.prof;
  const speed = Math.max(0.4, Math.min(28, impactSpeed));

  if (p.mode === 'foliage') {
    // Bushes rustle & lean away smoothly then spring back — minimal slowdown
    const bend = Math.min(0.48, 0.08 + speed * 0.032);
    body.swayVx += dirX * bend * 9.5;
    body.swayVz += dirZ * bend * 9.5;
    awakeProps.add(body);
    return { hitbackRatio: 0.03, soundIntensity: Math.min(0.45, speed * 0.04), material: 'soft', isHardStop: false };
  }

  if (p.mode === 'solid_big') {
    return { hitbackRatio: 1.0, soundIntensity: Math.min(1.0, speed / 15), material: p.material, isHardStop: true };
  }

  // Real relative mass transfer: mStriker / (mStriker + mProp)
  const massRatio = strikerMass / (strikerMass + p.mass);

  if (p.mode === 'loose') {
    // Realistic proportional knockback (never launches objects to space!)
    const knockVel = Math.min(13.5, speed * (0.45 + 0.68 * massRatio));
    body.vx += dirX * knockVel;
    body.vz += dirZ * knockVel;
    body.vy = Math.max(body.vy, Math.min(4.2, 0.35 + knockVel * 0.24));
    // Natural tumble torque around axis perpendicular to impact direction
    const tumbleRate = Math.min(9.5, knockVel * 0.68 * (p.tumble || 1.0));
    body.avx += dirZ * tumbleRate;
    body.avz += -dirX * tumbleRate;
    body.avy += (Math.sin(body.id * 1.7) * 0.8 + 0.4) * Math.min(6.5, knockVel * 0.45);
    awakeProps.add(body);
    const resist = THREE.MathUtils.clamp((p.mass / (strikerMass + p.mass)) * 0.85, 0.04, 0.65);
    return {
      hitbackRatio: resist,
      soundIntensity: Math.min(0.95, 0.14 + speed * 0.065),
      material: p.material,
      isHardStop: p.mass >= strikerMass * 0.65
    };
  }

  if (p.mode === 'breakable_post') {
    // Compare impact momentum against post snap threshold (walking bumps it solidly; fast vehicle topples it!)
    const effImpact = speed * Math.sqrt(Math.min(4.0, strikerMass / 165));
    if (!body.toppled && effImpact >= p.breakSpeed) {
      body.toppled = true;
      body.toppleDirX = dirX;
      body.toppleDirZ = dirZ;
      body.toppleVel = Math.min(7.2, 2.2 + (effImpact - p.breakSpeed) * 0.42);
      // Slight ground slide as it shears off base
      const slide = Math.min(5.5, 1.0 + (effImpact - p.breakSpeed) * 0.28);
      body.vx += dirX * slide;
      body.vz += dirZ * slide;
      body.vy = Math.max(body.vy, Math.min(1.6, 0.25 + slide * 0.14));
      awakeProps.add(body);
      const resist = THREE.MathUtils.clamp((p.mass / (strikerMass + p.mass)) * 1.15, 0.18, 0.58);
      return {
        hitbackRatio: resist,
        soundIntensity: Math.min(1.0, 0.38 + speed * 0.055),
        material: p.material,
        isHardStop: false
      };
    } else if (body.toppled) {
      // Already fallen on the ground — nudge/roll it slightly along the street
      const nudge = Math.min(6.5, speed * 0.45 * massRatio);
      body.vx += dirX * nudge;
      body.vz += dirZ * nudge;
      body.avy += Math.sign(dirX - dirZ || 1) * nudge * 0.4;
      awakeProps.add(body);
      return {
        hitbackRatio: 0.08,
        soundIntensity: Math.min(0.65, 0.12 + speed * 0.04),
        material: p.material,
        isHardStop: false
      };
    } else {
      // Below snap force -> solid hitback on us + visible elastic pole shudder/wobble!
      const wobble = Math.min(0.24, 0.03 + speed * 0.025);
      body.swayVx += dirX * wobble * 16.0;
      body.swayVz += dirZ * wobble * 16.0;
      awakeProps.add(body);
      return {
        hitbackRatio: 0.88,
        soundIntensity: Math.min(0.95, 0.22 + speed * 0.07),
        material: p.material,
        isHardStop: true
      };
    }
  }

  // 'heavy_sway' (trees, electric poles, concrete planters, bus shelters)
  const shudder = Math.min(0.16, 0.015 + speed * 0.012 * Math.min(2.2, strikerMass / 350));
  body.swayVx += dirX * shudder * 14.0;
  body.swayVz += dirZ * shudder * 14.0;
  // Concrete planters can nudge slightly if hit hard by a car or truck!
  if (p.nudgeThreshold && speed * Math.sqrt(strikerMass / 200) > p.nudgeThreshold) {
    const shift = Math.min(3.2, speed * 0.26 * massRatio);
    body.vx += dirX * shift;
    body.vz += dirZ * shift;
  }
  awakeProps.add(body);
  return {
    hitbackRatio: THREE.MathUtils.clamp(0.75 + (p.mass / (p.mass + strikerMass)) * 0.25, 0.72, 1.0),
    soundIntensity: Math.min(1.0, 0.22 + speed * 0.068),
    material: p.material,
    isHardStop: true
  };
}

/**
 * Steps ONLY actively moving/vibrating/toppling world props at 60 FPS (sleeping props cost 0 CPU!).
 */
export function stepPhysicsWorld(dt) {
  if (awakeProps.size === 0) return;
  const GRAV = -19.0;

  for (const body of awakeProps) {
    const p = body.prof;
    if (body.hitCooldown > 0) body.hitCooldown = Math.max(0, body.hitCooldown - dt);

    let stillMoving = false;

    // 1. Damped elastic sway/shudder spring (trees, poles, bushes, un-snapped posts)
    if (Math.abs(body.swayX) > 0.0008 || Math.abs(body.swayZ) > 0.0008 || Math.abs(body.swayVx) > 0.004 || Math.abs(body.swayVz) > 0.004) {
      const stiffness = p.mode === 'foliage' ? 38.0 : 88.0;
      const damping = p.mode === 'foliage' ? 5.8 : 7.2;
      body.swayVx += (-stiffness * body.swayX - damping * body.swayVx) * dt;
      body.swayVz += (-stiffness * body.swayZ - damping * body.swayVz) * dt;
      body.swayX = THREE.MathUtils.clamp(body.swayX + body.swayVx * dt, -0.55, 0.55);
      body.swayZ = THREE.MathUtils.clamp(body.swayZ + body.swayVz * dt, -0.55, 0.55);
      stillMoving = true;
    } else {
      body.swayX = 0; body.swayZ = 0; body.swayVx = 0; body.swayVz = 0;
    }

    // 2. Toppling breakable post animation (hinges smoothly down to ~86 deg onto road surface)
    if (body.toppled && (body.toppleAngle < 1.48 || Math.abs(body.toppleVel) > 0.04)) {
      body.toppleVel += 16.5 * Math.sin(Math.max(0.18, body.toppleAngle)) * dt;
      body.toppleAngle += body.toppleVel * dt;
      if (body.toppleAngle >= 1.50) {
        body.toppleAngle = 1.50;
        body.toppleVel = -body.toppleVel * 0.22;
        if (Math.abs(body.toppleVel) < 0.35) body.toppleVel = 0;
      }
      // Project topple pitch/roll along fall direction in world space
      const cosY = Math.cos(-body.ry);
      const sinY = Math.sin(-body.ry);
      const lx = body.toppleDirX * cosY - body.toppleDirZ * sinY;
      const lz = body.toppleDirX * sinY + body.toppleDirZ * cosY;
      body.rx = lz * body.toppleAngle;
      body.rz = -lx * body.toppleAngle;
      stillMoving = true;
    }

    // 3. Linear 3D ballistic + ground slide + bounce + angular tumble
    const spdSq = body.vx * body.vx + body.vz * body.vz;
    const gY = getGroundHeight(body.x, body.z);
    const restY = body.toppled ? gY + Math.min(0.24, body.radius * 0.7) : (p.mode === 'loose' && (Math.abs(body.rx) > 0.5 || Math.abs(body.rz) > 0.5) ? gY + Math.min(0.26, p.radius * 0.55) : gY);

    if (spdSq > 0.0015 || Math.abs(body.vy) > 0.02 || body.y > restY + 0.01) {
      body.vy += GRAV * dt;
      body.x += body.vx * dt;
      body.z += body.vz * dt;
      body.y += body.vy * dt;

      if (body.y <= restY) {
        body.y = restY;
        if (body.vy < -1.1) {
          body.vy = -body.vy * (p.bounce ?? 0.2);
          body.avx *= 0.65;
          body.avz *= 0.65;
        } else {
          body.vy = 0;
        }
        // Ground sliding friction
        const hSpd = Math.hypot(body.vx, body.vz);
        const decel = (p.friction ?? 7.0) * dt;
        if (hSpd <= decel) {
          body.vx = 0;
          body.vz = 0;
        } else {
          const s = (hSpd - decel) / hSpd;
          body.vx *= s;
          body.vz *= s;
        }
        body.avx *= Math.max(0, 1 - 6.8 * dt);
        body.avy *= Math.max(0, 1 - 6.8 * dt);
        body.avz *= Math.max(0, 1 - 6.8 * dt);
      } else {
        // Gentle air drag
        const air = Math.max(0, 1 - 0.55 * dt);
        body.vx *= air;
        body.vz *= air;
      }

      if (!body.toppled) {
        body.rx += body.avx * dt;
        body.ry += body.avy * dt;
        body.rz += body.avz * dt;
        // Settle loose tipped props cleanly onto flat side or upright when nearly stopped
        if (p.mode === 'loose' && body.y <= restY + 0.02 && spdSq < 0.12) {
          const targetRx = Math.round(body.rx / (Math.PI * 0.5)) * (Math.PI * 0.5);
          const targetRz = Math.round(body.rz / (Math.PI * 0.5)) * (Math.PI * 0.5);
          body.rx = THREE.MathUtils.lerp(body.rx, targetRx, Math.min(1, dt * 8));
          body.rz = THREE.MathUtils.lerp(body.rz, targetRz, Math.min(1, dt * 8));
        }
      }

      relocatePropCellIfNeeded(body);
      stillMoving = true;
    } else if (Math.abs(body.avx) > 0.04 || Math.abs(body.avy) > 0.04 || Math.abs(body.avz) > 0.04) {
      body.avx *= Math.max(0, 1 - 8 * dt);
      body.avy *= Math.max(0, 1 - 8 * dt);
      body.avz *= Math.max(0, 1 - 8 * dt);
      if (!body.toppled) {
        body.rx += body.avx * dt;
        body.ry += body.avy * dt;
        body.rz += body.avz * dt;
      }
      stillMoving = true;
    }

    syncBodyToMeshes(body);
    if (!stillMoving && body.hitCooldown <= 0) {
      awakeProps.delete(body);
    }
  }
}

/**
 * Checks a bullet tracer point against nearby dynamic world props (dustbins, crates, signs, lamps, trees)
 * and kicks them with a crisp, realistic localized impulse!
 */
export function testBulletPropHit(x, y, z, dirX, dirZ) {
  const cx0 = Math.floor(x / PHYS_CELL);
  const cz0 = Math.floor(z / PHYS_CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = propGrid.get(cellKey(cx0 + dx, cz0 + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const r = b.radius + 0.25;
        const distSq = (x - b.x) ** 2 + (z - b.z) ** 2;
        if (distSq <= r * r && y >= b.y - 0.2 && y <= b.y + b.prof.halfH * 2.1 + 0.5) {
          const res = applyImpactToProp(b, dirX, dirZ, 7.2, 48);
          return { hit: true, body: b, material: res.material, soundIntensity: Math.max(0.28, res.soundIntensity) };
        }
      }
    }
  }
  return null;
}

/**
 * Unified Collision + Proportional Hitback Solver for Player (on-foot) AND Driven Vehicles!
 * Tests BOTH:
 *  1. Every nearby little-to-big dynamic/instanced component (props, lamps, signs, trees, rocks, bushes)
 *  2. Every nearby big static collider (buildings, compound walls, containers, landmarks, safehouse)
 *
 * Returns exact aggregate impact telemetry so main.js applies proportional hitback velocity,
 * suspension compression, camera thump, sound, and (only on genuinely hard hits) realistic damage!
 */
export function resolveActorHitboxAndPhysics({
  pos,
  velX,
  velZ,
  radius,
  mass = 78,
  staticColliders = [],
  safehouse = null,
  ignoreDoorId = null
}) {
  pos.x = THREE.MathUtils.clamp(pos.x, WORLD_BOUNDS.minX + 15, WORLD_BOUNDS.maxX - 15);
  pos.z = THREE.MathUtils.clamp(pos.z, WORLD_BOUNDS.minZ + 15, WORLD_BOUNDS.maxZ - 15);

  const actorSpeed = Math.hypot(velX, velZ);
  let maxImpactSpeed = 0;
  let maxHitbackRatio = 0;
  let bestNx = 0;
  let bestNz = 0;
  let bestMaterial = 'stone';
  let bestSoundInt = 0;
  let hitHardStatic = false;
  let hitCount = 0;

  const recordHit = (nx, nz, hitbackRatio, soundInt, material, isHard) => {
    // Only velocity pointing INTO the obstacle counts (smooth glancing wall-slides don't trigger harsh bounce!)
    const vInto = Math.max(0, -(velX * nx + velZ * nz));
    const effImpact = Math.max(vInto, actorSpeed * 0.12);
    const weighted = effImpact * hitbackRatio;
    hitCount++;
    if (weighted > maxImpactSpeed * Math.max(0.1, maxHitbackRatio) || (isHard && !hitHardStatic && vInto > 1.2)) {
      maxImpactSpeed = Math.max(maxImpactSpeed, vInto);
      maxHitbackRatio = Math.max(maxHitbackRatio, hitbackRatio);
      bestNx = nx;
      bestNz = nz;
      bestMaterial = material;
    }
    if (soundInt > bestSoundInt) bestSoundInt = soundInt;
    if (isHard) hitHardStatic = true;
  };

  // --- 1. DYNAMIC / INSTANCED LITTLE-TO-BIG WORLD COMPONENTS ---
  const cx0 = Math.floor(pos.x / PHYS_CELL);
  const cz0 = Math.floor(pos.z / PHYS_CELL);
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const list = propGrid.get(cellKey(cx0 + gx, cz0 + gz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const minD = radius + b.radius;
        const dx = pos.x - b.x;
        const dz = pos.z - b.z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minD * minD || dSq < 0.00001) continue;

        const d = Math.sqrt(dSq);
        const nx = dx / d; // Points from prop -> actor
        const nz = dz / d;
        const pen = minD - d;

        // Impact direction from actor -> prop
        const impDirX = actorSpeed > 0.35 ? (velX / actorSpeed) * 0.65 - nx * 0.35 : -nx;
        const impDirZ = actorSpeed > 0.35 ? (velZ / actorSpeed) * 0.65 - nz * 0.35 : -nz;
        const impLen = Math.hypot(impDirX, impDirZ) || 1;
        const idX = impDirX / impLen;
        const idZ = impDirZ / impLen;

        const vInto = Math.max(0, -(velX * nx + velZ * nz));
        const res = b.hitCooldown <= 0
          ? applyImpactToProp(b, idX, idZ, Math.max(vInto, actorSpeed * 0.55), mass)
          : { hitbackRatio: b.prof.mode === 'loose' || b.prof.mode === 'foliage' ? 0.08 : 0.85, soundIntensity: 0, material: b.prof.material, isHardStop: b.prof.mode === 'heavy_sway' || b.prof.mode === 'solid_big' };
        if (b.hitCooldown <= 0 && (vInto > 0.4 || actorSpeed > 0.6)) {
          b.hitCooldown = b.prof.mode === 'foliage' ? 0.25 : 0.16;
        }

        // Separation: solid big objects push actor out 100%; loose little objects share separation smoothly!
        if (res.isHardStop) {
          pos.x += nx * pen;
          pos.z += nz * pen;
        } else if (b.prof.mode !== 'foliage') {
          const share = Math.min(0.75, res.hitbackRatio + 0.15);
          pos.x += nx * pen * share;
          pos.z += nz * pen * share;
        }
        recordHit(nx, nz, res.hitbackRatio, res.soundIntensity, res.material, res.isHardStop);
      }
    }
  }

  // --- 2. BIG STATIC WORLD COLLIDERS (BUILDINGS, COMPOUND WALLS, CONTAINERS, LANDMARKS) ---
  for (let i = 0; i < staticColliders.length; i++) {
    const c = staticColliders[i];
    if (c.type === 'box') {
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        let nx = 0, nz = 0;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
          const push = radius - dist;
          pos.x += nx * push;
          pos.z += nz * push;
        } else {
          const dLeft = Math.abs(pos.x - c.minX);
          const dRight = Math.abs(c.maxX - pos.x);
          const dTop = Math.abs(pos.z - c.minZ);
          const dBot = Math.abs(c.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) { pos.x = c.minX - radius; nx = -1; }
          else if (m === dRight) { pos.x = c.maxX + radius; nx = 1; }
          else if (m === dTop) { pos.z = c.minZ - radius; nz = -1; }
          else { pos.z = c.maxZ + radius; nz = 1; }
        }
        const vInto = Math.max(0, -(velX * nx + velZ * nz));
        recordHit(nx, nz, 1.0, Math.min(1.0, vInto / 13.5), c.material || 'stone', true);
      }
    } else {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = radius + c.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const push = minD - d;
        pos.x += nx * push;
        pos.z += nz * push;
        const vInto = Math.max(0, -(velX * nx + velZ * nz));
        recordHit(nx, nz, 1.0, Math.min(1.0, vInto / 13.5), c.material || 'stone', true);
      }
    }
  }

  // --- 3. SAFEHOUSE INTERIOR WALLS, FURNITURE & CLOSED DOORS ---
  if (safehouse) {
    const preX = pos.x;
    const preZ = pos.z;
    safehouse.resolveInteriorCollisions(pos, radius, ignoreDoorId);
    const sdx = pos.x - preX;
    const sdz = pos.z - preZ;
    const sLen = Math.hypot(sdx, sdz);
    if (sLen > 0.002) {
      const nx = sdx / sLen;
      const nz = sdz / sLen;
      const vInto = Math.max(0, -(velX * nx + velZ * nz));
      recordHit(nx, nz, 0.92, Math.min(0.85, vInto / 11.0), 'wood', true);
    }
  }

  return {
    hit: hitCount > 0,
    hitHardStatic,
    normalImpactSpeed: maxImpactSpeed,
    hitbackRatio: maxHitbackRatio,
    nx: bestNx,
    nz: bestNz,
    material: bestMaterial,
    soundIntensity: bestSoundInt
  };
}

/**
 * Vehicle-vs-Vehicle & Player-vs-Vehicle Realistic Momentum & Hitback Physics!
 * Prevents driving/walking through parked or roaming vehicles and reacts proportionally by relative mass!
 */
export function resolveActorVsVehicles({
  pos,
  velX,
  velZ,
  radius,
  mass,
  selfVehicle = null,
  vehicles = []
}) {
  let maxImpact = 0;
  let bestNx = 0;
  let bestNz = 0;
  let bestHitback = 0;
  let hitVeh = null;

  for (let i = 0; i < vehicles.length; i++) {
    const other = vehicles[i];
    if (!other || other === selfVehicle || !other.group || !other.group.visible) continue;
    const oR = Math.max(other.halfWidth * 0.95, other.halfLength * 0.56);
    const dx = pos.x - other.group.position.x;
    const dz = pos.z - other.group.position.z;
    const minD = radius + oR;
    const dSq = dx * dx + dz * dz;
    if (dSq >= minD * minD || dSq < 0.0001) continue;

    const d = Math.sqrt(dSq);
    const nx = dx / d; // other -> self
    const nz = dz / d;
    const pen = minD - d;

    const oFx = Math.sin(other.group.rotation.y);
    const oFz = Math.cos(other.group.rotation.y);
    const oVx = oFx * (other.speed || 0);
    const oVz = oFz * (other.speed || 0);

    // Relative velocity along contact normal (positive = approaching)
    const relInto = Math.max(0, -((velX - oVx) * nx + (velZ - oVz) * nz));

    const oMass = VEHICLE_MASS[other.category] || 1200;
    const totalM = mass + oMass;
    const selfShare = oMass / totalM;
    const otherShare = mass / totalM;

    // Proportional separation
    pos.x += nx * pen * Math.max(0.45, selfShare);
    pos.z += nz * pen * Math.max(0.45, selfShare);

    // Push & rock the struck vehicle proportionally to relative mass & impact speed!
    if (relInto > 0.45) {
      const pushDist = Math.min(1.6, pen * otherShare + relInto * otherShare * 0.075);
      other.group.position.x -= nx * pushDist;
      other.group.position.z -= nz * pushDist;
      // Add smooth velocity kick on the struck vehicle (decays cleanly in traffic/parked loop)
      const kick = Math.min(8.5, relInto * otherShare * 1.15);
      other.hitVelX = (other.hitVelX || 0) - nx * kick;
      other.hitVelZ = (other.hitVelZ || 0) - nz * kick;
      // Realistic suspension jolt on struck vehicle!
      if (other.suspPitchVel !== undefined) {
        const alignFwd = -(nx * oFx + nz * oFz);
        other.suspPitchVel += alignFwd * Math.min(2.4, relInto * otherShare * 0.42);
        other.suspCompVel += Math.min(1.4, relInto * otherShare * 0.25);
      }
      if (other.isTraffic) {
        other.speed *= Math.max(0.25, 1 - otherShare * 0.65);
        other.blockedTimer = Math.max(other.blockedTimer || 0, 1.2);
      }
    }

    if (relInto > maxImpact) {
      maxImpact = relInto;
      bestNx = nx;
      bestNz = nz;
      bestHitback = THREE.MathUtils.clamp(0.42 + selfShare * 0.58, 0.35, 1.0);
      hitVeh = other;
    }
  }

  return {
    hit: hitVeh !== null,
    hitVehicle: hitVeh,
    normalImpactSpeed: maxImpact,
    hitbackRatio: bestHitback,
    nx: bestNx,
    nz: bestNz,
    material: 'metal',
    soundIntensity: Math.min(1.0, maxImpact / 12.5)
  };
}
