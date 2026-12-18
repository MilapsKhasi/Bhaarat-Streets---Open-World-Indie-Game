import { WORLD_HALF, DISTRICTS } from './cityData.js';
import { getLandMask, getTerrainHeight, getTerrainColor } from './islandTerrain.js';
import { PETROL_PUMP_LOCATIONS } from './petrolPump.js';
import { SAFEHOUSE_POS } from './safehouse.js';

/**
 * Renders the TRUE 12.4 km × 12.4 km Bhaarat Streets 3D Island Terrain, Coastline,
 * Shallow Turquoise Coves, Directional Hill-Shading, Winding Central River,
 * Curved 3D Highways, Landmarks & All 8 Districts directly from the live 3D geography engine!
 */
export function createMapRenderer({ mapRoadPolylines = [] } = {}) {
  const fullCanvas = document.getElementById('fullmap-canvas');
  const fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;

  const SIZE = 680;
  const TERRAIN_SIZE = 1024; // High-res offscreen terrain relief so zooming to 500% stays sharp!
  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 5.0; // 500% maximum zoom!

  const staticTerrain = document.createElement('canvas');
  staticTerrain.width = TERRAIN_SIZE;
  staticTerrain.height = TERRAIN_SIZE;
  const sctx = staticTerrain.getContext('2d');

  // Interactive pan & zoom camera state (in base 0..SIZE map coordinates)
  let zoom = 1.0;
  let centerX = SIZE * 0.5;
  let centerZ = SIZE * 0.5;

  const worldToBase = (val) => ((val + WORLD_HALF) / (WORLD_HALF * 2)) * SIZE;
  const baseToWorld = (b) => ((b / SIZE) * 2 - 1) * WORLD_HALF;

  // Convert base map coordinate (0..SIZE) -> current screen canvas pixel (0..SIZE)
  const baseToScreenX = (bx) => (bx - centerX) * zoom + SIZE * 0.5;
  const baseToScreenZ = (bz) => (bz - centerZ) * zoom + SIZE * 0.5;
  const worldToScreenX = (wx) => baseToScreenX(worldToBase(wx));
  const worldToScreenZ = (wz) => baseToScreenZ(worldToBase(wz));
  const worldLenToScreen = (len) => (len / (WORLD_HALF * 2)) * SIZE * zoom;

  function clampView() {
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
    const halfView = SIZE / (2 * zoom);
    centerX = Math.max(halfView, Math.min(SIZE - halfView, centerX));
    centerZ = Math.max(halfView, Math.min(SIZE - halfView, centerZ));
  }

  function buildTrueIslandTerrain() {
    const imgData = sctx.createImageData(TERRAIN_SIZE, TERRAIN_SIZE);
    const data = imgData.data;

    // Sample 512×512 height grid (2px per terrain texel) for crisp relief shading even at 500% zoom!
    const gridN = TERRAIN_SIZE / 2;
    const hGrid = new Float32Array(gridN * gridN);
    const lmGrid = new Float32Array(gridN * gridN);
    const stepWorld = (WORLD_HALF * 2) / gridN;

    for (let gy = 0; gy < gridN; gy++) {
      const wz = ((gy * 2 / TERRAIN_SIZE) * 2 - 1) * WORLD_HALF;
      for (let gx = 0; gx < gridN; gx++) {
        const wx = ((gx * 2 / TERRAIN_SIZE) * 2 - 1) * WORLD_HALF;
        const idx = gy * gridN + gx;
        lmGrid[idx] = getLandMask(wx, wz);
        hGrid[idx] = getTerrainHeight(wx, wz);
      }
    }

    for (let gy = 0; gy < gridN; gy++) {
      const py = gy * 2;
      const wz = ((py / TERRAIN_SIZE) * 2 - 1) * WORLD_HALF;
      for (let gx = 0; gx < gridN; gx++) {
        const px = gx * 2;
        const wx = ((px / TERRAIN_SIZE) * 2 - 1) * WORLD_HALF;
        const idx = gy * gridN + gx;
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
            const shallow = Math.max(0, Math.min(1, (h + 11.5) / 10.5));
            r = Math.round(10 + shallow * 38);
            g = Math.round(62 + shallow * 124);
            b = Math.round(112 + shallow * 102);
          }
        } else {
          const hL = hGrid[gy * gridN + Math.max(0, gx - 1)];
          const hR = hGrid[gy * gridN + Math.min(gridN - 1, gx + 1)];
          const hU = hGrid[Math.max(0, gy - 1) * gridN + gx];
          const hD = hGrid[Math.min(gridN - 1, gy + 1) * gridN + gx];
          const dhdx = (hR - hL) / (stepWorld * 2);
          const dhdz = (hD - hU) / (stepWorld * 2);
          const slope = Math.hypot(dhdx, dhdz);

          const col = getTerrainColor(wx, wz, h, lm, slope);
          const shade = Math.max(0.72, Math.min(1.24, 1.0 - dhdx * 0.65 - dhdz * 0.65 + Math.min(0.14, h * 0.0022)));
          r = Math.min(255, Math.round(col[0] * 255 * shade));
          g = Math.min(255, Math.round(col[1] * 255 * shade));
          b = Math.min(255, Math.round(col[2] * 255 * shade));
        }

        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const pIdx = ((py + dy) * TERRAIN_SIZE + (px + dx)) * 4;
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

  buildTrueIslandTerrain();

  function drawMinimap() {}

  function drawFullMap(playerPos, vehicles, viewRange = 380) {
    if (!fullCtx) return;
    clampView();

    fullCtx.clearRect(0, 0, SIZE, SIZE);

    // 1. Draw zoomed & panned terrain slice from high-res offscreen terrain canvas
    const viewSpanBase = SIZE / zoom;
    const srcScale = TERRAIN_SIZE / SIZE;
    const sx0 = (centerX - viewSpanBase * 0.5) * srcScale;
    const sz0 = (centerZ - viewSpanBase * 0.5) * srcScale;
    const sSpan = viewSpanBase * srcScale;
    fullCtx.drawImage(staticTerrain, sx0, sz0, sSpan, sSpan, 0, 0, SIZE, SIZE);

    // 2. Draw razor-sharp tiered vector Curved 3D Road Network (Streets -> Avenues -> Highways on top!)
    fullCtx.lineCap = 'round';
    fullCtx.lineJoin = 'round';
    const roadScale = Math.pow(zoom, 0.58);
    const drawTier = (tierFilter, outerColor, innerColor, outerMul, innerMul, minOuter, minInner) => {
      for (let r = 0; r < mapRoadPolylines.length; r++) {
        const road = mapRoadPolylines[r];
        if (road.pts.length < 2) continue;
        const tier = road.tier || (road.width >= 15 ? 'highway' : 'avenue');
        if (tier !== tierFilter) continue;

        fullCtx.beginPath();
        for (let idx = 0; idx < road.pts.length; idx++) {
          const rx = worldToScreenX(road.pts[idx][0]);
          const rz = worldToScreenZ(road.pts[idx][1]);
          if (idx === 0) fullCtx.moveTo(rx, rz);
          else fullCtx.lineTo(rx, rz);
        }
        fullCtx.strokeStyle = outerColor;
        fullCtx.lineWidth = Math.max(minOuter, road.width * outerMul * roadScale);
        fullCtx.stroke();

        fullCtx.strokeStyle = innerColor;
        fullCtx.lineWidth = Math.max(minInner, road.width * innerMul * roadScale);
        fullCtx.stroke();
      }
    };
    drawTier('street', 'rgba(15, 23, 42, 0.78)', 'rgba(156, 168, 184, 0.88)', 0.14, 0.072, 1.35, 0.65);
    drawTier('avenue', '#1e293b', '#cbd5e1', 0.20, 0.10, 2.0, 1.0);
    drawTier('highway', '#0f172a', '#f1f5f9', 0.25, 0.125, 2.8, 1.45);

    // 3. Draw Airport Runways in vector screen space
    fullCtx.save();
    fullCtx.translate(worldToScreenX(-2150), worldToScreenZ(2690));
    fullCtx.rotate(0.14);
    fullCtx.fillStyle = '#334155';
    const rwLen = worldLenToScreen(2250);
    const rwWid = Math.max(7, worldLenToScreen(56));
    fullCtx.fillRect(-rwLen * 0.5, -rwWid * 0.5, rwLen, rwWid);
    fullCtx.restore();

    // 4. Lighthouse & SE Coastal Fort Landmarks
    const lhX = worldToScreenX(5160);
    const lhZ = worldToScreenZ(-340);
    fullCtx.fillStyle = '#ef4444';
    fullCtx.beginPath();
    fullCtx.arc(lhX, lhZ, 5.5, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.strokeStyle = '#ffffff';
    fullCtx.lineWidth = 2;
    fullCtx.stroke();

    const ftX = worldToScreenX(4320);
    const ftZ = worldToScreenZ(4120);
    fullCtx.fillStyle = '#f97316';
    fullCtx.beginPath();
    fullCtx.arc(ftX, ftZ, 5, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.strokeStyle = '#fef08a';
    fullCtx.lineWidth = 1.6;
    fullCtx.stroke();

    // 5. Render-Master active view range circle around player
    const px = worldToScreenX(playerPos.x);
    const pz = worldToScreenZ(playerPos.z);
    fullCtx.strokeStyle = '#38bdf8';
    fullCtx.lineWidth = 2;
    fullCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    fullCtx.beginPath();
    fullCtx.arc(px, pz, Math.max(12, worldLenToScreen(viewRange)), 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    // 6. Active nearby vehicles
    vehicles.forEach((v) => {
      if (!v.group.visible && !v.drivenByPlayer) return;
      const vx = worldToScreenX(v.group.position.x);
      const vz = worldToScreenZ(v.group.position.z);
      if (vx < -10 || vx > SIZE + 10 || vz < -10 || vz > SIZE + 10) return;
      fullCtx.fillStyle = v.category === 'truck' ? '#f59e0b' : '#ffffff';
      fullCtx.beginPath();
      fullCtx.arc(vx, vz, Math.min(4.2, 2.3 + (zoom - 1) * 0.45), 0, Math.PI * 2);
      fullCtx.fill();
    });

    // 7. Crisp District Labels (always readable screen-space font size at any zoom!)
    fullCtx.font = 'bold 11px "Segoe UI", sans-serif';
    fullCtx.textAlign = 'center';
    fullCtx.textBaseline = 'middle';
    DISTRICTS.forEach((d) => {
      const lx = worldToScreenX(d.center.x);
      const lz = worldToScreenZ(d.center.z);
      if (lx < -80 || lx > SIZE + 80 || lz < -30 || lz > SIZE + 30) return;
      const w = fullCtx.measureText(d.name).width + 12;
      fullCtx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      fullCtx.fillRect(lx - w * 0.5, lz - 9, w, 17);
      fullCtx.fillStyle = '#ffffff';
      fullCtx.fillText(d.name, lx, lz);
    });

    // 8. Petrol Pump station markers (⛽)
    PETROL_PUMP_LOCATIONS.forEach((st) => {
      const sx = worldToScreenX(st.x);
      const sz = worldToScreenZ(st.z);
      if (sx < -20 || sx > SIZE + 20 || sz < -20 || sz > SIZE + 20) return;
      fullCtx.fillStyle = '#0f3d7a';
      fullCtx.strokeStyle = '#facc15';
      fullCtx.lineWidth = 2;
      fullCtx.beginPath();
      fullCtx.arc(sx, sz, 8, 0, Math.PI * 2);
      fullCtx.fill();
      fullCtx.stroke();
      fullCtx.fillStyle = '#ffffff';
      fullCtx.font = 'bold 9.5px sans-serif';
      fullCtx.textAlign = 'center';
      fullCtx.textBaseline = 'middle';
      fullCtx.fillText('⛽', sx, sz + 0.5);
    });

    // 9. Player's 2BHK Residency Safehouse marker (🏠)
    {
      const hx = worldToScreenX(SAFEHOUSE_POS.x);
      const hz = worldToScreenZ(SAFEHOUSE_POS.z);
      if (hx >= -20 && hx <= SIZE + 20 && hz >= -20 && hz <= SIZE + 20) {
        fullCtx.fillStyle = '#15803d';
        fullCtx.strokeStyle = '#fde047';
        fullCtx.lineWidth = 2.5;
        fullCtx.beginPath();
        fullCtx.arc(hx, hz, 9, 0, Math.PI * 2);
        fullCtx.fill();
        fullCtx.stroke();
        fullCtx.fillStyle = '#ffffff';
        fullCtx.font = 'bold 10.5px sans-serif';
        fullCtx.textAlign = 'center';
        fullCtx.textBaseline = 'middle';
        fullCtx.fillText('🏠', hx, hz + 0.5);
      }
    }

    // 10. Player Beacon
    fullCtx.fillStyle = '#ffffff';
    fullCtx.strokeStyle = '#0f172a';
    fullCtx.lineWidth = 2.5;
    fullCtx.beginPath();
    fullCtx.arc(px, pz, 6.2, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    // 11. Pinned HUD Scale, Live Zoom % & Player Coordinates Footer
    fullCtx.textBaseline = 'alphabetic';
    fullCtx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    fullCtx.fillRect(12, 646, 250, 22);
    fullCtx.fillStyle = '#fde047';
    fullCtx.font = 'bold 11px monospace';
    fullCtx.textAlign = 'left';
    fullCtx.fillText(`12.4 × 12.4 KM • ZOOM ${Math.round(zoom * 100)}%`, 18, 661);

    const kx = (playerPos.x / 1000).toFixed(2);
    const kz = (playerPos.z / 1000).toFixed(2);
    fullCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    fullCtx.fillRect(486, 646, 182, 22);
    fullCtx.fillStyle = '#38bdf8';
    fullCtx.font = 'bold 11px monospace';
    fullCtx.textAlign = 'right';
    fullCtx.fillText(`POS: (${kx}km, ${kz}km)`, 660, 661);
  }

  function clientToCanvasCoords(clientX, clientY) {
    const rect = fullCanvas.getBoundingClientRect();
    return {
      cx: ((clientX - rect.left) / Math.max(1, rect.width)) * SIZE,
      cz: ((clientY - rect.top) / Math.max(1, rect.height)) * SIZE
    };
  }

  function setZoom(nextZoom, pivotClientX = null, pivotClientY = null) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    if (pivotClientX !== null && pivotClientY !== null && fullCanvas) {
      const { cx, cz } = clientToCanvasCoords(pivotClientX, pivotClientY);
      // World base point currently under the cursor/pinch midpoint
      const basePivotX = centerX + (cx - SIZE * 0.5) / zoom;
      const basePivotZ = centerZ + (cz - SIZE * 0.5) / zoom;
      zoom = clamped;
      // Keep that exact map spot pinned right under the cursor/pinch!
      centerX = basePivotX - (cx - SIZE * 0.5) / zoom;
      centerZ = basePivotZ - (cz - SIZE * 0.5) / zoom;
    } else {
      zoom = clamped;
    }
    clampView();
    return Math.round(zoom * 100);
  }

  function zoomBy(factor, pivotClientX = null, pivotClientY = null) {
    return setZoom(zoom * factor, pivotClientX, pivotClientY);
  }

  function panByScreenDelta(dxPx, dyPx) {
    if (!fullCanvas) return;
    const rect = fullCanvas.getBoundingClientRect();
    const scaleX = SIZE / Math.max(1, rect.width);
    const scaleY = SIZE / Math.max(1, rect.height);
    centerX -= (dxPx * scaleX) / zoom;
    centerZ -= (dyPx * scaleY) / zoom;
    clampView();
  }

  function centerOnWorld(wx, wz, targetZoom = null) {
    if (targetZoom !== null) zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    centerX = worldToBase(wx);
    centerZ = worldToBase(wz);
    clampView();
  }

  function resetView() {
    zoom = MIN_ZOOM;
    centerX = SIZE * 0.5;
    centerZ = SIZE * 0.5;
    clampView();
  }

  function getZoomPercent() {
    return Math.round(zoom * 100);
  }

  function mapClickToWorld(clientX, clientY) {
    const { cx, cz } = clientToCanvasCoords(clientX, clientY);
    const bx = centerX + (cx - SIZE * 0.5) / zoom;
    const bz = centerZ + (cz - SIZE * 0.5) / zoom;
    return {
      x: Math.max(-WORLD_HALF, Math.min(WORLD_HALF, baseToWorld(bx))),
      z: Math.max(-WORLD_HALF, Math.min(WORLD_HALF, baseToWorld(bz)))
    };
  }

  return {
    drawMinimap,
    drawFullMap,
    mapClickToWorld,
    setZoom,
    zoomBy,
    panByScreenDelta,
    centerOnWorld,
    resetView,
    getZoomPercent
  };
}
