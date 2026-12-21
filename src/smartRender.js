import * as THREE from 'three';

/**
 * BHAARAT STREETS — UNIFIED SMARTRENDER ENGINE
 *
 * Replaces full-world monolithic rendering across the 12.4 km × 12.4 km island with
 * dynamic camera-frustum visibility culling, forward-direction prioritized chunk streaming,
 * asynchronous idle preloading, hysteresis unload protection, and leak-free GPU disposal.
 *
 * Strictly manages RENDER visibility only — 100% of gameplay simulation (physics, collisions,
 * traffic AI, pedestrian patrols, safehouse/petrol interactions, day/night lighting) stays live.
 */
export function createSmartRender({
  terrainSystem,
  roadSystem,
  contentChunks,
  chunkSize,
  minChunkX,
  maxChunkX,
  minChunkZ,
  maxChunkZ,
  minChunkIdx,
  maxChunkIdx,
  generateContentChunk,
  disposeContentChunk,
  landmarks,
  petrolStations,
  safehouse,
  colony,
  state
}) {
  const frustum = new THREE.Frustum();
  const projScreenMatrix = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const camForward = new THREE.Vector3(0, 0, -1);
  const lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastCamQuat = new THREE.Quaternion(0, 0, 0, 0);
  const lastPlayerPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const tempSphere = new THREE.Sphere(new THREE.Vector3(), 6);

  let lastViewRange = -1;
  let lastAerialMode = false;
  let dirtyStatic = true;
  let lastPlanPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  let lastPlanTime = -10;
  let adaptiveDetailRadius = 165;
  let adaptiveShadowRadius = 84;
  let adaptiveFarScale = 1.0;

  const cMinX = minChunkX !== undefined ? minChunkX : minChunkIdx;
  const cMaxX = maxChunkX !== undefined ? maxChunkX : maxChunkIdx;
  const cMinZ = minChunkZ !== undefined ? minChunkZ : minChunkIdx;
  const cMaxZ = maxChunkZ !== undefined ? maxChunkZ : maxChunkIdx;

  // Hysteresis cooldown (seconds) prevents thrashing when walking back & forth over a chunk edge!
  const UNLOAD_GRACE_SEC = 4.5;

  // Forward-prioritized asynchronous preload queue
  let pendingContentQueue = [];
  let pendingTerrainQueue = [];
  let idleHandle = null;
  let isAerialMode = false;

  const scheduleIdle = typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'
    ? (fn) => window.requestIdleCallback(fn, { timeout: 60 })
    : (fn) => setTimeout(() => fn({ timeRemaining: () => 4 }), 16);

  function pumpAsyncPreload(deadline) {
    idleHandle = null;
    const budgetMs = deadline && typeof deadline.timeRemaining === 'function'
      ? Math.min(4.0, deadline.timeRemaining())
      : 2.5;
    const tStart = performance.now();

    // Prioritize missing terrain tiles first so ground is NEVER missing!
    while (pendingTerrainQueue.length > 0 && performance.now() - tStart < budgetMs) {
      const item = pendingTerrainQueue.shift();
      if (!terrainSystem.hasTile(item.tx, item.tz)) {
        const tile = terrainSystem.ensureTile(item.tx, item.tz);
        if (tile) tile.group.visible = false; // Will be revealed cleanly on next frustum pass
        dirtyStatic = true;
      }
    }

    // Then preload forward-facing district content chunks asynchronously!
    while (pendingContentQueue.length > 0 && performance.now() - tStart < budgetMs) {
      const item = pendingContentQueue.shift();
      if (!contentChunks.has(item.key)) {
        const ch = generateContentChunk(item.ix, item.iz);
        if (ch) {
          ch.lastUsedTime = performance.now() * 0.001;
          ch.group.visible = false;
        }
        dirtyStatic = true;
      }
    }

    if (pendingTerrainQueue.length > 0 || pendingContentQueue.length > 0) {
      idleHandle = scheduleIdle(pumpAsyncPreload);
    }
  }

  function kickAsyncPreload() {
    if (idleHandle === null && (pendingTerrainQueue.length > 0 || pendingContentQueue.length > 0)) {
      idleHandle = scheduleIdle(pumpAsyncPreload);
    }
  }

  /**
   * Builds a forward-prioritized loading list for missing terrain tiles & building chunks
   * around the player, giving highest priority to chunks directly ahead of the camera!
   */
  function planChunkStreaming(playerPos, nowSec) {
    const pTx = Math.floor(playerPos.x / terrainSystem.tileSize);
    const pTz = Math.floor(playerPos.z / terrainSystem.tileSize);
    const pIx = Math.floor(playerPos.x / chunkSize);
    const pIz = Math.floor(playerPos.z / chunkSize);

    // 1. TERRAIN & WATER TILES (480m × 480m)
    // Extend terrain radius slightly when in high Aerial Panorama camera so whole island stays rich!
    const baseTerrainRad = Math.max(2, Math.ceil((state.viewRange + 420) / terrainSystem.tileSize));
    const tRad = isAerialMode ? 7 : Math.min(4, baseTerrainRad);
    const tUnloadRad = tRad + 2;

    const missingTerrain = [];
    for (let dx = -tRad; dx <= tRad; dx++) {
      for (let dz = -tRad; dz <= tRad; dz++) {
        const tx = pTx + dx;
        const tz = pTz + dz;
        const tMinX = terrainSystem.minTileX !== undefined ? terrainSystem.minTileX : terrainSystem.minTile;
        const tMaxX = terrainSystem.maxTileX !== undefined ? terrainSystem.maxTileX : terrainSystem.maxTile;
        const tMinZ = terrainSystem.minTileZ !== undefined ? terrainSystem.minTileZ : terrainSystem.minTile;
        const tMaxZ = terrainSystem.maxTileZ !== undefined ? terrainSystem.maxTileZ : terrainSystem.maxTile;
        if (tx < tMinX || tx > tMaxX || tz < tMinZ || tz > tMaxZ) {
          continue;
        }
        const key = `${tx},${tz}`;
        const existing = terrainSystem.tiles.get(key);
        if (existing) {
          existing.lastUsedTime = nowSec;
        } else {
          const cx = (tx + 0.5) * terrainSystem.tileSize;
          const cz = (tz + 0.5) * terrainSystem.tileSize;
          const vx = cx - camPos.x;
          const vz = cz - camPos.z;
          const dist = Math.hypot(vx, vz) || 1;
          const fwdDot = (vx * camForward.x + vz * camForward.z) / dist;
          // Immediate tiles underfoot always highest priority, then tiles directly in front of camera!
          const score = dist - fwdDot * 460;
          missingTerrain.push({ tx, tz, key, score, dist });
        }
      }
    }
    missingTerrain.sort((a, b) => a.score - b.score);

    // Build up to 2 highest-priority immediate terrain tiles synchronously (prevents ANY ground gap!)
    let tBuilt = 0;
    const tStart = performance.now();
    while (missingTerrain.length > 0 && tBuilt < 2 && (tBuilt === 0 || performance.now() - tStart < 2.2)) {
      const next = missingTerrain.shift();
      terrainSystem.ensureTile(next.tx, next.tz);
      tBuilt++;
      dirtyStatic = true;
    }
    pendingTerrainQueue = missingTerrain;

    // Unload genuinely distant terrain tiles with hysteresis cooldown (disposes GPU BufferGeometry!)
    for (const tile of terrainSystem.tiles.values()) {
      const outOfRange = Math.abs(tile.tx - pTx) > tUnloadRad || Math.abs(tile.tz - pTz) > tUnloadRad;
      if (outOfRange && nowSec - (tile.lastUsedTime || 0) > UNLOAD_GRACE_SEC) {
        terrainSystem.disposeTile(tile.key);
        dirtyStatic = true;
      }
    }

    // 2. DISTRICT CONTENT CHUNKS (240m × 240m buildings, houses, shops, props, vegetation)
    const cRad = state.loadRadiusChunks;
    const cUnloadRad = Math.max(state.unloadRadiusChunks, cRad + 2);
    // Forward look-ahead point shifts search center slightly along camera look vector so ahead chunks preload early!
    const aheadX = playerPos.x + camForward.x * (chunkSize * 0.65);
    const aheadZ = playerPos.z + camForward.z * (chunkSize * 0.65);
    const aIx = Math.floor(aheadX / chunkSize);
    const aIz = Math.floor(aheadZ / chunkSize);

    const missingContent = [];
    const seenKeys = new Set();
    const considerCell = (ix, iz) => {
      if (ix < cMinX || ix > cMaxX || iz < cMinZ || iz > cMaxZ) return;
      const key = `${ix},${iz}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      const existing = contentChunks.get(key);
      if (existing) {
        existing.lastUsedTime = nowSec;
        return;
      }
      const cx = (ix + 0.5) * chunkSize;
      const cz = (iz + 0.5) * chunkSize;
      const vx = cx - camPos.x;
      const vz = cz - camPos.z;
      const dist = Math.hypot(vx, vz) || 1;
      const fwdDot = (vx * camForward.x + vz * camForward.z) / dist;
      const score = dist - fwdDot * 280;
      missingContent.push({ ix, iz, key, score, dist });
    };

    for (let dx = -cRad; dx <= cRad; dx++) {
      for (let dz = -cRad; dz <= cRad; dz++) {
        considerCell(pIx + dx, pIz + dz);
      }
    }
    // Extra forward preloading cone directly in front of camera!
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        considerCell(aIx + dx, aIz + dz);
      }
    }

    missingContent.sort((a, b) => a.score - b.score);

    // Build at most 1 urgent immediate chunk synchronously within a tight 1.8ms budget to prevent frame hitches!
    let cBuilt = 0;
    const cStart = performance.now();
    while (missingContent.length > 0 && cBuilt < 1 && (cBuilt === 0 || performance.now() - cStart < 1.8)) {
      const next = missingContent.shift();
      const ch = generateContentChunk(next.ix, next.iz);
      if (ch) ch.lastUsedTime = nowSec;
      cBuilt++;
      dirtyStatic = true;
    }
    pendingContentQueue = missingContent;
    kickAsyncPreload();

    // Unload distant content chunks with hysteresis grace timer (zero repeated load/unload thrashing!)
    for (const chunk of contentChunks.values()) {
      const farFromPlayer = Math.abs(chunk.ix - pIx) > cUnloadRad || Math.abs(chunk.iz - pIz) > cUnloadRad;
      const farFromAhead = Math.abs(chunk.ix - aIx) > cUnloadRad || Math.abs(chunk.iz - aIz) > cUnloadRad;
      if (farFromPlayer && farFromAhead && nowSec - (chunk.lastUsedTime || 0) > UNLOAD_GRACE_SEC) {
        disposeContentChunk(chunk);
        dirtyStatic = true;
      }
    }
  }

  /**
   * Synchronously prewarms terrain tiles & district chunks around a spawn or teleport point
   * so frame 1 after spawning/teleporting is seamless with zero popping or black gaps.
   */
  function prewarmAt(wx, wz) {
    terrainSystem.prewarmAround(wx, wz, 2);
    const pIx = Math.floor(wx / chunkSize);
    const pIz = Math.floor(wz / chunkSize);
    const nowSec = performance.now() * 0.001;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const ix = pIx + dx;
        const iz = pIz + dz;
        if (ix >= cMinX && ix <= cMaxX && iz >= cMinZ && iz <= cMaxZ) {
          const key = `${ix},${iz}`;
          let ch = contentChunks.get(key);
          if (!ch) ch = generateContentChunk(ix, iz);
          if (ch) ch.lastUsedTime = nowSec;
        }
      }
    }
    dirtyStatic = true;
  }

  /**
   * Per-frame SmartRender Update:
   *  1. Detects camera movement/rotation & builds exact THREE.Frustum
   *  2. Streams terrain tiles & building chunks in forward-camera priority order
   *  3. Toggles visibility ONLY for chunks, roads, landmarks, vehicles & NPCs inside camera frustum
   *     (skipping redundant static passes when camera & player haven't moved!)
   */
  function update(playerPos, camera, vehicles = [], walkers = [], dt = 0.016, streamAnchor = null, opts = null) {
    const nowSec = performance.now() * 0.001;
    const focusPos = streamAnchor || playerPos;
    const macroOnly = !!(opts && opts.macroOnly);
    const atlasStreamRadius = opts && opts.streamRadius ? opts.streamRadius : null;

    terrainSystem.updateOcean(dt, focusPos);
    if (landmarks.lighthouse && landmarks.lighthouse.beamGroup) {
      landmarks.lighthouse.beamGroup.rotation.y += dt * 0.65;
    }

    camera.updateMatrixWorld();
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camForward);
    isAerialMode = camPos.y > 450;

    // Detect whether camera or streaming focus moved/rotated enough to require a static frustum visibility pass
    const camMovedSq = camPos.distanceToSquared(lastCamPos);
    const camRotDot = Math.abs(camera.quaternion.dot(lastCamQuat));
    const focusMovedSq = focusPos.distanceToSquared(lastPlayerPos);
    const viewChanged =
      dirtyStatic ||
      camMovedSq > 0.01 ||
      camRotDot < 0.999998 ||
      focusMovedSq > 0.04 ||
      state.viewRange !== lastViewRange ||
      isAerialMode !== lastAerialMode;

    // Always build frustum (fast 4×4 multiply) for dynamic entity culling
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    // 1. Throttled Chunk Streaming & Hysteresis Unloading (re-plan ONLY when focus moves >20m or every 0.28s!)
    if (!macroOnly && (dirtyStatic || focusPos.distanceToSquared(lastPlanPos) > 400 || nowSec - lastPlanTime > 0.28)) {
      lastPlanPos.copy(focusPos);
      lastPlanTime = nowSec;
      planChunkStreaming(focusPos, nowSec);
    }

    const viewRange = (atlasStreamRadius || state.viewRange) * (atlasStreamRadius ? 1.0 : adaptiveFarScale);
    const terrainRangeSq = (isAerialMode ? Math.max(2600, viewRange + 950) : viewRange + 540) ** 2;
    const roadRangeSq = (isAerialMode ? Math.max(2200, viewRange + 700) : viewRange + 420) ** 2;
    const chunkRangeSq = (isAerialMode ? Math.max(1200, viewRange + 260) : viewRange + 180) ** 2;
    const entityRangeSq = Math.min(viewRange, 280) ** 2;
    const detailDistSq = (adaptiveDetailRadius + 115) ** 2; // +115m accounts for chunk half-diagonal
    const shadowDistSq = (adaptiveShadowRadius + 135) ** 2; // Strictly overlaps sunLight shadow camera frustum!

    // 2. STATIC WORLD FRUSTUM PASS (Terrain Tiles + Road Chunks + District Building Chunks + Landmarks)
    //    Recalculated immediately whenever camera moves/rotates or chunks change; skipped when completely still!
    if (viewChanged) {
      lastCamPos.copy(camPos);
      lastCamQuat.copy(camera.quaternion);
      lastPlayerPos.copy(focusPos);
      lastViewRange = state.viewRange;
      lastAerialMode = isAerialMode;
      dirtyStatic = false;

      // 2A. Terrain & Coastal Water Tiles (480m × 480m)
      let visTerrain = 0;
      const pTx = Math.floor(focusPos.x / terrainSystem.tileSize);
      const pTz = Math.floor(focusPos.z / terrainSystem.tileSize);
      for (const tile of terrainSystem.tiles.values()) {
        if (macroOnly) {
          tile.group.visible = false;
          continue;
        }
        const dx = tile.cx - focusPos.x;
        const dz = tile.cz - focusPos.z;
        const dSq = dx * dx + dz * dz;
        const underfoot = Math.abs(tile.tx - pTx) <= 1 && Math.abs(tile.tz - pTz) <= 1;
        const vis = (dSq <= terrainRangeSq && frustum.intersectsBox(tile.box)) || (underfoot && frustum.intersectsBox(tile.box));
        // Always keep the exact tile directly beneath the focus visible (for shadows/ground contact!)
        const finalVis = vis || (tile.tx === pTx && tile.tz === pTz);
        tile.group.visible = finalVis;
        if (finalVis) visTerrain++;
      }

      // 2B. Spatial Road Network Chunks (480m × 480m — highways, city streets, lamps, medians, curbs, bridges!)
      let visRoads = 0;
      const pRx = Math.floor(focusPos.x / roadSystem.roadChunkSize);
      const pRz = Math.floor(focusPos.z / roadSystem.roadChunkSize);
      for (const rch of roadSystem.roadChunks.values()) {
        if (macroOnly) {
          rch.group.visible = false;
          continue;
        }
        const dx = rch.centerX - focusPos.x;
        const dz = rch.centerZ - focusPos.z;
        const dSq = dx * dx + dz * dz;
        const isCurrent = rch.cx === pRx && rch.cz === pRz;
        const vis = isCurrent || (dSq <= roadRangeSq && frustum.intersectsBox(rch.box));
        rch.group.visible = vis;
        if (vis) visRoads++;
      }

      // 2C. District Content Chunks — 3-TIER LOD (NEAR / MEDIUM / INVISIBLE) + SELECTIVE SHADOW CULLING!
      let visChunks = 0;
      let nearChunks = 0;
      let mediumChunks = 0;
      let shadowChunks = 0;
      for (const chunk of contentChunks.values()) {
        if (macroOnly) {
          chunk.group.visible = false;
          continue;
        }
        const dx = chunk.cx - focusPos.x;
        const dz = chunk.cz - focusPos.z;
        const dSq = dx * dx + dz * dz;
        const isImmediate = dSq < 155 * 155;
        const vis = isImmediate || (dSq <= chunkRangeSq && frustum.intersectsSphere(chunk.sphere));
        chunk.group.visible = vis;
        if (!vis) {
          chunk.lodTier = 'invisible';
          continue;
        }
        visChunks++;

        // Toggle NEAR fine streetscape detail vs MEDIUM core buildings cleanly!
        const isNear = isImmediate || (!isAerialMode && dSq <= detailDistSq);
        if (chunk.detailGroup) {
          chunk.detailGroup.visible = isNear;
        }
        chunk.lodTier = isNear ? 'near' : 'medium';
        if (isNear) nearChunks++;
        else mediumChunks++;

        // SELECTIVE SHADOW CASTING: ONLY enable shadows on chunks intersecting the player's shadow frustum!
        const wantShadow = !isAerialMode && dSq <= shadowDistSq;
        if (chunk.shadowMeshes && chunk.shadowsActive !== wantShadow) {
          chunk.shadowsActive = wantShadow;
          for (let s = 0; s < chunk.shadowMeshes.length; s++) {
            chunk.shadowMeshes[s].castShadow = wantShadow;
          }
        }
        if (wantShadow) shadowChunks++;
      }

      // 2D. Hero Landmarks (strict frustum + range visibility!)
      const lmRangeSq = (isAerialMode ? 7500 : viewRange + 1450) ** 2;
      landmarks.airport.group.visible = !macroOnly &&
        landmarks.airport.sphere.center.distanceToSquared(focusPos) < lmRangeSq &&
        frustum.intersectsSphere(landmarks.airport.sphere);
      landmarks.port.group.visible = !macroOnly &&
        landmarks.port.sphere.center.distanceToSquared(focusPos) < lmRangeSq &&
        frustum.intersectsSphere(landmarks.port.sphere);
      landmarks.lighthouse.group.visible = !macroOnly &&
        landmarks.lighthouse.sphere.center.distanceToSquared(focusPos) < (isAerialMode ? 7500 : viewRange + 1100) ** 2 &&
        frustum.intersectsSphere(landmarks.lighthouse.sphere);
      landmarks.coastalFort.group.visible = !macroOnly &&
        landmarks.coastalFort.sphere.center.distanceToSquared(focusPos) < (isAerialMode ? 7500 : viewRange + 1000) ** 2 &&
        frustum.intersectsSphere(landmarks.coastalFort.sphere);
      landmarks.sabziBazarGroup.visible = !macroOnly &&
        landmarks.sabziSphere.center.distanceToSquared(focusPos) < chunkRangeSq &&
        frustum.intersectsSphere(landmarks.sabziSphere);

      if (landmarks.extra) {
        for (let i = 0; i < landmarks.extra.length; i++) {
          const ex = landmarks.extra[i];
          ex.group.visible = !macroOnly &&
            ex.sphere.center.distanceToSquared(focusPos) < lmRangeSq &&
            frustum.intersectsSphere(ex.sphere);
        }
      }

      for (let i = 0; i < petrolStations.length; i++) {
        const st = petrolStations[i];
        const dSq = st.sphere.center.distanceToSquared(focusPos);
        st.group.visible = !macroOnly && (dSq < 60 * 60 || (dSq < chunkRangeSq && frustum.intersectsSphere(st.sphere)));
      }
      const shDistSq = safehouse.sphere.center.distanceToSquared(focusPos);
      safehouse.group.visible = !macroOnly && (shDistSq < 70 * 70 || (shDistSq < chunkRangeSq && frustum.intersectsSphere(safehouse.sphere)));

      const colDistSq = colony.sphere.center.distanceToSquared(focusPos);
      const colVis = !macroOnly && colDistSq < (viewRange + 260) ** 2 && (colDistSq < 120 * 120 || frustum.intersectsSphere(colony.sphere));
      colony.group.visible = colVis;
      if (colVis) {
        for (let i = 0; i < colony.houseSpheres.length; i++) {
          const hs = colony.houseSpheres[i];
          const hdSq = hs.sphere.center.distanceToSquared(focusPos);
          hs.group.visible = hdSq < 48 * 48 || (hdSq < chunkRangeSq && frustum.intersectsSphere(hs.sphere));
        }
      }

      state.visibleTerrainTiles = visTerrain;
      state.loadedTerrainTiles = terrainSystem.tiles.size;
      state.visibleRoadChunks = visRoads;
      state.totalRoadChunks = roadSystem.roadChunks.size;
      state.visibleChunks = visChunks;
      state.loadedChunks = contentChunks.size;
      state.nearChunks = nearChunks;
      state.mediumChunks = mediumChunks;
      state.shadowCastingChunks = shadowChunks;
    }

    // 3. DYNAMIC ENTITIES FRUSTUM PASS (Vehicles & NPCs — render visibility only; AI/physics keep simulating!)
    let visVeh = 0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.drivenByPlayer) {
        v.group.visible = true;
        visVeh++;
        continue;
      }
      const pos = v.group.position;
      const dSq = (pos.x - playerPos.x) ** 2 + (pos.z - playerPos.z) ** 2;
      let vis = false;
      if (dSq <= entityRangeSq) {
        tempSphere.center.set(pos.x, pos.y + 1.5, pos.z);
        tempSphere.radius = v.category === 'truck' ? 5.8 : 3.5;
        vis = dSq < 22 * 22 || frustum.intersectsSphere(tempSphere);
      }
      v.group.visible = vis;
      if (vis) visVeh++;
    }

    let visNpc = 0;
    const npcRangeSq = Math.min(entityRangeSq, 185 * 185);
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.friendState && w.friendState !== 'roam') {
        w.npc.group.visible = true;
        visNpc++;
        continue;
      }
      const pos = w.npc.group.position;
      const dSq = (pos.x - playerPos.x) ** 2 + (pos.z - playerPos.z) ** 2;
      let vis = false;
      if (dSq <= npcRangeSq) {
        tempSphere.center.set(pos.x, pos.y + 1.0, pos.z);
        tempSphere.radius = 1.6;
        vis = dSq < 14 * 14 || frustum.intersectsSphere(tempSphere);
      }
      w.npc.group.visible = vis;
      if (vis) visNpc++;
    }

    state.visibleVehicles = visVeh;
    state.visibleNpcs = visNpc;
  }

  return {
    update,
    prewarmAt,
    setAdaptiveParams({ detailRadius, shadowRadius, farRangeScale } = {}) {
      if (detailRadius !== undefined) adaptiveDetailRadius = detailRadius;
      if (shadowRadius !== undefined) adaptiveShadowRadius = shadowRadius;
      if (farRangeScale !== undefined) adaptiveFarScale = farRangeScale;
      dirtyStatic = true;
    },
    markDirty() { dirtyStatic = true; }
  };
}
