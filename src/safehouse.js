import * as THREE from 'three';
import { getTerrainHeight } from './islandTerrain.js';
import { getPlasterBumpTexture } from './textures.js';

// Player Safehouse location on a dead-flat plot inside the Residency district!
export const SAFEHOUSE_POS = { x: 3260, z: -2280, rotY: 0 };

const FLOOR0_Y = 0.08;
const FLOOR1_Y = 3.68; // 3.60m floor-to-floor height
const ROOF_Y = 7.28;
const STAIR_STEPS = 15;
const STAIR_Z_START = -0.70;
const STAIR_Z_END = -5.20;
const STAIR_X_CENTER = -0.55;
const STAIR_HALF_W = 0.92;

function makeNameplateTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b1f0e';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHARMA NIVAS', 256, 62);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('2 BHK  •  RESIDENCY SAFEHOUSE', 256, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTileTexture(colorA = '#e7e2d8', colorB = '#d8d2c6') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the Player's 2-Floor 2BHK Indian Safehouse + Attached 2-Vehicle Garage inside Residency!
 * - Ground Floor: Spacious Hall (Spawn/Respawn), Kitchen, Bedroom 1 (BHK #1), 15-Step Marble Staircase, Attached Garage
 * - Top Floor: Upper Lounge & Stairwell Railing, Master Bedroom 2 (BHK #2), Open Terrace over Garage
 * - 5 Interactive Hinged Doors with 3D Brass Lever Handles (supporting exact Push-In & Pull-Out hand animations!)
 */
export function buildResidencySafehouse(parentGroup) {
  const { x, z } = SAFEHOUSE_POS;
  const baseY = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  parentGroup.add(group);

  // Materials
  const plasterBump = getPlasterBumpTexture();
  const extWallMat = new THREE.MeshStandardMaterial({ color: 0xf5e6d3, bumpMap: plasterBump, bumpScale: 0.055, roughness: 0.84 });
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, bumpMap: plasterBump, bumpScale: 0.035, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
  const marbleTex = makeFloorTileTexture('#efeae0', '#e3dcd0');
  const floorMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.42 });
  const garageFloorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  const drivewayMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.62 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.58 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.42
  });
  const stairMarbleMat = new THREE.MeshStandardMaterial({ color: 0xe2ddd4, roughness: 0.36 });
  const stairRiserMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.82 });
  const bedSheet1Mat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 });
  const bedSheet2Mat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.25 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.82 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
  const greenPlantMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

  // Collision boxes stored per floor: { floor: 0 | 1 | -1 (both), minX, maxX, minZ, maxZ, doorRef?: door }
  const wallColliders = [];
  const doors = [];

  function addWallBox(minX, maxX, minZ, maxZ, yBottom, yTop, mat = extWallMat, floor = 0, addCollider = true) {
    const w = maxX - minX;
    const h = yTop - yBottom;
    const d = maxZ - minZ;
    if (w <= 0.01 || h <= 0.01 || d <= 0.01) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((minX + maxX) * 0.5, (yBottom + yTop) * 0.5, (minZ + maxZ) * 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (addCollider) {
      wallColliders.push({ floor, minX, maxX, minZ, maxZ });
    }
    return mesh;
  }

  /**
   * Builds an interactive hinged teak door with brass lever handles on BOTH faces!
   * axis: 'x' (wall runs along X, door spans X from hinge to hinge+width, swings toward inwardSign * Z)
   *       'z' (wall runs along Z, door spans Z from hinge to hinge+width, swings toward inwardSign * X)
   */
  function addHingedDoor({
    id, label, floor, floorY, axis, hingeX, hingeZ, width = 1.38, height = 2.34, inwardNormal
  }) {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, floorY, hingeZ);
    group.add(pivot);

    // Door frame lintel above doorway
    const doorTopY = floorY + height;
    const ceilY = floorY + 3.60;
    if (axis === 'x') {
      addWallBox(hingeX, hingeX + width, hingeZ - 0.14, hingeZ + 0.14, doorTopY, ceilY, extWallMat, floor, false);
    } else {
      addWallBox(hingeX - 0.14, hingeX + 0.14, hingeZ, hingeZ + width, doorTopY, ceilY, extWallMat, floor, false);
    }

    // Solid carved Indian teak door leaf inside pivot!
    // In pivot local space: leaf extends along +X (when axis === 'x') or +Z (when axis === 'z')
    const leafThick = 0.08;
    const leafGeo = axis === 'x'
      ? new THREE.BoxGeometry(width - 0.04, height - 0.04, leafThick)
      : new THREE.BoxGeometry(leafThick, height - 0.04, width - 0.04);
    const leaf = new THREE.Mesh(leafGeo, woodMat);
    if (axis === 'x') {
      leaf.position.set(width * 0.5, height * 0.5, 0);
    } else {
      leaf.position.set(0, height * 0.5, width * 0.5);
    }
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    // Decorative recessed wood trim panels
    const panelGeo = axis === 'x'
      ? new THREE.BoxGeometry(width * 0.65, height * 0.34, leafThick + 0.02)
      : new THREE.BoxGeometry(leafThick + 0.02, height * 0.34, width * 0.65);
    [height * 0.28, height * 0.70].forEach((py) => {
      const pMesh = new THREE.Mesh(panelGeo, darkWoodMat);
      if (axis === 'x') pMesh.position.set(width * 0.5, py, 0);
      else pMesh.position.set(0, py, width * 0.5);
      pivot.add(pMesh);
    });

    // Brass Lever Handles on BOTH front & back faces of the door!
    const handleDist = width - 0.20;
    const handleY = 1.02;
    [-1, 1].forEach((face) => {
      const plate = new THREE.Mesh(
        axis === 'x' ? new THREE.BoxGeometry(0.06, 0.18, 0.018) : new THREE.BoxGeometry(0.018, 0.18, 0.06),
        brassMat
      );
      const lever = new THREE.Mesh(
        axis === 'x' ? new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8) : new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8),
        brassMat
      );
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), brassMat);

      if (axis === 'x') {
        plate.position.set(handleDist, handleY, face * (leafThick * 0.5 + 0.01));
        neck.rotation.x = Math.PI / 2;
        neck.position.set(handleDist, handleY, face * (leafThick * 0.5 + 0.04));
        lever.rotation.z = Math.PI / 2;
        lever.position.set(handleDist - 0.055, handleY, face * (leafThick * 0.5 + 0.072));
      } else {
        plate.position.set(face * (leafThick * 0.5 + 0.01), handleY, handleDist);
        neck.rotation.z = Math.PI / 2;
        neck.position.set(face * (leafThick * 0.5 + 0.04), handleY, handleDist);
        lever.rotation.x = Math.PI / 2;
        lever.position.set(face * (leafThick * 0.5 + 0.072), handleY, handleDist - 0.055);
      }
      pivot.add(plate, neck, lever);
    });

    // Determine exact rotation.y sign that swings the door leaf INWARD along inwardNormal!
    // Three.js +Y rotation: (+X -> -Z), (+Z -> +X)
    let openSign = 1;
    if (axis === 'x') {
      // +X leaf rotated by +theta moves toward -Z; rotated by -theta moves toward +Z!
      openSign = inwardNormal.z < 0 ? 1 : -1;
    } else {
      // +Z leaf rotated by +theta moves toward +X; rotated by -theta moves toward -X!
      openSign = inwardNormal.x > 0 ? 1 : -1;
    }

    const centerLocal = axis === 'x'
      ? new THREE.Vector3(hingeX + width * 0.5, floorY, hingeZ)
      : new THREE.Vector3(hingeX, floorY, hingeZ + width * 0.5);

    const doorObj = {
      id,
      label,
      floor,
      floorY,
      axis,
      hingeLocal: new THREE.Vector3(hingeX, floorY, hingeZ),
      centerLocal,
      width,
      handleDist,
      handleY,
      inwardNormal: inwardNormal.clone().normalize(),
      openSign,
      pivot,
      openAngle: 0,
      targetAngle: 0,
      isOpen: false,
      autoCloseTimer: 0,
      getHandleWorld(faceSign = 1, out = new THREE.Vector3()) {
        // Compute exact 3D world position of the brass lever handle at current pivot.rotation.y!
        const ang = pivot.rotation.y;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        let lx, lz;
        if (axis === 'x') {
          const rx = handleDist - 0.04;
          const rz = faceSign * 0.085;
          lx = hingeX + rx * cosA + rz * sinA;
          lz = hingeZ - rx * sinA + rz * cosA;
        } else {
          const rx = faceSign * 0.085;
          const rz = handleDist - 0.04;
          lx = hingeX + rx * cosA + rz * sinA;
          lz = hingeZ - rx * sinA + rz * cosA;
        }
        return out.set(x + lx, baseY + floorY + handleY, z + lz);
      }
    };

    // Active collider when door is closed (automatically bypassed once door opens!)
    const colBox = axis === 'x'
      ? { floor, minX: hingeX, maxX: hingeX + width, minZ: hingeZ - 0.14, maxZ: hingeZ + 0.14, doorRef: doorObj }
      : { floor, minX: hingeX - 0.14, maxX: hingeX + 0.14, minZ: hingeZ, maxZ: hingeZ + width, doorRef: doorObj };
    wallColliders.push(colBox);
    doors.push(doorObj);
    return doorObj;
  }

  // ===========================================================================
  // 1. COMPOUND BASE, DRIVEWAY, GROUND FLOOR SLAB & GARAGE SLAB
  // ===========================================================================
  // Smooth concrete compound pad + front driveway leading straight out from Garage & Front Porch!
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 10.5), drivewayMat);
  driveway.position.set(3.8, -0.01, 10.2);
  driveway.receiveShadow = true;
  group.add(driveway);

  // Main House Ground Floor Marble Slab (14m × 12m, top at dy = 0.08)
  const gFloorSlab = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.24, 12.2), floorMat);
  gFloorSlab.position.set(0, FLOOR0_Y - 0.12, 0);
  gFloorSlab.receiveShadow = true;
  group.add(gFloorSlab);

  // Front Entrance Porch Canopy + Nameplate ("SHARMA NIVAS - 2 BHK")
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 2.2), stairMarbleMat);
  porchFloor.position.set(-2.2, FLOOR0_Y - 0.11, 7.0);
  porchFloor.receiveShadow = true;
  group.add(porchFloor);

  const porchCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 2.4), trimMat);
  porchCanopy.position.set(-2.2, 3.25, 7.05);
  porchCanopy.castShadow = true;
  group.add(porchCanopy);
  [-4.2, -0.2].forEach((px) => {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.15, 10), extWallMat);
    pCol.position.set(px, 1.65, 7.9);
    pCol.castShadow = true;
    group.add(pCol);
    wallColliders.push({ floor: 0, minX: px - 0.22, maxX: px + 0.22, minZ: 7.68, maxZ: 8.12 });
  });

  const nameBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.78, 0.08),
    new THREE.MeshStandardMaterial({ map: makeNameplateTexture(), roughness: 0.4 })
  );
  nameBoard.position.set(-2.2, 3.25, 8.28);
  group.add(nameBoard);

  // Attached Garage Concrete Floor (`x ∈ [7.0, 14.6], z ∈ [-4.6, +3.4]`, flush at dy = 0.08!)
  const garageSlab = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.24, 8.2), garageFloorMat);
  garageSlab.position.set(10.8, FLOOR0_Y - 0.12, -0.6);
  garageSlab.receiveShadow = true;
  group.add(garageSlab);

  // Garage Exterior Walls (Back z=-4.6, Right x=14.6, Front Header Beam over wide open archway z=+3.4!)
  addWallBox(7.0, 14.7, -4.75, -4.45, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(14.45, 14.75, -4.6, 3.55, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  // Front garage lintel beam (high enough for cars, SUVs & bikes to drive right out!)
  addWallBox(7.0, 14.7, 3.28, 3.56, FLOOR0_Y + 2.75, FLOOR1_Y, extWallMat, 0, false);
  // Decorative rolled-up steel shutter box above garage opening
  const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.34, 0.34), metalMat);
  shutterBox.position.set(10.8, FLOOR0_Y + 2.84, 3.42);
  group.add(shutterBox);
  // Garage Roof Slab (also acts as the Open Upper Terrace floor at dy = 3.68!)
  const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.24, 8.3), floorMat);
  garageRoof.position.set(10.8, FLOOR1_Y - 0.12, -0.6);
  garageRoof.castShadow = true;
  garageRoof.receiveShadow = true;
  group.add(garageRoof);

  // Garage Interior Workbench & Warm Ceiling Lights
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.72), darkWoodMat);
  bench.position.set(10.8, FLOOR0_Y + 0.46, -4.05);
  group.add(bench);
  [9.2, 12.4].forEach((gx) => {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.14), lampGlowMat);
    tube.position.set(gx, FLOOR1_Y - 0.22, -0.6);
    group.add(tube);
  });

  // ===========================================================================
  // 2. GROUND FLOOR WALLS, ROOMS (HALL, KITCHEN, BHK #1) & HINGED DOORS
  // ===========================================================================
  // Exterior West Wall (x = -7.0) & North Back Wall (z = -6.0)
  addWallBox(-7.15, -6.85, -6.15, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(-7.15, 7.15, -6.15, -5.85, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);

  // Exterior South Front Wall (z = +6.0) with MAIN ENTRY DOORWAY at x ∈ [-2.95, -1.55]!
  addWallBox(-7.15, -2.95, 5.85, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(-1.55, 7.15, 5.85, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  // Front Window Glass accents
  [-5.1, 2.2, 4.6].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.35, 0.34), glassMat);
    win.position.set(wx, FLOOR0_Y + 1.65, 6.0);
    group.add(win);
  });

  // Exterior East Wall (x = +7.0) with INTERNAL GARAGE DOORWAY at z ∈ [+1.50, +2.88]!
  addWallBox(6.85, 7.15, -6.15, 1.50, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);
  addWallBox(6.85, 7.15, 2.88, 6.15, FLOOR0_Y, FLOOR1_Y, extWallMat, 0);

  // Kitchen South Partition (z = -0.20, x ∈ [-7.0, -1.6], wide open archway x ∈ [-4.8, -2.4]!)
  addWallBox(-6.9, -4.8, -0.32, -0.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(-2.4, -1.55, -0.32, -0.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(-4.8, -2.4, -0.32, -0.08, FLOOR0_Y + 2.45, FLOOR1_Y, intWallMat, 0, false);
  // Kitchen East Partition separating Kitchen from Staircase (x = -1.55, z ∈ [-6.0, -0.2])
  addWallBox(-1.67, -1.45, -6.0, -0.20, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);

  // Bedroom 1 (Ground Floor BHK #1: x ∈ [2.0, 7.0], z ∈ [-6.0, +1.0])
  // South partition (z = +1.0, x ∈ [2.0, 7.0])
  addWallBox(2.0, 7.0, 0.88, 1.12, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  // West partition (x = +2.0, z ∈ [-6.0, +1.0]) with BEDROOM 1 DOORWAY at z ∈ [-1.90, -0.52]!
  addWallBox(1.88, 2.12, -6.0, -1.90, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);
  addWallBox(1.88, 2.12, -0.52, 1.08, FLOOR0_Y, FLOOR1_Y, intWallMat, 0);

  // Interactive Ground Floor Hinged Doors!
  addHingedDoor({
    id: 'door_main',
    label: 'Main Hall Door',
    floor: 0,
    floorY: FLOOR0_Y,
    axis: 'x',
    hingeX: -2.95,
    hingeZ: 6.0,
    width: 1.40,
    inwardNormal: new THREE.Vector3(0, 0, -1) // Swings INWARD (-Z) into the Hall!
  });

  addHingedDoor({
    id: 'door_bhk1',
    label: 'Bedroom 1 Door',
    floor: 0,
    floorY: FLOOR0_Y,
    axis: 'z',
    hingeX: 2.0,
    hingeZ: -1.90,
    width: 1.38,
    inwardNormal: new THREE.Vector3(1, 0, 0) // Swings INWARD (+X) into Bedroom 1!
  });

  addHingedDoor({
    id: 'door_garage',
    label: 'Garage Door',
    floor: 0,
    floorY: FLOOR0_Y,
    axis: 'z',
    hingeX: 7.0,
    hingeZ: 1.50,
    width: 1.38,
    inwardNormal: new THREE.Vector3(1, 0, 0) // Swings INWARD (+X) into the Attached Garage!
  });

  // --- GROUND FLOOR FURNITURE (Hall Sofa, TV Unit, Kitchen Counter, Bedroom 1 Bed & Wardrobe) ---
  // Hall L-Shaped Sofa + Cushions + Coffee Table + TV Unit
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.44, 0.92), sofaMat);
  sofaBase.position.set(-5.2, FLOOR0_Y + 0.22, 3.2);
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.56, 0.22), sofaMat);
  sofaBack.position.set(-5.2, FLOOR0_Y + 0.62, 3.55);
  group.add(sofaBack);
  [-6.0, -5.2, -4.4].forEach((cx) => {
    const csh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.16), cushionMat);
    csh.position.set(cx, FLOOR0_Y + 0.58, 3.32);
    group.add(csh);
  });
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.8), darkWoodMat);
  coffeeTable.position.set(-5.2, FLOOR0_Y + 0.21, 1.9);
  group.add(coffeeTable);
  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.44), darkWoodMat);
  tvStand.position.set(-5.2, FLOOR0_Y + 0.26, 0.25);
  group.add(tvStand);
  const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 0.06), graniteMat);
  tvScreen.position.set(-5.2, FLOOR0_Y + 1.15, 0.18);
  group.add(tvScreen);
  wallColliders.push({ floor: 0, minX: -6.7, maxX: -3.7, minZ: 2.7, maxZ: 3.8 });
  wallColliders.push({ floor: 0, minX: -6.0, maxX: -4.4, minZ: 1.45, maxZ: 2.35 });

  // Kitchen Granite Countertop, Stove & Fridge
  const kCounter1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.88, 0.72), graniteMat);
  kCounter1.position.set(-4.4, FLOOR0_Y + 0.44, -5.45);
  group.add(kCounter1);
  const kCounter2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 3.6), graniteMat);
  kCounter2.position.set(-6.45, FLOOR0_Y + 0.44, -3.5);
  group.add(kCounter2);
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.95, 0.82), metalMat);
  fridge.position.set(-2.15, FLOOR0_Y + 0.975, -5.35);
  group.add(fridge);
  wallColliders.push({ floor: 0, minX: -6.9, maxX: -1.7, minZ: -5.9, maxZ: -5.0 });
  wallColliders.push({ floor: 0, minX: -6.9, maxX: -6.0, minZ: -5.4, maxZ: -1.6 });

  // Bedroom 1 Double Bed + Wardrobe
  const bed1Frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 2.2), woodMat);
  bed1Frame.position.set(5.45, FLOOR0_Y + 0.24, -4.3);
  group.add(bed1Frame);
  const bed1Mattress = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 2.04), bedSheet1Mat);
  bed1Mattress.position.set(5.45, FLOOR0_Y + 0.58, -4.3);
  group.add(bed1Mattress);
  [4.95, 5.95].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.38), pillowMat);
    pil.position.set(px, FLOOR0_Y + 0.76, -5.05);
    group.add(pil);
  });
  const ward1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.2, 1.9), darkWoodMat);
  ward1.position.set(6.45, FLOOR0_Y + 1.1, -0.4);
  group.add(ward1);
  wallColliders.push({ floor: 0, minX: 4.35, maxX: 6.6, minZ: -5.5, maxZ: -3.1 });
  wallColliders.push({ floor: 0, minX: 6.0, maxX: 6.9, minZ: -1.4, maxZ: 0.6 });

  // ===========================================================================
  // 3. 15-STEP MARBLE STAIRCASE (Ground Hall -> Top Floor Landing!)
  // ===========================================================================
  const stepRise = (FLOOR1_Y - FLOOR0_Y) / STAIR_STEPS; // 0.24m
  const stepRun = (STAIR_Z_START - STAIR_Z_END) / STAIR_STEPS; // 0.30m
  const stairWidth = STAIR_HALF_W * 2; // 1.84m

  for (let i = 0; i < STAIR_STEPS; i++) {
    const topY = FLOOR0_Y + (i + 1) * stepRise;
    const zFront = STAIR_Z_START - i * stepRun;
    const zBack = zFront - stepRun;

    // Solid marble step block (riser + tread)
    const riser = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, stepRise, stepRun), stairRiserMat);
    riser.position.set(STAIR_X_CENTER, topY - stepRise * 0.5, (zFront + zBack) * 0.5);
    riser.castShadow = true;
    riser.receiveShadow = true;
    group.add(riser);

    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairWidth + 0.04, 0.04, stepRun + 0.03), stairMarbleMat);
    tread.position.set(STAIR_X_CENTER, topY - 0.015, (zFront + zBack) * 0.5);
    tread.receiveShadow = true;
    group.add(tread);
  }

  // Sleek Wooden Handrail along the RIGHT side of the staircase (x = +0.36)
  const railLen = Math.hypot(STAIR_Z_START - STAIR_Z_END, FLOOR1_Y - FLOOR0_Y);
  const railAngle = Math.atan2(FLOOR1_Y - FLOOR0_Y, STAIR_Z_START - STAIR_Z_END);
  const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, railLen), darkWoodMat);
  handrail.position.set(STAIR_X_CENTER + STAIR_HALF_W - 0.04, (FLOOR0_Y + FLOOR1_Y) * 0.5 + 0.92, (STAIR_Z_START + STAIR_Z_END) * 0.5);
  handrail.rotation.x = railAngle;
  group.add(handrail);
  for (let p = 0; p <= 5; p++) {
    const t = p / 5;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.94, 8), metalMat);
    post.position.set(
      STAIR_X_CENTER + STAIR_HALF_W - 0.04,
      FLOOR0_Y + t * (FLOOR1_Y - FLOOR0_Y) + 0.47,
      THREE.MathUtils.lerp(STAIR_Z_START, STAIR_Z_END, t)
    );
    group.add(post);
  }
  // Staircase right-side guard collider on ground floor so player enters cleanly at bottom landing (z = -0.70)
  wallColliders.push({ floor: 0, minX: 0.34, maxX: 0.54, minZ: -5.25, maxZ: -1.10 });

  // ===========================================================================
  // 4. TOP FLOOR (1ST FLOOR) SLAB WITH EXACT STAIRWELL CUTOUT + ROOMS (BHK #2!)
  // ===========================================================================
  // Build Top Floor Slab in 4 clean pieces surrounding the stairwell cutout (`x ∈ [-1.52, +0.42], z ∈ [-5.20, -0.55]`)!
  function addSlabPiece(minX, maxX, minZ, maxZ) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.24, maxZ - minZ), floorMat);
    m.position.set((minX + maxX) * 0.5, FLOOR1_Y - 0.12, (minZ + maxZ) * 0.5);
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  }
  addSlabPiece(-7.1, -1.52, -6.1, 6.1); // West strip
  addSlabPiece(0.42, 7.1, -6.1, 6.1);   // East strip
  addSlabPiece(-1.52, 0.42, -6.1, -5.20); // North top landing strip!
  addSlabPiece(-1.52, 0.42, -0.55, 6.1);  // South upper lounge strip!

  // Top Floor Stairwell Safety Railing (West, East & South edges of cutout; North edge z=-5.20 stays open!)
  const railH = 0.98;
  // South railing (z = -0.55)
  addWallBox(-1.54, 0.44, -0.60, -0.48, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);
  // West railing (x = -1.52)
  addWallBox(-1.58, -1.46, -5.20, -0.55, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);
  // East railing (x = +0.42)
  addWallBox(0.36, 0.48, -5.20, -0.55, FLOOR1_Y, FLOOR1_Y + railH, glassMat, 1);

  // Top Floor Exterior Walls
  addWallBox(-7.15, -6.85, -6.15, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1); // West
  addWallBox(-7.15, 7.15, -6.15, -5.85, FLOOR1_Y, ROOF_Y, extWallMat, 1); // North
  addWallBox(-7.15, 7.15, 5.85, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1);   // South front
  // East Wall (x = +7.0) with TERRACE / BALCONY DOORWAY at z ∈ [+2.85, +4.23]!
  addWallBox(6.85, 7.15, -6.15, 2.85, FLOOR1_Y, ROOF_Y, extWallMat, 1);
  addWallBox(6.85, 7.15, 4.23, 6.15, FLOOR1_Y, ROOF_Y, extWallMat, 1);

  // Top Floor Master Bedroom 2 (BHK #2: x ∈ [2.0, 7.0], z ∈ [-6.0, +2.0])
  addWallBox(2.0, 7.0, 1.88, 2.12, FLOOR1_Y, ROOF_Y, intWallMat, 1); // South wall of BHK #2
  // West wall of BHK #2 (x = +2.0) with BEDROOM 2 DOORWAY at z ∈ [-0.20, +1.18]!
  addWallBox(1.88, 2.12, -6.0, -0.20, FLOOR1_Y, ROOF_Y, intWallMat, 1);
  addWallBox(1.88, 2.12, 1.18, 2.08, FLOOR1_Y, ROOF_Y, intWallMat, 1);

  // Interactive Top Floor Hinged Doors!
  addHingedDoor({
    id: 'door_bhk2',
    label: 'Master Bedroom 2 Door',
    floor: 1,
    floorY: FLOOR1_Y,
    axis: 'z',
    hingeX: 2.0,
    hingeZ: -0.20,
    width: 1.38,
    inwardNormal: new THREE.Vector3(1, 0, 0) // Swings INWARD (+X) into Master Bedroom 2!
  });

  addHingedDoor({
    id: 'door_balcony',
    label: 'Terrace Balcony Door',
    floor: 1,
    floorY: FLOOR1_Y,
    axis: 'z',
    hingeX: 7.0,
    hingeZ: 2.85,
    width: 1.38,
    inwardNormal: new THREE.Vector3(1, 0, 0) // Swings OUTWARD (+X) onto the Open Terrace!
  });

  // Top Floor Open Terrace Parapet Railing (above Attached Garage: x ∈ [7.0, 14.6], z ∈ [-4.6, +3.4])
  addWallBox(7.0, 14.65, -4.65, -4.45, FLOOR1_Y, FLOOR1_Y + 1.05, extWallMat, 1);
  addWallBox(14.45, 14.65, -4.65, 3.45, FLOOR1_Y, FLOOR1_Y + 1.05, extWallMat, 1);
  addWallBox(7.0, 14.65, 3.25, 3.45, FLOOR1_Y, FLOOR1_Y + 1.05, extWallMat, 1);
  // Potted Plants on the Terrace!
  [[13.8, -3.8], [13.8, 2.6]].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.45, 10), trimMat);
    pot.position.set(px, FLOOR1_Y + 0.225, pz);
    group.add(pot);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), greenPlantMat);
    bush.position.set(px, FLOOR1_Y + 0.72, pz);
    group.add(bush);
  });

  // Top Floor Master Bedroom 2 Furniture (King Bed, Study Desk & Wardrobe)
  const bed2Frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.50, 2.3), darkWoodMat);
  bed2Frame.position.set(5.35, FLOOR1_Y + 0.25, -4.1);
  group.add(bed2Frame);
  const bed2Mat = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 2.14), bedSheet2Mat);
  bed2Mat.position.set(5.35, FLOOR1_Y + 0.60, -4.1);
  group.add(bed2Mat);
  [4.8, 5.9].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.4), pillowMat);
    pil.position.set(px, FLOOR1_Y + 0.78, -4.9);
    group.add(pil);
  });
  const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.76, 0.72), woodMat);
  studyDesk.position.set(4.5, FLOOR1_Y + 0.38, 1.35);
  group.add(studyDesk);
  wallColliders.push({ floor: 1, minX: 4.15, maxX: 6.55, minZ: -5.35, maxZ: -2.9 });
  wallColliders.push({ floor: 1, minX: 3.65, maxX: 5.35, minZ: 0.95, maxZ: 1.8 });

  // Top Floor Lounge Seating
  const upSofa = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.46, 0.88), sofaMat);
  upSofa.position.set(-4.6, FLOOR1_Y + 0.23, 4.9);
  group.add(upSofa);
  wallColliders.push({ floor: 1, minX: -5.85, maxX: -3.35, minZ: 4.4, maxZ: 5.45 });

  // Main House Roof Slab + Decorative Indian Roof Parapet & Water Tank
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.28, 12.5), extWallMat);
  roofSlab.position.set(0, ROOF_Y + 0.14, 0);
  roofSlab.castShadow = true;
  group.add(roofSlab);
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(14.7, 0.62, 12.7), trimMat);
  roofParapet.position.set(0, ROOF_Y + 0.55, 0);
  // Warm interior ceiling lamps on both floors
  [[-3.2, 2.5], [4.5, -2.5], [-4.2, -3.0]].forEach(([lx, lz]) => {
    [FLOOR1_Y - 0.18, ROOF_Y - 0.08].forEach((ly) => {
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), lampGlowMat);
      bulb.position.set(lx, ly, lz);
      group.add(bulb);
    });
  });

  // ===========================================================================
  // 5. MULTI-FLOOR HEIGHT, STAIRCASE STEP SAMPLER & INTERIOR COLLISION API!
  // ===========================================================================
  function getFloorInfo(wx, wz, currentY) {
    const lx = wx - x;
    const lz = wz - z;
    // Fast bounding reject
    if (lx < -7.5 || lx > 15.0 || lz < -6.5 || lz > 8.5) return null;

    const curDy = currentY - baseY;

    // 1. Check Staircase ramp zone (`lx ∈ [-1.52, +0.42]`, `lz ∈ [-5.35, -0.55]`)
    if (lx >= -1.52 && lx <= 0.42 && lz >= STAIR_Z_END - 0.18 && lz <= STAIR_Z_START + 0.18) {
      const t = THREE.MathUtils.clamp((STAIR_Z_START - lz) / (STAIR_Z_START - STAIR_Z_END), 0, 1);
      const stairDy = FLOOR0_Y + t * (FLOOR1_Y - FLOOR0_Y);
      return {
        y: baseY + stairDy,
        onStairs: t > 0.01 && t < 0.99,
        stairT: t,
        stepFloat: t * STAIR_STEPS,
        floor: t > 0.55 ? 1 : 0
      };
    }

    // 2. Check Top Floor / Terrace (when player is upstairs `curDy >= 2.25`)
    const inHouse = lx >= -7.1 && lx <= 7.1 && lz >= -6.1 && lz <= 6.1;
    const inGarage = lx >= 7.0 && lx <= 14.6 && lz >= -4.6 && lz <= 3.4;
    if ((inHouse || inGarage) && curDy >= 2.25) {
      return {
        y: baseY + FLOOR1_Y,
        onStairs: false,
        stairT: 0,
        stepFloat: 0,
        floor: 1
      };
    }

    // 3. Ground Floor / Attached Garage / Front Porch
    const inPorch = lx >= -4.6 && lx <= 0.2 && lz >= 5.9 && lz <= 8.2;
    if (inHouse || inGarage || inPorch) {
      return {
        y: baseY + FLOOR0_Y,
        onStairs: false,
        stairT: 0,
        stepFloat: 0,
        floor: 0
      };
    }

    return null;
  }

  function resolveInteriorCollisions(pos, radius, skipDoorId = null) {
    const lx = pos.x - x;
    const lz = pos.z - z;
    if (lx < -8.5 || lx > 16.0 || lz < -7.5 || lz > 9.5) return;

    const dy = pos.y - baseY;
    const curFloor = dy >= 2.35 ? 1 : 0;

    for (let i = 0; i < wallColliders.length; i++) {
      const c = wallColliders[i];
      if (c.floor !== curFloor && c.floor !== -1) continue;
      if (c.doorRef) {
        if (c.doorRef.id === skipDoorId) continue;
        // Once hinged door swings open > 0.55 rad, doorway is 100% passable!
        if (Math.abs(c.doorRef.openAngle) > 0.55) continue;
      }

      const cx = THREE.MathUtils.clamp(pos.x - x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(pos.z - z, c.minZ, c.maxZ);
      const dx = (pos.x - x) - cx;
      const dz = (pos.z - z) - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          const dL = Math.abs((pos.x - x) - c.minX);
          const dR = Math.abs(c.maxX - (pos.x - x));
          const dT = Math.abs((pos.z - z) - c.minZ);
          const dB = Math.abs(c.maxZ - (pos.z - z));
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) pos.x = x + c.minX - radius;
          else if (m === dR) pos.x = x + c.maxX + radius;
          else if (m === dT) pos.z = z + c.minZ - radius;
          else pos.z = z + c.maxZ + radius;
        }
      }
    }
  }

  function updateDoors(dt, playerWorldPos, activeDoorAnimId = null) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.id === activeDoorAnimId) continue;
      if (d.isOpen) {
        const dwx = x + d.centerLocal.x;
        const dwz = z + d.centerLocal.z;
        const dist = Math.hypot(playerWorldPos.x - dwx, playerWorldPos.z - dwz);
        if (dist > 2.8) {
          d.autoCloseTimer += dt;
          if (d.autoCloseTimer > 2.2) {
            d.isOpen = false;
            d.targetAngle = 0;
            d.autoCloseTimer = 0;
          }
        } else {
          d.autoCloseTimer = 0;
        }
      }
      d.openAngle = THREE.MathUtils.lerp(d.openAngle, d.targetAngle, Math.min(1, dt * 7));
      d.pivot.rotation.y = d.openAngle;
    }
  }

  function findNearestClosedDoor(playerWorldPos, maxDist = 2.05) {
    const dy = playerWorldPos.y - baseY;
    const curFloor = dy >= 2.35 ? 1 : 0;
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.floor !== curFloor || d.isOpen) continue;
      const dwx = x + d.centerLocal.x;
      const dwz = z + d.centerLocal.z;
      const dist = Math.hypot(playerWorldPos.x - dwx, playerWorldPos.z - dwz);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  // Exact Spawn & Respawn Coordinates inside the Main Hall + Garage Vehicle Initial Spawn Coordinates!
  const hallSpawnPos = new THREE.Vector3(x - 2.2, baseY + FLOOR0_Y, z + 2.6);
  const garageBikeSpawn = { x: x + 9.1, y: baseY + FLOOR0_Y, z: z - 0.4, rotY: 0 };
  const garageCarSpawn = { x: x + 12.2, y: baseY + FLOOR0_Y, z: z - 0.6, rotY: 0 };
  const sphere = new THREE.Sphere(new THREE.Vector3(x + 3.5, baseY + 4, z), 24);

  return {
    x,
    z,
    baseY,
    group,
    sphere,
    doors,
    hallSpawnPos,
    garageBikeSpawn,
    garageCarSpawn,
    getFloorInfo,
    resolveInteriorCollisions,
    updateDoors,
    findNearestClosedDoor
  };
}
