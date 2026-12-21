import * as THREE from 'three';
import { createHumanNPC } from './characters.js';
import { getLandMask, getGroundHeight } from './islandTerrain.js';

const PILLION_MOUNT_DURATION = 2.55;

/**
 * Spawns 136 anatomically shaped human NPC pedestrians across EVERY road footpath & district!
 * - 104 Footpath Patrol NPCs walk cleanly along left & right sidewalks of ALL 17 island roads
 *   (and dynamically stream onto nearby footpaths as the player explores).
 * - 12 Residency Colony neighbors patrol both sidewalks right outside the player's Safehouse!
 * - 20 District shoppers stroll through Sabzi Mandi, Retail Shops & Beach Promenade!
 * Male NPCs can become the player's friend, react to bike-ride requests, walk to the back seat,
 * and perform the realistic 4-phase pillion mounting animation.
 */
function getFootpathPoint(route, wpIdx, routeDir, sideSign) {
  const pts = route.points;
  const len = pts.length;
  const pt = pts[wpIdx];
  const nIdx = route.closed
    ? (wpIdx + routeDir + len) % len
    : Math.max(0, Math.min(len - 1, wpIdx + routeDir));
  const nxt = pts[nIdx];
  let yaw = Math.atan2(nxt.x - pt.x, nxt.z - pt.z);
  if (nxt === pt && len > 1) {
    const prev = pts[Math.max(0, Math.min(len - 1, wpIdx - routeDir))];
    yaw = Math.atan2(pt.x - prev.x, pt.z - prev.z);
  }
  const offset = (route.width || 14) * 0.5 + 1.55;
  const rightX = Math.cos(yaw) * offset * sideSign;
  const rightZ = -Math.sin(yaw) * offset * sideSign;
  const x = pt.x + rightX;
  const z = pt.z + rightZ;
  return { x, z, yaw };
}

export function spawnPedestrians(scene, trafficRoutes = []) {
  const walkers = [];
  let seed = 1001;

  const pushWalker = ({ x, z, heading, speed, zone, forcedGender = null, routeIdx = -1, wpIdx = 0, routeDir = 1, sideSign = 1, anchorX = x, anchorZ = z }) => {
    const y = Math.max(0.5, getGroundHeight(x, z));
    const npc = createHumanNPC({ seed: seed++, role: 'walker', gender: forcedGender });
    npc.group.position.set(x, y, z);
    npc.group.rotation.y = heading;
    scene.add(npc.group);

    walkers.push({
      npc,
      gender: npc.gender,
      name: npc.name,
      heading,
      speed,
      turnTimer: 3 + (seed % 5),
      zone,
      routeIdx,
      wpIdx,
      routeDir,
      sideSign,
      anchorX,
      anchorZ,
      // Friend & Bike Pillion Boarding State
      isFriend: false,
      friendState: 'roam', // 'roam' | 'react_accept' | 'react_decline' | 'follow' | 'approach_bike' | 'mount_bike' | 'riding_pillion'
      reactTimer: 0,
      afterReactState: 'follow',
      declineCooldown: 0,
      targetBike: null,
      mountTimer: 0,
      approachTimer: 0
    });
  };

  // 1. 12 Residency Colony Street Sidewalk Neighbors (aligned neatly on north & south footpaths right outside Safehouse!)
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = 3322 + i * 33;
    const z = -2520 + side * 7.05;
    const heading = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    pushWalker({
      x, z, heading,
      speed: 1.18 + (i % 4) * 0.14,
      zone: 'colony',
      forcedGender: i < 7 ? 'male' : null,
      anchorX: 3510,
      anchorZ: -2520
    });
  }

  // 2. 20 District Market & Promenade Shoppers (Sabzi Mandi, Retail Shops & Beach Promenade)
  for (let i = 0; i < 20; i++) {
    const isMandi = i < 10;
    const isRetail = i >= 10 && i < 16;
    const baseX = isMandi ? -2150 : (isRetail ? 1280 : 4510);
    const baseZ = isMandi ? 180 : (isRetail ? 1340 : 1350);
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 10 + (i % 6) * 5.5;
    let x = baseX + Math.cos(ang) * rad;
    let z = baseZ + Math.sin(ang) * rad;
    if (getLandMask(x, z) < 28) {
      x = baseX + 12;
      z = baseZ + 12;
    }
    pushWalker({
      x, z,
      heading: (i * 1.15) % (Math.PI * 2),
      speed: 1.15 + (i % 5) * 0.14,
      zone: isMandi ? 'mandi' : (isRetail ? 'retail' : 'beach'),
      forcedGender: i % 3 === 0 ? 'male' : null,
      anchorX: baseX,
      anchorZ: baseZ
    });
  }

  // 3. 104 Footpath & Roadside Patrol NPCs across ALL island roads (both left & right footpaths!)
  const FOOTPATH_COUNT = 104;
  if (trafficRoutes.length > 0) {
    for (let i = 0; i < FOOTPATH_COUNT; i++) {
      const rIdx = i % trafficRoutes.length;
      const route = trafficRoutes[rIdx];
      const pts = route.points;
      const slotsPerRoute = Math.max(2, Math.ceil(FOOTPATH_COUNT / trafficRoutes.length));
      const slot = Math.floor(i / trafficRoutes.length);
      const wpIdx = Math.min(pts.length - 1, Math.floor((slot / slotsPerRoute) * Math.max(1, pts.length - 1)));
      const routeDir = i % 2 === 0 ? 1 : -1;
      const sideSign = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
      const fp = getFootpathPoint(route, wpIdx, routeDir, sideSign);
      let x = fp.x;
      let z = fp.z;
      if (getLandMask(x, z) < 20) {
        const alt = getFootpathPoint(route, wpIdx, routeDir, -sideSign);
        x = alt.x;
        z = alt.z;
      }
      pushWalker({
        x, z,
        heading: fp.yaw,
        speed: 1.16 + (i % 5) * 0.15,
        zone: 'footpath',
        forcedGender: i % 2 === 0 ? 'male' : null,
        routeIdx: rIdx,
        wpIdx,
        routeDir,
        sideSign
      });
    }
  } else {
    // Fallback if no road routes provided
    for (let i = 0; i < FOOTPATH_COUNT; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 20 + (i % 18) * 12;
      const x = 540 + Math.cos(ang) * rad;
      const z = 690 + Math.sin(ang) * rad;
      pushWalker({
        x, z,
        heading: ang,
        speed: 1.2 + (i % 5) * 0.15,
        zone: 'roam',
        forcedGender: i % 2 === 0 ? 'male' : null
      });
    }
  }

  return walkers;
}

/**
 * Helper to cleanly dismount a pillion friend off a bike onto the ground beside it!
 */
export function dismountPillionFriend(w, scene, keepFollowing = true) {
  if (!w) return;
  const bike = w.targetBike;
  const landPos = new THREE.Vector3();
  if (bike) {
    if (bike.pillionPassenger === w) bike.pillionPassenger = null;
    const leftSide = new THREE.Vector3(1.05, 0, -0.62)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), bike.group.rotation.y);
    landPos.set(
      bike.group.position.x + leftSide.x,
      getGroundHeight(bike.group.position.x + leftSide.x, bike.group.position.z + leftSide.z),
      bike.group.position.z + leftSide.z
    );
    w.heading = bike.group.rotation.y;
  } else {
    w.npc.group.getWorldPosition(landPos);
    landPos.y = getGroundHeight(landPos.x, landPos.z);
  }
  scene.add(w.npc.group);
  w.npc.group.position.copy(landPos);
  w.npc.group.rotation.set(0, w.heading, 0);
  w.targetBike = null;
  w.mountTimer = 0;
  w.approachTimer = 0;
  w.friendState = keepFollowing && w.isFriend ? 'follow' : 'roam';
}

export function updatePedestrians(walkers, playerPos, dt, scene = null, trafficRoutes = []) {
  const RECYCLE_SQ = 215 * 215;

  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    if (w.declineCooldown > 0) w.declineCooldown = Math.max(0, w.declineCooldown - dt);

    // --- 1. RIDING ON BIKE BACK SEAT (PILLION) ---
    if (w.friendState === 'riding_pillion') {
      const bike = w.targetBike;
      if (!bike) {
        w.friendState = 'roam';
        continue;
      }
      w.npc.group.visible = true;
      w.npc.group.position.copy(bike.pillionSeatPos);
      w.npc.group.rotation.set(0, 0, 0);
      w.npc.animate(dt, 'pillion', 0, {
        brakeDive: bike.suspPitch || 0,
        steerAngle: bike.steerAngle || 0
      });
      continue;
    }

    // --- 2. 4-PHASE ANIMATED BACK-SEAT BIKE MOUNTING ---
    if (w.friendState === 'mount_bike') {
      const bike = w.targetBike;
      if (!bike) {
        w.friendState = 'roam';
        continue;
      }
      w.npc.group.visible = true;
      w.mountTimer += dt;
      const p = Math.min(1, w.mountTimer / PILLION_MOUNT_DURATION);
      const seat = bike.pillionSeatPos;

      // Exact local position & facing trajectory inside bike.bodyGroup:
      //  0.00..0.24: Stand beside left side of back seat (+0.70 X), resting LEFT hand on seat
      //  0.24..0.58: Swing RIGHT leg UP & OVER seat to right footrest while sliding onto seat
      //  0.58..0.80: Adjust onto exact middle of seat (X -> 0.0) with BOTH hands on seat
      //  0.80..1.00: Lift LEFT leg onto left footrest seated squarely on middle of back seat!
      let lx = 0.70;
      let ly = 0;
      let lz = seat.z - 0.04;
      let lRotY = -0.45;

      if (p < 0.24) {
        lx = 0.70;
        ly = 0;
        lz = seat.z - 0.04;
        lRotY = -0.45;
      } else if (p < 0.58) {
        const t = (p - 0.24) / 0.34;
        const ease = t * t * (3 - 2 * t);
        lx = THREE.MathUtils.lerp(0.70, 0.14, ease);
        ly = THREE.MathUtils.lerp(0, seat.y, ease);
        lz = THREE.MathUtils.lerp(seat.z - 0.04, seat.z - 0.02, ease);
        lRotY = THREE.MathUtils.lerp(-0.45, 0, ease);
      } else if (p < 0.80) {
        const t = (p - 0.58) / 0.22;
        const ease = t * t * (3 - 2 * t);
        lx = THREE.MathUtils.lerp(0.14, 0, ease);
        ly = seat.y;
        lz = THREE.MathUtils.lerp(seat.z - 0.02, seat.z, ease);
        lRotY = 0;
      } else {
        lx = 0;
        ly = seat.y;
        lz = seat.z;
        lRotY = 0;
      }

      w.npc.group.position.set(lx, ly, lz);
      w.npc.group.rotation.set(0, lRotY, 0);
      w.npc.animate(dt, 'pillion_mount', 0, { progress: p });

      if (p >= 1) {
        w.friendState = 'riding_pillion';
        bike.pillionPassenger = w;
        w.npc.group.position.copy(seat);
        w.npc.group.rotation.set(0, 0, 0);
      }
      continue;
    }

    // --- 3. FRIEND REACTION ANIMATION (Accept Wave/Nod OR Polite Decline Head-Shake!) ---
    if (w.friendState === 'react_accept' || w.friendState === 'react_decline') {
      const pos = w.npc.group.position;
      const faceYaw = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
      let dYaw = faceYaw - w.heading;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      w.heading += dYaw * Math.min(1, dt * 10);
      w.npc.group.rotation.y = w.heading;
      w.npc.group.position.y = getGroundHeight(pos.x, pos.z);
      w.npc.animate(dt, w.friendState, 0);

      w.reactTimer -= dt;
      if (w.reactTimer <= 0) {
        w.friendState = w.friendState === 'react_accept' ? (w.afterReactState || 'follow') : 'roam';
        w.approachTimer = 0;
      }
      continue;
    }

    // --- 4. APPROACHING BIKE BACK SEAT AFTER ACCEPTING RIDE REQUEST ---
    if (w.friendState === 'approach_bike') {
      const bike = w.targetBike;
      if (!bike || bike.pillionPassenger) {
        w.targetBike = null;
        w.friendState = w.isFriend ? 'follow' : 'roam';
        continue;
      }
      w.approachTimer += dt;
      const pos = w.npc.group.position;
      // Target point right beside the LEFT side (+X) of the bike's back seat!
      const localApproach = new THREE.Vector3(0.72, 0, bike.pillionSeatPos.z - 0.04)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), bike.group.rotation.y);
      const tx = bike.group.position.x + localApproach.x;
      const tz = bike.group.position.z + localApproach.z;
      const toX = tx - pos.x;
      const toZ = tz - pos.z;
      const dist = Math.hypot(toX, toZ);

      // If bike sped away > 26m before friend reached it, pause and follow instead
      if (dist > 26 && w.approachTimer > 2.0) {
        w.targetBike = null;
        w.friendState = 'follow';
        continue;
      }

      if (dist < 0.72 || w.approachTimer > 6.0) {
        // Reached the back seat -> start 4-phase animated pillion boarding!
        bike.bodyGroup.add(w.npc.group);
        w.npc.group.position.set(0.70, 0, bike.pillionSeatPos.z - 0.04);
        w.npc.group.rotation.set(0, -0.45, 0);
        w.mountTimer = 0;
        w.friendState = 'mount_bike';
        continue;
      }

      const walkSpeed = 3.1;
      const desiredYaw = Math.atan2(toX, toZ);
      let dYaw = desiredYaw - w.heading;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      w.heading += dYaw * Math.min(1, dt * 10);

      pos.x += (toX / dist) * Math.min(dist, walkSpeed * dt);
      pos.z += (toZ / dist) * Math.min(dist, walkSpeed * dt);
      pos.y = getGroundHeight(pos.x, pos.z);
      w.npc.group.rotation.y = w.heading;
      w.npc.group.visible = true;
      w.npc.animate(dt, 'walker', walkSpeed * 0.68);
      continue;
    }

    // --- 5. FRIEND FOLLOWING PLAYER ON FOOT ---
    if (w.friendState === 'follow') {
      const pos = w.npc.group.position;
      const toX = playerPos.x - pos.x;
      const toZ = playerPos.z - pos.z;
      const dist = Math.hypot(toX, toZ);

      // If player walked far away (e.g. teleported), keep friend nearby or release gently
      if (dist > 65) {
        w.friendState = 'roam';
        w.isFriend = false;
        continue;
      }

      const desiredYaw = Math.atan2(toX, toZ);
      let dYaw = desiredYaw - w.heading;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      w.heading += dYaw * Math.min(1, dt * 8);
      w.npc.group.rotation.y = w.heading;
      w.npc.group.visible = true;

      if (dist > 2.75) {
        const followSpd = dist > 7 ? 4.4 : 2.6;
        const nx = pos.x + (toX / dist) * followSpd * dt;
        const nz = pos.z + (toZ / dist) * followSpd * dt;
        if (getGroundHeight(nx, nz) >= 0.25) {
          pos.x = nx;
          pos.z = nz;
        }
        pos.y = getGroundHeight(pos.x, pos.z);
        w.npc.animate(dt, 'walker', followSpd * 0.65);
      } else {
        pos.y = getGroundHeight(pos.x, pos.z);
        w.npc.animate(dt, 'idle', 0);
      }
      continue;
    }

    // --- 6. FOOTPATH / ROADSIDE PATROL & DISTRICT WALKING PEDESTRIANS ---
    const pos = w.npc.group.position;
    const dx = pos.x - playerPos.x;
    const dz = pos.z - playerPos.z;
    const distSq = dx * dx + dz * dz;

    if (w.zone === 'footpath' && trafficRoutes && trafficRoutes.length > 0) {
      // Dynamically recycle distant footpath NPCs onto ANY road footpath 38m-165m around the player!
      if (distSq > RECYCLE_SQ) {
        let placed = false;
        for (let attempt = 0; attempt < 44 && !placed; attempt++) {
          const rIdx = Math.floor(Math.random() * trafficRoutes.length);
          const route = trafficRoutes[rIdx];
          const pts = route.points;
          const step = Math.max(1, Math.floor(pts.length / 26));
          const start = Math.floor(Math.random() * pts.length);
          for (let k = 0; k < pts.length; k += step) {
            const idx = (start + k) % pts.length;
            const pt = pts[idx];
            const dSq = (pt.x - playerPos.x) ** 2 + (pt.z - playerPos.z) ** 2;
            if (dSq > 38 * 38 && dSq < 168 * 168) {
              const dir = Math.random() < 0.5 ? 1 : -1;
              const side = Math.random() < 0.5 ? 1 : -1;
              const fp = getFootpathPoint(route, idx, dir, side);
              if (getLandMask(fp.x, fp.z) > 16) {
                w.routeIdx = rIdx;
                w.wpIdx = idx;
                w.routeDir = dir;
                w.sideSign = side;
                w.heading = fp.yaw;
                pos.set(fp.x, Math.max(0.45, getGroundHeight(fp.x, fp.z)), fp.z);
                w.npc.group.rotation.y = w.heading;
                placed = true;
                break;
              }
            }
          }
        }
        continue;
      }

      if (distSq > 205 * 205) continue;

      const route = trafficRoutes[w.routeIdx] || trafficRoutes[0];
      const pts = route.points;
      const len = pts.length;
      let nextIdx = w.wpIdx + w.routeDir;
      if (route.closed) {
        nextIdx = (nextIdx + len) % len;
      } else if (nextIdx < 0 || nextIdx >= len) {
        w.routeDir *= -1;
        nextIdx = Math.max(0, Math.min(len - 1, w.wpIdx + w.routeDir));
      }

      const targetFp = getFootpathPoint(route, nextIdx, w.routeDir, w.sideSign);
      const toX = targetFp.x - pos.x;
      const toZ = targetFp.z - pos.z;
      const distToWp = Math.hypot(toX, toZ);
      if (distToWp < 3.4) {
        w.wpIdx = nextIdx;
      }

      if (distToWp > 0.25) {
        const desiredYaw = Math.atan2(toX, toZ);
        let dYaw = desiredYaw - w.heading;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        w.heading += dYaw * Math.min(1, dt * 6.5);
      }

      const nx = pos.x + Math.sin(w.heading) * w.speed * dt;
      const nz = pos.z + Math.cos(w.heading) * w.speed * dt;
      if (getLandMask(nx, nz) > 12) {
        pos.x = nx;
        pos.z = nz;
        pos.y = Math.max(0.45, getGroundHeight(nx, nz));
      } else {
        w.routeDir *= -1;
      }

      w.npc.group.rotation.y = w.heading;
      if (w.npc.group.visible && distSq < 85 * 85) {
        if (distSq < 38 * 38) {
          w.npc.animate(dt, 'walker', w.speed);
        } else {
          // Staggered 20 Hz distant NPC animation with accumulated dt (identical speed, 67% less CPU!)
          w._animAcc = (w._animAcc || 0) + dt;
          if (w._animAcc >= 0.05) {
            w.npc.animate(w._animAcc, 'walker', w.speed);
            w._animAcc = 0;
          }
        }
      }
      continue;
    }

    // Residency Colony Street straight sidewalk patrol (stays cleanly on north/south footpaths!)
    if (w.zone === 'colony') {
      if (distSq > 220 * 220) continue;
      const stepX = Math.sin(w.heading) * w.speed * dt;
      const nx = pos.x + stepX;
      if (nx < 3315 || nx > 3705) {
        w.heading = nx < 3315 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        pos.x = nx;
        pos.y = Math.max(0.45, getGroundHeight(pos.x, pos.z));
      }
      w.npc.group.rotation.y = w.heading;
      if (w.npc.group.visible && distSq < 85 * 85) {
        if (distSq < 38 * 38) {
          w.npc.animate(dt, 'walker', w.speed);
        } else {
          w._animAcc = (w._animAcc || 0) + dt;
          if (w._animAcc >= 0.05) {
            w.npc.animate(w._animAcc, 'walker', w.speed);
            w._animAcc = 0;
          }
        }
      }
      continue;
    }

    // Standard local district shopper / plaza stroll (Sabzi Mandi, Retail, Beach, fallback roam)
    if (w.zone === 'roam' && distSq > RECYCLE_SQ) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 55 + Math.random() * 125;
        const nx = playerPos.x + Math.cos(ang) * r;
        const nz = playerPos.z + Math.sin(ang) * r;
        if (getLandMask(nx, nz) > 36) {
          pos.set(nx, getGroundHeight(nx, nz), nz);
          w.heading = Math.random() * Math.PI * 2;
          break;
        }
      }
      continue;
    }

    if (distSq > 205 * 205) continue;

    w.turnTimer -= dt;
    if (w.turnTimer <= 0) {
      w.turnTimer = 4 + Math.random() * 6;
      // Gently steer district shoppers back toward their market/plaza anchor if they drift > 55m away
      if (w.anchorX !== undefined && Math.hypot(pos.x - w.anchorX, pos.z - w.anchorZ) > 55) {
        w.heading = Math.atan2(w.anchorX - pos.x, w.anchorZ - pos.z);
      } else {
        w.heading += (Math.random() - 0.5) * 1.4;
      }
    }

    const stepX = Math.sin(w.heading) * w.speed * dt;
    const stepZ = Math.cos(w.heading) * w.speed * dt;
    const nx = pos.x + stepX;
    const nz = pos.z + stepZ;

    if (getLandMask(nx, nz) < 22) {
      w.heading += Math.PI * 0.75;
    } else {
      pos.x = nx;
      pos.z = nz;
      pos.y = getGroundHeight(nx, nz);
    }

    w.npc.group.rotation.y = w.heading;

    if (w.npc.group.visible && distSq < 85 * 85) {
      if (distSq < 38 * 38) {
        w.npc.animate(dt, 'walker', w.speed);
      } else {
        w._animAcc = (w._animAcc || 0) + dt;
        if (w._animAcc >= 0.05) {
          w.npc.animate(w._animAcc, 'walker', w.speed);
          w._animAcc = 0;
        }
      }
    }
  }
}
