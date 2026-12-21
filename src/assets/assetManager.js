import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import registryData from './assetRegistry.json';

/**
 * BHAARAT STREETS — CENTRAL 3D ASSET MANAGER & STREAMING PIPELINE
 *
 * Responsibilities:
 *  1. Single source of truth via src/assets/assetRegistry.json (metadata, licence, normalisation, LOD).
 *  2. Asynchronous GLB/GLTF loading with in-flight Promise deduplication (1 fetch per asset).
 *  3. Shared GPU geometry, material, and texture reuse across instances (zero duplication).
 *  4. Automatic bounding-box normalisation (center X/Z, snap minY = 0, scale to real-world metres).
 *  5. THREE.AnimationMixer skeletal animation controller with smooth crossfade transitions.
 *  6. Distance-based THREE.LOD & InstancedMesh batching helpers for repeated world props.
 *  7. Reference-counted GPU disposal integrated with SmartRender chunk unloading.
 */

const loader = new GLTFLoader();

// Internal caches keyed by registry asset ID
const registryById = new Map();
for (const entry of registryData.assets) {
  registryById.set(entry.id, entry);
}

const templateCache = new Map();   // id -> { scene, animations, entry, stats, refCount, lastUsedAt }
const inFlightLoads = new Map();   // id -> Promise<template>
const activeMixers = new Set();    // Set<SkinnedAnimationController>

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

/**
 * Computes geometry & material stats for a loaded GLTF scene and tags all geometries
 * with `userData.shared = true` so SmartRender chunk disposal never double-frees shared buffers.
 */
function inspectAndPrepareTemplate(root, entry) {
  let meshCount = 0;
  let triangleCount = 0;
  let vertexCount = 0;
  const materials = new Set();
  const textures = new Set();
  let hasSkinnedMesh = false;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    meshCount++;
    if (obj.isSkinnedMesh) hasSkinnedMesh = true;

    const geom = obj.geometry;
    if (geom) {
      geom.userData.shared = true;
      geom.userData.assetId = entry.id;
      const posAttr = geom.attributes?.position;
      if (posAttr) vertexCount += posAttr.count;
      if (geom.index) {
        triangleCount += Math.floor(geom.index.count / 3);
      } else if (posAttr) {
        triangleCount += Math.floor(posAttr.count / 3);
      }
    }

    obj.castShadow = true;
    obj.receiveShadow = true;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      mat.userData.shared = true;
      mat.userData.assetId = entry.id;
      if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
        mat.envMapIntensity = Math.min(1.2, mat.envMapIntensity ?? 0.9);
      }
      materials.add(mat);

      const texKeys = [
        'map', 'normalMap', 'roughnessMap', 'metalnessMap',
        'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap'
      ];
      for (const k of texKeys) {
        const tex = mat[k];
        if (tex && tex.isTexture) {
          tex.anisotropy = Math.min(4, tex.anisotropy || 4);
          textures.add(tex);
        }
      }
    }
  });

  return {
    meshCount,
    triangleCount,
    vertexCount,
    materialCount: materials.size,
    textureCount: textures.size,
    hasSkinnedMesh
  };
}

/**
 * Wraps a cloned GLTF root in a normalized Group whose origin sits cleanly on the ground (minY === 0),
 * centered horizontally (X=0, Z=0), uniformly scaled to target metres, and oriented along facingYaw.
 */
function normalizeInstance(rawRoot, normCfg = {}) {
  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedAssetRoot';

  const pivot = new THREE.Group();
  pivot.name = 'NormalizedAssetPivot';
  pivot.add(rawRoot);
  wrapper.add(pivot);

  rawRoot.updateMatrixWorld(true);
  _box.setFromObject(rawRoot);

  if (!_box.isEmpty()) {
    _box.getSize(_size);
    _box.getCenter(_center);

    // Center X/Z and snap bottom to Y=0 (fixes RigModels cm/mm offset origins such as minY=+850.87!)
    rawRoot.position.x -= _center.x;
    rawRoot.position.z -= _center.z;
    if (normCfg.groundOrigin !== false) {
      rawRoot.position.y -= _box.min.y;
    } else {
      rawRoot.position.y -= _center.y;
    }

    // Uniform scale to real-world metres based on registry mode ('height' | 'length' | 'width')
    const targetSize = normCfg.targetSize;
    if (targetSize && targetSize > 0) {
      let currentDim = _size.y;
      if (normCfg.mode === 'length') {
        currentDim = Math.max(_size.z, _size.x);
      } else if (normCfg.mode === 'width') {
        currentDim = Math.min(_size.x, _size.z);
      }
      if (currentDim > 1e-4) {
        const s = targetSize / currentDim;
        pivot.scale.setScalar(s);
      }
    }

    // Align forward axis if model's longest horizontal axis is X instead of Z for 'length' mode
    if (normCfg.mode === 'length' && _size.x > _size.z * 1.15 && normCfg.autoAlignZ !== false) {
      pivot.rotation.y += Math.PI / 2;
    }
  }

  if (typeof normCfg.facingYaw === 'number' && normCfg.facingYaw !== 0) {
    pivot.rotation.y += normCfg.facingYaw;
  }
  if (typeof normCfg.offsetY === 'number' && normCfg.offsetY !== 0) {
    pivot.position.y += normCfg.offsetY;
  }

  wrapper.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(wrapper);
  wrapper.userData.bounds = finalBox;
  return wrapper;
}

/**
 * Reusable Skeletal Animation Controller powered by THREE.AnimationMixer.
 * Maps arbitrary clip names onto standard Bhaarat Streets states:
 *   idle | walk | run | jump | sit | action
 * and transitions smoothly via crossFadeTo().
 */
export class SkinnedAnimationController {
  constructor(root, clips = []) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = new Map();
    this.currentState = null;
    this.currentAction = null;
    this.disposed = false;

    this._indexClips(clips);
    activeMixers.add(this);
  }

  _indexClips(clips) {
    const patterns = {
      idle: /idle|stand|breath/i,
      walk: /walk|stroll/i,
      run: /run|sprint|jog/i,
      jump: /jump|hop|leap/i,
      sit: /sit|seat|drive|ride/i
    };

    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      const rawKey = clip.name.toLowerCase();
      this.actions.set(rawKey, action);

      for (const [semantic, regex] of Object.entries(patterns)) {
        if (!this.actions.has(semantic) && regex.test(clip.name)) {
          this.actions.set(semantic, action);
        }
      }
    }
  }

  hasState(stateName) {
    return this.actions.has(stateName.toLowerCase());
  }

  play(stateName, { fadeDuration = 0.22, timeScale = 1.0, loop = THREE.LoopRepeat } = {}) {
    if (this.disposed) return false;
    const key = stateName.toLowerCase();
    const nextAction = this.actions.get(key);
    if (!nextAction) return false;

    nextAction.timeScale = timeScale;
    nextAction.setLoop(loop, loop === THREE.LoopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = loop === THREE.LoopOnce;

    if (this.currentAction === nextAction) {
      return true;
    }

    nextAction.reset().play();
    if (this.currentAction) {
      this.currentAction.crossFadeTo(nextAction, fadeDuration, true);
    }
    this.currentAction = nextAction;
    this.currentState = key;
    return true;
  }

  update(dt) {
    if (!this.disposed) {
      this.mixer.update(dt);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    activeMixers.delete(this);
  }
}

/**
 * Loads and caches a GLB/GLTF template by registry asset ID.
 * Deduplicates simultaneous requests so each file is downloaded and parsed once.
 */
export function loadAssetTemplate(assetId) {
  const entry = registryById.get(assetId);
  if (!entry) {
    return Promise.reject(new Error(`[AssetManager] Unknown assetId: "${assetId}"`));
  }
  if (!entry.localPath || entry.status !== 'integrated') {
    return Promise.reject(
      new Error(`[AssetManager] Asset "${assetId}" is not integrated (status: ${entry.status})`)
    );
  }

  const cached = templateCache.get(assetId);
  if (cached) {
    cached.lastUsedAt = performance.now();
    return Promise.resolve(cached);
  }

  if (inFlightLoads.has(assetId)) {
    return inFlightLoads.get(assetId);
  }

  const promise = new Promise((resolve, reject) => {
    loader.load(
      entry.localPath,
      (gltf) => {
        inFlightLoads.delete(assetId);
        const stats = inspectAndPrepareTemplate(gltf.scene, entry);
        const record = {
          id: assetId,
          entry,
          scene: gltf.scene,
          animations: gltf.animations || [],
          stats,
          refCount: 0,
          lastUsedAt: performance.now()
        };
        templateCache.set(assetId, record);
        resolve(record);
      },
      undefined,
      (err) => {
        inFlightLoads.delete(assetId);
        reject(err);
      }
    );
  });

  inFlightLoads.set(assetId, promise);
  return promise;
}

/**
 * Asynchronously instantiates a normalized, ref-counted 3D model from the registry.
 * Static models share geometries/materials; rigged models use SkeletonUtils.clone
 * and automatically expose a SkinnedAnimationController if animation clips exist.
 */
export async function instantiateAsset(assetId, overrides = {}) {
  const tpl = await loadAssetTemplate(assetId);
  tpl.refCount++;
  tpl.lastUsedAt = performance.now();

  const clonedRoot = tpl.stats.hasSkinnedMesh
    ? SkeletonUtils.clone(tpl.scene)
    : tpl.scene.clone(true);

  // Ensure shadow preferences and shared flags survive cloning
  const castShadow = overrides.castShadow ?? true;
  const receiveShadow = overrides.receiveShadow ?? true;
  clonedRoot.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
      if (obj.geometry) obj.geometry.userData.shared = true;
    }
  });

  const normCfg = { ...(tpl.entry.normalization || {}), ...(overrides.normalization || {}) };
  const group = normalizeInstance(clonedRoot, normCfg);
  group.name = `Asset_${assetId}`;
  group.userData.assetId = assetId;
  group.userData.assetEntry = tpl.entry;

  let animController = null;
  if (tpl.animations.length > 0 && overrides.enableAnimations !== false) {
    animController = new SkinnedAnimationController(clonedRoot, tpl.animations);
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    if (animController) animController.dispose();
    releaseAsset(assetId);
  };

  group.userData.releaseAsset = release;

  return {
    id: assetId,
    group,
    rawRoot: clonedRoot,
    entry: tpl.entry,
    stats: tpl.stats,
    animations: tpl.animations,
    animController,
    release
  };
}

/**
 * Wraps an async asset instance inside a THREE.LOD object with a lightweight low-poly
 * proxy mesh for far distances (and automatic culling past cullDistance).
 */
export async function createLodAsset(assetId, { proxyColor = 0x64748b, normalization } = {}) {
  const inst = await instantiateAsset(assetId, { normalization });
  const lod = new THREE.LOD();
  lod.name = `LOD_${assetId}`;

  const nearDist = inst.entry.lod?.nearDistance ?? 0;
  const farDist = inst.entry.lod?.farProxyDistance ?? 75;
  const cullDist = inst.entry.lod?.cullDistance ?? 220;

  lod.addLevel(inst.group, nearDist);

  // Build simple bounding-box proxy for medium/far distances (1 draw call, 12 tris)
  const bounds = inst.group.userData.bounds;
  const size = new THREE.Vector3(2, 2, 2);
  if (bounds && !bounds.isEmpty()) bounds.getSize(size);
  const proxyGeo = new THREE.BoxGeometry(size.x * 0.9, size.y * 0.9, size.z * 0.9);
  const proxyMat = new THREE.MeshStandardMaterial({ color: proxyColor, roughness: 0.85 });
  const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
  proxyMesh.position.y = size.y * 0.45;
  lod.addLevel(proxyMesh, farDist);

  // Empty node beyond cull distance for zero draw calls
  lod.addLevel(new THREE.Group(), cullDist);

  lod.userData.assetId = assetId;
  lod.userData.releaseAsset = () => {
    proxyGeo.dispose();
    proxyMat.dispose();
    inst.release();
  };

  return { lod, instance: inst };
}

/**
 * Builds GPU InstancedMesh batches from a static GLB template for repeated urban props
 * (benches, lamps, stalls, bollards) — collapses N instances down to 1 draw call per submesh.
 */
export async function createInstancedAssetBatch(assetId, transforms = [], overrides = {}) {
  if (!transforms.length) return null;
  const tpl = await loadAssetTemplate(assetId);
  tpl.refCount++;
  tpl.lastUsedAt = performance.now();

  const tempNorm = normalizeInstance(tpl.scene.clone(true), {
    ...(tpl.entry.normalization || {}),
    ...(overrides.normalization || {})
  });
  tempNorm.updateMatrixWorld(true);

  const batchGroup = new THREE.Group();
  batchGroup.name = `InstancedBatch_${assetId}`;
  const instancedMeshes = [];

  const instMatrix = new THREE.Matrix4();
  const worldMat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();

  tempNorm.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const im = new THREE.InstancedMesh(obj.geometry, obj.material, transforms.length);
    im.castShadow = overrides.castShadow ?? false;
    im.receiveShadow = overrides.receiveShadow ?? true;

    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      pos.set(t.x || 0, t.y || 0, t.z || 0);
      euler.set(t.rx || 0, t.ry || 0, t.rz || 0);
      quat.setFromEuler(euler);
      const s = t.scale ?? 1;
      scl.set(t.sx ?? s, t.sy ?? s, t.sz ?? s);
      instMatrix.compose(pos, quat, scl);
      worldMat.multiplyMatrices(instMatrix, obj.matrixWorld);
      im.setMatrixAt(i, worldMat);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    batchGroup.add(im);
    instancedMeshes.push(im);
  });

  let released = false;
  batchGroup.userData.releaseAsset = () => {
    if (released) return;
    released = true;
    for (const im of instancedMeshes) im.dispose();
    releaseAsset(assetId);
  };

  return batchGroup;
}

/**
 * Decrements reference count when a SmartRender chunk or vehicle unloads an instance.
 */
export function releaseAsset(assetId) {
  const tpl = templateCache.get(assetId);
  if (!tpl) return;
  tpl.refCount = Math.max(0, tpl.refCount - 1);
  tpl.lastUsedAt = performance.now();
}

/**
 * Disposes GPU geometries, materials, and textures for cached templates whose refCount === 0
 * and whose grace period has elapsed (prevents VRAM growth during long island-wide drives).
 */
export function disposeUnusedAssets(graceMs = 30000) {
  const now = performance.now();
  let disposedCount = 0;

  for (const [id, tpl] of templateCache.entries()) {
    if (tpl.refCount > 0 || now - tpl.lastUsedAt < graceMs) continue;

    const seenGeos = new Set();
    const seenMats = new Set();
    const seenTex = new Set();

    tpl.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry && !seenGeos.has(obj.geometry)) {
        seenGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || seenMats.has(m)) continue;
        seenMats.add(m);
        for (const val of Object.values(m)) {
          if (val && val.isTexture && !seenTex.has(val)) {
            seenTex.add(val);
            val.dispose();
          }
        }
        m.dispose();
      }
    });

    templateCache.delete(id);
    disposedCount++;
  }

  return disposedCount;
}

/**
 * Advances all active THREE.AnimationMixer instances smoothly every frame.
 */
export function updateAssetMixers(dt) {
  if (activeMixers.size === 0) return;
  for (const ctrl of activeMixers) {
    ctrl.update(dt);
  }
}

export function getAssetEntry(assetId) {
  return registryById.get(assetId) || null;
}

export function getRegistry() {
  return registryData;
}

export function getAssetTelemetry() {
  const loaded = [];
  for (const [id, tpl] of templateCache.entries()) {
    loaded.push({
      id,
      category: tpl.entry.category,
      refCount: tpl.refCount,
      triangles: tpl.stats.triangleCount,
      textures: tpl.stats.textureCount,
      materials: tpl.stats.materialCount
    });
  }
  return {
    registeredTotal: registryData.assets.length,
    integratedTotal: registryData.assets.filter((a) => a.status === 'integrated').length,
    loadedTemplates: loaded.length,
    activeMixers: activeMixers.size,
    loaded
  };
}

export const assetManager = {
  loadAssetTemplate,
  instantiateAsset,
  createLodAsset,
  createInstancedAssetBatch,
  releaseAsset,
  disposeUnusedAssets,
  updateAssetMixers,
  getAssetEntry,
  getRegistry,
  getAssetTelemetry,
  SkinnedAnimationController
};

export default assetManager;
