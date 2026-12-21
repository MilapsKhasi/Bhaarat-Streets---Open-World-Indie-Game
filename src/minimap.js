import { WORLD_BOUNDS, ISLANDS, DISTRICTS, getDistrictAt } from './cityData.js';
import { getLandMask, getTerrainHeight, getTerrainColor } from './islandTerrain.js';
import { isNearRoad } from './roadNetwork.js';

/**
 * BHAARAT STREETS — FULL-SCREEN INTERACTIVE WORLD MAP WITH ATMOSPHERIC DISTANCE FOG
 *
 * Features:
 *  - Occupies 100% of the viewport (`100vw × 100vh`) with true isotropic meters-per-pixel projection
 *    (exact 1:1 2D–3D coordinate proportions on every desktop & mobile aspect ratio).
 *  - Always opens centered on the player's current neighbourhood (~2.6 m/px), showing local roads
 *    and individual building footprints — NEVER auto-fitting all 3 islands.
 *  - Smooth animated zoom & free drag/pinch panning from street level (`0.9 m/px`) all the way
 *    out to the complete 51 km × 24 km (945 km²) 3-island archipelago.
 *  - Progressive detail reveal (Neighbourhood -> District -> Island -> Complete World).
 *  - Lightweight zoom-adaptive Atmospheric Distance Fog centered on the player/focus that creates
 *    huge world scale while keeping nearby areas crystal clear and NEVER obscuring key roads/labels/markers.
 */
export function createMapRenderer({ worldRegistry = null, mapRoadPolylines = [] } = {}) {
  const fullCanvas = document.getElementById('fullmap-canvas');
  const fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;

  const MIN_X = WORLD_BOUNDS.minX;
  const MAX_X = WORLD_BOUNDS.maxX;
  const MIN_Z = WORLD_BOUNDS.minZ;
  const MAX_Z = WORLD_BOUNDS.maxZ;
  const SPAN_X = MAX_X - MIN_X; // 52,400 m
  const SPAN_Z = MAX_Z - MIN_Z; // 24,800 m

  // High-resolution offscreen relief & footprint caches (2.113:1 world ratio)
  const TERRAIN_W = 1440;
  const TERRAIN_H = 682;
  const FP_W = 2400;
  const FP_H = 1136;

  // Isotropic camera limits in meters-per-CSS-pixel
  const MIN_MPP = 0.85;            // Ultra-close street zoom (~1000m across screen)
  const DIVE_MIN_MPP = 0.14;       // Ground-level zoom reached during click-to-teleport dive!
  const NEIGHBOURHOOD_MPP = 2.65;  // Default open zoom: player's neighbourhood & nearby blocks!
  let maxMpp = 54.0;               // Updated dynamically on resize so full 51km archipelago fits if zoomed all the way out

  // Live & target camera state for silky smooth zoom/return-to-player transitions
  let viewW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  let viewH = typeof window !== 'undefined' ? window.innerHeight : 720;
  let dpr = 1;
  let camX = 3420;
  let camZ = -2538;
  let mpp = NEIGHBOURHOOD_MPP;
  let targetCamX = camX;
  let targetCamZ = camZ;
  let targetMpp = NEIGHBOURHOOD_MPP;

  // Cinematic click-to-teleport map dive state
  let diveActive = false;
  let diveStartX = 0;
  let diveStartZ = 0;
  let diveStartMpp = NEIGHBOURHOOD_MPP;
  let diveTargetX = 0;
  let diveTargetZ = 0;
  let diveProgress = 0;

  const staticTerrain = document.createElement('canvas');
  staticTerrain.width = TERRAIN_W;
  staticTerrain.height = TERRAIN_H;
  const sctx = staticTerrain.getContext('2d');

  const staticFootprints = document.createElement('canvas');
  staticFootprints.width = FP_W;
  staticFootprints.height = FP_H;
  const fctx = staticFootprints.getContext('2d');

  const worldToFpX = (wx) => ((wx - MIN_X) / SPAN_X) * FP_W;
  const worldToFpZ = (wz) => ((wz - MIN_Z) / SPAN_Z) * FP_H;
  const worldLenToFpX = (len) => (len / SPAN_X) * FP_W;
  const worldLenToFpZ = (len) => (len / SPAN_Z) * FP_H;

  const worldToScreenX = (wx) => (wx - camX) / mpp + viewW * 0.5;
  const worldToScreenZ = (wz) => (wz - camZ) / mpp + viewH * 0.5;
  const screenToWorldX = (sx) => camX + (sx - viewW * 0.5) * mpp;
  const screenToWorldZ = (sz) => camZ + (sz - viewH * 0.5) * mpp;

  function resizeViewport() {
    if (!fullCanvas || typeof window === 'undefined') return;
    viewW = Math.max(320, window.innerWidth);
    viewH = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(viewW * dpr);
    const targetH = Math.round(viewH * dpr);
    if (fullCanvas.width !== targetW || fullCanvas.height !== targetH) {
      fullCanvas.width = targetW;
      fullCanvas.height = targetH;
    }
    // Allow zooming out far enough to admire the entire 51 × 24 km archipelago plus subtle ocean framing
    maxMpp = Math.max(SPAN_X / (viewW * 0.92), SPAN_Z / (viewH * 0.88));
    clampCamera();
  }

  function clampCamera() {
    const minLimit = diveActive ? DIVE_MIN_MPP : MIN_MPP;
    mpp = Math.max(minLimit, Math.min(maxMpp, mpp));
    targetMpp = Math.max(minLimit, Math.min(maxMpp, targetMpp));
    const padX = Math.min(8000, viewW * mpp * 0.25);
    const padZ = Math.min(6000, viewH * mpp * 0.25);
    camX = Math.max(MIN_X - padX, Math.min(MAX_X + padX, camX));
    camZ = Math.max(MIN_Z - padZ, Math.min(MAX_Z + padZ, camZ));
    targetCamX = Math.max(MIN_X - padX, Math.min(MAX_X + padX, targetCamX));
    targetCamZ = Math.max(MIN_Z - padZ, Math.min(MAX_Z + padZ, targetCamZ));
  }

  function buildTrueArchipelagoTerrain() {
    const imgData = sctx.createImageData(TERRAIN_W, TERRAIN_H);
    const data = imgData.data;

    const gridW = Math.floor(TERRAIN_W / 2);
    const gridH = Math.floor(TERRAIN_H / 2);
    const hGrid = new Float32Array(gridW * gridH);
    const lmGrid = new Float32Array(gridW * gridH);
    const stepWorldX = SPAN_X / gridW;
    const stepWorldZ = SPAN_Z / gridH;

    for (let gy = 0; gy < gridH; gy++) {
      const wz = MIN_Z + ((gy + 0.5) / gridH) * SPAN_Z;
      for (let gx = 0; gx < gridW; gx++) {
        const wx = MIN_X + ((gx + 0.5) / gridW) * SPAN_X;
        const idx = gy * gridW + gx;
        lmGrid[idx] = getLandMask(wx, wz);
        hGrid[idx] = getTerrainHeight(wx, wz);
      }
    }

    for (let gy = 0; gy < gridH; gy++) {
      const py = gy * 2;
      const wz = MIN_Z + ((gy + 0.5) / gridH) * SPAN_Z;
      for (let gx = 0; gx < gridW; gx++) {
        const px = gx * 2;
        const wx = MIN_X + ((gx + 0.5) / gridW) * SPAN_X;
        const idx = gy * gridW + gx;
        const lm = lmGrid[idx];
        const h = hGrid[idx];

        let r, g, b;
        if (h <= 0.08) {
          if (h > -1.05) {
            const foam = Math.max(0, 1 - Math.abs((h + 0.28) / 0.85));
            r = Math.round(52 + foam * 165);
            g = Math.round(182 + foam * 65);
            b = Math.round(212 + foam * 40);
          } else {
            const shallow = Math.max(0, Math.min(1, (h + 12.0) / 11.0));
            r = Math.round(9 + shallow * 38);
            g = Math.round(54 + shallow * 124);
            b = Math.round(104 + shallow * 102);
          }
        } else {
          const hL = hGrid[gy * gridW + Math.max(0, gx - 1)];
          const hR = hGrid[gy * gridW + Math.min(gridW - 1, gx + 1)];
          const hU = hGrid[Math.max(0, gy - 1) * gridW + gx];
          const hD = hGrid[Math.min(gridH - 1, gy + 1) * gridW + gx];
          const dhdx = (hR - hL) / (stepWorldX * 2);
          const dhdz = (hD - hU) / (stepWorldZ * 2);
          const slope = Math.hypot(dhdx, dhdz);

          const col = getTerrainColor(wx, wz, h, lm, slope);
          const shade = Math.max(0.70, Math.min(1.26, 1.0 - dhdx * 0.72 - dhdz * 0.72 + Math.min(0.16, h * 0.0018)));
          r = Math.min(255, Math.round(col[0] * 255 * shade));
          g = Math.min(255, Math.round(col[1] * 255 * shade));
          b = Math.min(255, Math.round(col[2] * 255 * shade));
        }

        for (let dy = 0; dy < 2; dy++) {
          const yy = py + dy;
          if (yy >= TERRAIN_H) continue;
          for (let dx = 0; dx < 2; dx++) {
            const xx = px + dx;
            if (xx >= TERRAIN_W) continue;
            const pIdx = (yy * TERRAIN_W + xx) * 4;
            data[pIdx] = r;
            data[pIdx + 1] = g;
            data[pIdx + 2] = b;
            data[pIdx + 3] = 255;
          }
        }
      }
    }
    sctx.putImageData(imgData, 0, 0);
  }

  function getFootprintStyle(subType) {
    switch (subType) {
      case 'corporate_tower': return { fill: '#475569', stroke: '#cbd5e1' };
      case 'retail_building': return { fill: '#c2593a', stroke: '#fde68a' };
      case 'mandi_building': return { fill: '#c87d32', stroke: '#fef08a' };
      case 'mandi_shed': return { fill: '#92400e', stroke: '#fbbf24' };
      case 'residency_building': return { fill: '#cbb696', stroke: '#57534e' };
      case 'colony_house': return { fill: '#dfd0b4', stroke: '#44403c' };
      case 'safehouse': return { fill: '#22c55e', stroke: '#fef08a' };
      case 'port_warehouse': return { fill: '#475569', stroke: '#f59e0b' };
      case 'port_containers':
      case 'container_yard': return { fill: '#0369a1', stroke: '#7dd3fc' };
      case 'airport_hangar':
      case 'terminal': return { fill: '#94a3b8', stroke: '#f8fafc' };
      case 'fuel_depot':
      case 'silo': return { fill: '#e2e8f0', stroke: '#475569' };
      case 'hill_cottage':
      case 'hill_dhaba': return { fill: '#a16207', stroke: '#fef3c7' };
      case 'beach_shack':
      case 'lifeguard_tower': return { fill: '#d97706', stroke: '#fef9c3' };
      case 'runway': return { fill: '#2b3440', stroke: '#94a3b8' };
      case 'taxiway':
      case 'apron': return { fill: '#525f70', stroke: '#94a3b8' };
      case 'cargo_ship': return { fill: '#0f172a', stroke: '#ef4444' };
      case 'gantry_crane': return { fill: '#ea580c', stroke: '#facc15' };
      case 'coastal_fort': return { fill: '#b88b5a', stroke: '#fef08a' };
      case 'sabzi_bazar': return { fill: '#d97706', stroke: '#ffffff' };
      case 'petrol_pump': return { fill: '#1d4ed8', stroke: '#facc15' };
      case 'jetty': return { fill: '#8d5524', stroke: '#fde68a' };
      case 'airliner': return { fill: '#f8fafc', stroke: '#334155' };
      case 'stadium': return { fill: '#15803d', stroke: '#f8fafc' };
      case 'amphitheatre': return { fill: '#d6b08c', stroke: '#fef08a' };
      case 'park_pavilion': return { fill: '#ca8a04', stroke: '#fef9c3' };
      default: return { fill: '#9ca3af', stroke: '#374151' };
    }
  }

  function syncFromRegistry() {
    fctx.clearRect(0, 0, FP_W, FP_H);
    if (!worldRegistry) return;

    const drawRectFootprint = (obj, minPx = 1.2) => {
      const fx = worldToFpX(obj.x);
      const fz = worldToFpZ(obj.z);
      const fw = Math.max(minPx, worldLenToFpX(obj.width || 14));
      const fd = Math.max(minPx, worldLenToFpZ(obj.depth || 12));
      const style = getFootprintStyle(obj.subType);

      fctx.save();
      fctx.translate(fx, fz);
      if (obj.rotY) fctx.rotate(-obj.rotY);
      fctx.fillStyle = style.fill;
      fctx.fillRect(-fw * 0.5, -fd * 0.5, fw, fd);
      if (fw >= 2.2 || fd >= 2.2) {
        fctx.strokeStyle = style.stroke;
        fctx.lineWidth = Math.max(0.45, Math.min(1.2, fw * 0.12));
        fctx.strokeRect(-fw * 0.5, -fd * 0.5, fw, fd);
      }
      if (obj.subType === 'runway') {
        fctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
        fctx.lineWidth = 1.0;
        fctx.setLineDash([5, 5]);
        fctx.beginPath();
        fctx.moveTo(-fw * 0.46, 0);
        fctx.lineTo(fw * 0.46, 0);
        fctx.stroke();
        fctx.setLineDash([]);
      }
      fctx.restore();
    };

    const landmarks = worldRegistry.landmarks || [];
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      if (lm.subType === 'apron' || lm.subType === 'taxiway' || lm.subType === 'runway') {
        drawRectFootprint(lm, 2.0);
      }
    }

    const buildings = worldRegistry.buildings || [];
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.subType === 'beach_umbrella' || b.subType === 'fishing_boat' || b.subType === 'street_thela') continue;
      drawRectFootprint(b, 1.2);
    }

    // Island 2 & Island 3 deterministic urban block footprints (zero RAM bloat!)
    const urbanDistrictColor = {
      i2_megacity: '#475569',
      i2_business: '#64748b',
      i2_residential: '#cbb696',
      i2_industrial: '#57534e',
      i2_trade: '#0284c7',
      i2_university: '#a78bfa',
      i3_fisherman: '#d97706',
      i3_tourist: '#e2c496'
    };
    const step = 110;
    for (let wx = 7200; wx <= 44800; wx += step) {
      if (wx > 29800 && wx < 31600) continue;
      const zLim = wx < 30500 ? 10600 : 6600;
      for (let wz = -zLim; wz <= zLim; wz += step) {
        if (getLandMask(wx, wz) < 58) continue;
        if (isNearRoad(wx, wz)) continue;
        const d = getDistrictAt(wx, wz);
        const col = urbanDistrictColor[d.id];
        if (!col) continue;
        const h = getTerrainHeight(wx, wz);
        if (h < 2.6 || h > 28) continue;
        const fx = worldToFpX(wx);
        const fz = worldToFpZ(wz);
        fctx.fillStyle = col;
        fctx.fillRect(fx - 1.7, fz - 1.7, 3.4, 3.4);
      }
    }

    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      if (lm.subType === 'apron' || lm.subType === 'taxiway' || lm.subType === 'runway') continue;
      drawRectFootprint(lm, 2.6);
    }
  }

  buildTrueArchipelagoTerrain();
  syncFromRegistry();
  resizeViewport();

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resizeViewport);
  }

  function drawMinimap() {}

  // Helper: computes friendly zoom scale label & progressive detail stage
  function getScaleStage() {
    if (mpp < 4.5) return 'NEIGHBOURHOOD';
    if (mpp < 14.0) return 'DISTRICT';
    if (mpp < 32.0) return 'ISLAND';
    return 'FULL ARCHIPELAGO';
  }

  function getZoomPercent() {
    // 100% = full archipelago fit; ~1500%+ = close street level
    return Math.round((maxMpp / Math.max(MIN_MPP, mpp)) * 100);
  }

  /**
   * Draws live crisp neighbourhood buildings directly from WorldRegistry chunks
   * when zoomed into street/neighbourhood level (`mpp < 6.0`) so individual houses,
   * shops, corporate towers & safehouse match 3D millimeter-for-millimeter!
   */
  function drawCloseVectorBuildings() {
    if (!worldRegistry || mpp > 6.2) return;
    const minWX = screenToWorldX(-60);
    const maxWX = screenToWorldX(viewW + 60);
    const minWZ = screenToWorldZ(-60);
    const maxWZ = screenToWorldZ(viewH + 60);
    const cs = worldRegistry.chunkSize || 240;
    const ix0 = Math.floor(minWX / cs);
    const ix1 = Math.floor(maxWX / cs);
    const iz0 = Math.floor(minWZ / cs);
    const iz1 = Math.floor(maxWZ / cs);
    // Cap vector chunk loop for locked 60 FPS
    if ((ix1 - ix0 + 1) * (iz1 - iz0 + 1) > 180) return;

    const alpha = Math.max(0, Math.min(1, (6.2 - mpp) / 2.2));
    fullCtx.save();
    fullCtx.globalAlpha = alpha * 0.94;
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iz = iz0; iz <= iz1; iz++) {
        const list = worldRegistry.getChunkBuildings(`${ix},${iz}`);
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b.subType === 'beach_umbrella' || b.subType === 'fishing_boat') continue;
          const sx = worldToScreenX(b.x);
          const sz = worldToScreenZ(b.z);
          const sw = Math.max(2.2, (b.width || 14) / mpp);
          const sd = Math.max(2.2, (b.depth || 12) / mpp);
          const style = getFootprintStyle(b.subType);
          fullCtx.save();
          fullCtx.translate(sx, sz);
          if (b.rotY) fullCtx.rotate(-b.rotY);
          // Subtle drop shadow for crisp architectural depth
          fullCtx.fillStyle = 'rgba(2, 6, 23, 0.35)';
          fullCtx.fillRect(-sw * 0.5 + 1.5, -sd * 0.5 + 1.8, sw, sd);
          fullCtx.fillStyle = style.fill;
          fullCtx.fillRect(-sw * 0.5, -sd * 0.5, sw, sd);
          fullCtx.strokeStyle = style.stroke;
          fullCtx.lineWidth = Math.max(0.7, Math.min(1.5, sw * 0.08));
          fullCtx.strokeRect(-sw * 0.5, -sd * 0.5, sw, sd);
          fullCtx.restore();
        }
      }
    }
    fullCtx.restore();
  }

  /**
   * Lightweight, Zoom-Adaptive Atmospheric Distance Fog (Map Viewer ONLY!).
   * Keeps the player's surrounding area crystal clear and softly fades distant
   * districts/islands into coastal mist — creating enormous world scale without
   * ever obscuring important highways, labels, or markers!
   */
  function drawMapAtmosphericFog(playerPos) {
    const px = worldToScreenX(playerPos.x);
    const pz = worldToScreenZ(playerPos.z);

    // Blend fog anchor gently between player position (close zoom) and blended focus (far pan)
    const zoomRatio = Math.max(0, Math.min(1, (mpp - MIN_MPP) / Math.max(1, maxMpp - MIN_MPP)));
    const anchorX = px * (1 - zoomRatio * 0.28) + (viewW * 0.5) * (zoomRatio * 0.28);
    const anchorZ = pz * (1 - zoomRatio * 0.28) + (viewH * 0.5) * (zoomRatio * 0.28);

    // Clear radius expands smoothly with zoom so neighbourhood stays sharp and distant islands fade softly!
    const clearWorldMeters = 1400 + zoomRatio * 7500;
    const midWorldMeters = 4800 + zoomRatio * 14500;
    const farWorldMeters = 14000 + zoomRatio * 26000;

    const r0 = Math.max(130, clearWorldMeters / mpp);
    const r1 = Math.max(r0 + 180, midWorldMeters / mpp);
    const r2 = Math.max(r1 + 260, farWorldMeters / mpp);

    // Stronger atmospheric depth at wide archipelago scale; gentle soft vignette at neighbourhood scale
    const midAlpha = 0.14 + zoomRatio * 0.16;
    const farAlpha = 0.28 + zoomRatio * 0.26;

    const grad = fullCtx.createRadialGradient(anchorX, anchorZ, r0, anchorX, anchorZ, r2);
    grad.addColorStop(0.0, 'rgba(13, 36, 64, 0.0)');
    grad.addColorStop(Math.min(0.68, (r1 - r0) / Math.max(1, r2 - r0)), `rgba(14, 38, 68, ${midAlpha.toFixed(3)})`);
    grad.addColorStop(1.0, `rgba(10, 26, 48, ${farAlpha.toFixed(3)})`);

    fullCtx.fillStyle = grad;
    fullCtx.fillRect(0, 0, viewW, viewH);

    // Subtle soft atmospheric edge vignette framing the full-screen map
    const vig = fullCtx.createRadialGradient(
      viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.36,
      viewW * 0.5, viewH * 0.5, Math.hypot(viewW, viewH) * 0.58
    );
    vig.addColorStop(0, 'rgba(6, 15, 30, 0.0)');
    vig.addColorStop(1, 'rgba(6, 15, 30, 0.34)');
    fullCtx.fillStyle = vig;
    fullCtx.fillRect(0, 0, viewW, viewH);
  }

  function drawFullMap(playerPos, vehicles, viewRange = 380, playerHeadingYaw = 0) {
    if (!fullCtx) return;

    // Smooth camera interpolation toward target pan/zoom (bypassed during deterministic dive zoom!)
    if (!diveActive) {
      const damp = 0.26;
      camX += (targetCamX - camX) * damp;
      camZ += (targetCamZ - camZ) * damp;
      mpp += (targetMpp - mpp) * damp;
      if (Math.abs(targetCamX - camX) < 0.2) camX = targetCamX;
      if (Math.abs(targetCamZ - camZ) < 0.2) camZ = targetCamZ;
      if (Math.abs(targetMpp - mpp) < 0.005) mpp = targetMpp;
      clampCamera();
    }

    fullCtx.save();
    fullCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Deep ocean background outside WORLD_BOUNDS
    fullCtx.fillStyle = '#082647';
    fullCtx.fillRect(0, 0, viewW, viewH);

    // 2. Draw exact world-aligned Terrain Relief & Baked Footprints
    const destX = worldToScreenX(MIN_X);
    const destZ = worldToScreenZ(MIN_Z);
    const destW = SPAN_X / mpp;
    const destH = SPAN_Z / mpp;
    fullCtx.drawImage(staticTerrain, destX, destZ, destW, destH);
    fullCtx.drawImage(staticFootprints, destX, destZ, destW, destH);

    // 3. Crisp live neighbourhood buildings when zoomed in (`mpp < 6.2`)
    drawCloseVectorBuildings();

    // 4. Local Streets & Minor Roads (drawn BEFORE atmospheric fog so distant minor clutter fades cleanly!)
    const roadList = (worldRegistry && worldRegistry.roads.length > 0) ? worldRegistry.roads : mapRoadPolylines;
    fullCtx.lineCap = 'round';
    fullCtx.lineJoin = 'round';

    const drawRoadTier = (tierFilter, outerCol, innerCol, widthScale, minOuter, minInner) => {
      for (let r = 0; r < roadList.length; r++) {
        const road = roadList[r];
        if (!road.pts || road.pts.length < 2) continue;
        const tier = road.tier || (road.width >= 15 ? 'highway' : 'avenue');
        if (tier !== tierFilter) continue;

        fullCtx.beginPath();
        for (let idx = 0; idx < road.pts.length; idx++) {
          const rx = worldToScreenX(road.pts[idx][0]);
          const rz = worldToScreenZ(road.pts[idx][1]);
          if (idx === 0) fullCtx.moveTo(rx, rz);
          else fullCtx.lineTo(rx, rz);
        }
        const pxW = (road.width / mpp) * widthScale;
        fullCtx.strokeStyle = outerCol;
        fullCtx.lineWidth = Math.max(minOuter, pxW * 1.18);
        fullCtx.stroke();
        fullCtx.strokeStyle = innerCol;
        fullCtx.lineWidth = Math.max(minInner, pxW * 0.72);
        fullCtx.stroke();
      }
    };

    // Progressive road reveal: hide ultra-fine local streets only at extreme archipelago zoom-out
    if (mpp < 36) {
      const stAlpha = Math.max(0.28, Math.min(1, (36 - mpp) / 22));
      drawRoadTier('street', `rgba(15, 23, 42, ${(0.72 * stAlpha).toFixed(2)})`, `rgba(182, 194, 210, ${(0.88 * stAlpha).toFixed(2)})`, 0.95, 1.0, 0.5);
    }
    drawRoadTier('mountain', 'rgba(24, 34, 48, 0.85)', '#d8c5a3', 0.95, 1.4, 0.75);

    // 5. MAP ATMOSPHERIC DISTANCE FOG (Softly fades far islands while NEVER obscuring major roads, labels, or markers!)
    drawMapAtmosphericFog(playerPos);

    // 6. Important Arterials, Highways & Inter-Island Bridges (drawn crisp ABOVE atmospheric fog!)
    drawRoadTier('avenue', '#0f172a', '#d7e0ec', 1.0, 1.8, 0.95);
    drawRoadTier('highway', '#09111f', '#f8fafc', 1.05, 2.4, 1.25);

    if (worldRegistry && worldRegistry.bridges.length > 0) {
      for (let i = 0; i < worldRegistry.bridges.length; i++) {
        const br = worldRegistry.bridges[i];
        if (!br.pts || br.pts.length < 2) continue;
        fullCtx.beginPath();
        for (let k = 0; k < br.pts.length; k++) {
          const bx = worldToScreenX(br.pts[k][0]);
          const bz = worldToScreenZ(br.pts[k][1]);
          if (k === 0) fullCtx.moveTo(bx, bz);
          else fullCtx.lineTo(bx, bz);
        }
        const bPx = Math.max(3.2, (br.width / mpp) * 1.15);
        fullCtx.strokeStyle = br.subType === 'cable_stayed' ? '#f59e0b' : '#cbd5e1';
        fullCtx.lineWidth = bPx;
        fullCtx.stroke();
        fullCtx.strokeStyle = '#ffffff';
        fullCtx.lineWidth = Math.max(1.5, bPx * 0.48);
        fullCtx.stroke();
      }
    }

    // 7. Intersections & Roundabouts (progressive clarity)
    if (worldRegistry) {
      if (mpp < 12) {
        for (let i = 0; i < worldRegistry.intersections.length; i++) {
          const ix = worldRegistry.intersections[i];
          const sx = worldToScreenX(ix.x);
          const sz = worldToScreenZ(ix.z);
          if (sx < -30 || sx > viewW + 30 || sz < -30 || sz > viewH + 30) continue;
          fullCtx.fillStyle = '#334155';
          fullCtx.beginPath();
          fullCtx.arc(sx, sz, Math.max(2.5, (ix.radius * 0.85) / mpp), 0, Math.PI * 2);
          fullCtx.fill();
        }
      }
      for (let i = 0; i < worldRegistry.roundabouts.length; i++) {
        const rb = worldRegistry.roundabouts[i];
        const sx = worldToScreenX(rb.x);
        const sz = worldToScreenZ(rb.z);
        if (sx < -30 || sx > viewW + 30 || sz < -30 || sz > viewH + 30) continue;
        const outerR = Math.max(3.2, (rb.outerRadius * 0.78) / mpp);
        const innerR = Math.max(1.4, outerR * 0.48);
        fullCtx.fillStyle = '#0f172a';
        fullCtx.beginPath();
        fullCtx.arc(sx, sz, outerR + 0.9, 0, Math.PI * 2);
        fullCtx.fill();
        fullCtx.fillStyle = '#e2e8f0';
        fullCtx.beginPath();
        fullCtx.arc(sx, sz, outerR, 0, Math.PI * 2);
        fullCtx.fill();
        fullCtx.fillStyle = '#22c55e';
        fullCtx.beginPath();
        fullCtx.arc(sx, sz, innerR, 0, Math.PI * 2);
        fullCtx.fill();
      }
    }

    // 8. Landmark Markers (ALWAYS sharp above fog!)
    if (worldRegistry) {
      const landmarks = worldRegistry.landmarks;
      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        const lx = worldToScreenX(lm.x);
        const lz = worldToScreenZ(lm.z);
        if (lx < -30 || lx > viewW + 30 || lz < -30 || lz > viewH + 30) continue;

        if (lm.subType === 'lighthouse') {
          fullCtx.fillStyle = '#ef4444';
          fullCtx.strokeStyle = '#ffffff';
          fullCtx.lineWidth = 2;
          fullCtx.beginPath();
          fullCtx.arc(lx, lz, 5.5, 0, Math.PI * 2);
          fullCtx.fill();
          fullCtx.stroke();
        } else if (lm.subType === 'petrol_pump') {
          fullCtx.fillStyle = '#0f3d7a';
          fullCtx.strokeStyle = '#facc15';
          fullCtx.lineWidth = 1.8;
          fullCtx.beginPath();
          fullCtx.arc(lx, lz, 8, 0, Math.PI * 2);
          fullCtx.fill();
          fullCtx.stroke();
          fullCtx.fillStyle = '#ffffff';
          fullCtx.font = 'bold 9.5px sans-serif';
          fullCtx.textAlign = 'center';
          fullCtx.textBaseline = 'middle';
          fullCtx.fillText('⛽', lx, lz + 0.5);
        } else if (lm.subType === 'safehouse') {
          fullCtx.fillStyle = '#15803d';
          fullCtx.strokeStyle = '#fde047';
          fullCtx.lineWidth = 2.4;
          fullCtx.beginPath();
          fullCtx.arc(lx, lz, 9.5, 0, Math.PI * 2);
          fullCtx.fill();
          fullCtx.stroke();
          fullCtx.fillStyle = '#ffffff';
          fullCtx.font = 'bold 11px sans-serif';
          fullCtx.textAlign = 'center';
          fullCtx.textBaseline = 'middle';
          fullCtx.fillText('🏠', lx, lz + 0.5);
        }
      }
    }

    // 9. SmartRender active view range ring around player
    const px = worldToScreenX(playerPos.x);
    const pz = worldToScreenZ(playerPos.z);
    fullCtx.strokeStyle = '#38bdf8';
    fullCtx.lineWidth = 2;
    fullCtx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    fullCtx.beginPath();
    fullCtx.arc(px, pz, Math.max(10, viewRange / mpp), 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    // 10. Nearby active vehicles
    vehicles.forEach((v) => {
      if (!v.group.visible && !v.drivenByPlayer) return;
      const vx = worldToScreenX(v.group.position.x);
      const vz = worldToScreenZ(v.group.position.z);
      if (vx < -12 || vx > viewW + 12 || vz < -12 || vz > viewH + 12) return;
      fullCtx.fillStyle = v.category === 'truck' ? '#f59e0b' : '#ffffff';
      fullCtx.beginPath();
      fullCtx.arc(vx, vz, Math.max(2.2, Math.min(4.6, 8 / mpp)), 0, Math.PI * 2);
      fullCtx.fill();
    });

    // 11. Progressive Labels: District Labels + Island Titles when zoomed out!
    fullCtx.textAlign = 'center';
    fullCtx.textBaseline = 'middle';
    const districtList = worldRegistry ? worldRegistry.districts : DISTRICTS;
    fullCtx.font = mpp < 12 ? 'bold 12px "Segoe UI", sans-serif' : 'bold 10.5px "Segoe UI", sans-serif';
    districtList.forEach((d) => {
      const lx = worldToScreenX(d.center.x);
      const lz = worldToScreenZ(d.center.z);
      if (lx < -110 || lx > viewW + 110 || lz < -30 || lz > viewH + 30) return;
      const w = fullCtx.measureText(d.name).width + 14;
      fullCtx.fillStyle = 'rgba(11, 20, 36, 0.86)';
      fullCtx.strokeStyle = 'rgba(255, 168, 64, 0.45)';
      fullCtx.lineWidth = 1;
      fullCtx.fillRect(lx - w * 0.5, lz - 9.5, w, 19);
      fullCtx.strokeRect(lx - w * 0.5, lz - 9.5, w, 19);
      fullCtx.fillStyle = '#f8fafc';
      fullCtx.fillText(d.name, lx, lz);
    });

    // Reveal Island Titles smoothly as the player zooms out beyond District scale!
    if (mpp > 18) {
      const islAlpha = Math.max(0, Math.min(0.95, (mpp - 18) / 14));
      fullCtx.save();
      fullCtx.globalAlpha = islAlpha;
      fullCtx.font = '800 13px "Segoe UI", sans-serif';
      ISLANDS.forEach((isl) => {
        const ix = worldToScreenX(isl.center.x);
        const iz = worldToScreenZ(isl.bounds.minZ - 750);
        if (ix < -160 || ix > viewW + 160 || iz < 56 || iz > viewH - 56) return;
        const label = `${isl.name}  •  ${isl.areaKm2} KM²`;
        const w = fullCtx.measureText(label).width + 20;
        fullCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        fullCtx.fillRect(ix - w * 0.5, iz - 11, w, 22);
        fullCtx.fillStyle = '#fbbf24';
        fullCtx.fillText(label, ix, iz);
      });
      fullCtx.restore();
    }

    // 12. Player Beacon with Exact Real-Time Direction Arrow & Facing Cone
    // Three.js forward is (sin(yaw), cos(yaw)); on 2D map +X is right (East) and +Z is down (South),
    // so canvas angle atan2(cos(yaw), sin(yaw)) points +X directly along the player's true facing side!
    const mapHeadingAngle = Math.atan2(Math.cos(playerHeadingYaw), Math.sin(playerHeadingYaw));
    const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.1;

    fullCtx.save();
    fullCtx.translate(px, pz);
    fullCtx.rotate(mapHeadingAngle);

    // 12a. Soft directional field-of-view cone pointing the exact way the character/vehicle faces
    const coneGrad = fullCtx.createRadialGradient(0, 0, 5, 0, 0, 34);
    coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
    coneGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.20)');
    coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    fullCtx.fillStyle = coneGrad;
    fullCtx.beginPath();
    fullCtx.moveTo(0, 0);
    fullCtx.arc(0, 0, 34, -0.52, 0.52);
    fullCtx.closePath();
    fullCtx.fill();

    // 12b. Pulsing cyan outer location halo
    fullCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    fullCtx.beginPath();
    fullCtx.arc(0, 0, 12.5 * pulse, 0, Math.PI * 2);
    fullCtx.fill();

    // 12c. Integrated Directional Arrow Pointer fused smoothly with the Player Location Dot!
    fullCtx.fillStyle = '#38bdf8';
    fullCtx.strokeStyle = '#0f172a';
    fullCtx.lineWidth = 2.4;
    fullCtx.lineJoin = 'round';
    fullCtx.beginPath();
    fullCtx.moveTo(16.2, 0);        // Sharp forward nose tip pointing in exact facing direction
    fullCtx.lineTo(4.2, -7.2);      // Left wing shoulder
    fullCtx.lineTo(6.0, 0);         // Slight notch at dot rim
    fullCtx.lineTo(4.2, 7.2);       // Right wing shoulder
    fullCtx.closePath();
    fullCtx.fill();
    fullCtx.stroke();

    // 12d. Crisp central white player location dot with dark outline & bright forward chevron
    fullCtx.fillStyle = '#ffffff';
    fullCtx.strokeStyle = '#0f172a';
    fullCtx.lineWidth = 2.5;
    fullCtx.beginPath();
    fullCtx.arc(0, 0, 6.4, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    // Inner miniature dark-navy heading triangle inside the dot for unmistakable readability
    fullCtx.fillStyle = '#0f172a';
    fullCtx.beginPath();
    fullCtx.moveTo(4.0, 0);
    fullCtx.lineTo(-1.8, -2.8);
    fullCtx.lineTo(-1.8, 2.8);
    fullCtx.closePath();
    fullCtx.fill();

    fullCtx.restore();

    // 12e. Target lock-on ripple ring during click-to-teleport map dive
    if (diveActive) {
      const tx = worldToScreenX(diveTargetX);
      const tz = worldToScreenZ(diveTargetZ);
      const ringR = 14 + (1 - diveProgress) * 34;
      fullCtx.save();
      fullCtx.strokeStyle = `rgba(250, 204, 21, ${(0.95 * (1 - diveProgress * 0.5)).toFixed(2)})`;
      fullCtx.lineWidth = 2.8;
      fullCtx.beginPath();
      fullCtx.arc(tx, tz, ringR, 0, Math.PI * 2);
      fullCtx.stroke();
      fullCtx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      fullCtx.lineWidth = 1.8;
      fullCtx.beginPath();
      fullCtx.arc(tx, tz, Math.max(5, ringR * 0.45), 0, Math.PI * 2);
      fullCtx.stroke();
      fullCtx.restore();
    }

    // 13. Floating Minimal Bottom Status Bar (Scale Stage, Area, Live Coords)
    fullCtx.textBaseline = 'alphabetic';
    const stage = getScaleStage();
    const curDistrict = getDistrictAt(playerPos.x, playerPos.z);
    const leftText = `${stage} VIEW  •  ${curDistrict.name}  •  945 KM² WORLD`;
    fullCtx.font = 'bold 11.5px "Segoe UI", monospace';
    const lw = fullCtx.measureText(leftText).width + 26;
    fullCtx.fillStyle = 'rgba(10, 18, 32, 0.86)';
    fullCtx.fillRect(16, viewH - 42, lw, 26);
    fullCtx.strokeStyle = 'rgba(255, 153, 51, 0.45)';
    fullCtx.lineWidth = 1;
    fullCtx.strokeRect(16, viewH - 42, lw, 26);
    fullCtx.fillStyle = '#fde047';
    fullCtx.textAlign = 'left';
    fullCtx.fillText(leftText, 28, viewH - 25);

    const kx = (playerPos.x / 1000).toFixed(2);
    const kz = (playerPos.z / 1000).toFixed(2);
    const rightText = `POS (${kx} km, ${kz} km)  •  CLICK TO TELEPORT`;
    const rw = fullCtx.measureText(rightText).width + 26;
    fullCtx.fillStyle = 'rgba(10, 18, 32, 0.86)';
    fullCtx.fillRect(viewW - rw - 16, viewH - 42, rw, 26);
    fullCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    fullCtx.strokeRect(viewW - rw - 16, viewH - 42, rw, 26);
    fullCtx.fillStyle = '#38bdf8';
    fullCtx.textAlign = 'right';
    fullCtx.fillText(rightText, viewW - 28, viewH - 25);

    fullCtx.restore();
  }

  function clientToScreenCoords(clientX, clientY) {
    const rect = fullCanvas.getBoundingClientRect();
    return {
      sx: ((clientX - rect.left) / Math.max(1, rect.width)) * viewW,
      sz: ((clientY - rect.top) / Math.max(1, rect.height)) * viewH
    };
  }

  /**
   * Opens the full-screen map centered on the player's current neighbourhood
   * (NEVER auto-fits all 3 islands!).
   */
  function openAtPlayer(px, pz) {
    resizeViewport();
    camX = px;
    camZ = pz;
    targetCamX = px;
    targetCamZ = pz;
    mpp = NEIGHBOURHOOD_MPP;
    targetMpp = NEIGHBOURHOOD_MPP;
    clampCamera();
  }

  function returnToPlayer(px, pz) {
    targetCamX = px;
    targetCamZ = pz;
    targetMpp = NEIGHBOURHOOD_MPP;
    clampCamera();
  }

  function zoomBy(factor, pivotClientX = null, pivotClientY = null) {
    // factor > 1 means ZOOM IN (smaller metersPerPixel); factor < 1 means ZOOM OUT (larger mpp)
    const nextMpp = Math.max(MIN_MPP, Math.min(maxMpp, targetMpp / factor));
    if (pivotClientX !== null && pivotClientY !== null && fullCanvas) {
      const { sx, sz } = clientToScreenCoords(pivotClientX, pivotClientY);
      const worldPivotX = targetCamX + (sx - viewW * 0.5) * targetMpp;
      const worldPivotZ = targetCamZ + (sz - viewH * 0.5) * targetMpp;
      targetMpp = nextMpp;
      targetCamX = worldPivotX - (sx - viewW * 0.5) * targetMpp;
      targetCamZ = worldPivotZ - (sz - viewH * 0.5) * targetMpp;
    } else {
      targetMpp = nextMpp;
    }
    clampCamera();
    return getZoomPercent();
  }

  function setZoom(nextZoomRatio) {
    // Kept for backwards compatibility with +/- buttons
    const desiredMpp = maxMpp / Math.max(1, nextZoomRatio);
    targetMpp = Math.max(MIN_MPP, Math.min(maxMpp, desiredMpp));
    clampCamera();
    return getZoomPercent();
  }

  function panByScreenDelta(dxPx, dyPx) {
    if (!fullCanvas) return;
    const rect = fullCanvas.getBoundingClientRect();
    const scaleX = viewW / Math.max(1, rect.width);
    const scaleY = viewH / Math.max(1, rect.height);
    const dWorldX = dxPx * scaleX * mpp;
    const dWorldZ = dyPx * scaleY * mpp;
    camX -= dWorldX;
    camZ -= dWorldZ;
    targetCamX = camX;
    targetCamZ = camZ;
    clampCamera();
  }

  function centerOnWorld(wx, wz, desiredMpp = null) {
    targetCamX = wx;
    targetCamZ = wz;
    if (desiredMpp !== null) targetMpp = Math.max(MIN_MPP, Math.min(maxMpp, desiredMpp));
    clampCamera();
  }

  function resetView() {
    // Resets to full archipelago overview ONLY when user explicitly clicks the zoom-% badge
    targetCamX = (MIN_X + MAX_X) * 0.5;
    targetCamZ = (MIN_Z + MAX_Z) * 0.5;
    targetMpp = maxMpp;
    clampCamera();
  }

  function mapClickToWorld(clientX, clientY) {
    const { sx, sz } = clientToScreenCoords(clientX, clientY);
    return {
      x: Math.max(MIN_X, Math.min(MAX_X, screenToWorldX(sx))),
      z: Math.max(MIN_Z, Math.min(MAX_Z, screenToWorldZ(sz)))
    };
  }

  function startDiveZoom(wx, wz) {
    diveActive = true;
    diveStartX = camX;
    diveStartZ = camZ;
    diveStartMpp = Math.max(MIN_MPP, mpp);
    diveTargetX = wx;
    diveTargetZ = wz;
    diveProgress = 0;
  }

  function stepDiveZoom(u) {
    if (!diveActive) return;
    const t = Math.max(0, Math.min(1, u));
    diveProgress = t;
    // Fast ease-out pan onto clicked spot so it centers immediately, paired with exponential zoom straight to ground!
    const panEase = 1 - Math.pow(1 - t, 3);
    const zoomEase = t * t * (3 - 2 * t);
    camX = diveStartX + (diveTargetX - diveStartX) * panEase;
    camZ = diveStartZ + (diveTargetZ - diveStartZ) * panEase;
    targetCamX = camX;
    targetCamZ = camZ;
    // Log-linear exponential zoom gives constant optical rush speed all the way from archipelago/neighbourhood to ground!
    const logStart = Math.log(Math.max(DIVE_MIN_MPP, diveStartMpp));
    const logEnd = Math.log(DIVE_MIN_MPP);
    mpp = Math.exp(logStart + (logEnd - logStart) * zoomEase);
    targetMpp = mpp;
  }

  function endDiveZoom() {
    diveActive = false;
    diveProgress = 0;
    clampCamera();
  }

  function isAnimating() {
    return (
      diveActive ||
      Math.abs(targetCamX - camX) > 0.25 ||
      Math.abs(targetCamZ - camZ) > 0.25 ||
      Math.abs(targetMpp - mpp) > 0.008
    );
  }

  return {
    drawMinimap,
    drawFullMap,
    syncFromRegistry,
    openAtPlayer,
    returnToPlayer,
    mapClickToWorld,
    setZoom,
    zoomBy,
    panByScreenDelta,
    centerOnWorld,
    resetView,
    resizeViewport,
    startDiveZoom,
    stepDiveZoom,
    endDiveZoom,
    getZoomPercent,
    getScaleStage,
    isAnimating
  };
}
