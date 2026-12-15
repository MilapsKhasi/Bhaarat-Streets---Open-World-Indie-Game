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
  const staticFull = document.createElement('canvas');
  staticFull.width = SIZE;
  staticFull.height = SIZE;
  const sctx = staticFull.getContext('2d');

  const toFull = (val) => ((val + WORLD_HALF) / (WORLD_HALF * 2)) * SIZE;
  const scaleFull = (len) => (len / (WORLD_HALF * 2)) * SIZE;

  function buildTrueIslandMap() {
    const imgData = sctx.createImageData(SIZE, SIZE);
    const data = imgData.data;

    // Pre-sample height grid at 2px steps (340×340) for crisp directional relief shading & cliff slope!
    const gridN = SIZE / 2;
    const hGrid = new Float32Array(gridN * gridN);
    const lmGrid = new Float32Array(gridN * gridN);
    const stepWorld = (WORLD_HALF * 2) / gridN;

    for (let gy = 0; gy < gridN; gy++) {
      const wz = ((gy * 2 / SIZE) * 2 - 1) * WORLD_HALF;
      for (let gx = 0; gx < gridN; gx++) {
        const wx = ((gx * 2 / SIZE) * 2 - 1) * WORLD_HALF;
        const idx = gy * gridN + gx;
        lmGrid[idx] = getLandMask(wx, wz);
        hGrid[idx] = getTerrainHeight(wx, wz);
      }
    }

    for (let gy = 0; gy < gridN; gy++) {
      const py = gy * 2;
      const wz = ((py / SIZE) * 2 - 1) * WORLD_HALF;
      for (let gx = 0; gx < gridN; gx++) {
        const px = gx * 2;
        const wx = ((px / SIZE) * 2 - 1) * WORLD_HALF;
        const idx = gy * gridN + gx;
        const lm = lmGrid[idx];
        const h = hGrid[idx];

        let r, g, b;
        if (h <= 0.08) {
          // Deep Ocean Navy -> Turquoise Coastal Shallows -> Crisp White Shoreline Surf!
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
          // Crisp NW directional sunlight hill-shading for dramatic 3D topographic relief on the map!
          const shade = Math.max(0.72, Math.min(1.24, 1.0 - dhdx * 0.65 - dhdz * 0.65 + Math.min(0.14, h * 0.0022)));
          r = Math.min(255, Math.round(col[0] * 255 * shade));
          g = Math.min(255, Math.round(col[1] * 255 * shade));
          b = Math.min(255, Math.round(col[2] * 255 * shade));
        }

        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const pIdx = ((py + dy) * SIZE + (px + dx)) * 4;
            data[pIdx] = r;
            data[pIdx + 1] = g;
            data[pIdx + 2] = b;
            data[pIdx + 3] = 255;
          }
        }
      }
    }
    sctx.putImageData(imgData, 0, 0);

    // Draw actual curved 3D Road Splines & Bridges!
    sctx.lineCap = 'round';
    sctx.lineJoin = 'round';
    mapRoadPolylines.forEach((road) => {
      if (road.pts.length < 2) return;
      sctx.strokeStyle = '#1e293b';
      sctx.lineWidth = Math.max(2.5, road.width * 0.24);
      sctx.beginPath();
      road.pts.forEach(([x, z], idx) => {
        if (idx === 0) sctx.moveTo(toFull(x), toFull(z));
        else sctx.lineTo(toFull(x), toFull(z));
      });
      sctx.stroke();

      sctx.strokeStyle = road.width >= 16 ? '#e2e8f0' : '#94a3b8';
      sctx.lineWidth = Math.max(1.2, road.width * 0.11);
      sctx.stroke();
    });

    // Draw Airport Runways on map
    sctx.save();
    sctx.translate(toFull(-2150), toFull(2690));
    sctx.rotate(0.14);
    sctx.fillStyle = '#334155';
    sctx.fillRect(-scaleFull(1125), -4, scaleFull(2250), 8);
    sctx.restore();

    // Draw Lighthouse marker on Eastern Headland
    sctx.fillStyle = '#ef4444';
    sctx.beginPath();
    sctx.arc(toFull(5160), toFull(-340), 5, 0, Math.PI * 2);
    sctx.fill();
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 2;
    sctx.stroke();

    // Draw SE Coastal Fort/Temple marker
    sctx.fillStyle = '#f97316';
    sctx.beginPath();
    sctx.arc(toFull(4320), toFull(4120), 4.5, 0, Math.PI * 2);
    sctx.fill();
    sctx.strokeStyle = '#fef08a';
    sctx.lineWidth = 1.6;
    sctx.stroke();

    // District Labels matching Reference Map!
    sctx.font = 'bold 11px "Segoe UI", sans-serif';
    sctx.textAlign = 'center';
    DISTRICTS.forEach((d) => {
      const lx = toFull(d.center.x);
      const lz = toFull(d.center.z);
      const w = sctx.measureText(d.name).width + 12;
      sctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      sctx.fillRect(lx - w * 0.5, lz - 9, w, 16);
      sctx.fillStyle = '#ffffff';
      sctx.fillText(d.name, lx, lz + 3);
    });

    // Scale label
    sctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    sctx.fillRect(12, 646, 176, 22);
    sctx.fillStyle = '#fde047';
    sctx.font = 'bold 11px monospace';
    sctx.textAlign = 'left';
    sctx.fillText('ISLAND: 12.4 KM × 12.4 KM', 18, 661);
  }

  buildTrueIslandMap();

  function drawMinimap() {}

  function drawFullMap(playerPos, vehicles, viewRange = 380) {
    if (!fullCtx) return;
    fullCtx.clearRect(0, 0, SIZE, SIZE);
    fullCtx.drawImage(staticFull, 0, 0);

    const px = toFull(playerPos.x);
    const pz = toFull(playerPos.z);

    // Render-Master active view range circle
    fullCtx.strokeStyle = '#38bdf8';
    fullCtx.lineWidth = 2;
    fullCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    fullCtx.beginPath();
    fullCtx.arc(px, pz, Math.max(12, scaleFull(viewRange)), 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    // Active nearby vehicles
    vehicles.forEach((v) => {
      if (!v.group.visible && !v.drivenByPlayer) return;
      fullCtx.fillStyle = v.category === 'truck' ? '#f59e0b' : '#ffffff';
      fullCtx.beginPath();
      fullCtx.arc(toFull(v.group.position.x), toFull(v.group.position.z), 2.5, 0, Math.PI * 2);
      fullCtx.fill();
    });

    // Petrol Pump station markers (⛽)
    PETROL_PUMP_LOCATIONS.forEach((st) => {
      const sx = toFull(st.x);
      const sz = toFull(st.z);
      fullCtx.fillStyle = '#0f3d7a';
      fullCtx.strokeStyle = '#facc15';
      fullCtx.lineWidth = 2;
      fullCtx.beginPath();
      fullCtx.arc(sx, sz, 7.5, 0, Math.PI * 2);
      fullCtx.fill();
      fullCtx.stroke();
      fullCtx.fillStyle = '#ffffff';
      fullCtx.font = 'bold 9px sans-serif';
      fullCtx.textAlign = 'center';
      fullCtx.textBaseline = 'middle';
      fullCtx.fillText('⛽', sx, sz + 0.5);
    });

    // Player's 2BHK Residency Safehouse marker (🏠)
    {
      const hx = toFull(SAFEHOUSE_POS.x);
      const hz = toFull(SAFEHOUSE_POS.z);
      fullCtx.fillStyle = '#15803d';
      fullCtx.strokeStyle = '#fde047';
      fullCtx.lineWidth = 2.5;
      fullCtx.beginPath();
      fullCtx.arc(hx, hz, 8.5, 0, Math.PI * 2);
      fullCtx.fill();
      fullCtx.stroke();
      fullCtx.fillStyle = '#ffffff';
      fullCtx.font = 'bold 10px sans-serif';
      fullCtx.textAlign = 'center';
      fullCtx.textBaseline = 'middle';
      fullCtx.fillText('🏠', hx, hz + 0.5);
    }

    // Player beacon
    fullCtx.fillStyle = '#ffffff';
    fullCtx.strokeStyle = '#0f172a';
    fullCtx.lineWidth = 2.5;
    fullCtx.beginPath();
    fullCtx.arc(px, pz, 6, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();

    const kx = (playerPos.x / 1000).toFixed(2);
    const kz = (playerPos.z / 1000).toFixed(2);
    fullCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    fullCtx.fillRect(486, 646, 182, 22);
    fullCtx.fillStyle = '#38bdf8';
    fullCtx.font = 'bold 11px monospace';
    fullCtx.textAlign = 'right';
    fullCtx.fillText(`POS: (${kx}km, ${kz}km)`, 660, 661);
  }

  function mapClickToWorld(clientX, clientY) {
    const rect = fullCanvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width;
    const nz = (clientY - rect.top) / rect.height;
    return {
      x: (nx * 2 - 1) * WORLD_HALF,
      z: (nz * 2 - 1) * WORLD_HALF
    };
  }

  return { drawMinimap, drawFullMap, mapClickToWorld };
}
