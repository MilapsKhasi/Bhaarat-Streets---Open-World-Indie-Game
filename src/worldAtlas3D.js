import * as THREE from 'three';
import { WORLD_BOUNDS, ISLANDS, DISTRICTS, SEA_LEVEL, getDistrictAt } from './cityData.js';
import { getLandMask, getTerrainHeight, getTerrainColor } from './islandTerrain.js';
import { isNearRoad } from './roadNetwork.js';

/**
 * BHAARAT STREETS — TRUE 3D WORLD ATLAS CAMERA & MULTI-LOD ARCHIPELAGO RENDERER
 *
 * Replaces static 2D map-image scaling with a genuine Three.js 3D Multi-LOD Archipelago:
 *  - LOD0 (Far / Aerial > 3.2 km): Real 3D elevation mesh of all 3 islands (945 km²),
 *    sculpted Northern Peaks (+208m), Nature Valley (+128m), Hills & Nature (+88m),
 *    caldera/park/valley lakes, turquoise coastal shallows, deep sapphire ocean,
 *    thousands of GPU-instanced 3D skyscrapers, urban blocks, forests, offshore ships,
 *    macro 3D expressways & all 5 inter-island bridges!
 *  - LOD1 (Medium 1.2–3.2 km): Streams real 480m × 480m high-resolution terrain tiles,
 *    detailed curved 3D road chunks & Hero Landmarks beneath the atlas focus point!
 *  - LOD2 (Close < 1.2 km): Streams full-detail 240m × 240m 3D city chunks (individual
 *    houses, shops, balconies, roofs, windows, trees, streetlights) with zero pixel enlargement!
 *
 * Projected 2D HUD overlay draws crisp clickable district badges, landmark pins,
 * live player location dot with exact directional facing arrow, and status bar over the 3D scene.
 */

export function createWorldAtlas3D({ scene, camera, worldRegistry }) {
  const MIN_X = WORLD_BOUNDS.minX;
  const MAX_X = WORLD_BOUNDS.maxX;
  const MIN_Z = WORLD_BOUNDS.minZ;
  const MAX_Z = WORLD_BOUNDS.maxZ;
  const SPAN_X = MAX_X - MIN_X; // 52,400 m
  const SPAN_Z = MAX_Z - MIN_Z; // 24,800 m
  const CENTER_X = (MIN_X + MAX_X) * 0.5;
  const CENTER_Z = (MIN_Z + MAX_Z) * 0.5;

  const overlayCanvas = document.getElementById('fullmap-canvas');
  const ctx = overlayCanvas ? overlayCanvas.getContext('2d') : null;

  // =========================================================================
  // 1. MACRO 3D ARCHIPELAGO GROUP (LOD0 — Built lazily on first World Atlas open
  //    or high aerial view so startup time stays blazing fast!)
  // =========================================================================
  const macroRoot = new THREE.Group();
  macroRoot.name = 'WorldAtlas_Macro3D_LOD0';
  macroRoot.visible = false;
  scene.add(macroRoot);

  let macroBuilt = false;
  let macroTerrainMesh = null;
  let macroWaterMesh = null;
  let macroDetailsGroup = null;
  let macroShipsMesh = null;
  let macroShipData = [];

  function hashSeed(x, z) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function buildMacroArchipelago3D() {
    if (macroBuilt) return;
    macroBuilt = true;

    // -----------------------------------------------------------------------
    // 1A. TRUE 3D ELEVATION MESH ACROSS ALL 52.4 KM × 24.8 KM (945 KM²!)
    //     300 × 144 grid = 43,200 quads -> crisp mountain ridges & coves in 1 draw call!
    // -----------------------------------------------------------------------
    const segX = 300;
    const segZ = 144;
    const row = segX + 1;
    const vertCount = (segX + 1) * (segZ + 1);
    const stepX = SPAN_X / segX;
    const stepZ = SPAN_Z / segZ;

    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const heights = new Float32Array(vertCount);
    const masks = new Float32Array(vertCount);

    for (let iz = 0; iz <= segZ; iz++) {
      const wz = MIN_Z + iz * stepZ;
      for (let ix = 0; ix <= segX; ix++) {
        const wx = MIN_X + ix * stepX;
        const idx = iz * row + ix;
        masks[idx] = getLandMask(wx, wz);
        heights[idx] = getTerrainHeight(wx, wz);
      }
    }

    for (let iz = 0; iz <= segZ; iz++) {
      const wz = MIN_Z + iz * stepZ;
      for (let ix = 0; ix <= segX; ix++) {
        const wx = MIN_X + ix * stepX;
        const idx = iz * row + ix;
        const h = heights[idx];
        const lm = masks[idx];

        const hL = heights[iz * row + Math.max(0, ix - 1)];
        const hR = heights[iz * row + Math.min(segX, ix + 1)];
        const hU = heights[Math.max(0, iz - 1) * row + ix];
        const hD = heights[Math.min(segZ, iz + 1) * row + ix];
        const dhdx = (hR - hL) / (stepX * 2);
        const dhdz = (hD - hU) / (stepZ * 2);
        const slope = Math.hypot(dhdx, dhdz);

        // Exaggerate mountain peaks subtly at macro scale (only above 28m) for heroic atlas silhouette while keeping plains exact!
        const visualH = h > 28 ? 28 + (h - 28) * 1.45 : h;
        const invN = 1 / Math.hypot(-dhdx * 1.35, 1, -dhdz * 1.35);

        positions[idx * 3] = wx;
        positions[idx * 3 + 1] = visualH;
        positions[idx * 3 + 2] = wz;
        normals[idx * 3] = -dhdx * 1.35 * invN;
        normals[idx * 3 + 1] = invN;
        normals[idx * 3 + 2] = -dhdz * 1.35 * invN;

        const col = getTerrainColor(wx, wz, h, lm, slope);
        // Subtle altitude sunlit warmth & lush saturation matching the World Atlas palette
        const boost = h > 0.2 ? 1.04 : 0.96;
        colors[idx * 3] = Math.min(1, col[0] * boost);
        colors[idx * 3 + 1] = Math.min(1, col[1] * boost);
        colors[idx * 3 + 2] = Math.min(1, col[2] * boost);
      }
    }

    const indices = new Uint32Array(segX * segZ * 6);
    let ptr = 0;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices[ptr++] = a;
        indices[ptr++] = c;
        indices[ptr++] = b;
        indices[ptr++] = b;
        indices[ptr++] = c;
        indices[ptr++] = d;
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.setIndex(new THREE.BufferAttribute(indices, 1));

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    macroTerrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    macroTerrainMesh.receiveShadow = false;
    macroRoot.add(macroTerrainMesh);

    // -----------------------------------------------------------------------
    // 1B. DEPTH-GRADED SAPPHIRE OCEAN & TURQUOISE COASTAL SHALLOWS MESH
    //     Extends 24 km beyond island bounds in every direction for seamless horizon!
    // -----------------------------------------------------------------------
    const wSegX = 220;
    const wSegZ = 110;
    const wRow = wSegX + 1;
    const wVerts = (wSegX + 1) * (wSegZ + 1);
    const padX = 16000;
    const padZ = 14000;
    const wMinX = MIN_X - padX;
    const wMaxX = MAX_X + padX;
    const wMinZ = MIN_Z - padZ;
    const wMaxZ = MAX_Z + padZ;
    const wStepX = (wMaxX - wMinX) / wSegX;
    const wStepZ = (wMaxZ - wMinZ) / wSegZ;

    const wPos = new Float32Array(wVerts * 3);
    const wNorm = new Float32Array(wVerts * 3);
    const wCol = new Float32Array(wVerts * 3);

    for (let iz = 0; iz <= wSegZ; iz++) {
      const wz = wMinZ + iz * wStepZ;
      for (let ix = 0; ix <= wSegX; ix++) {
        const wx = wMinX + ix * wStepX;
        const idx = iz * wRow + ix;
        const inBounds = wx >= MIN_X && wx <= MAX_X && wz >= MIN_Z && wz <= MAX_Z;
        const th = inBounds ? getTerrainHeight(wx, wz) : -24;

        // Deep oceanic sapphire -> coastal turquoise reef -> crisp shoreline foam ring!
        const shallowT = Math.max(0, Math.min(1, (th + 13.0) / 12.2));
        const reefT = Math.pow(shallowT, 1.55);
        let r = THREE.MathUtils.lerp(0.025, 0.14, reefT);
        let g = THREE.MathUtils.lerp(0.18, 0.72, reefT);
        let b = THREE.MathUtils.lerp(0.36, 0.84, reefT);

        // Luminous white-aqua surf foam along coastlines, lakes & offshore islets
        if (th > -1.8 && th < 0.9) {
          const foam = Math.max(0, 1 - Math.abs((th + 0.35) / 1.25));
          const f2 = foam * foam * 0.82;
          r = THREE.MathUtils.lerp(r, 0.92, f2);
          g = THREE.MathUtils.lerp(g, 0.98, f2);
          b = THREE.MathUtils.lerp(b, 1.0, f2);
        }

        wPos[idx * 3] = wx;
        wPos[idx * 3 + 1] = SEA_LEVEL + 0.15;
        wPos[idx * 3 + 2] = wz;
        wNorm[idx * 3] = 0;
        wNorm[idx * 3 + 1] = 1;
        wNorm[idx * 3 + 2] = 0;
        wCol[idx * 3] = r;
        wCol[idx * 3 + 1] = g;
        wCol[idx * 3 + 2] = b;
      }
    }

    const wIdx = new Uint32Array(wSegX * wSegZ * 6);
    let wPtr = 0;
    for (let iz = 0; iz < wSegZ; iz++) {
      for (let ix = 0; ix < wSegX; ix++) {
        const a = iz * wRow + ix;
        const b = a + 1;
        const c = a + wRow;
        const d = c + 1;
        wIdx[wPtr++] = a;
        wIdx[wPtr++] = c;
        wIdx[wPtr++] = b;
        wIdx[wPtr++] = b;
        wIdx[wPtr++] = c;
        wIdx[wPtr++] = d;
      }
    }
    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    waterGeo.setAttribute('normal', new THREE.BufferAttribute(wNorm, 3));
    waterGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
    waterGeo.setIndex(new THREE.BufferAttribute(wIdx, 1));
    const waterMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.18
    });
    macroWaterMesh = new THREE.Mesh(waterGeo, waterMat);
    macroRoot.add(macroWaterMesh);

    // -----------------------------------------------------------------------
    // 1C. MACRO 3D DETAILS: INSTANCED SKYSCRAPERS, URBAN BLOCKS, FORESTS,
    //     EXPRESSWAY RIBBONS, INTER-ISLAND BRIDGES & OFFSHORE SHIPS (~7 draw calls!)
    // -----------------------------------------------------------------------
    macroDetailsGroup = new THREE.Group();
    macroRoot.add(macroDetailsGroup);

    const towerItems = [];
    const urbanItems = [];
    const forestItems = [];

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    // Sample authentic 3D buildings & dense forests across all 3 islands deterministically!
    const sampleStep = 235;
    for (let wx = MIN_X + 200; wx <= MAX_X - 200; wx += sampleStep) {
      for (let wz = MIN_Z + 200; wz <= MAX_Z - 200; wz += sampleStep) {
        const lm = getLandMask(wx, wz);
        if (lm < 46) continue;
        const h = getTerrainHeight(wx, wz);
        if (h < 2.2) continue;

        const rnd = hashSeed(wx, wz);
        const jx = wx + (rnd - 0.5) * 95;
        const jz = wz + (hashSeed(wx + 71, wz - 37) - 0.5) * 95;
        if (isNearRoad(jx, jz)) continue;

        const dist = getDistrictAt(jx, jz);
        const jh = getTerrainHeight(jx, jz);
        const visualY = jh > 28 ? 28 + (jh - 28) * 1.45 : jh;

        // Airport runways exclusion
        if (jx > -3650 && jx < -680 && jz > 2150 && jz < 3050) continue;

        // Skip legacy random macro scatter inside planned RESIDENCY (hydrated 1:1 from residencyUrbanPlan below!)
        if (dist.id === 'residency' && worldRegistry && worldRegistry.residencyUrbanPlan) continue;

        if (dist.id === 'i2_megacity' || dist.id === 'i2_business' || dist.id === 'corporate_zone') {
          const isMega = dist.id === 'i2_megacity';
          const towerH = isMega ? (68 + rnd * 145) : (42 + rnd * 72);
          const w = isMega ? (54 + (rnd * 32)) : (42 + rnd * 26);
          const d = isMega ? (48 + ((1 - rnd) * 30)) : (38 + (1 - rnd) * 24);
          const palette = [0x475569, 0x64748b, 0x334155, 0x7dd3fc, 0x94a3b8, 0x1e3a5f];
          towerItems.push({
            x: jx, y: visualY, z: jz, sx: w, sy: towerH, sz: d,
            ry: ((wx + wz) % 3 === 0 ? 0 : Math.PI * 0.25) * 0,
            color: palette[Math.floor(rnd * palette.length)]
          });
        } else if (
          dist.id === 'residency' || dist.id === 'retail_shops' || dist.id === 'sabzi_mandi' ||
          dist.id === 'i2_residential' || dist.id === 'i2_university' ||
          dist.id === 'i3_fisherman' || dist.id === 'i3_tourist'
        ) {
          if (jh > 28) {
            forestItems.push({ x: jx, y: visualY, z: jz, s: 28 + rnd * 30, color: rnd > 0.5 ? 0x1f5c24 : 0x2d7330 });
            continue;
          }
          const isUni = dist.id === 'i2_university';
          if (isUni && rnd < 0.35) {
            forestItems.push({ x: jx, y: visualY, z: jz, s: 24 + rnd * 22, color: 0x2b7a32 });
            continue;
          }
          const bH = dist.id === 'i3_fisherman' ? (12 + rnd * 14) : (18 + rnd * 32);
          const w = 42 + rnd * 32;
          const d = 34 + (1 - rnd) * 26;
          const palette = dist.id === 'i2_university'
            ? [0xd6b08c, 0xc27852, 0xe7d5bc, 0x94a3b8]
            : dist.id === 'sabzi_mandi' || dist.id === 'retail_shops'
            ? [0xd97706, 0xc2593a, 0xe5c39c, 0xb45309, 0xded3be]
            : [0xe6d5b8, 0xd4c2a1, 0xc8a482, 0xb88b68, 0xdbeafe, 0xf1e3cc];
          urbanItems.push({
            x: jx, y: visualY, z: jz, sx: w, sy: bH, sz: d,
            ry: Math.floor(rnd * 4) * (Math.PI * 0.5),
            color: palette[Math.floor(rnd * palette.length)]
          });
        } else if (dist.id === 'i2_industrial' || dist.id === 'i2_trade' || dist.id === 'port_area') {
          const isTrade = dist.id === 'i2_trade' || dist.id === 'port_area';
          const palette = isTrade
            ? [0x0369a1, 0xb91c1c, 0xea580c, 0x475569, 0x15803d, 0x94a3b8]
            : [0x64748b, 0x78716c, 0x94a3b8, 0x475569, 0xcbd5e1];
          urbanItems.push({
            x: jx, y: visualY, z: jz,
            sx: 58 + rnd * 40, sy: 14 + rnd * 22, sz: 44 + (1 - rnd) * 32,
            ry: 0,
            color: palette[Math.floor(rnd * palette.length)]
          });
        } else if (
          dist.id === 'hills_nature' || dist.id === 'i2_mountains' ||
          dist.id === 'i2_central_park' || dist.id === 'i3_nature_valley' || dist.id === 'beach'
        ) {
          // Dense multi-tone lush emerald 3D forest clusters on mountains, parks & valleys!
          if (jh < 135 && rnd < (dist.id === 'beach' ? 0.42 : 0.86)) {
            const greens = [0x1c5722, 0x246b2a, 0x2f7d32, 0x164a1c, 0x3b8434, 0x4b8e36];
            forestItems.push({
              x: jx, y: visualY, z: jz,
              s: 26 + rnd * 38,
              color: greens[Math.floor(rnd * greens.length)]
            });
          }
        }
      }
    }

    // Hydrate exact Planned RESIDENCY Urban Blocks & Road-Aligned Buildings into Macro 3D World Atlas!
    if (worldRegistry && worldRegistry.residencyUrbanPlan) {
      const plan = worldRegistry.residencyUrbanPlan;
      for (let i = 0; i < plan.blocks.length; i++) {
        const blk = plan.blocks[i];
        const by = getTerrainHeight(blk.x, blk.z);
        const col = blk.blockType === 'park'
          ? 0x2f7d32
          : blk.blockType === 'school'
          ? 0xdbeafe
          : blk.blockType === 'market'
          ? 0x9ca3af
          : 0xaba59b;
        urbanItems.push({
          x: blk.x, y: by + 1.2, z: blk.z,
          sx: blk.width, sy: 3.4, sz: blk.depth,
          ry: 0, color: col
        });
      }
      const resPal = [0xe8d7ba, 0xd8c3a0, 0xcba682, 0xd99b66, 0xf2e4cc, 0xb88b68];
      for (let i = 0; i < plan.buildings.length; i++) {
        const b = plan.buildings[i];
        if (b.subType === 'urban_park') {
          forestItems.push({ x: b.x, y: b.y, z: b.z, s: 26, color: 0x246b2a });
          continue;
        }
        urbanItems.push({
          x: b.x, y: b.y, z: b.z,
          sx: Math.max(14, b.width), sy: Math.max(10, b.height * 1.15), sz: Math.max(12, b.depth),
          ry: b.rotY || 0,
          color: b.subType === 'urban_school'
            ? 0x2563eb
            : b.subType === 'retail_building'
            ? 0xd97706
            : resPal[i % resPal.length]
        });
      }
    }

    const buildBoxBatch = (items, mat) => {
      if (!items.length) return null;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.translate(0, 0.5, 0);
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.x, it.y - 3, it.z);
        dummy.rotation.set(0, it.ry || 0, 0);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        tmpCol.setHex(it.color);
        im.setColorAt(i, tmpCol);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      return im;
    };

    const towerBatch = buildBoxBatch(
      towerItems,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.48 })
    );
    if (towerBatch) macroDetailsGroup.add(towerBatch);

    const urbanBatch = buildBoxBatch(
      urbanItems,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.08 })
    );
    if (urbanBatch) macroDetailsGroup.add(urbanBatch);

    if (forestItems.length) {
      const fGeo = new THREE.DodecahedronGeometry(1, 1);
      fGeo.scale(1.25, 0.62, 1.25);
      fGeo.translate(0, 0.32, 0);
      const fMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
      const fIm = new THREE.InstancedMesh(fGeo, fMat, forestItems.length);
      for (let i = 0; i < forestItems.length; i++) {
        const it = forestItems[i];
        dummy.position.set(it.x, it.y - 1.5, it.z);
        dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
        dummy.scale.set(it.s, it.s * 0.78, it.s);
        dummy.updateMatrix();
        fIm.setMatrixAt(i, dummy.matrix);
        tmpCol.setHex(it.color);
        fIm.setColorAt(i, tmpCol);
      }
      fIm.instanceMatrix.needsUpdate = true;
      if (fIm.instanceColor) fIm.instanceColor.needsUpdate = true;
      macroDetailsGroup.add(fIm);
    }

    // Macro 3D Signature Landmarks (Airport Runways, Emerald Caldera Star Monument, University Stadium, Mega Spire!)
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.88 });
    const rw1 = new THREE.Mesh(new THREE.BoxGeometry(2250, 2.5, 65), runwayMat);
    rw1.position.set(-2150, 8.2, 2690);
    rw1.rotation.y = -0.14;
    const rw2 = new THREE.Mesh(new THREE.BoxGeometry(1650, 2.2, 52), runwayMat);
    rw2.position.set(-2030, 8.0, 2410);
    rw2.rotation.y = -0.14;
    macroDetailsGroup.add(rw1, rw2);

    // Emerald Caldera Golden Star Monument (visible from orbit!)
    const starGold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.65 });
    const starGrp = new THREE.Group();
    starGrp.position.set(17400, 6.5, -6800);
    for (let k = 0; k < 6; k++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(620, 12, 58), starGold);
      arm.rotation.y = (k / 6) * Math.PI;
      starGrp.add(arm);
    }
    const starCenter = new THREE.Mesh(new THREE.CylinderGeometry(115, 135, 32, 12), starGold);
    starGrp.add(starCenter);
    macroDetailsGroup.add(starGrp);

    // Macro 3D Highway, Avenue & Inter-Island Bridge Ribbons (single merged BufferGeometry -> 1 draw call!)
    if (worldRegistry && worldRegistry.roads) {
      const roadPositions = [];
      const roadColors = [];
      const pushRibbon = (pts, halfW, colHex, yLift = 2.6, isBridge = false) => {
        tmpCol.setHex(colHex);
        for (let i = 0; i < pts.length - 1; i++) {
          const ax = pts[i][0], az = pts[i][1];
          const bx = pts[i + 1][0], bz = pts[i + 1][1];
          const dx = bx - ax, dz = bz - az;
          const len = Math.hypot(dx, dz);
          if (len < 1) continue;
          const nx = (-dz / len) * halfW;
          const nz = (dx / len) * halfW;

          const hA = getTerrainHeight(ax, az);
          const hB = getTerrainHeight(bx, bz);
          const yA = isBridge ? Math.max(12, hA + 3) : (hA > 28 ? 28 + (hA - 28) * 1.45 : Math.max(2, hA)) + yLift;
          const yB = isBridge ? Math.max(12, hB + 3) : (hB > 28 ? 28 + (hB - 28) * 1.45 : Math.max(2, hB)) + yLift;

          // Two triangles forming quad
          roadPositions.push(
            ax - nx, yA, az - nz,
            ax + nx, yA, az + nz,
            bx - nx, yB, bz - nz,
            bx - nx, yB, bz - nz,
            ax + nx, yA, az + nz,
            bx + nx, yB, bz + nz
          );
          for (let v = 0; v < 6; v++) roadColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
      };

      for (let i = 0; i < worldRegistry.roads.length; i++) {
        const rd = worldRegistry.roads[i];
        if (!rd.pts || rd.pts.length < 2) continue;
        const tier = rd.tier || (rd.width >= 15 ? 'highway' : 'avenue');
        const isResLocal = rd.districtId === 'residency' && tier === 'street';
        if (tier === 'street' && !isResLocal) continue; // Show planned Residency urban street grid even from Aerial Atlas!
        const w = isResLocal ? 12 : (tier === 'highway' ? 42 : 28);
        const col = isResLocal ? 0x64748b : (tier === 'mountain' ? 0xd2be9a : (tier === 'highway' ? 0x3b4454 : 0x525d70));
        pushRibbon(rd.pts, w, col, isResLocal ? 2.4 : 3.2, false);
      }

      if (worldRegistry.bridges) {
        for (let i = 0; i < worldRegistry.bridges.length; i++) {
          const br = worldRegistry.bridges[i];
          if (!br.pts || br.pts.length < 2) continue;
          pushRibbon(br.pts, 48, br.subType === 'cable_stayed' ? 0xf59e0b : 0xe2e8f0, 4.5, true);
        }
      }

      if (roadPositions.length > 0) {
        const rGeo = new THREE.BufferGeometry();
        rGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
        rGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
        rGeo.computeVertexNormals();
        const rMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.78,
          side: THREE.DoubleSide
        });
        macroDetailsGroup.add(new THREE.Mesh(rGeo, rMat));
      }
    }

    // Offshore Ocean Ships cruising the straits around the 3 islands!
    macroShipData = [
      { x: 6400, z: -8500, vx: -12, vz: 5, rot: -1.15, sc: 1.0 },
      { x: 5600, z: 8900, vx: 14, vz: -6, rot: 1.2, sc: 1.25 },
      { x: 31200, z: 8600, vx: -10, vz: -12, rot: -2.4, sc: 1.4 },
      { x: 32500, z: -9800, vx: 11, vz: 6, rot: 1.05, sc: 1.1 },
      { x: -5800, z: 6800, vx: 8, vz: -9, rot: 0.75, sc: 0.9 },
      { x: 24500, z: -12200, vx: -14, vz: 2, rot: -1.45, sc: 1.05 },
      { x: 45800, z: -3400, vx: 3, vz: 12, rot: 0.25, sc: 0.95 },
      { x: 34200, z: 8900, vx: 12, vz: -4, rot: 1.28, sc: 1.15 }
    ];
    const shipGeo = new THREE.BoxGeometry(110, 44, 340);
    shipGeo.translate(0, 22, 0);
    const shipMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    macroShipsMesh = new THREE.InstancedMesh(shipGeo, shipMat, macroShipData.length);
    for (let i = 0; i < macroShipData.length; i++) {
      const s = macroShipData[i];
      dummy.position.set(s.x, SEA_LEVEL + 2, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.sc);
      dummy.updateMatrix();
      macroShipsMesh.setMatrixAt(i, dummy.matrix);
    }
    macroShipsMesh.instanceMatrix.needsUpdate = true;
    macroDetailsGroup.add(macroShipsMesh);
  }

  // =========================================================================
  // 2. INTERACTIVE 3D WORLD ATLAS CAMERA STATE (Smooth Zoom, Pan, Fly-To & Dive)
  // =========================================================================
  const MIN_ALT = 190;            // Close street/rooftop 3D view (LOD2 full buildings & windows!)
  const NEIGHBOURHOOD_ALT = 1050; // Default opening altitude: crisp 3D neighbourhood over player!
  const FULL_WORLD_ALT = 28500;   // Complete 51 km × 24 km (945 km²) 3-island archipelago!
  const LOD_STREAM_ALT = 3600;    // Below this altitude, SmartRender streams real high-res 3D tiles & buildings!

  let viewW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  let viewH = typeof window !== 'undefined' ? window.innerHeight : 720;
  let dpr = 1;

  let focusX = 3420;
  let focusZ = -2538;
  let altitude = NEIGHBOURHOOD_ALT;
  let targetFocusX = focusX;
  let targetFocusZ = focusZ;
  let targetAlt = altitude;
  let active = false;

  // Hit-test cache for clickable 3D-projected District pills!
  let projectedDistrictPills = [];

  const focusVec3 = new THREE.Vector3();
  const projVec = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const rayHit = new THREE.Vector3();

  function resizeViewport() {
    if (!overlayCanvas || typeof window === 'undefined') return;
    viewW = Math.max(320, window.innerWidth);
    viewH = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(viewW * dpr);
    const h = Math.round(viewH * dpr);
    if (overlayCanvas.width !== w || overlayCanvas.height !== h) {
      overlayCanvas.width = w;
      overlayCanvas.height = h;
    }
  }
  resizeViewport();
  if (typeof window !== 'undefined') window.addEventListener('resize', resizeViewport);

  function clampFocus() {
    altitude = THREE.MathUtils.clamp(altitude, MIN_ALT, FULL_WORLD_ALT);
    targetAlt = THREE.MathUtils.clamp(targetAlt, MIN_ALT, FULL_WORLD_ALT);
    focusX = THREE.MathUtils.clamp(focusX, MIN_X - 4000, MAX_X + 4000);
    focusZ = THREE.MathUtils.clamp(focusZ, MIN_Z - 4000, MAX_Z + 4000);
    targetFocusX = THREE.MathUtils.clamp(targetFocusX, MIN_X - 4000, MAX_X + 4000);
    targetFocusZ = THREE.MathUtils.clamp(targetFocusZ, MIN_Z - 4000, MAX_Z + 4000);
  }

  function getPitchForAlt(alt) {
    // High archipelago overview: steep ~78° cinematic aerial view; zooming close tilts gently to ~56° to showcase 3D skyscraper & mountain depth!
    const t = THREE.MathUtils.clamp((Math.log(alt) - Math.log(MIN_ALT)) / (Math.log(FULL_WORLD_ALT) - Math.log(MIN_ALT)), 0, 1);
    return THREE.MathUtils.lerp(0.98, 1.37, t);
  }

  function openAtPlayer(px, pz) {
    buildMacroArchipelago3D();
    resizeViewport();
    active = true;
    macroRoot.visible = true;
    focusX = px;
    focusZ = pz;
    targetFocusX = px;
    targetFocusZ = pz;
    altitude = NEIGHBOURHOOD_ALT;
    targetAlt = NEIGHBOURHOOD_ALT;
    clampFocus();
  }

  function close() {
    active = false;
    macroRoot.visible = false;
  }

  function setMacroVisible(vis) {
    if (vis) buildMacroArchipelago3D();
    macroRoot.visible = !!vis;
  }

  function returnToPlayer(px, pz) {
    targetFocusX = px;
    targetFocusZ = pz;
    targetAlt = NEIGHBOURHOOD_ALT;
    clampFocus();
  }

  function resetToArchipelago() {
    targetFocusX = CENTER_X;
    targetFocusZ = CENTER_Z;
    targetAlt = FULL_WORLD_ALT;
    clampFocus();
  }

  function flyToDistrict(district) {
    if (!district) return;
    targetFocusX = district.center.x;
    targetFocusZ = district.center.z;
    targetAlt = Math.max(950, Math.min(2400, (district.radius || 1600) * 0.85));
    clampFocus();
  }

  function zoomBy(factor) {
    // factor > 1 = ZOOM IN (lower altitude); factor < 1 = ZOOM OUT (higher altitude)
    targetAlt = THREE.MathUtils.clamp(targetAlt / factor, MIN_ALT, FULL_WORLD_ALT);
    clampFocus();
    return getZoomPercent();
  }

  function panByScreenDelta(dxPx, dyPx) {
    // Convert screen drag pixels accurately into world meters at the current camera altitude & FOV!
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const visibleHeightM = 2 * Math.tan(vFovRad * 0.5) * altitude;
    const metersPerPx = visibleHeightM / Math.max(240, viewH);
    focusX -= dxPx * metersPerPx;
    focusZ -= dyPx * metersPerPx;
    targetFocusX = focusX;
    targetFocusZ = focusZ;
    clampFocus();
  }

  /**
   * Raycasts a screen click directly onto the 3D terrain heightfield (iterative refinement)
   * so clicking anywhere on a mountain, beach, bridge, or skyscraper block hits the exact 3D ground!
   */
  function screenToWorld3D(clientX, clientY) {
    if (!overlayCanvas) return null;
    const rect = overlayCanvas.getBoundingClientRect();
    ndcVec.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    ndcVec.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndcVec, camera);

    // First check direct intersection with the live 3D macro terrain mesh (exact mountain peaks!)
    if (macroTerrainMesh && macroRoot.visible) {
      const hits = raycaster.intersectObject(macroTerrainMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        return {
          x: THREE.MathUtils.clamp(pt.x, MIN_X, MAX_X),
          z: THREE.MathUtils.clamp(pt.z, MIN_Z, MAX_Z)
        };
      }
    }

    // Fallback exact plane intersection at sea level
    if (raycaster.ray.intersectPlane(groundPlane, rayHit)) {
      return {
        x: THREE.MathUtils.clamp(rayHit.x, MIN_X, MAX_X),
        z: THREE.MathUtils.clamp(rayHit.z, MIN_Z, MAX_Z)
      };
    }
    return null;
  }

  /**
   * Checks if a click landed on one of the projected 3D District Pills.
   */
  function pickDistrictPill(clientX, clientY) {
    if (!overlayCanvas) return null;
    const rect = overlayCanvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * viewW;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * viewH;
    for (let i = 0; i < projectedDistrictPills.length; i++) {
      const p = projectedDistrictPills[i];
      if (sx >= p.x0 && sx <= p.x1 && sy >= p.y0 && sy <= p.y1) {
        return p.district;
      }
    }
    return null;
  }

  function getZoomPercent() {
    // 100% = full 945 km² archipelago; scales cleanly up to 1500%+ at close 3D street zoom
    const t = (Math.log(FULL_WORLD_ALT) - Math.log(altitude)) / (Math.log(FULL_WORLD_ALT) - Math.log(MIN_ALT));
    return Math.round(100 + Math.max(0, t) * 1400);
  }

  function getLodStage() {
    if (altitude <= 1250) return 'LOD2 STREET 3D';
    if (altitude <= LOD_STREAM_ALT) return 'LOD1 DISTRICT 3D';
    return 'LOD0 ARCHIPELAGO 3D';
  }

  /**
   * Updates the live 3D World Atlas camera, animates ocean ships, coordinates SmartRender
   * multi-LOD streaming, and projects crisp HUD pins + player direction arrow over the 3D scene!
   */
  function updateAndDrawOverlay(dt, playerPos, playerHeadingYaw = 0, world = null) {
    if (!active) return null;

    // 1. Silky exponential camera smoothing
    const damp = Math.min(1, dt * 8.5);
    focusX += (targetFocusX - focusX) * damp;
    focusZ += (targetFocusZ - focusZ) * damp;
    altitude += (targetAlt - altitude) * damp;
    clampFocus();

    const groundAtFocus = Math.max(0, getTerrainHeight(focusX, focusZ));
    const pitch = getPitchForAlt(altitude);
    const camY = groundAtFocus + Math.sin(pitch) * altitude;
    const camZ = focusZ + Math.cos(pitch) * altitude;

    camera.near = altitude > 6000 ? 40 : (altitude > 1400 ? 6 : 0.6);
    camera.far = Math.max(65000, altitude * 3.2);
    camera.updateProjectionMatrix();
    camera.position.set(focusX, camY, camZ);
    camera.lookAt(focusX, groundAtFocus, focusZ);
    camera.updateMatrixWorld();

    // 2. Seamless Multi-LOD Switching:
    //    - Above LOD_STREAM_ALT (3.6 km): show full Macro 3D Archipelago + Macro 3D Skylines & Roads!
    //    - Below LOD_STREAM_ALT: sink Macro terrain slightly (-2.2m) so streamed high-res 480m terrain tiles
    //      & 240m full-detail buildings render cleanly on top with ZERO z-fighting, and hide macro boxes below 1.25 km!
    const isMacroOnly = altitude > LOD_STREAM_ALT;
    if (macroTerrainMesh) {
      macroTerrainMesh.position.y = isMacroOnly ? 0 : -2.4;
    }
    if (macroWaterMesh) {
      macroWaterMesh.position.y = isMacroOnly ? 0 : -0.9;
    }
    if (macroDetailsGroup) {
      macroDetailsGroup.visible = altitude > 1150;
    }

    // Gentle offshore ship cruising animation
    if (macroShipsMesh && macroDetailsGroup && macroDetailsGroup.visible) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < macroShipData.length; i++) {
        const s = macroShipData[i];
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        if (s.x < MIN_X - 3000) s.x = MAX_X + 2000;
        if (s.x > MAX_X + 3000) s.x = MIN_X - 2000;
        if (s.z < MIN_Z - 3000) s.z = MAX_Z + 2000;
        if (s.z > MAX_Z + 3000) s.z = MIN_Z - 2000;
        dummy.position.set(s.x, SEA_LEVEL + 2, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.setScalar(s.sc);
        dummy.updateMatrix();
        macroShipsMesh.setMatrixAt(i, dummy.matrix);
      }
      macroShipsMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Project 3D Markers, District Pills & Player Direction Arrow onto transparent HUD Canvas!
    if (ctx) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      const projectWorld = (wx, wy, wz) => {
        projVec.set(wx, wy, wz).project(camera);
        if (projVec.z > 1) return null;
        return {
          x: (projVec.x * 0.5 + 0.5) * viewW,
          y: (-projVec.y * 0.5 + 0.5) * viewH
        };
      };

      // 3A. Island Titles when zoomed out above 7 km
      if (altitude > 7200) {
        const a = Math.min(0.95, (altitude - 7200) / 5500);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '800 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < ISLANDS.length; i++) {
          const isl = ISLANDS[i];
          const p = projectWorld(isl.center.x, 45, isl.bounds.minZ - 950);
          if (!p || p.x < -120 || p.x > viewW + 120 || p.y < 52 || p.y > viewH - 52) continue;
          const lbl = `${isl.name}  •  ${isl.areaKm2} KM²`;
          const w = ctx.measureText(lbl).width + 22;
          ctx.fillStyle = 'rgba(8, 17, 32, 0.86)';
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.fillRect(p.x - w * 0.5, p.y - 11.5, w, 23);
          ctx.strokeRect(p.x - w * 0.5, p.y - 11.5, w, 23);
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(lbl, p.x, p.y);
        }
        ctx.restore();
      }

      // 3B. Clickable 3D-Projected District Labels (all 19 districts across 3 islands!)
      projectedDistrictPills = [];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = altitude < 4500 ? '800 11.5px "Segoe UI", sans-serif' : '800 10px "Segoe UI", sans-serif';
      for (let i = 0; i < DISTRICTS.length; i++) {
        const d = DISTRICTS[i];
        const dh = Math.max(8, getTerrainHeight(d.center.x, d.center.z));
        const p = projectWorld(d.center.x, dh + 35, d.center.z);
        if (!p || p.x < -90 || p.x > viewW + 90 || p.y < 48 || p.y > viewH - 48) continue;
        const w = ctx.measureText(d.name).width + 16;
        const h = 20;
        const x0 = p.x - w * 0.5;
        const y0 = p.y - h * 0.5;
        ctx.fillStyle = 'rgba(9, 17, 31, 0.84)';
        ctx.strokeStyle = 'rgba(255, 168, 64, 0.58)';
        ctx.lineWidth = 1.1;
        ctx.fillRect(x0, y0, w, h);
        ctx.strokeRect(x0, y0, w, h);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(d.name, p.x, p.y);
        projectedDistrictPills.push({ district: d, x0, y0, x1: x0 + w, y1: y0 + h });
      }

      // 3C. Key Landmark Icons (Safehouse, Petrol Pumps, Lighthouses)
      if (worldRegistry && worldRegistry.landmarks) {
        for (let i = 0; i < worldRegistry.landmarks.length; i++) {
          const lm = worldRegistry.landmarks[i];
          if (lm.subType !== 'safehouse' && lm.subType !== 'petrol_pump' && lm.subType !== 'lighthouse') continue;
          const p = projectWorld(lm.x, Math.max(4, lm.y) + 12, lm.z);
          if (!p || p.x < -20 || p.x > viewW + 20 || p.y < 42 || p.y > viewH - 42) continue;

          if (lm.subType === 'safehouse') {
            ctx.fillStyle = '#15803d';
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText('🏠', p.x, p.y + 0.5);
          } else if (lm.subType === 'petrol_pump' && altitude < 10000) {
            ctx.fillStyle = '#0f3d7a';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9.5px sans-serif';
            ctx.fillText('⛽', p.x, p.y + 0.5);
          } else if (lm.subType === 'lighthouse') {
            ctx.fillStyle = '#ef4444';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // 3D. Live Player Location Beacon + Exact Real-Time Direction Arrow (Projected from 3D!)
      const pp = projectWorld(playerPos.x, playerPos.y + 4, playerPos.z);
      if (pp && pp.x > -40 && pp.x < viewW + 40 && pp.y > -40 && pp.y < viewH + 40) {
        // Compute exact projected screen heading angle using a point 40m ahead of player in 3D!
        const fx = Math.sin(playerHeadingYaw);
        const fz = Math.cos(playerHeadingYaw);
        const aheadP = projectWorld(playerPos.x + fx * 40, playerPos.y + 4, playerPos.z + fz * 40);
        const screenAngle = aheadP
          ? Math.atan2(aheadP.y - pp.y, aheadP.x - pp.x)
          : Math.atan2(fz, fx);
        const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.1;

        ctx.save();
        ctx.translate(pp.x, pp.y);
        ctx.rotate(screenAngle);

        const cone = ctx.createRadialGradient(0, 0, 5, 0, 0, 36);
        cone.addColorStop(0, 'rgba(56, 189, 248, 0.56)');
        cone.addColorStop(0.6, 'rgba(56, 189, 248, 0.22)');
        cone.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 36, -0.52, 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
        ctx.beginPath();
        ctx.arc(0, 0, 13 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(16.8, 0);
        ctx.lineTo(4.4, -7.4);
        ctx.lineTo(6.2, 0);
        ctx.lineTo(4.4, 7.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(4.1, 0);
        ctx.lineTo(-1.8, -2.8);
        ctx.lineTo(-1.8, 2.8);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      // 3E. Minimal Floating Bottom Atlas Telemetry Bar (Live 3D LOD Tier, Altitude, District, Coords)
      ctx.textBaseline = 'alphabetic';
      const lodLbl = getLodStage();
      const focusDist = getDistrictAt(focusX, focusZ);
      const altTxt = altitude >= 1000 ? `${(altitude / 1000).toFixed(1)} KM ALT` : `${Math.round(altitude)} M ALT`;
      const leftTxt = `LIVE 3D ATLAS  •  ${lodLbl}  •  ${focusDist.name}  •  ${altTxt}`;
      ctx.font = 'bold 11.5px "Segoe UI", monospace';
      const lw = ctx.measureText(leftTxt).width + 26;
      ctx.fillStyle = 'rgba(8, 17, 32, 0.86)';
      ctx.strokeStyle = 'rgba(255, 153, 51, 0.5)';
      ctx.lineWidth = 1;
      ctx.fillRect(16, viewH - 42, lw, 26);
      ctx.strokeRect(16, viewH - 42, lw, 26);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'left';
      ctx.fillText(leftTxt, 28, viewH - 25);

      const rmChunks = world && world.renderMasterState ? world.renderMasterState.visibleChunks : 0;
      const rightTxt = `945 KM² 3D  •  LIVE CHUNKS: ${rmChunks}  •  CLICK LAND TO TELEPORT`;
      const rw = ctx.measureText(rightTxt).width + 26;
      ctx.fillStyle = 'rgba(8, 17, 32, 0.86)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.fillRect(viewW - rw - 16, viewH - 42, rw, 26);
      ctx.strokeRect(viewW - rw - 16, viewH - 42, rw, 26);
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'right';
      ctx.fillText(rightTxt, viewW - 28, viewH - 25);

      ctx.restore();
    }

    focusVec3.set(focusX, groundAtFocus, focusZ);
    return {
      focusPos: focusVec3,
      altitude,
      macroOnly: isMacroOnly,
      streamRadius: isMacroOnly ? 420 : Math.min(1800, Math.max(520, altitude * 0.72))
    };
  }

  return {
    macroRoot,
    openAtPlayer,
    close,
    setMacroVisible,
    returnToPlayer,
    resetToArchipelago,
    flyToDistrict,
    zoomBy,
    panByScreenDelta,
    screenToWorld3D,
    pickDistrictPill,
    updateAndDrawOverlay,
    getZoomPercent,
    getLodStage,
    getAltitude: () => altitude,
    getFocus: () => ({ x: focusX, z: focusZ }),
    isActive: () => active
  };
}
