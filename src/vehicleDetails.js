import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  getDashboardTexture,
  getDashboardBumpTexture,
  getTireTreadTexture,
  getLeatherBumpTexture,
  getBrushedMetalBumpTexture,
  getBikeDecalTexture,
  getBikeMeterTexture
} from './textures.js';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

// Shared PBR materials for procedural details (reused across all vehicles for minimal shader switches!)
const tireTreadTex = getTireTreadTexture();
const dashColorTex = getDashboardTexture();
const dashBumpTex = getDashboardBumpTexture();
const leatherBumpTex = getLeatherBumpTexture();
const brushedMetalBumpTex = getBrushedMetalBumpTexture();

export const VEH_MATS = {
  tire: new THREE.MeshStandardMaterial({
    color: 0x16171a,
    bumpMap: tireTreadTex,
    bumpScale: 0.062,
    roughness: 0.90,
    metalness: 0.05
  }),
  rim: new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.012,
    roughness: 0.18,
    metalness: 0.90,
    envMapIntensity: 1.45
  }),
  chrome: new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.96,
    envMapIntensity: 1.55
  }),
  steel: new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.022,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.3
  }),
  alloyEngine: new THREE.MeshStandardMaterial({
    color: 0x64748b,
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.028,
    roughness: 0.34,
    metalness: 0.80,
    envMapIntensity: 1.2
  }),
  darkMetal: new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.016,
    roughness: 0.40,
    metalness: 0.70,
    envMapIntensity: 1.15
  }),
  mattePlastic: new THREE.MeshStandardMaterial({
    color: 0x17181c,
    bumpMap: leatherBumpTex,
    bumpScale: 0.014,
    roughness: 0.86,
    metalness: 0.06
  }),
  panelSeam: new THREE.MeshStandardMaterial({
    color: 0x0b0c0e,
    roughness: 0.95,
    metalness: 0.0
  }),
  seatLeather: new THREE.MeshStandardMaterial({
    color: 0x262220,
    bumpMap: leatherBumpTex,
    bumpScale: 0.028,
    roughness: 0.78,
    metalness: 0.06
  }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x102030,
    transparent: true,
    opacity: 0.42,
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide
  }),
  clearLens: new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.38,
    roughness: 0.04,
    metalness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.5
  }),
  mirrorGlass: new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.03,
    metalness: 0.98,
    envMapIntensity: 1.8
  }),
  reflector: new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.10,
    metalness: 0.95,
    envMapIntensity: 1.6
  }),
  caliperRed: new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.45
  }),
  dashFace: new THREE.MeshStandardMaterial({
    map: dashColorTex,
    bumpMap: dashBumpTex,
    bumpScale: 0.015,
    roughness: 0.72,
    metalness: 0.08
  }),
  interiorDark: new THREE.MeshStandardMaterial({
    color: 0x1c1e24,
    roughness: 0.88,
    metalness: 0.05
  }),
  interiorProxy: new THREE.MeshBasicMaterial({
    color: 0x0d1015
  }),
  needleRed: new THREE.MeshBasicMaterial({
    color: 0xff3b30
  }),
  reverseLens: new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.2
  })
};

/**
 * Glossy PBR clearcoat vehicle paint (realistic specular clearcoat reflection without heavy cost!)
 */
export function makeClearcoatPaint(colorHex, roughness = 0.22, metalness = 0.30) {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness,
    metalness,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.35
  });
}

/**
 * Helper: safely normalizes & merges an array of { geo, pos, rot, scale } into ONE BufferGeometry.
 * Slashes draw calls dramatically while keeping full procedural detail!
 */
export function buildMergedMesh(parts, material, { castShadow = true, receiveShadow = true, name = '' } = {}) {
  const prepared = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p || !p.geo) continue;
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes (like tangent/color) so mergeGeometries never rejects mismatched schemas
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    _pos.set(p.pos ? p.pos[0] : 0, p.pos ? p.pos[1] : 0, p.pos ? p.pos[2] : 0);
    _euler.set(p.rot ? p.rot[0] : 0, p.rot ? p.rot[1] : 0, p.rot ? p.rot[2] : 0, 'XYZ');
    _quat.setFromEuler(_euler);
    _scale.set(p.scale ? p.scale[0] : 1, p.scale ? p.scale[1] : 1, p.scale ? p.scale[2] : 1);
    _mat4.compose(_pos, _quat, _scale);
    g.applyMatrix4(_mat4);
    prepared.push(g);
  }
  if (prepared.length === 0) return null;
  const merged = mergeGeometries(prepared, false);
  for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (name) mesh.name = name;
  return mesh;
}

/**
 * Helper: InstancedMesh builder for repeated spokes, bolts & lug nuts (1 draw call for 16+ parts!)
 */
export function buildInstancedMesh(geometry, material, transforms, { castShadow = false, receiveShadow = false, name = '' } = {}) {
  const inst = new THREE.InstancedMesh(geometry, material, transforms.length);
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    _pos.set(t.pos ? t.pos[0] : 0, t.pos ? t.pos[1] : 0, t.pos ? t.pos[2] : 0);
    _euler.set(t.rot ? t.rot[0] : 0, t.rot ? t.rot[1] : 0, t.rot ? t.rot[2] : 0, 'XYZ');
    _quat.setFromEuler(_euler);
    _scale.set(t.scale ? t.scale[0] : 1, t.scale ? t.scale[1] : 1, t.scale ? t.scale[2] : 1);
    _mat4.compose(_pos, _quat, _scale);
    inst.setMatrixAt(i, _mat4);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  if (name) inst.name = name;
  return inst;
}

// Shared unit geometries for InstancedMesh spokes & bolts (allocated ONCE globally!)
const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * REALISTIC PROCEDURAL WHEEL WITH TREADED TYRE, RIM, INSTANCED SPOKES, INSTANCED LUG BOLTS & BRAKE DISC!
 * Pivot is strictly at exact wheel axle center (0, 0, 0), so bottom of tyre rests at exact y = -radius.
 */
export function buildDetailedWheel({
  radius = 0.36,
  width = 0.22,
  isBike = false,
  hubColor = null,
  withBrakeDisc = false,
  brakeSide = 1,
  wheelStyle = 'wire' // 'wire' (16 chrome wire spokes) | 'alloy5' (5-spoke black/silver commuter alloy!)
} = {}) {
  const wg = new THREE.Group();
  wg.name = isBike ? 'BikeWheel' : 'VehicleWheel';

  // 1. Treaded Tire (merged tread cylinder + rounded sidewall tori so tire looks genuinely curved & meaty!)
  const tubeR = Math.min(width * 0.42, radius * 0.24);
  const torusR = radius - tubeR;
  const tireParts = [
    { geo: new THREE.CylinderGeometry(radius, radius, width * 0.62, 20), rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.TorusGeometry(torusR, tubeR, 8, 20), pos: [width * 0.18, 0, 0], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.TorusGeometry(torusR, tubeR, 8, 20), pos: [-width * 0.18, 0, 0], rot: [0, Math.PI / 2, 0] }
  ];
  const tireMesh = buildMergedMesh(tireParts, VEH_MATS.tire, { castShadow: true, receiveShadow: true, name: 'Tire' });
  wg.add(tireMesh);
  tireParts.forEach((p) => p.geo.dispose());

  // 2. Alloy Rim Barrel + Inner Hub (merged into 1 mesh!)
  const rimR = radius * (isBike ? 0.68 : 0.60);
  const rimMaterial = hubColor ? makeClearcoatPaint(hubColor, 0.28, 0.55) : VEH_MATS.rim;
  const rimParts = [
    { geo: new THREE.TorusGeometry(rimR, radius * 0.055, 7, 18), pos: [width * 0.34, 0, 0], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.TorusGeometry(rimR, radius * 0.055, 7, 18), pos: [-width * 0.34, 0, 0], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, width * 0.72, 16, 1, true), rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(radius * 0.20, radius * 0.20, width * 0.92, 12), rot: [0, 0, Math.PI / 2] }
  ];
  const rimMesh = buildMergedMesh(rimParts, rimMaterial, { castShadow: false, receiveShadow: true, name: 'AlloyRim' });
  wg.add(rimMesh);
  rimParts.forEach((p) => p.geo.dispose());

  // 3. Instanced Spokes (16 chrome wire spokes for Classic/Enfield OR 5 sculpted alloy spokes for Splendor/Shine & Cars!)
  if (isBike && wheelStyle === 'alloy5') {
    const spokeTransforms = [];
    const spokeCount = 5;
    const spokeLen = rimR * 0.86;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const midR = rimR * 0.48;
      spokeTransforms.push({
        pos: [0, Math.cos(a) * midR, Math.sin(a) * midR],
        rot: [a, 0, 0],
        scale: [width * 0.36, spokeLen, radius * 0.085]
      });
    }
    wg.add(buildInstancedMesh(unitBoxGeo, rimMaterial, spokeTransforms, { name: 'CommuterAlloySpokes' }));
  } else if (isBike) {
    const spokeTransforms = [];
    const spokeCount = 16;
    const spokeLen = rimR * 0.84;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const side = (i % 2 === 0 ? 1 : -1) * width * 0.14;
      const midR = rimR * 0.52;
      spokeTransforms.push({
        pos: [side, Math.cos(a) * midR, Math.sin(a) * midR],
        rot: [a, 0, (i % 2 === 0 ? -0.14 : 0.14)],
        scale: [0.0055, spokeLen, 0.0055]
      });
    }
    wg.add(buildInstancedMesh(unitCylGeo, VEH_MATS.chrome, spokeTransforms, { name: 'BikeSpokes' }));
  } else {
    const spokeTransforms = [];
    const spokeCount = 5;
    const spokeLen = rimR * 0.82;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const midR = rimR * 0.48;
      spokeTransforms.push({
        pos: [0, Math.cos(a) * midR, Math.sin(a) * midR],
        rot: [a, 0, 0],
        scale: [width * 0.78, spokeLen, radius * 0.11]
      });
    }
    wg.add(buildInstancedMesh(unitBoxGeo, rimMaterial, spokeTransforms, { name: 'AlloySpokes' }));
  }

  // 4. Instanced Chrome Hub Bolts / Lug Nuts (5 on each face!)
  const boltTransforms = [];
  const boltCount = 5;
  const boltR = radius * 0.135;
  const boltSize = Math.max(0.010, radius * 0.036);
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    boltTransforms.push({
      pos: [width * 0.47, Math.cos(a) * boltR, Math.sin(a) * boltR],
      rot: [0, 0, Math.PI / 2],
      scale: [boltSize, 0.022, boltSize]
    });
    boltTransforms.push({
      pos: [-width * 0.47, Math.cos(a) * boltR, Math.sin(a) * boltR],
      rot: [0, 0, Math.PI / 2],
      scale: [boltSize, 0.022, boltSize]
    });
  }
  wg.add(buildInstancedMesh(unitCylGeo, VEH_MATS.chrome, boltTransforms, { name: 'LugBolts' }));

  // 5. Ventilated Steel Brake Disc (mounted cleanly on hub inside rim!)
  if (withBrakeDisc) {
    const discR = radius * (isBike ? 0.48 : 0.44);
    const discParts = [
      { geo: new THREE.CylinderGeometry(discR, discR, 0.014, 16), pos: [brakeSide * (width * 0.44), 0, 0], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(discR * 0.56, discR * 0.56, 0.018, 12), pos: [brakeSide * (width * 0.44), 0, 0], rot: [0, 0, Math.PI / 2] }
    ];
    const discMesh = buildMergedMesh(discParts, VEH_MATS.steel, { castShadow: false, receiveShadow: false, name: 'BrakeDisc' });
    wg.add(discMesh);
    discParts.forEach((p) => p.geo.dispose());
  }

  return wg;
}

/**
 * Helper: creates a helical spring TubeGeometry between yTop and yBot for realistic motorcycle shock absorbers!
 */
function makeHelicalSpringGeo(radius = 0.028, height = 0.30, turns = 7, wireR = 0.006) {
  const pts = [];
  const steps = turns * 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, (t - 0.5) * height, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, wireR, 5, false);
}

/**
 * HIGHLY DETAILED PROCEDURAL MOTORCYCLE KIT (Zero external 3D models, merged static sub-meshes!)
 * Adds tubular steel frame, finned air-cooled engine, dual helical rear shocks, chain & sprockets,
 * Lathe teardrop fuel tank, contoured dual saddle, swept exhaust header+silencer, headlight reflector+lens,
 * brake caliper & mudguard brackets — all strictly inside bodyGroup / steeringAssembly / frontForkLower!
 */
export function buildBikeDetailedKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint) {
  // 1. TUBULAR STEEL FRAME + REAR SWINGARM + MUDGUARD STAYS (merged into 1 darkMetal mesh — ZERO floating parts!)
  const frameParts = [
    // Steering head tube (connects cleanly to steeringAssembly at (0, 0.96, 0.44))
    { geo: new THREE.CylinderGeometry(0.030, 0.032, 0.24, 10), pos: [0, 0.90, 0.43], rot: [-0.36, 0, 0] },
    // Backbone spine tube under tank
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), pos: [0, 0.85, 0.16], rot: [1.34, 0, 0] },
    // Front twin cradle downtubes from head tube down under engine
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), pos: [0.09, 0.56, 0.30], rot: [0.46, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), pos: [-0.09, 0.56, 0.30], rot: [0.46, 0, 0] },
    // Lower cradle rails beneath engine
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8), pos: [0.09, 0.29, 0.00], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8), pos: [-0.09, 0.29, 0.00], rot: [Math.PI / 2, 0, 0] },
    // Vertical seat downtubes behind engine
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.50, 8), pos: [0.08, 0.54, -0.22], rot: [-0.15, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.50, 8), pos: [-0.08, 0.54, -0.22], rot: [-0.15, 0, 0] },
    // Rear subframe rails supporting seat & taillight
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8), pos: [0.11, 0.75, -0.56], rot: [Math.PI / 2 + 0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8), pos: [-0.11, 0.75, -0.56], rot: [Math.PI / 2 + 0.06, 0, 0] },
    // Rear swingarm forks connecting engine pivot (-0.22) cleanly to rear axle (-0.72, y=0.35)!
    { geo: new THREE.BoxGeometry(0.028, 0.044, 0.54), pos: [0.115, 0.35, -0.47] },
    { geo: new THREE.BoxGeometry(0.028, 0.044, 0.54), pos: [-0.115, 0.35, -0.47] },
    // Side battery & tool boxes under saddle (fills mid-body cleanly!)
    { geo: new THREE.BoxGeometry(0.26, 0.24, 0.26), pos: [0, 0.58, -0.32] },
    // Rear license plate bracket + mud flap attaching rear plate cleanly to fender!
    { geo: new THREE.BoxGeometry(0.14, 0.24, 0.024), pos: [0, 0.65, -0.96], rot: [0.24, 0, 0] },
    // Rear shock absorber mounting clevises
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.032, 8), pos: [0.14, 0.72, -0.58], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.032, 8), pos: [-0.14, 0.72, -0.58], rot: [0, 0, Math.PI / 2] }
  ];
  const frameMesh = buildMergedMesh(frameParts, VEH_MATS.darkMetal, { name: 'BikeTubularFrame' });
  bodyGroup.add(frameMesh);
  frameParts.forEach((p) => p.geo.dispose());

  // 2. AIR-COOLED ENGINE BLOCK WITH COOLING FINS + CRANKCASE + CLUTCH COVER (merged into 1 alloy mesh!)
  const engineParts = [
    { geo: new THREE.BoxGeometry(0.28, 0.24, 0.38), pos: [0, 0.42, 0.01] },
    // Rounded clutch & stator side covers
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), pos: [0.15, 0.40, -0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.10, 0.10, 0.06, 12), pos: [-0.15, 0.40, 0.02], rot: [0, 0, Math.PI / 2] },
    // Cylinder barrel & head
    { geo: new THREE.CylinderGeometry(0.092, 0.098, 0.27, 12), pos: [0, 0.63, 0.08], rot: [0.18, 0, 0] },
    { geo: new THREE.BoxGeometry(0.20, 0.075, 0.20), pos: [0, 0.77, 0.10], rot: [0.18, 0, 0] }
  ];
  // 8 crisp stacked cooling fins along cylinder barrel!
  for (let f = 0; f < 8; f++) {
    const t = f / 7;
    const finW = 0.21 + t * 0.03;
    engineParts.push({
      geo: new THREE.BoxGeometry(finW, 0.010, finW * 0.92),
      pos: [0, 0.52 + t * 0.21, 0.06 + t * 0.038],
      rot: [0.18, 0, 0]
    });
  }
  const engineMesh = buildMergedMesh(engineParts, VEH_MATS.alloyEngine, { name: 'FinnedEngineBlock' });
  bodyGroup.add(engineMesh);
  engineParts.forEach((p) => p.geo.dispose());

  // 3. DRIVE CHAIN & FRONT/REAR SPROCKETS (Left +X side connecting engine to rear wheel!)
  const chainParts = [
    // Rear sprocket bolted to rear wheel hub (+X side)
    { geo: new THREE.CylinderGeometry(0.115, 0.115, 0.018, 16), pos: [0.095, 0.35, -0.72], rot: [0, 0, Math.PI / 2] },
    // Front gearbox sprocket
    { geo: new THREE.CylinderGeometry(0.055, 0.055, 0.022, 12), pos: [0.095, 0.40, -0.14], rot: [0, 0, Math.PI / 2] },
    // Upper & lower taut drive chain runs
    { geo: new THREE.BoxGeometry(0.020, 0.022, 0.58), pos: [0.095, 0.452, -0.43], rot: [-0.08, 0, 0] },
    { geo: new THREE.BoxGeometry(0.020, 0.022, 0.58), pos: [0.095, 0.295, -0.43], rot: [0.18, 0, 0] },
    // Half chain-guard cover above upper chain
    { geo: new THREE.BoxGeometry(0.038, 0.032, 0.50), pos: [0.095, 0.475, -0.44], rot: [-0.08, 0, 0] }
  ];
  const chainMesh = buildMergedMesh(chainParts, VEH_MATS.steel, { castShadow: false, name: 'ChainAndSprockets' });
  bodyGroup.add(chainMesh);
  chainParts.forEach((p) => p.geo.dispose());

  // 4. DUAL REAR HELICAL COIL SHOCK ABSORBERS (TubeGeometry springs + chrome shafts — merged!)
  const shockSpringGeo = makeHelicalSpringGeo(0.026, 0.28, 7, 0.0055);
  const shockSpringParts = [
    { geo: shockSpringGeo, pos: [0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: shockSpringGeo, pos: [-0.14, 0.54, -0.63], rot: [0.22, 0, 0] }
  ];
  const shockSprings = buildMergedMesh(shockSpringParts, VEH_MATS.mattePlastic, { castShadow: false, name: 'RearShockSprings' });
  bodyGroup.add(shockSprings);
  shockSpringGeo.dispose();

  const shockShaftParts = [
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.38, 8), pos: [0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.38, 8), pos: [-0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    // Top & bottom shock caps
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), pos: [0.14, 0.68, -0.60], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), pos: [-0.14, 0.68, -0.60], rot: [0.22, 0, 0] }
  ];
  const shockShafts = buildMergedMesh(shockShaftParts, VEH_MATS.chrome, { castShadow: false, name: 'RearShockShafts' });
  bodyGroup.add(shockShafts);
  shockShaftParts.forEach((p) => p.geo.dispose());

  // 5. SWEPT CHROME EXHAUST HEADER PIPE + MEGAPHONE SILENCER (TubeGeometry connected directly to cylinder port!)
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, 0.72, 0.16), // Exits right front of cylinder head!
    new THREE.Vector3(-0.18, 0.62, 0.28), // Curves down in front of frame
    new THREE.Vector3(-0.20, 0.34, 0.16), // Sweeps smoothly under footpeg
    new THREE.Vector3(-0.20, 0.32, -0.20),
    new THREE.Vector3(-0.20, 0.39, -0.88) // Rear Royal Enfield silencer tip
  ]);
  const headerTubeGeo = new THREE.TubeGeometry(exhaustCurve, 22, 0.026, 8, false);
  const exhaustParts = [
    { geo: headerTubeGeo },
    // Tapered Royal Enfield chrome muffler body
    { geo: new THREE.CylinderGeometry(0.056, 0.036, 0.74, 12), pos: [-0.20, 0.36, -0.55], rot: [Math.PI / 2 - 0.10, 0, 0] },
    // Exhaust tail end-cap
    { geo: new THREE.CylinderGeometry(0.032, 0.056, 0.10, 12), pos: [-0.20, 0.40, -0.95], rot: [Math.PI / 2 - 0.10, 0, 0] }
  ];
  const exhaustMesh = buildMergedMesh(exhaustParts, VEH_MATS.chrome, { name: 'SweptExhaustSilencer' });
  bodyGroup.add(exhaustMesh);
  exhaustParts.forEach((p) => p.geo.dispose());

  // 6. SCULPTED LATHE TEARDROP FUEL TANK (Classic Royal Enfield profile, fits exact fuel mouth at (0, 1.052, 0.21)!)
  const tankPts = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.085, -0.31),
    new THREE.Vector2(0.145, -0.18),
    new THREE.Vector2(0.195, -0.02),
    new THREE.Vector2(0.218, 0.14),
    new THREE.Vector2(0.195, 0.26),
    new THREE.Vector2(0.125, 0.33),
    new THREE.Vector2(0.001, 0.36)
  ];
  const tankLathe = new THREE.LatheGeometry(tankPts, 18);
  tankLathe.rotateX(Math.PI / 2);
  tankLathe.scale(0.92, 0.80, 1.0);
  const tankMesh = new THREE.Mesh(tankLathe, tankPaint);
  tankMesh.position.set(0, 0.89, 0.16);
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  tankMesh.name = 'SculptedFuelTank';
  bodyGroup.add(tankMesh);

  // Rubber knee-grip pads on tank flanks (merged)
  const kneePadParts = [
    { geo: new THREE.BoxGeometry(0.018, 0.10, 0.20), pos: [0.175, 0.88, 0.08], rot: [0, 0.14, 0] },
    { geo: new THREE.BoxGeometry(0.018, 0.10, 0.20), pos: [-0.175, 0.88, 0.08], rot: [0, -0.14, 0] }
  ];
  const kneePads = buildMergedMesh(kneePadParts, VEH_MATS.mattePlastic, { castShadow: false, name: 'TankKneePads' });
  bodyGroup.add(kneePads);
  kneePadParts.forEach((p) => p.geo.dispose());

  // 7. CONTOURED EXTRUDED DUAL SADDLE SEAT (Stepped rider scoop + raised pillion pad!)
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.38, 0.0);
  seatShape.lineTo(0.42, 0.0);
  seatShape.quadraticCurveTo(0.45, 0.08, 0.36, 0.13);
  seatShape.lineTo(0.10, 0.11);
  seatShape.quadraticCurveTo(-0.04, 0.15, -0.16, 0.17);
  seatShape.lineTo(-0.36, 0.16);
  seatShape.quadraticCurveTo(-0.42, 0.10, -0.38, 0.0);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.29,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.025,
    bevelSegments: 2
  });
  seatGeo.translate(0, 0, -0.145);
  seatGeo.rotateY(-Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, VEH_MATS.seatLeather);
  seatMesh.position.set(0, 0.74, -0.39);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  seatMesh.name = 'ContouredSeat';
  bodyGroup.add(seatMesh);

  // 8. FRONT STEERING DETAILS: Triple Clamp Crown, Analog Speedo Pod, Headlight Reflector Bowl + Clear Lens, Mirror Glass!
  const steerDetailParts = [
    // Upper & lower fork triple-clamp yokes
    { geo: new THREE.BoxGeometry(0.25, 0.032, 0.09), pos: [0, 0.06, 0.01] },
    { geo: new THREE.BoxGeometry(0.25, 0.032, 0.09), pos: [0, -0.14, 0.08] },
    // Instrument cluster housing (speedometer + fuel pod above headlight!)
    { geo: new THREE.CylinderGeometry(0.052, 0.048, 0.055, 12), pos: [0, 0.12, 0.10], rot: [0.42, 0, 0] },
    // Headlight visor hood + fork mounting ears
    { geo: new THREE.BoxGeometry(0.22, 0.028, 0.09), pos: [0, 0.0, 0.12] }
  ];
  const steerDetails = buildMergedMesh(steerDetailParts, VEH_MATS.darkMetal, { castShadow: false, name: 'TripleClampAndPod' });
  steeringAssembly.add(steerDetails);
  steerDetailParts.forEach((p) => p.geo.dispose());

  // Parabolic Chrome Headlight Reflector Bowl + Curved Clear Glass Lens + Reflective Mirror Glass!
  const reflectorBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.102, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    VEH_MATS.reflector
  );
  reflectorBowl.rotation.x = -Math.PI / 2;
  reflectorBowl.position.set(0, 0, 0.255);
  steeringAssembly.add(reflectorBowl);

  const glassLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.108, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.35),
    VEH_MATS.clearLens
  );
  glassLens.rotation.x = Math.PI / 2;
  glassLens.position.set(0, 0, 0.242);
  steeringAssembly.add(glassLens);

  // Reflective rear-facing mirror glass discs on both mirror heads!
  [-0.32, 0.32].forEach((gx) => {
    const mGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 10), VEH_MATS.mirrorGlass);
    mGlass.rotation.x = Math.PI / 2;
    mGlass.position.set(gx * 0.88, 0.26, 0.008);
    steeringAssembly.add(mGlass);
  });

  // 9. FRONT BRAKE CALIPER ON LOWER FORK SLIDER (right/left side hugging the ventilated brake disc!)
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.075), VEH_MATS.caliperRed);
  caliper.position.set(0.075, -0.58, 0.17);
  caliper.name = 'FrontBrakeCaliper';
  frontForkLower.add(caliper);
}

/**
 * Helper: shared Indian commuter rear saree guard (left +X) + enclosed chain cover + crash guard!
 */
function buildCommuterSafetyParts(bodyGroup, { crashGuardMat = VEH_MATS.chrome } = {}) {
  // 1. Full Enclosed Black Sheet-Metal Chain Case (Left +X — classic Indian commuter signature!)
  const chainCoverParts = [
    { geo: new THREE.BoxGeometry(0.056, 0.135, 0.62), pos: [0.098, 0.365, -0.43], rot: [0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.115, 0.115, 0.058, 14), pos: [0.098, 0.35, -0.72], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.072, 0.072, 0.058, 12), pos: [0.098, 0.39, -0.14], rot: [0, 0, Math.PI / 2] }
  ];
  // 2. Classic Indian Left-Side Black Tubular Saree Guard + Footrest Bar
  const sareeParts = [
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.42, 6), pos: [0.168, 0.62, -0.66], rot: [Math.PI / 2 + 0.10, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.38, 6), pos: [0.168, 0.44, -0.66], rot: [Math.PI / 2 - 0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), pos: [0.168, 0.53, -0.50] },
    { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.21, 6), pos: [0.168, 0.53, -0.61] },
    { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.20, 6), pos: [0.168, 0.53, -0.72] },
    { geo: new THREE.CylinderGeometry(0.009, 0.009, 0.19, 6), pos: [0.168, 0.53, -0.83] },
    { geo: new THREE.BoxGeometry(0.09, 0.016, 0.22), pos: [0.205, 0.40, -0.58] } // Ladies footrest bar
  ];
  const mergedGuard = buildMergedMesh([...chainCoverParts, ...sareeParts], VEH_MATS.mattePlastic, {
    castShadow: false,
    name: 'EnclosedChainAndSareeGuard'
  });
  bodyGroup.add(mergedGuard);
  chainCoverParts.forEach((p) => p.geo.dispose());
  sareeParts.forEach((p) => p.geo.dispose());

  // 3. Front Tubular Leg Crash Guard (Chrome on Splendor, Matte-Black on Shine!)
  const crashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.44, 0.27),
    new THREE.Vector3(-0.27, 0.62, 0.29),
    new THREE.Vector3(0.00, 0.64, 0.33),
    new THREE.Vector3(0.27, 0.62, 0.29),
    new THREE.Vector3(0.26, 0.44, 0.27)
  ]);
  const crashParts = [
    { geo: new THREE.TubeGeometry(crashCurve, 18, 0.014, 7, false) },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.50, 7), pos: [0, 0.46, 0.27], rot: [0, 0, Math.PI / 2] }
  ];
  const crashMesh = buildMergedMesh(crashParts, crashGuardMat, { castShadow: false, name: 'FrontLegCrashGuard' });
  bodyGroup.add(crashMesh);
  crashParts.forEach((p) => p.geo.dispose());
}

/**
 * EXACT PROCEDURAL REBUILD: HERO SPLENDOR PLUS (India's Iconic 97.2cc Commuter Motorcycle!)
 * Signature features rebuilt from scratch in Three.js:
 *  - Rectangular multi-reflector halogen headlight inside sculpted boxy painted visor cowl + tinted mini visor
 *  - Slim flat-shouldered commuter fuel tank with iconic Silver+Crimson/Gold Hero Splendor+ twin stripes
 *  - Horizontal forward-leaning sloper air-cooled engine with vertical cooling fins
 *  - Triangular painted side utility covers + tapered rear tail cowl + rectangular red taillight
 *  - Signature long, flat single-piece Splendor bench seat + chrome tubular rear luggage carrier rack
 *  - Matte-black upswept silencer with bright slotted chrome heat-shield plate
 *  - Full enclosed black chain guard, chrome front crash guard, left saree guard & twin-pod Splendor meter!
 */
export function buildSplendorKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint, colorHex = 0x111827, lights = null) {
  const accentHex = colorHex === 0x991b1b ? 0xf59e0b : (colorHex === 0x1e3a8a ? 0x38bdf8 : 0xdc2626);
  const tankDecalMat = new THREE.MeshPhysicalMaterial({
    map: getBikeDecalTexture('splendor_tank', colorHex, accentHex),
    roughness: 0.20,
    metalness: 0.28,
    clearcoat: 0.90,
    clearcoatRoughness: 0.12
  });
  const panelDecalMat = new THREE.MeshPhysicalMaterial({
    map: getBikeDecalTexture('splendor_panel', colorHex, accentHex),
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14
  });
  const meterFaceMat = new THREE.MeshStandardMaterial({
    map: getBikeMeterTexture('splendor'),
    roughness: 0.35,
    metalness: 0.15
  });

  // 1. TUBULAR DOUBLE-CRADLE COMMUTER FRAME + SWINGARM + MUD FLAP
  const frameParts = [
    { geo: new THREE.CylinderGeometry(0.028, 0.030, 0.24, 10), pos: [0, 0.90, 0.43], rot: [-0.36, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.020, 0.020, 0.62, 8), pos: [0, 0.85, 0.16], rot: [1.34, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.56, 8), pos: [0.08, 0.58, 0.31], rot: [0.44, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.56, 8), pos: [-0.08, 0.58, 0.31], rot: [0.44, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), pos: [0.08, 0.31, 0.02], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), pos: [-0.08, 0.31, 0.02], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.50, 8), pos: [0.08, 0.55, -0.22], rot: [-0.14, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.50, 8), pos: [-0.08, 0.55, -0.22], rot: [-0.14, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), pos: [0.105, 0.74, -0.56], rot: [Math.PI / 2 + 0.04, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), pos: [-0.105, 0.74, -0.56], rot: [Math.PI / 2 + 0.04, 0, 0] },
    { geo: new THREE.BoxGeometry(0.026, 0.042, 0.54), pos: [0.105, 0.35, -0.47] },
    { geo: new THREE.BoxGeometry(0.026, 0.042, 0.54), pos: [-0.105, 0.35, -0.47] },
    // Under-seat inner utility box & rear mud flap
    { geo: new THREE.BoxGeometry(0.24, 0.22, 0.34), pos: [0, 0.62, -0.34] },
    { geo: new THREE.BoxGeometry(0.15, 0.28, 0.022), pos: [0, 0.62, -0.97], rot: [0.22, 0, 0] }
  ];
  const frameMesh = buildMergedMesh(frameParts, VEH_MATS.darkMetal, { name: 'SplendorFrame' });
  bodyGroup.add(frameMesh);
  frameParts.forEach((p) => p.geo.dispose());

  // 2. ICONIC HORIZONTAL FORWARD-SLOPER 97.2cc SPLENDOR ENGINE (Unmistakable horizontal cylinder & fins!)
  const engineParts = [
    // Compact crankcase & rounded Hero clutch/magneto side covers
    { geo: new THREE.BoxGeometry(0.24, 0.21, 0.32), pos: [0, 0.40, -0.02] },
    { geo: new THREE.CylinderGeometry(0.098, 0.098, 0.055, 14), pos: [0.132, 0.39, -0.04], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.092, 0.092, 0.055, 14), pos: [-0.132, 0.39, 0.00], rot: [0, 0, Math.PI / 2] },
    // Horizontal forward-leaning sloper cylinder barrel & head (rotX = 1.24 rad -> points forward toward front tire!)
    { geo: new THREE.CylinderGeometry(0.072, 0.076, 0.23, 12), pos: [0, 0.49, 0.20], rot: [1.26, 0, 0] },
    { geo: new THREE.BoxGeometry(0.165, 0.145, 0.082), pos: [0, 0.525, 0.325], rot: [-0.28, 0, 0] },
    // Carburetor + intake manifold sitting cleanly above the horizontal barrel!
    { geo: new THREE.CylinderGeometry(0.032, 0.036, 0.11, 10), pos: [0, 0.62, 0.14], rot: [0.18, 0, 0] }
  ];
  // 7 crisp vertical cooling fins stacked forward along the horizontal sloper barrel!
  for (let f = 0; f < 7; f++) {
    const t = f / 6;
    engineParts.push({
      geo: new THREE.BoxGeometry(0.168, 0.152, 0.009),
      pos: [0, 0.455 + t * 0.052, 0.115 + t * 0.165],
      rot: [-0.28, 0, 0]
    });
  }
  const engineMesh = buildMergedMesh(engineParts, VEH_MATS.alloyEngine, { name: 'SplendorSloperEngine' });
  bodyGroup.add(engineMesh);
  engineParts.forEach((p) => p.geo.dispose());

  // 3. ENCLOSED BLACK CHAIN COVER, LEFT SAREE GUARD & CHROME FRONT CRASH GUARD
  buildCommuterSafetyParts(bodyGroup, { crashGuardMat: VEH_MATS.chrome });

  // 4. DUAL CHROME-SPRING REAR HYDRAULIC SHOCK ABSORBERS (Signature Splendor chrome twin springs!)
  const shockSpringGeo = makeHelicalSpringGeo(0.025, 0.28, 8, 0.0052);
  const shockParts = [
    { geo: shockSpringGeo, pos: [0.135, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: shockSpringGeo, pos: [-0.135, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.37, 8), pos: [0.135, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.37, 8), pos: [-0.135, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.027, 0.027, 0.032, 10), pos: [0.135, 0.68, -0.60], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.027, 0.027, 0.032, 10), pos: [-0.135, 0.68, -0.60], rot: [0.22, 0, 0] }
  ];
  const shockMesh = buildMergedMesh(shockParts, VEH_MATS.chrome, { castShadow: false, name: 'SplendorChromeShocks' });
  bodyGroup.add(shockMesh);
  shockParts.forEach((p) => p.geo.dispose());

  // 5. MATTE-BLACK UPSWEPT SILENCER + GLEAMING CHROME HEAT-SHIELD PLATE (Iconic Splendor exhaust!)
  const exhCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.44, 0.27),  // Exits underside of horizontal sloper head!
    new THREE.Vector3(-0.14, 0.33, 0.22),
    new THREE.Vector3(-0.185, 0.31, -0.05),
    new THREE.Vector3(-0.19, 0.37, -0.52),
    new THREE.Vector3(-0.19, 0.44, -0.89)
  ]);
  const exhBlackParts = [
    { geo: new THREE.TubeGeometry(exhCurve, 20, 0.022, 8, false) },
    // Straight upswept matte-black commuter canister muffler
    { geo: new THREE.CylinderGeometry(0.048, 0.042, 0.72, 12), pos: [-0.19, 0.39, -0.56], rot: [Math.PI / 2 - 0.14, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.030, 0.046, 0.06, 12), pos: [-0.19, 0.445, -0.94], rot: [Math.PI / 2 - 0.14, 0, 0] }
  ];
  const exhBlackMesh = buildMergedMesh(exhBlackParts, VEH_MATS.mattePlastic, { name: 'SplendorBlackExhaust' });
  bodyGroup.add(exhBlackMesh);
  exhBlackParts.forEach((p) => p.geo.dispose());

  // Curved Chrome Exhaust Heat-Shield Plate bolted on outer right (-X) flank of the black muffler!
  const shieldGeo = new THREE.CylinderGeometry(0.055, 0.051, 0.46, 12, 1, true, -Math.PI * 0.92, Math.PI * 0.84);
  shieldGeo.rotateX(Math.PI / 2 - 0.14);
  const shieldMat = VEH_MATS.chrome.clone();
  shieldMat.side = THREE.DoubleSide;
  const heatShield = new THREE.Mesh(shieldGeo, shieldMat);
  heatShield.position.set(-0.192, 0.392, -0.56);
  heatShield.name = 'SplendorChromeHeatShield';
  bodyGroup.add(heatShield);

  // 6. SLIM FLAT-SHOULDERED HERO SPLENDOR FUEL TANK (Extruded exact commuter silhouette!)
  const tankProfile = new THREE.Shape();
  tankProfile.moveTo(-0.34, 0.00);
  tankProfile.lineTo(0.28, 0.02);
  tankProfile.quadraticCurveTo(0.36, 0.06, 0.34, 0.16);
  tankProfile.quadraticCurveTo(0.28, 0.25, 0.14, 0.265); // Flat-ish commuter top flush under fuel cap (y ≈ 1.047)
  tankProfile.lineTo(-0.12, 0.25);
  tankProfile.quadraticCurveTo(-0.28, 0.20, -0.35, 0.08);
  tankProfile.closePath();

  const tankGeo = new THREE.ExtrudeGeometry(tankProfile, {
    depth: 0.245,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.026,
    bevelSegments: 3
  });
  tankGeo.translate(0, 0, -0.1225);
  tankGeo.rotateY(-Math.PI / 2); // Maps shape +X -> +Z (front of bike), extrude depth -> X width!
  const tankMesh = new THREE.Mesh(tankGeo, tankPaint);
  tankMesh.position.set(0, 0.762, 0.14);
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  tankMesh.name = 'SplendorFuelTank';
  bodyGroup.add(tankMesh);

  // Crisp Twin-Stripe Hero Splendor+ Tank Livery Plates on BOTH flanks!
  [1, -1].forEach((side) => {
    const decal = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.145, 0.44), tankDecalMat);
    decal.position.set(side * 0.154, 0.91, 0.16);
    decal.rotation.y = side > 0 ? 0.03 : -0.03;
    bodyGroup.add(decal);
  });

  // 7. SCULPTED SPLENDOR+ SIDE UTILITY COVERS + TAPERED PAINTED REAR TAIL COWL
  const bodyPanelParts = [
    // Left & right angular side utility boxes under rider thigh
    { geo: new THREE.BoxGeometry(0.034, 0.185, 0.34), pos: [0.132, 0.655, -0.28], rot: [0.10, 0.06, -0.06] },
    { geo: new THREE.BoxGeometry(0.034, 0.185, 0.34), pos: [-0.132, 0.655, -0.28], rot: [0.10, -0.06, 0.06] },
    // Swept painted rear tail cowl flanking the rear of the flat bench seat!
    { geo: new THREE.BoxGeometry(0.036, 0.12, 0.42), pos: [0.125, 0.755, -0.71], rot: [0.14, -0.09, 0] },
    { geo: new THREE.BoxGeometry(0.036, 0.12, 0.42), pos: [-0.125, 0.755, -0.71], rot: [0.14, 0.09, 0] },
    // Rear tail bridge cap above rectangular red taillight
    { geo: new THREE.BoxGeometry(0.22, 0.055, 0.14), pos: [0, 0.835, -0.92], rot: [0.14, 0, 0] }
  ];
  const bodyPanels = buildMergedMesh(bodyPanelParts, tankPaint, { name: 'SplendorSideAndTailPanels' });
  bodyGroup.add(bodyPanels);
  bodyPanelParts.forEach((p) => p.geo.dispose());

  // Side panel Splendor+ graphic decal badges on both sides
  [1, -1].forEach((side) => {
    const pDecal = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.135, 0.29), panelDecalMat);
    pDecal.position.set(side * 0.150, 0.66, -0.28);
    pDecal.rotation.x = 0.10;
    pDecal.rotation.y = side > 0 ? 0.06 : -0.06;
    bodyGroup.add(pDecal);
  });

  // 8. SIGNATURE LONG, FLAT SINGLE-PIECE SPLENDOR COMMUTER BENCH SEAT!
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.44, 0.00);
  seatShape.lineTo(0.38, 0.00);
  seatShape.quadraticCurveTo(0.42, 0.06, 0.37, 0.125); // Front tuck against fuel tank
  seatShape.lineTo(0.18, 0.105);
  seatShape.lineTo(-0.38, 0.125); // Long, flat iconic Splendor seat line!
  seatShape.quadraticCurveTo(-0.46, 0.11, -0.44, 0.00);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.255,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 2
  });
  seatGeo.translate(0, 0, -0.1275);
  seatGeo.rotateY(-Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, VEH_MATS.seatLeather);
  seatMesh.position.set(0, 0.745, -0.42);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  seatMesh.name = 'SplendorFlatBenchSeat';
  bodyGroup.add(seatMesh);

  // 9. SIGNATURE CHROME SPLENDOR REAR LUGGAGE CARRIER / GRAB RACK!
  const rackParts = [
    // Side grab tubes wrapping along seat sides & extending to rear luggage platform
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.50, 8), pos: [0.155, 0.84, -0.78], rot: [Math.PI / 2 - 0.06, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.50, 8), pos: [-0.155, 0.84, -0.78], rot: [Math.PI / 2 - 0.06, 0, 0] },
    // Rear cross carrier bars (classic Indian Splendor tiffin/luggage rack!)
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.31, 8), pos: [0, 0.862, -1.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.31, 8), pos: [0, 0.856, -0.94], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.31, 8), pos: [0, 0.850, -0.86], rot: [0, 0, Math.PI / 2] },
    // Diagonal support stays down to shock mounts
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.26, 7), pos: [0.145, 0.74, -0.72], rot: [-0.65, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.26, 7), pos: [-0.145, 0.74, -0.72], rot: [-0.65, 0, 0] }
  ];
  const rackMesh = buildMergedMesh(rackParts, VEH_MATS.chrome, { castShadow: false, name: 'SplendorChromeCarrierRack' });
  bodyGroup.add(rackMesh);
  rackParts.forEach((p) => p.geo.dispose());

  // 10. FRONT STEERING COWL: BOXY PAINTED SPLENDOR VISOR + WIDE RECTANGULAR HEADLIGHT + TINTED WINDSCREEN + TWIN-POD METER!
  const cowlParts = [
    // Main sculpted boxy-beveled bikini cowl housing
    { geo: new THREE.BoxGeometry(0.28, 0.23, 0.14), pos: [0, 0.01, 0.15], rot: [-0.18, 0, 0] },
    // Upper visor brow sloping cleanly over meter pod
    { geo: new THREE.BoxGeometry(0.255, 0.12, 0.13), pos: [0, 0.155, 0.115], rot: [-0.42, 0, 0] },
    // Cheek side fairings hugging the headlight bezel
    { geo: new THREE.BoxGeometry(0.036, 0.20, 0.14), pos: [0.135, -0.01, 0.16], rot: [-0.16, 0.16, 0] },
    { geo: new THREE.BoxGeometry(0.036, 0.20, 0.14), pos: [-0.135, -0.01, 0.16], rot: [-0.16, -0.16, 0] },
    // Lower chin under headlight
    { geo: new THREE.BoxGeometry(0.24, 0.045, 0.10), pos: [0, -0.10, 0.18], rot: [-0.15, 0, 0] }
  ];
  const cowlMesh = buildMergedMesh(cowlParts, tankPaint, { name: 'SplendorHeadlightCowl' });
  steeringAssembly.add(cowlMesh);
  cowlParts.forEach((p) => p.geo.dispose());

  // Sleek smoked black mini windscreen visor crowning the Splendor cowl!
  const miniVisor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.022), VEH_MATS.glass);
  miniVisor.position.set(0, 0.235, 0.095);
  miniVisor.rotation.x = -0.52;
  steeringAssembly.add(miniVisor);

  // Wide Rectangular Splendor Multi-Reflector Halogen Headlight + Clear Glass Lens!
  const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.132, 0.045), VEH_MATS.chrome);
  hlBezel.position.set(0, 0.005, 0.218);
  hlBezel.rotation.x = -0.14;
  steeringAssembly.add(hlBezel);

  const hlGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.202, 0.112, 0.022),
    lights ? lights.headMat : VEH_MATS.reflector
  );
  hlGlow.position.set(0, 0.005, 0.238);
  hlGlow.rotation.x = -0.14;
  steeringAssembly.add(hlGlow);

  const hlGlass = new THREE.Mesh(new THREE.BoxGeometry(0.208, 0.118, 0.018), VEH_MATS.clearLens);
  hlGlass.position.set(0, 0.005, 0.248);
  hlGlass.rotation.x = -0.14;
  steeringAssembly.add(hlGlass);

  // Triple clamps + Rectangular Twin-Pod Splendor Speedometer Console + Black Rectangular Wing Mirrors!
  const steerMetaParts = [
    { geo: new THREE.BoxGeometry(0.24, 0.030, 0.085), pos: [0, 0.06, 0.01] },
    { geo: new THREE.BoxGeometry(0.24, 0.030, 0.085), pos: [0, -0.14, 0.08] },
    { geo: new THREE.BoxGeometry(0.185, 0.078, 0.095), pos: [0, 0.155, 0.065], rot: [0.46, 0, 0] },
    // Rectangular black commuter mirror stalks & housings (classic Splendor look!)
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), pos: [0.24, 0.19, 0.02], rot: [0, 0, -0.32] },
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), pos: [-0.24, 0.19, 0.02], rot: [0, 0, 0.32] },
    { geo: new THREE.BoxGeometry(0.115, 0.068, 0.024), pos: [0.30, 0.265, 0.02] },
    { geo: new THREE.BoxGeometry(0.115, 0.068, 0.024), pos: [-0.30, 0.265, 0.02] }
  ];
  const steerMeta = buildMergedMesh(steerMetaParts, VEH_MATS.mattePlastic, { castShadow: false, name: 'SplendorCockpitAndMirrors' });
  steeringAssembly.add(steerMeta);
  steerMetaParts.forEach((p) => p.geo.dispose());

  // Twin-pod analog Splendor meter dial face angled cleanly toward rider!
  const meterFace = new THREE.Mesh(new THREE.PlaneGeometry(0.168, 0.078), meterFaceMat);
  meterFace.position.set(0, 0.198, 0.042);
  meterFace.rotation.x = -1.10;
  meterFace.rotation.y = Math.PI;
  steeringAssembly.add(meterFace);

  // Reflective rectangular mirror glass faces
  [-0.30, 0.30].forEach((mx) => {
    const mg = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.056, 0.006), VEH_MATS.mirrorGlass);
    mg.position.set(mx, 0.265, 0.006);
    steeringAssembly.add(mg);
  });

  // Compact silver front drum/disc caliper bracket on lower fork
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.080, 0.068), VEH_MATS.steel);
  caliper.position.set(0.072, -0.58, 0.18);
  frontForkLower.add(caliper);
}

/**
 * EXACT PROCEDURAL REBUILD: HONDA CB SHINE 125 (India's #1 125cc Executive Commuter!)
 * Signature features rebuilt from scratch in Three.js:
 *  - Sculpted aerodynamic V-shaped nose fairing with Honda Shine's iconic curved CHROME visor garnish + smoked windscreen
 *  - Broad pentagonal/diamond multi-reflector headlight + twin-ring silver-bezel meter cluster
 *  - Muscular contoured 125cc fuel tank with forward aerodynamic side shrouds & Honda wing-chevron graphics
 *  - Flowing executive side panels with brushed-silver boomerang carburettor cover accent
 *  - Upright forward-canted 125cc black/silver finned engine + dual RED-SPRING hydraulic rear shocks
 *  - Plush gently-contoured executive seat + sleek body-colored sculpted aluminum rear grab rail
 *  - Sporty upswept matte-black muffler with full-length gleaming chrome muffler cover + chrome end cap!
 */
export function buildHondaShineKit(bodyGroup, steeringAssembly, frontForkLower, tankPaint, colorHex = 0x991b1b, lights = null) {
  const accentHex = colorHex === 0x991b1b ? 0xf8fafc : (colorHex === 0x1e3a8a ? 0xf59e0b : 0xdc2626);
  const tankDecalMat = new THREE.MeshPhysicalMaterial({
    map: getBikeDecalTexture('shine_tank', colorHex, accentHex),
    roughness: 0.18,
    metalness: 0.36,
    clearcoat: 0.94,
    clearcoatRoughness: 0.10
  });
  const panelDecalMat = new THREE.MeshPhysicalMaterial({
    map: getBikeDecalTexture('shine_panel', colorHex, accentHex),
    roughness: 0.20,
    metalness: 0.34,
    clearcoat: 0.90,
    clearcoatRoughness: 0.12
  });
  const meterFaceMat = new THREE.MeshStandardMaterial({
    map: getBikeMeterTexture('shine'),
    roughness: 0.32,
    metalness: 0.20
  });

  // 1. TUBULAR DIAMOND FRAME + SWINGARM + REAR FENDER TAIL TIDY
  const frameParts = [
    { geo: new THREE.CylinderGeometry(0.030, 0.032, 0.25, 10), pos: [0, 0.90, 0.43], rot: [-0.36, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), pos: [0, 0.85, 0.16], rot: [1.34, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), pos: [0.09, 0.56, 0.30], rot: [0.45, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), pos: [-0.09, 0.56, 0.30], rot: [0.45, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.54, 8), pos: [0.09, 0.30, 0.00], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.54, 8), pos: [-0.09, 0.30, 0.00], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.50, 8), pos: [0.085, 0.55, -0.22], rot: [-0.14, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.50, 8), pos: [-0.085, 0.55, -0.22], rot: [-0.14, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.74, 8), pos: [0.11, 0.75, -0.56], rot: [Math.PI / 2 + 0.08, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.016, 0.016, 0.74, 8), pos: [-0.11, 0.75, -0.56], rot: [Math.PI / 2 + 0.08, 0, 0] },
    { geo: new THREE.BoxGeometry(0.028, 0.046, 0.54), pos: [0.11, 0.35, -0.47] },
    { geo: new THREE.BoxGeometry(0.028, 0.046, 0.54), pos: [-0.11, 0.35, -0.47] },
    { geo: new THREE.BoxGeometry(0.26, 0.24, 0.36), pos: [0, 0.62, -0.34] },
    { geo: new THREE.BoxGeometry(0.15, 0.28, 0.022), pos: [0, 0.62, -0.97], rot: [0.24, 0, 0] }
  ];
  const frameMesh = buildMergedMesh(frameParts, VEH_MATS.darkMetal, { name: 'ShineDiamondFrame' });
  bodyGroup.add(frameMesh);
  frameParts.forEach((p) => p.geo.dispose());

  // 2. UPRIGHT FORWARD-CANTED 125cc HONDA eSP AIR-COOLED ENGINE (Black crankcase + Silver finned head!)
  const crankParts = [
    { geo: new THREE.BoxGeometry(0.26, 0.23, 0.35), pos: [0, 0.41, 0.00] },
    { geo: new THREE.CylinderGeometry(0.086, 0.092, 0.25, 12), pos: [0, 0.62, 0.09], rot: [0.30, 0, 0] }
  ];
  for (let f = 0; f < 9; f++) {
    const t = f / 8;
    crankParts.push({
      geo: new THREE.BoxGeometry(0.205 + t * 0.025, 0.009, 0.19 + t * 0.02),
      pos: [0, 0.51 + t * 0.20, 0.06 + t * 0.06],
      rot: [0.30, 0, 0]
    });
  }
  const crankMesh = buildMergedMesh(crankParts, VEH_MATS.darkMetal, { name: 'Shine125BlackEngine' });
  bodyGroup.add(crankMesh);
  crankParts.forEach((p) => p.geo.dispose());

  // Brushed-silver clutch/magneto side covers, silver cylinder head & Honda Shine's signature boomerang silver carb cover!
  const silverEngineParts = [
    { geo: new THREE.CylinderGeometry(0.105, 0.105, 0.056, 14), pos: [0.145, 0.40, -0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.098, 0.098, 0.056, 14), pos: [-0.145, 0.40, 0.02], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.BoxGeometry(0.195, 0.068, 0.19), pos: [0, 0.755, 0.13], rot: [0.30, 0, 0] },
    // Signature Honda Shine brushed-silver carburettor side accent panel right below rider thigh!
    { geo: new THREE.BoxGeometry(0.024, 0.115, 0.21), pos: [0.156, 0.56, -0.09], rot: [0.18, 0.08, 0] },
    { geo: new THREE.BoxGeometry(0.024, 0.115, 0.21), pos: [-0.156, 0.56, -0.09], rot: [0.18, -0.08, 0] }
  ];
  const silverEngineMesh = buildMergedMesh(silverEngineParts, VEH_MATS.steel, { name: 'ShineSilverAccents' });
  bodyGroup.add(silverEngineMesh);
  silverEngineParts.forEach((p) => p.geo.dispose());

  // 3. ENCLOSED BLACK CHAIN COVER, LEFT SAREE GUARD & MATTE-BLACK FRONT CRASH GUARD
  buildCommuterSafetyParts(bodyGroup, { crashGuardMat: VEH_MATS.darkMetal });

  // 4. DUAL GLOSSY RED-SPRING REAR SHOCK ABSORBERS (Signature Honda CB Shine visual cue!)
  const shockSpringGeo = makeHelicalSpringGeo(0.026, 0.29, 7, 0.0058);
  const redSpringParts = [
    { geo: shockSpringGeo, pos: [0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: shockSpringGeo, pos: [-0.14, 0.54, -0.63], rot: [0.22, 0, 0] }
  ];
  const redSprings = buildMergedMesh(redSpringParts, VEH_MATS.caliperRed, { castShadow: false, name: 'ShineRedRearShocks' });
  bodyGroup.add(redSprings);
  shockSpringGeo.dispose();

  const damperParts = [
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.38, 8), pos: [0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.38, 8), pos: [-0.14, 0.54, -0.63], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), pos: [0.14, 0.68, -0.60], rot: [0.22, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), pos: [-0.14, 0.68, -0.60], rot: [0.22, 0, 0] }
  ];
  const dampers = buildMergedMesh(damperParts, VEH_MATS.chrome, { castShadow: false, name: 'ShineShockDampers' });
  bodyGroup.add(dampers);
  damperParts.forEach((p) => p.geo.dispose());

  // 5. SPORTY UPSWEPT MATTE-BLACK SILENCER + FULL-LENGTH CHROME MUFFLER COVER & CHROME END CAP!
  const exhCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.05, 0.68, 0.18),
    new THREE.Vector3(-0.17, 0.56, 0.27),
    new THREE.Vector3(-0.195, 0.33, 0.12),
    new THREE.Vector3(-0.20, 0.36, -0.35),
    new THREE.Vector3(-0.20, 0.46, -0.90)
  ]);
  const exhBlackParts = [
    { geo: new THREE.TubeGeometry(exhCurve, 22, 0.024, 8, false) },
    { geo: new THREE.CylinderGeometry(0.054, 0.044, 0.74, 12), pos: [-0.20, 0.40, -0.56], rot: [Math.PI / 2 - 0.18, 0, 0] }
  ];
  const exhBlack = buildMergedMesh(exhBlackParts, VEH_MATS.mattePlastic, { name: 'ShineBlackMuffler' });
  bodyGroup.add(exhBlack);
  exhBlackParts.forEach((p) => p.geo.dispose());

  // Gleaming full-length contoured chrome heat-shield cover on outer right (-X) flank + chrome end cone!
  const shieldGeo = new THREE.CylinderGeometry(0.060, 0.052, 0.56, 12, 1, true, -Math.PI * 0.94, Math.PI * 0.88);
  shieldGeo.rotateX(Math.PI / 2 - 0.18);
  const shineShieldMat = VEH_MATS.chrome.clone();
  shineShieldMat.side = THREE.DoubleSide;
  const chromeCoverParts = [
    { geo: shieldGeo, pos: [-0.202, 0.402, -0.56] },
    { geo: new THREE.CylinderGeometry(0.032, 0.052, 0.09, 12), pos: [-0.20, 0.472, -0.94], rot: [Math.PI / 2 - 0.18, 0, 0] }
  ];
  const chromeCover = buildMergedMesh(chromeCoverParts, shineShieldMat, { name: 'ShineChromeMufflerShield' });
  bodyGroup.add(chromeCover);
  chromeCoverParts.forEach((p) => p.geo.dispose());

  // 6. MUSCULAR SCULPTED 125cc HONDA SHINE FUEL TANK + FORWARD AERODYNAMIC KNEE SHROUDS!
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.35, 0.00);
  tankShape.lineTo(0.32, 0.02);
  tankShape.quadraticCurveTo(0.40, 0.10, 0.36, 0.21);
  tankShape.quadraticCurveTo(0.28, 0.285, 0.12, 0.295); // Broad sculpted top arch landing flush under fuel cap (y ≈ 1.049)
  tankShape.quadraticCurveTo(-0.10, 0.28, -0.24, 0.21);
  tankShape.quadraticCurveTo(-0.36, 0.14, -0.35, 0.00);
  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.285,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.032,
    bevelSegments: 3
  });
  tankGeo.translate(0, 0, -0.1425);
  tankGeo.rotateY(-Math.PI / 2);
  const tankMesh = new THREE.Mesh(tankGeo, tankPaint);
  tankMesh.position.set(0, 0.722, 0.15);
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  tankMesh.name = 'ShineMuscularTank';
  bodyGroup.add(tankMesh);

  // Forward Aerodynamic Tank Knee Shrouds + Flowing Executive Side Panels + Sharp Upswept Tail Cowl!
  const bodyCowls = [
    // Forward flared aerodynamic tank shrouds (classic Shine 125 broad stance!)
    { geo: new THREE.BoxGeometry(0.036, 0.16, 0.26), pos: [0.168, 0.84, 0.36], rot: [-0.26, -0.18, 0.08] },
    { geo: new THREE.BoxGeometry(0.036, 0.16, 0.26), pos: [-0.168, 0.84, 0.36], rot: [-0.26, 0.18, -0.08] },
    // Flowing executive side panels below seat
    { geo: new THREE.BoxGeometry(0.038, 0.18, 0.38), pos: [0.142, 0.67, -0.32], rot: [0.16, 0.07, -0.05] },
    { geo: new THREE.BoxGeometry(0.038, 0.18, 0.38), pos: [-0.142, 0.67, -0.32], rot: [0.16, -0.07, 0.05] },
    // Sharp upswept rear tail fairing tapering to diamond taillight!
    { geo: new THREE.BoxGeometry(0.038, 0.125, 0.44), pos: [0.128, 0.77, -0.72], rot: [0.22, -0.12, 0] },
    { geo: new THREE.BoxGeometry(0.038, 0.125, 0.44), pos: [-0.128, 0.77, -0.72], rot: [0.22, 0.12, 0] },
    { geo: new THREE.BoxGeometry(0.20, 0.06, 0.15), pos: [0, 0.855, -0.92], rot: [0.22, 0, 0] }
  ];
  const cowlBodyMesh = buildMergedMesh(bodyCowls, tankPaint, { name: 'ShineShroudsAndTailCowl' });
  bodyGroup.add(cowlBodyMesh);
  bodyCowls.forEach((p) => p.geo.dispose());

  // Honda Shine Tank Wing-Chevron & SHINE 125 Side Panel Graphic Decals!
  [1, -1].forEach((side) => {
    const tDecal = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.155, 0.46), tankDecalMat);
    tDecal.position.set(side * 0.178, 0.90, 0.17);
    tDecal.rotation.y = side > 0 ? 0.05 : -0.05;
    bodyGroup.add(tDecal);

    const pDecal = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.135, 0.32), panelDecalMat);
    pDecal.position.set(side * 0.162, 0.675, -0.32);
    pDecal.rotation.x = 0.16;
    pDecal.rotation.y = side > 0 ? 0.07 : -0.07;
    bodyGroup.add(pDecal);
  });

  // 7. PLUSH GENTLY-CONTOURED EXECUTIVE SEAT + BODY-COLORED SCULPTED ALUMINUM GRAB RAIL!
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.44, 0.00);
  seatShape.lineTo(0.40, 0.00);
  seatShape.quadraticCurveTo(0.44, 0.07, 0.37, 0.135);
  seatShape.lineTo(0.14, 0.105);
  seatShape.quadraticCurveTo(-0.04, 0.13, -0.18, 0.145);
  seatShape.lineTo(-0.40, 0.155);
  seatShape.quadraticCurveTo(-0.46, 0.11, -0.44, 0.00);
  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.275,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 2
  });
  seatGeo.translate(0, 0, -0.1375);
  seatGeo.rotateY(-Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, VEH_MATS.seatLeather);
  seatMesh.position.set(0, 0.74, -0.42);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  seatMesh.name = 'ShineExecutiveSeat';
  bodyGroup.add(seatMesh);

  // Sleek Sculpted Aluminum Grab Rail wrapping tightly around rear tail (classic Honda Shine look!)
  const grabParts = [
    { geo: new THREE.BoxGeometry(0.028, 0.024, 0.26), pos: [0.145, 0.875, -0.80], rot: [0.18, -0.10, 0] },
    { geo: new THREE.BoxGeometry(0.028, 0.024, 0.26), pos: [-0.145, 0.875, -0.80], rot: [0.18, 0.10, 0] },
    { geo: new THREE.BoxGeometry(0.28, 0.026, 0.042), pos: [0, 0.902, -0.94], rot: [0.18, 0, 0] }
  ];
  const grabMesh = buildMergedMesh(grabParts, tankPaint, { castShadow: false, name: 'ShineSculptedGrabRail' });
  bodyGroup.add(grabMesh);
  grabParts.forEach((p) => p.geo.dispose());

  // 8. ICONIC HONDA CB SHINE V-SHAPED NOSE COWL + CHROME VISOR MUSTACHE GARNISH + SMOKED WINDSCREEN!
  const noseParts = [
    // Swept aerodynamic V-shaped upper cowl cheeks
    { geo: new THREE.BoxGeometry(0.31, 0.22, 0.16), pos: [0, 0.00, 0.16], rot: [-0.24, 0, 0] },
    { geo: new THREE.BoxGeometry(0.055, 0.21, 0.22), pos: [0.148, 0.00, 0.14], rot: [-0.22, 0.26, -0.08] },
    { geo: new THREE.BoxGeometry(0.055, 0.21, 0.22), pos: [-0.148, 0.00, 0.14], rot: [-0.22, -0.26, 0.08] },
    // Tapered upper brow sloping into smoked windscreen
    { geo: new THREE.BoxGeometry(0.26, 0.12, 0.14), pos: [0, 0.145, 0.12], rot: [-0.52, 0, 0] },
    // Sharp V-chin scoop below headlight
    { geo: new THREE.BoxGeometry(0.22, 0.048, 0.11), pos: [0, -0.115, 0.195], rot: [-0.26, 0, 0] }
  ];
  const noseMesh = buildMergedMesh(noseParts, tankPaint, { name: 'ShineVShapedNoseCowl' });
  steeringAssembly.add(noseMesh);
  noseParts.forEach((p) => p.geo.dispose());

  // SIGNATURE CURVED CHROME VISOR GARNISH ("Mustache / Eyebrow" trim above headlight — THE Honda Shine trademark!)
  const chromeGarnishCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.142, 0.048, 0.205),
    new THREE.Vector3(-0.075, 0.095, 0.238),
    new THREE.Vector3(0.000, 0.106, 0.248),
    new THREE.Vector3(0.075, 0.095, 0.238),
    new THREE.Vector3(0.142, 0.048, 0.205)
  ]);
  const garnishMesh = new THREE.Mesh(
    new THREE.TubeGeometry(chromeGarnishCurve, 16, 0.015, 8, false),
    VEH_MATS.chrome
  );
  garnishMesh.name = 'ShineChromeVisorGarnish';
  steeringAssembly.add(garnishMesh);

  // Smoked Dark Bubble Windscreen rising cleanly behind the chrome garnish!
  const bubbleVisor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.022), VEH_MATS.glass);
  bubbleVisor.position.set(0, 0.225, 0.11);
  bubbleVisor.rotation.x = -0.58;
  steeringAssembly.add(bubbleVisor);

  // Broad Diamond / Pentagonal Multi-Reflector Honda Shine Headlight + Clear Curved Lens!
  const hlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.142, 0.045), VEH_MATS.reflector);
  hlOuter.position.set(0, -0.005, 0.228);
  hlOuter.rotation.x = -0.22;
  steeringAssembly.add(hlOuter);

  const hlGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.215, 0.122, 0.022),
    lights ? lights.headMat : VEH_MATS.reflector
  );
  hlGlow.position.set(0, -0.005, 0.248);
  hlGlow.rotation.x = -0.22;
  steeringAssembly.add(hlGlow);

  const hlGlass = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.130, 0.018), VEH_MATS.clearLens);
  hlGlass.position.set(0, -0.005, 0.258);
  hlGlass.rotation.x = -0.22;
  steeringAssembly.add(hlGlass);

  // Triple clamps + Twin-Ring Executive Meter Pod + Swept Angular Black Wing Mirrors!
  const steerMetaParts = [
    { geo: new THREE.BoxGeometry(0.25, 0.032, 0.088), pos: [0, 0.06, 0.01] },
    { geo: new THREE.BoxGeometry(0.25, 0.032, 0.088), pos: [0, -0.14, 0.08] },
    { geo: new THREE.BoxGeometry(0.20, 0.082, 0.105), pos: [0, 0.155, 0.07], rot: [0.46, 0, 0] },
    // Swept angular mirrors (wider, sportier executive styling than Splendor)
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), pos: [0.25, 0.195, 0.02], rot: [0, 0, -0.36] },
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), pos: [-0.25, 0.195, 0.02], rot: [0, 0, 0.36] },
    { geo: new THREE.BoxGeometry(0.125, 0.072, 0.024), pos: [0.315, 0.27, 0.02], rot: [0, 0, 0.08] },
    { geo: new THREE.BoxGeometry(0.125, 0.072, 0.024), pos: [-0.315, 0.27, 0.02], rot: [0, 0, -0.08] }
  ];
  const steerMeta = buildMergedMesh(steerMetaParts, VEH_MATS.mattePlastic, { castShadow: false, name: 'ShineCockpitAndMirrors' });
  steeringAssembly.add(steerMeta);
  steerMetaParts.forEach((p) => p.geo.dispose());

  // Twin-ring silver-bezel Honda Shine analog speedometer face!
  const meterFace = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.084), meterFaceMat);
  meterFace.position.set(0, 0.202, 0.044);
  meterFace.rotation.x = -1.10;
  meterFace.rotation.y = Math.PI;
  steeringAssembly.add(meterFace);

  [-0.315, 0.315].forEach((mx) => {
    const mg = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.060, 0.006), VEH_MATS.mirrorGlass);
    mg.position.set(mx, 0.27, 0.006);
    mg.rotation.z = mx > 0 ? 0.08 : -0.08;
    steeringAssembly.add(mg);
  });

  // Gold/Red Honda Nissin-style front disc brake caliper on lower fork slider!
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.092, 0.076), VEH_MATS.caliperRed);
  caliper.position.set(0.075, -0.58, 0.17);
  caliper.name = 'ShineFrontDiscCaliper';
  frontForkLower.add(caliper);
}

/**
 * HIGHLY DETAILED PROCEDURAL CAR EXTERIOR KIT (Merged per material: wheel arches, panel gaps,
 * slatted grille, windshield wipers, passenger/rear door handles, reverse lenses & undercarriage!)
 */
export function buildCarExteriorDetails(bodyGroup, { len, wid, chassisY, bodyH, cabLen, cabH, cabZ, cabBaseY, wheelR, wheelZ, isSuv }) {
  // 1. Flared Wheel Arches + Undercarriage Pan + Dual Windshield Wipers + Lower Air Dam (merged mattePlastic!)
  const archR = wheelR + 0.075;
  const trimParts = [
    // Solid dark undercarriage floor so looking under car shows real chassis, never hollow air!
    { geo: new THREE.BoxGeometry(wid - 0.16, 0.08, len - 0.35), pos: [0, chassisY - bodyH * 0.5 + 0.01, 0] },
    // Lower front air dam / splitter
    { geo: new THREE.BoxGeometry(wid * 0.88, 0.09, 0.14), pos: [0, chassisY - bodyH * 0.44, len * 0.5 + 0.05] },
    // Front windshield wipers (two arms + blades resting neatly along windshield base!)
    { geo: new THREE.BoxGeometry(0.42, 0.022, 0.022), pos: [-0.28, cabBaseY + 0.12, cabZ + cabLen * 0.50], rot: [0, 0, 0.16] },
    { geo: new THREE.BoxGeometry(0.42, 0.022, 0.022), pos: [0.24, cabBaseY + 0.12, cabZ + cabLen * 0.50], rot: [0, 0, 0.16] },
    // Side body rub strips (both flanks)
    { geo: new THREE.BoxGeometry(0.04, 0.06, len * 0.44), pos: [wid * 0.5 + 0.005, chassisY - 0.05, 0] }
  ];
  // 4 Sculpted Wheel Arch Flares wrapping cleanly over every tire!
  [
    [-wid * 0.5, wheelZ],
    [wid * 0.5, wheelZ],
    [-wid * 0.5, -wheelZ],
    [wid * 0.5, -wheelZ]
  ].forEach(([ax, az]) => {
    trimParts.push({
      geo: new THREE.TorusGeometry(archR, 0.045, 6, 14, Math.PI),
      pos: [ax, wheelR, az],
      rot: [0, Math.PI / 2, 0]
    });
  });
  const trimMesh = buildMergedMesh(trimParts, VEH_MATS.mattePlastic, { castShadow: false, receiveShadow: true, name: 'CarWheelArchesAndWipers' });
  bodyGroup.add(trimMesh);
  trimParts.forEach((p) => p.geo.dispose());

  // 2. Crisp Recessed Panel Gaps (hood, trunk, passenger/rear door seams — merged!)
  const seamParts = [
    // Hood side seams
    { geo: new THREE.BoxGeometry(0.016, 0.016, len * 0.28), pos: [-wid * 0.41, chassisY + (isSuv ? 0.43 : 0.35), len * 0.31], rot: [isSuv ? 0.04 : 0.12, 0, 0] },
    { geo: new THREE.BoxGeometry(0.016, 0.016, len * 0.28), pos: [wid * 0.41, chassisY + (isSuv ? 0.43 : 0.35), len * 0.31], rot: [isSuv ? 0.04 : 0.12, 0, 0] },
    // Passenger-side front & rear vertical door panel seams
    { geo: new THREE.BoxGeometry(0.016, bodyH - 0.06, 0.016), pos: [wid * 0.5 + 0.004, chassisY, cabZ + cabLen * 0.42] },
    { geo: new THREE.BoxGeometry(0.016, bodyH - 0.06, 0.016), pos: [wid * 0.5 + 0.004, chassisY, cabZ - 0.04] },
    { geo: new THREE.BoxGeometry(0.016, bodyH - 0.06, 0.016), pos: [wid * 0.5 + 0.004, chassisY, cabZ - cabLen * 0.42] },
    // Driver-side rear door vertical seam
    { geo: new THREE.BoxGeometry(0.016, bodyH - 0.06, 0.016), pos: [-wid * 0.5 - 0.004, chassisY, cabZ - cabLen * 0.42] },
    // Rear trunk seam line
    { geo: new THREE.BoxGeometry(wid * 0.78, 0.016, 0.016), pos: [0, chassisY + bodyH * 0.45, -len * 0.5 - 0.004] }
  ];
  const seamMesh = buildMergedMesh(seamParts, VEH_MATS.panelSeam, { castShadow: false, receiveShadow: false, name: 'CarPanelGaps' });
  bodyGroup.add(seamMesh);
  seamParts.forEach((p) => p.geo.dispose());

  // 3. Chrome Door Handles (passenger front + rear + driver rear), Horizontal Grille Slats & Exhaust Tip (merged chrome!)
  const chromeParts = [
    { geo: new THREE.BoxGeometry(0.045, 0.04, 0.15), pos: [wid * 0.5 + 0.018, chassisY + bodyH * 0.26, cabZ + 0.14] },
    { geo: new THREE.BoxGeometry(0.045, 0.04, 0.15), pos: [wid * 0.5 + 0.018, chassisY + bodyH * 0.26, cabZ - 0.52] },
    { geo: new THREE.BoxGeometry(0.045, 0.04, 0.15), pos: [-wid * 0.5 - 0.018, chassisY + bodyH * 0.26, cabZ - 0.52] },
    // Tailpipe exhaust tip peeking cleanly beneath rear bumper
    { geo: new THREE.CylinderGeometry(0.036, 0.036, 0.24, 10), pos: [wid * 0.28, chassisY - bodyH * 0.44, -len * 0.5 - 0.04], rot: [Math.PI / 2, 0, 0] }
  ];
  for (let i = -1; i <= 1; i++) {
    chromeParts.push({
      geo: new THREE.BoxGeometry(wid * 0.48, 0.022, 0.035),
      pos: [0, chassisY + 0.06 + i * 0.075, len * 0.5 + 0.052]
    });
  }
  const chromeMesh = buildMergedMesh(chromeParts, VEH_MATS.chrome, { castShadow: false, receiveShadow: false, name: 'CarChromeHandlesGrille' });
  bodyGroup.add(chromeMesh);
  chromeParts.forEach((p) => p.geo.dispose());

  // 4. Clear Reverse Light Inserts beside Rear Tail Lamps (merged!)
  const revParts = [
    { geo: new THREE.BoxGeometry(0.11, 0.12, 0.04), pos: [-wid * 0.24, chassisY + 0.08, -len * 0.5 - 0.04] },
    { geo: new THREE.BoxGeometry(0.11, 0.12, 0.04), pos: [wid * 0.24, chassisY + 0.08, -len * 0.5 - 0.04] }
  ];
  const revMesh = buildMergedMesh(revParts, VEH_MATS.reverseLens, { castShadow: false, receiveShadow: false, name: 'CarReverseLights' });
  bodyGroup.add(revMesh);
  revParts.forEach((p) => p.geo.dispose());
}

/**
 * HIGHLY DETAILED PROCEDURAL TRUCK EXTERIOR KIT (Merged wheel arches, slatted grille, wipers, fuel tanks, mudflaps!)
 */
export function buildTruckExteriorDetails(bodyGroup) {
  const trimParts = [
    // Dual windshield wipers on truck cab
    { geo: new THREE.BoxGeometry(0.55, 0.028, 0.028), pos: [-0.45, 2.38, 3.56], rot: [0, 0, 0.14] },
    { geo: new THREE.BoxGeometry(0.55, 0.028, 0.028), pos: [0.45, 2.38, 3.56], rot: [0, 0, 0.14] },
    // Under-chassis diesel fuel tank (+X) & compressed air brake tank (-X)
    { geo: new THREE.CylinderGeometry(0.28, 0.28, 1.25, 12), pos: [1.02, 0.85, 0.35], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.22, 0.22, 1.05, 10), pos: [-1.02, 0.85, 0.35], rot: [Math.PI / 2, 0, 0] },
    // Heavy rubber mudflaps behind rear dual axles
    { geo: new THREE.BoxGeometry(0.46, 0.42, 0.03), pos: [-1.22, 0.48, -3.38] },
    { geo: new THREE.BoxGeometry(0.46, 0.42, 0.03), pos: [1.22, 0.48, -3.38] },
    // Front wheel arches wrapping front truck tires
    { geo: new THREE.TorusGeometry(0.65, 0.06, 6, 14, Math.PI), pos: [-1.20, 0.56, 2.85], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.TorusGeometry(0.65, 0.06, 6, 14, Math.PI), pos: [1.20, 0.56, 2.85], rot: [0, Math.PI / 2, 0] }
  ];
  const trimMesh = buildMergedMesh(trimParts, VEH_MATS.mattePlastic, { castShadow: false, receiveShadow: true, name: 'TruckExteriorDetails' });
  bodyGroup.add(trimMesh);
  trimParts.forEach((p) => p.geo.dispose());

  // Slatted front chrome grille + cab door handles & climbing steps
  const chromeParts = [
    { geo: new THREE.BoxGeometry(0.05, 0.18, 0.06), pos: [-1.21, 1.85, 2.15] },
    { geo: new THREE.BoxGeometry(0.05, 0.18, 0.06), pos: [1.21, 1.85, 2.15] },
    { geo: new THREE.BoxGeometry(0.18, 0.04, 0.48), pos: [-1.24, 0.92, 2.15] },
    { geo: new THREE.BoxGeometry(0.18, 0.04, 0.48), pos: [1.24, 0.92, 2.15] }
  ];
  for (let i = -2; i <= 2; i++) {
    chromeParts.push({
      geo: new THREE.BoxGeometry(1.38, 0.035, 0.04),
      pos: [0, 1.65 + i * 0.11, 4.32]
    });
  }
  const chromeMesh = buildMergedMesh(chromeParts, VEH_MATS.chrome, { castShadow: false, receiveShadow: false, name: 'TruckChromeGrille' });
  bodyGroup.add(chromeMesh);
  chromeParts.forEach((p) => p.geo.dispose());
}

/**
 * HIGHLY DETAILED PROCEDURAL AUTO-RICKSHAW EXTERIOR KIT (Merged wiper, front fender, bumper guard, rear mudflaps!)
 */
export function buildAutoExteriorDetails(bodyGroup) {
  const trimParts = [
    // Front curved wheel arch mudguard above front wheel
    { geo: new THREE.TorusGeometry(0.34, 0.036, 6, 12, Math.PI), pos: [0, 0.28, 1.05], rot: [0, Math.PI / 2, 0] },
    // Single iconic Bajaj center windshield wiper
    { geo: new THREE.BoxGeometry(0.36, 0.020, 0.020), pos: [0.08, 1.15, 0.99], rot: [0, 0, 0.28] },
    // Rear wheel arch flares + rubber mudflaps
    { geo: new THREE.TorusGeometry(0.33, 0.035, 6, 12, Math.PI), pos: [-0.66, 0.28, -0.82], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.TorusGeometry(0.33, 0.035, 6, 12, Math.PI), pos: [0.66, 0.28, -0.82], rot: [0, Math.PI / 2, 0] },
    { geo: new THREE.BoxGeometry(0.24, 0.22, 0.025), pos: [-0.66, 0.22, -1.16] },
    { geo: new THREE.BoxGeometry(0.24, 0.22, 0.025), pos: [0.66, 0.22, -1.16] }
  ];
  const trimMesh = buildMergedMesh(trimParts, VEH_MATS.mattePlastic, { castShadow: false, receiveShadow: true, name: 'AutoExteriorTrim' });
  bodyGroup.add(trimMesh);
  trimParts.forEach((p) => p.geo.dispose());

  // Chrome front crash guard + side wing mirrors
  const chromeParts = [
    { geo: new THREE.CylinderGeometry(0.020, 0.020, 1.16, 8), pos: [0, 0.44, 1.32], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.20, 6), pos: [-0.68, 1.32, 0.86], rot: [0, 0, 0.6] },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.20, 6), pos: [0.68, 1.32, 0.86], rot: [0, 0, -0.6] },
    { geo: new THREE.BoxGeometry(0.09, 0.13, 0.03), pos: [-0.77, 1.38, 0.86] },
    { geo: new THREE.BoxGeometry(0.09, 0.13, 0.03), pos: [0.77, 1.38, 0.86] }
  ];
  const chromeMesh = buildMergedMesh(chromeParts, VEH_MATS.chrome, { castShadow: false, receiveShadow: false, name: 'AutoChromeGuard' });
  bodyGroup.add(chromeMesh);
  chromeParts.forEach((p) => p.geo.dispose());
}

/**
 * MINIMAL-GPU DETAILED VEHICLE INTERIOR WITH SEPARATE INTERIOR LOD!
 * - Far away (> 22m): single dark lowInteriorMesh box (1 draw call, zero shadows).
 * - Close / Inside (<= 22m or player driving): detailedInteriorGroup with:
 *   - Merged static interior (dashboard, center console, seats, headrests, interior mirror mount) — NO shadows!
 *   - Baked 256x128 dashboard dial + bump relief plane (zero extra gauge polygons!)
 *   - Live animated Steering Wheel (for car/truck), Gear Lever (H-gate tilt), Speedo & RPM Needles!
 *   - Needles & lever ONLY animate when detailedInteriorGroup.visible === true!
 */
export function buildMinimalInterior(bodyGroup, {
  category = 'car',
  wid = 1.78,
  cabBaseY = 0.81,
  cabH = 0.78,
  cabZ = -0.18,
  cabLen = 2.10,
  driverX = -0.34,
  seatZ = -0.36,
  dashZ = 0.54,
  dashY = 0.93,
  steerWheel = null
}) {
  const interiorRoot = new THREE.Group();
  interiorRoot.name = 'VehicleInteriorLOD';
  bodyGroup.add(interiorRoot);

  // --- 1. DISTANT INTERIOR LOD PROXY (1 single ultra-cheap dark silhouette box, zero shadows!) ---
  const proxyW = Math.max(0.9, wid - 0.36);
  const proxyH = Math.max(0.45, cabH * 0.66);
  const proxyL = Math.max(0.9, cabLen * 0.76);
  const lowInteriorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(proxyW, proxyH, proxyL),
    VEH_MATS.interiorProxy
  );
  lowInteriorMesh.position.set(0, cabBaseY + proxyH * 0.36, cabZ);
  lowInteriorMesh.castShadow = false;
  lowInteriorMesh.receiveShadow = false;
  lowInteriorMesh.visible = false;
  lowInteriorMesh.name = 'InteriorLowLOD';
  interiorRoot.add(lowInteriorMesh);

  // --- 2. CLOSE / INSIDE DETAILED INTERIOR (Merged static meshes, zero shadows, baked dashboard!) ---
  const detailedInteriorGroup = new THREE.Group();
  detailedInteriorGroup.name = 'InteriorHighLOD';
  interiorRoot.add(detailedInteriorGroup);

  const staticParts = [];
  const dashW = Math.max(0.95, wid - 0.28);

  // Dashboard shell + hooded meter binnacle
  staticParts.push(
    { geo: new THREE.BoxGeometry(dashW, 0.26, 0.36), pos: [0, dashY, dashZ] },
    { geo: new THREE.BoxGeometry(dashW * 0.42, 0.10, 0.24), pos: [driverX, dashY + 0.16, dashZ - 0.02] }
  );

  if (category !== 'auto') {
    // Center transmission console tunnel + parking brake handle
    staticParts.push(
      { geo: new THREE.BoxGeometry(0.24, 0.22, cabLen * 0.56), pos: [0, cabBaseY - 0.14, cabZ + 0.06] },
      // Front & rear headrests + sculpted seat bolsters
      { geo: new THREE.BoxGeometry(0.26, 0.18, 0.10), pos: [driverX, cabBaseY + 0.48, seatZ - 0.20] },
      { geo: new THREE.BoxGeometry(0.26, 0.18, 0.10), pos: [-driverX, cabBaseY + 0.48, seatZ - 0.20] }
    );
    if (category === 'car') {
      // Rear bench seat & rear headrests
      staticParts.push(
        { geo: new THREE.BoxGeometry(wid - 0.38, 0.14, 0.42), pos: [0, cabBaseY - 0.18, cabZ - cabLen * 0.30] },
        { geo: new THREE.BoxGeometry(wid - 0.38, 0.42, 0.12), pos: [0, cabBaseY + 0.08, cabZ - cabLen * 0.42] }
      );
    }
  } else {
    // Auto-rickshaw front driver stool + backrest
    staticParts.push(
      { geo: new THREE.BoxGeometry(0.42, 0.10, 0.36), pos: [0, 0.68, 0.22] },
      { geo: new THREE.BoxGeometry(0.40, 0.36, 0.08), pos: [0, 0.88, 0.05] }
    );
  }

  // Interior rear-view mirror stalk + frame at top center of windshield
  const mirrorY = cabBaseY + cabH - 0.11;
  const mirrorZ = cabZ + cabLen * 0.41;
  staticParts.push(
    { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.10, 6), pos: [0, mirrorY + 0.05, mirrorZ] },
    { geo: new THREE.BoxGeometry(0.22, 0.065, 0.025), pos: [0, mirrorY, mirrorZ] }
  );

  const staticInteriorMesh = buildMergedMesh(staticParts, VEH_MATS.interiorDark, {
    castShadow: false,
    receiveShadow: false,
    name: 'MergedInteriorShell'
  });
  detailedInteriorGroup.add(staticInteriorMesh);
  staticParts.forEach((p) => p.geo.dispose());

  // Reflective rear-view mirror face (facing driver -Z)
  const intMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.052), VEH_MATS.mirrorGlass);
  intMirrorGlass.position.set(0, mirrorY, mirrorZ - 0.014);
  intMirrorGlass.rotation.y = Math.PI;
  intMirrorGlass.castShadow = false;
  intMirrorGlass.receiveShadow = false;
  detailedInteriorGroup.add(intMirrorGlass);

  // Baked Dashboard Face Plane (256x128 color + bump map: Speedo, RPM, AC vents, Stereo — 2 triangles total!)
  const dashFaceW = dashW * 0.86;
  const dashFaceH = 0.22;
  const dashFaceZ = dashZ - 0.184;
  const dashFace = new THREE.Mesh(new THREE.PlaneGeometry(dashFaceW, dashFaceH), VEH_MATS.dashFace);
  dashFace.position.set(0, dashY + 0.02, dashFaceZ);
  dashFace.rotation.y = Math.PI; // Faces backward (-Z) toward seated driver!
  dashFace.castShadow = false;
  dashFace.receiveShadow = false;
  dashFace.name = 'BakedDashboardCluster';
  detailedInteriorGroup.add(dashFace);

  // Live Analog Speedometer & RPM Needles (super-cheap 2-triangle meshes, animated ONLY when interior is visible!)
  function makeNeedle(xPos, yPos) {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, yPos, dashFaceZ - 0.006);
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.044), VEH_MATS.needleRed);
    blade.position.y = 0.018;
    blade.rotation.y = Math.PI;
    blade.castShadow = false;
    blade.receiveShadow = false;
    pivot.add(blade);
    detailedInteriorGroup.add(pivot);
    return pivot;
  }
  // In reversed plane (facing -Z), left side of texture (x=40/256, 94/256) sits on driver (-X) side!
  const speedNeedle = makeNeedle(dashFaceW * (0.5 - 40 / 256), dashY + 0.02);
  const rpmNeedle = makeNeedle(dashFaceW * (0.5 - 94 / 256), dashY + 0.02);

  // Live Animated Interior Gear Lever (tilts cleanly into matching H-gate gear slot!)
  const gearLeverPivot = new THREE.Group();
  const leverY = category === 'auto' ? 0.72 : (cabBaseY - 0.04);
  const leverZ = category === 'auto' ? 0.56 : (seatZ + 0.30);
  const leverX = category === 'auto' ? 0.18 : 0.0;
  gearLeverPivot.position.set(leverX, leverY, leverZ);
  const leverStick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.24, 6), VEH_MATS.chrome);
  leverStick.position.y = 0.12;
  leverStick.castShadow = false;
  leverStick.receiveShadow = false;
  gearLeverPivot.add(leverStick);
  const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), VEH_MATS.mattePlastic);
  leverKnob.position.y = 0.25;
  leverKnob.castShadow = false;
  leverKnob.receiveShadow = false;
  gearLeverPivot.add(leverKnob);
  detailedInteriorGroup.add(gearLeverPivot);

  // Move existing steering wheel under detailedInteriorGroup? Keep steerWheel on its column in bodyGroup
  // and toggle its visibility cleanly with interior LOD!
  const updateInteriorAnim = (speedKmh, rpm, gear) => {
    if (!detailedInteriorGroup.visible) return; // Zero CPU work when interior LOD is hidden!
    const spdNorm = THREE.MathUtils.clamp(speedKmh / 140, 0, 1);
    const rpmNorm = THREE.MathUtils.clamp(rpm || 0, 0, 1.05);
    // Sweep smoothly from bottom-left (+2.2 rad) clockwise to bottom-right (-2.2 rad)
    speedNeedle.rotation.z = 2.15 - spdNorm * 4.30;
    rpmNeedle.rotation.z = 2.15 - rpmNorm * 4.30;

    // Tilt interior gear lever into authentic H-pattern slot!
    const gMap = {
      0: [0, 0],
      1: [0.22, 0.20],
      2: [-0.22, 0.20],
      3: [0.22, 0],
      4: [-0.22, 0],
      5: [0.22, -0.20],
      '-1': [-0.22, -0.20]
    };
    const [gx, gz] = gMap[String(gear)] || [0, 0];
    gearLeverPivot.rotation.x = gx;
    gearLeverPivot.rotation.z = gz;
  };

  return {
    interiorRoot,
    lowInteriorMesh,
    detailedInteriorGroup,
    steerWheel,
    updateInteriorAnim
  };
}

/**
 * ULTRA-LIGHTWEIGHT FAR-DISTANCE VEHICLE LOD PROXY (> 54m away — 1-2 meshes total!)
 */
export function buildLowDetailProxy(category, colorHex, spec = {}) {
  const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.2 });
  const parts = [];

  if (category === 'bike') {
    parts.push(
      { geo: new THREE.BoxGeometry(0.46, 0.72, 1.85), pos: [0, 0.62, 0] }
    );
  } else if (category === 'truck') {
    parts.push(
      { geo: new THREE.BoxGeometry(2.38, 2.55, 2.85), pos: [0, 1.95, 2.75] },
      { geo: new THREE.BoxGeometry(2.48, 2.45, 5.20), pos: [0, 2.25, -1.45] }
    );
  } else if (category === 'auto') {
    parts.push(
      { geo: new THREE.BoxGeometry(1.36, 1.45, 2.35), pos: [0, 0.98, 0] }
    );
  } else {
    const len = spec.len || 4.0;
    const wid = spec.wid || 1.8;
    parts.push(
      { geo: new THREE.BoxGeometry(wid, 0.62, len), pos: [0, 0.58, 0] },
      { geo: new THREE.BoxGeometry(wid - 0.24, 0.72, len * 0.54), pos: [0, 1.18, -0.18] }
    );
  }

  const proxy = buildMergedMesh(parts, paint, { castShadow: false, receiveShadow: false, name: 'VehicleLowLOD' });
  parts.forEach((p) => p.geo.dispose());
  proxy.visible = false;
  return proxy;
}
