import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { WORLD_HALF, WORLD_BOUNDS, getDistrictAt, getIslandAt, DISTRICTS } from './cityData.js';
import { getGroundHeight } from './islandTerrain.js';
import { buildIndianCityWorld } from './worldBuilder.js';
import { createPlayerAvatar } from './characters.js';
import { spawnAllVehicles, updateTrafficAI } from './vehicles.js';
import { spawnPedestrians, updatePedestrians, dismountPillionFriend } from './pedestrians.js';
import { createMapRenderer } from './minimap.js';
import { createWorldAtlas3D } from './worldAtlas3D.js';
import { PETROL_PRICE_PER_LTR } from './petrolPump.js';
import { soundEngine } from './audio.js';
import { assetManager } from './assets/assetManager.js';
import { createSmartPerfProfiler } from './renderOptimizer.js';
import {
  stepPhysicsWorld,
  resolveActorHitboxAndPhysics,
  resolveActorVsVehicles,
  testBulletPropHit,
  VEHICLE_MASS
} from './physicsEngine.js';
import {
  installDistanceReactiveShadowShader,
  ULTRA_TIME_PRESETS,
  createAtmosphericSkyDome,
  createTimeEnvironmentManager
} from './atmosphericLighting.js';

// Upgrade Three.js PCFSoftShadowMap to Distance-Reactive Contact-Hardening PCSS Shadows BEFORE materials compile!
installDistanceReactiveShadowShader();

if (typeof window !== 'undefined') {
  window.__BHAARAT_ASSET_MANAGER__ = assetManager;
  window.__BHAARAT_ASSET_REGISTRY__ = assetManager.getRegistry();
}

// --- DOM REFERENCES ---
const container = document.getElementById('game-container');
const loadingScreen = document.getElementById('loading-screen');
const loadingProgress = document.getElementById('loading-progress');
const loadingStatus = document.getElementById('loading-status');
const loadingPct = document.getElementById('loading-pct');

// Minimal Menu, Drawer & Player Health HUD
const menuBtn = document.getElementById('menu-btn');
const healthHud = document.getElementById('health-hud');
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const damageFlash = document.getElementById('damage-flash');
const menuOverlay = document.getElementById('menu-overlay');
const menuCloseBtn = document.getElementById('menu-close-btn');
const menuDistrictEl = document.getElementById('menu-district');
const menuTimeEl = document.getElementById('menu-time');
const menuRmEl = document.getElementById('menu-rm');
const menuFpsEl = document.getElementById('menu-fps');
const menuQualityBtn = document.getElementById('m-quality');
const fullmapModal = document.getElementById('fullmap-modal');

// Petrol Pump Litre Selector & Cutscene HUD
const petrolModal = document.getElementById('petrol-modal');
const petrolStationSub = document.getElementById('petrol-station-sub');
const petrolTankFill = document.getElementById('petrol-tank-fill');
const petrolTankText = document.getElementById('petrol-tank-text');
const petrolLitreGrid = document.getElementById('petrol-litre-grid');
const closePetrolBtn = document.getElementById('close-petrol-btn');
const petrolCutsceneHud = document.getElementById('petrol-cutscene-hud');
const pcStage = document.getElementById('pc-stage');
const pcLitres = document.getElementById('pc-litres');
const pcRupees = document.getElementById('pc-rupees');

// Subtle vendor speech & context tap button
const vendorSpeech = document.getElementById('vendor-speech');
const vendorNameEl = document.getElementById('vendor-name');
const vendorQuoteEl = document.getElementById('vendor-quote');
const ctxActionBtn = document.getElementById('ctx-action-btn');

// On-Foot Mobile Controls
const onfootControls = document.getElementById('onfoot-controls');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnRun = document.getElementById('btn-run');
const btnJump = document.getElementById('btn-jump');
const btnShoot = document.getElementById('btn-shoot');

// Vehicle Mobile Controls
const vehicleControls = document.getElementById('vehicle-controls');
const btnIndLeft = document.getElementById('btn-ind-left');
const btnIndHazard = document.getElementById('btn-ind-hazard');
const btnIndRight = document.getElementById('btn-ind-right');
const btnLights = document.getElementById('btn-lights');
const btnHorn = document.getElementById('btn-horn');
const btnChoke = document.getElementById('btn-choke');
const btnKick = document.getElementById('btn-kick');
const btnExitVeh = document.getElementById('btn-exit-veh');
const vehSpeedMini = document.getElementById('veh-speed-mini');
const vehGearMini = document.getElementById('veh-gear-mini');
const vehEngDot = document.getElementById('veh-eng-dot');

const steerJoyBase = document.getElementById('steer-joy-base');
const steerJoyKnob = document.getElementById('steer-joy-knob');
const menuDebugBboxBtn = document.getElementById('m-debug-bbox');
const btnClutch = document.getElementById('btn-clutch');
const btnBrake = document.getElementById('btn-brake');
const btnAccel = document.getElementById('btn-accel');

// Car H-Format Gearbox & Bike +/- Gear Stick Lever
const carHShifter = document.getElementById('car-h-shifter');
const hKnob = document.getElementById('h-knob');
const hSlots = Array.from(document.querySelectorAll('.h-slot'));

const bikeGearLever = document.getElementById('bike-gear-lever');
const btnBikeDown = document.getElementById('btn-bike-down');
const btnBikeUp = document.getElementById('btn-bike-up');
const bikeStick = document.getElementById('bike-stick');
const bikeGearReadout = document.getElementById('bike-gear-readout');

function setProgress(pct, msg) {
  const clamped = Math.max(0, Math.min(100, pct));
  loadingProgress.style.width = `${clamped.toFixed(1)}%`;
  if (loadingPct) loadingPct.textContent = `${Math.round(clamped)}%`;
  if (msg) loadingStatus.textContent = msg;
}

// --- SCENE, RENDERER & CAMERA (Realistic PBR + SRGB + ACESFilmic + Soft Shadows) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88c5f0);
scene.fog = new THREE.FogExp2(0xc7dff0, 0.0018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 520);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // SmartRender throttled shadow updates (zero wasted static shadow passes!)
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Dynamic Per-Time-of-Day PMREM Environment Manager + Ultra-Realistic Sunrise/Sunset Atmospheric Sky Dome
const timeEnvManager = createTimeEnvironmentManager(renderer);
const { skyDome, skyUniforms } = createAtmosphericSkyDome();
scene.add(skyDome);

// Ambient Gliding Sky Birds circling above city rooftops for an alive open-world atmosphere!
const birdFlockGroup = new THREE.Group();
const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide });
const birds = [];
for (let b = 0; b < 14; b++) {
  const bg = new THREE.Group();
  const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.18), birdMat);
  lw.rotation.x = -Math.PI / 2;
  lw.position.x = -0.32;
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.18), birdMat);
  rw.rotation.x = -Math.PI / 2;
  rw.position.x = 0.32;
  bg.add(lw, rw);
  birdFlockGroup.add(bg);
  birds.push({
    group: bg, lw, rw,
    ang: (b / 14) * Math.PI * 2,
    rad: 42 + (b % 5) * 18,
    alt: 34 + (b % 4) * 9,
    spd: 0.16 + (b % 3) * 0.045,
    phase: b * 0.9
  });
}
scene.add(birdFlockGroup);

// --- 3-LIGHT SHADY ATMOSPHERIC LIGHTING RIG (WARM SUN KEY + DEEP COOL HEMI FILL + OPPOSITE SKY BOUNCE) ---
const hemiLight = new THREE.HemisphereLight(0x92bce8, 0x594a38, 0.50);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5df, 3.30);
sunLight.position.set(86, 162, 68);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 6;
sunLight.shadow.camera.far = 480; // Extended far plane captures long low-angle Sunrise & Sunset building shadows cleanly!
let shadowBounds = 80;
sunLight.shadow.camera.left = -shadowBounds;
sunLight.shadow.camera.right = shadowBounds;
sunLight.shadow.camera.top = shadowBounds;
sunLight.shadow.camera.bottom = -shadowBounds;
sunLight.shadow.bias = -0.00035;
sunLight.shadow.normalBias = 0.028;
sunLight.shadow.radius = 1.65; // Drives distance-reactive PCSS penumbra widening on far-cast shadows!
sunLight.shadow.intensity = 1.0;
scene.add(sunLight);
scene.add(sunLight.target);

// Subtle cool opposite-sky bounce light (sculpts deep shady sides of buildings, vehicles & clothes without washing out shadows!)
const bounceLight = new THREE.DirectionalLight(0x72a2d6, 0.20);
bounceLight.castShadow = false;
scene.add(bounceLight);
scene.add(bounceLight.target);

const _fogSunColor = new THREE.Color();
const _fogShadeColor = new THREE.Color();
const _camForwardTmp = new THREE.Vector3();
const _sunDirNormTmp = new THREE.Vector3();

const sunDisc = new THREE.Mesh(
  new THREE.SphereGeometry(14, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
);
sunDisc.visible = false; // Rendered cleanly inside the atmospheric Sky Dome shader!
scene.add(sunDisc);

// --- LIGHTWEIGHT POST-PROCESSING (Soft Bloom + Subtle Vignette with Auto-FPS Disable!) ---
const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDarkness: { value: 0.26 },
    uOffset: { value: 1.15 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uDarkness;
    uniform float uOffset;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(uOffset);
      float vig = clamp(1.0 - dot(uv, uv) * uDarkness, 0.72, 1.0);
      gl_FragColor = vec4(texel.rgb * vig, texel.a);
    }
  `
};

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22, // Subtle, clean bloom strength (highlights headlights/sun without washing out sky)
  0.42, // Soft radius
  0.90  // High threshold so only bright lights/reflections bloom
);
const vignettePass = new ShaderPass(VignetteShader);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(vignettePass);
composer.addPass(outputPass);

// Graphics Quality Presets (Low / Medium / High) + SmartRender Adaptive Quality Controller!
const QUALITY_PRESETS = [
  { id: 'low', label: 'Low', maxDpr: 1.0, shadows: false, shadowSize: 512, shadowSpan: 45, postFx: false, rangeIdx: 0 },
  { id: 'medium', label: 'Medium', maxDpr: 1.35, shadows: true, shadowSize: 1024, shadowSpan: 64, postFx: false, rangeIdx: 1 },
  { id: 'high', label: 'High', maxDpr: 1.75, shadows: true, shadowSize: 1536, shadowSpan: 76, postFx: true, rangeIdx: 1 }
];
let qualityIdx = 2; // Default: High (with hysteresis Adaptive Quality Controller!)
let postFxEnabled = true;
let lowFpsStreak = 0;
let shadowFrameCounter = 0;
let lastShadowAnchorX = Infinity;
let lastShadowAnchorZ = Infinity;

const perfProfiler = createSmartPerfProfiler({
  renderer,
  onTierChange(cfg) {
    const basePreset = QUALITY_PRESETS[qualityIdx];
    const targetDpr = Math.min(window.devicePixelRatio || 1, basePreset.maxDpr, cfg.dprCap);
    renderer.setPixelRatio(targetDpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    postFxEnabled = basePreset.postFx && cfg.postFxAllowed;
    if (world && world.smartRender && world.smartRender.setAdaptiveParams) {
      world.smartRender.setAdaptiveParams({
        detailRadius: cfg.detailRadius,
        shadowRadius: cfg.shadowRadius,
        farRangeScale: cfg.farRangeScale
      });
    }
    renderer.shadowMap.needsUpdate = true;
  }
});
if (typeof window !== 'undefined') {
  window.__BHAARAT_PERF__ = perfProfiler;
}

// Dynamic Real-Time Headlight SpotLight & Rear Red Brake/Tail PointLight on active vehicle
// Physically accurate inverse-square falloff (decay = 2.0) & soft penumbra prevent harsh polygon edges or white blowout!
const playerHeadSpot = new THREE.SpotLight(0xfff4d6, 0, 32, Math.PI / 5.2, 0.72, 2.0);
playerHeadSpot.castShadow = false;
scene.add(playerHeadSpot);
scene.add(playerHeadSpot.target);

const playerBrakeLight = new THREE.PointLight(0xff1a1a, 0, 6.8, 2.0);
scene.add(playerBrakeLight);

// Bullet tracers for the Shoot button!
const activeTracers = [];
const tracerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6);
tracerGeo.rotateX(Math.PI / 2);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const muzzleGeo = new THREE.SphereGeometry(0.16, 8, 8);
const muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.9 });

const TIME_PRESETS = ULTRA_TIME_PRESETS;
let timeIndex = 2; // Start in sunlit shady Indian Afternoon (switch to Sunrise/Sunset/Evening/Night anytime!)
const getLightTier = (t = TIME_PRESETS[timeIndex]) => (t.nightAmt >= 0.7 ? 2 : t.lowLight ? 1 : 0);

const VIEW_RANGE_PRESETS = [
  { range: 280, loadChunks: 2, fogScale: 1.15, label: '280m' },
  { range: 420, loadChunks: 2, fogScale: 0.72, label: '420m' },
  { range: 620, loadChunks: 3, fogScale: 0.45, label: '620m' }
];
let viewRangeIdx = 1;

// --- WORLD & ENTITIES ---
let world, player, vehicles, walkers, mapRenderer, worldAtlas3D;

async function initGame() {
  const MIN_LOAD_MS = 2500; // Smooth 0% -> 100% progress over ~2.5 seconds (2-3s target)
  const loadStartMs = performance.now();
  let curPct = 0;
  setProgress(0, 'Loading... Please wait');

  const glideProgressTo = (targetPct, durationMs, msg) => new Promise((resolve) => {
    const fromPct = curPct;
    const t0 = performance.now();
    if (msg) loadingStatus.textContent = msg;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / Math.max(16, durationMs));
      const ease = 1 - Math.pow(1 - t, 2);
      curPct = fromPct + (targetPct - fromPct) * ease;
      setProgress(curPct);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });

  await glideProgressTo(18, 320, 'Loading... Building 12.4 km 3D Island & Colony...');
  world = buildIndianCityWorld(scene);

  await glideProgressTo(48, 360, 'Loading... Preparing Player & Safehouse...');
  player = createPlayerAvatar();
  // Spawn player directly inside the Main Hall of the 2BHK Residency Safehouse!
  const shSpawn = world.safehouse.hallSpawnPos;
  world.prewarmAround(shSpawn.x, shSpawn.z);
  player.group.position.copy(shSpawn);
  player.group.rotation.y = Math.PI; // Facing into Hall, Staircase & Bedroom/Garage doors!
  playerState.yaw = Math.PI;
  playerState.camYaw = 0;
  playerState.camPitch = 0.22;
  playerState.lastSafePos.copy(shSpawn);
  playerState.lastSafeFloor = 0;
  playerState.hasSafePos = true;
  scene.add(player.group);

  await glideProgressTo(72, 360, 'Loading... Spawning Indian Vehicles...');
  // Spawns 1 personal Car & 1 personal Bike ONCE inside the Attached Garage (never respawned if lost!)
  vehicles = spawnAllVehicles(scene, world.trafficRoutes, world.safehouse);

  await glideProgressTo(88, 320, 'Loading... Populating Streets & Island Map...');
  walkers = spawnPedestrians(scene, world.trafficRoutes);
  mapRenderer = createMapRenderer({
    worldRegistry: world.worldRegistry,
    mapRoadPolylines: world.mapRoadPolylines
  });
  worldAtlas3D = createWorldAtlas3D({
    scene,
    camera,
    worldRegistry: world.worldRegistry
  });
  if (typeof window !== 'undefined') {
    window.__BHAARAT_WORLD_ATLAS_3D__ = worldAtlas3D;
  }

  applyTimePreset(2); // Start in crisp Indian Afternoon!
  applyGraphicsQuality(2); // High quality default (auto-disables bloom/vignette if FPS drops!)

  // Smoothly finish 88% -> 100% so total loading screen duration lands right in the 2-3 second sweet spot!
  const elapsed = performance.now() - loadStartMs;
  const remaining = Math.max(380, MIN_LOAD_MS - elapsed);
  await glideProgressTo(100, remaining, 'Loading... Ready!');
  setProgress(100, 'Ready!');
  await new Promise((r) => setTimeout(r, 180));

  loadingScreen.style.opacity = '0';
  setTimeout(() => loadingScreen.classList.add('hidden'), 450);

  menuBtn.classList.remove('hud-hidden');
  menuBtn.classList.add('hud-visible');
  onfootControls.classList.remove('hud-hidden');
  onfootControls.classList.add('hud-visible');

  requestAnimationFrame(gameLoop);
}

function applyTimePreset(idx) {
  timeIndex = idx % TIME_PRESETS.length;
  const t = TIME_PRESETS[timeIndex];
  scene.background.setHex(t.sky);
  scene.fog.color.setHex(t.fog);
  scene.fog.density = t.fogDensity * VIEW_RANGE_PRESETS[viewRangeIdx].fogScale;
  sunLight.color.setHex(t.sunColor);
  sunLight.intensity = t.sunInt;
  sunLight.shadow.radius = t.shadowRadius ?? 1.65;
  sunLight.shadow.intensity = t.shadowIntensity ?? 1.0;
  hemiLight.color.setHex(t.hemiSky);
  hemiLight.groundColor.setHex(t.hemiGnd);
  hemiLight.intensity = t.hemiInt;
  bounceLight.color.setHex(t.bounceColor ?? t.hemiSky);
  bounceLight.intensity = t.bounceInt ?? 0.20;
  timeEnvManager.applyToScene(scene, timeIndex, t);
  renderer.toneMappingExposure = t.exposure;
  skyUniforms.uTopColor.value.setHex(t.skyTop);
  skyUniforms.uMidColor.value.setHex(t.skyMid ?? t.skyTop);
  skyUniforms.uHorizonColor.value.setHex(t.skyHorizon);
  skyUniforms.uAntiHorizonColor.value.setHex(t.skyAntiHorizon ?? t.skyHorizon);
  skyUniforms.uGroundColor.value.setHex(t.skyGround);
  skyUniforms.uSunColor.value.setHex(t.sunColor);
  skyUniforms.uSunDir.value.set(t.sunDir[0], t.sunDir[1], t.sunDir[2]).normalize();
  skyUniforms.uSunStrength.value = t.sunStrength;
  skyUniforms.uHorizonGlow.value = t.sunHorizonGlow ?? 0.25;
  skyUniforms.uCloudColor.value.setHex(t.cloudCol);
  skyUniforms.uCloudRim.value.setHex(t.cloudRim ?? t.cloudCol);
  skyUniforms.uCloudShadow.value.setHex(t.cloudShad);
  skyUniforms.uCloudDensity.value = t.cloudDens;
  skyUniforms.uNightAmount.value = t.nightAmt;
  birdFlockGroup.visible = t.nightAmt < 0.75;
  bloomPass.strength = t.bloomStr ?? (t.nightAmt >= 0.5 ? 0.34 : 0.20);
  bloomPass.threshold = t.sunHorizonGlow > 0.6 ? 0.84 : 0.90;
  vignettePass.uniforms.uDarkness.value = t.vignetteDark ?? 0.30;
  sunDisc.material.color.setHex(t.nightAmt >= 0.75 ? 0xdbeafe : (t.nightAmt > 0.1 ? 0xffb36b : 0xfff0b3));
  if (world) {
    world.streetLights.forEach((m) => { m.emissiveIntensity = t.lampGlow; });
    if (world.nightWindowMats) {
      world.nightWindowMats.forEach((m) => { m.emissiveIntensity = t.windowGlow; });
    }
    if (world.colonyGlassMat) {
      world.colonyGlassMat.emissiveIntensity = 0.02 + t.indoorNight * 0.95;
    }
    if (world.safehouse && world.safehouse.setNightLevel) {
      world.safehouse.setNightLevel(t.indoorNight);
    }
  }
  if (vehicles) {
    const envScale = t.envScale;
    const lowLight = !!t.lowLight;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      v.envLightScale = envScale;
      if (v.isTraffic && !v.drivenByPlayer) {
        v.setBraking(v.braking, lowLight);
      }
      v.syncHeadlightVisuals();
    }
  }
  sunLight.position.set(t.sunDir[0], t.sunDir[1], t.sunDir[2]);
  renderer.shadowMap.needsUpdate = true;
  menuTimeEl.textContent = t.name;
  document.querySelectorAll('.bnav-time-chip').forEach((btn) => {
    btn.classList.toggle('active-preset', Number(btn.dataset.timeIdx) === timeIndex);
  });
}

function applyViewRangePreset(idx) {
  viewRangeIdx = idx % VIEW_RANGE_PRESETS.length;
  const p = VIEW_RANGE_PRESETS[viewRangeIdx];
  if (world) {
    world.renderMasterState.viewRange = p.range;
    world.renderMasterState.loadRadiusChunks = p.loadChunks;
    world.renderMasterState.unloadRadiusChunks = p.loadChunks + 2;
    if (world.smartRender) world.smartRender.markDirty();
  }
  camera.near = playerState.camMode === 4 ? 8 : 0.2;
  camera.far = playerState.camMode === 4 ? 48000 : p.range + 1600;
  camera.updateProjectionMatrix();
  scene.fog.density = TIME_PRESETS[timeIndex].fogDensity * p.fogScale * (playerState.camMode === 4 ? 0.04 : 1.0);
  if (worldAtlas3D && !mapOpen && !mapDive.active) {
    worldAtlas3D.setMacroVisible(playerState.camMode === 4);
  }
  menuRmEl.textContent = `RANGE ${p.label}`;
}

function applyGraphicsQuality(idx) {
  qualityIdx = idx % QUALITY_PRESETS.length;
  const q = QUALITY_PRESETS[qualityIdx];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxDpr));
  renderer.shadowMap.enabled = q.shadows;
  sunLight.castShadow = q.shadows;
  if (q.shadows) {
    shadowBounds = q.shadowSpan;
    sunLight.shadow.camera.left = -shadowBounds;
    sunLight.shadow.camera.right = shadowBounds;
    sunLight.shadow.camera.top = shadowBounds;
    sunLight.shadow.camera.bottom = -shadowBounds;
    sunLight.shadow.camera.updateProjectionMatrix();
    if (sunLight.shadow.mapSize.width !== q.shadowSize) {
      sunLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  }
  postFxEnabled = q.postFx;
  lowFpsStreak = 0;
  applyViewRangePreset(q.rangeIdx);
  syncRendererViewport();
  if (menuQualityBtn) {
    menuQualityBtn.textContent = `Quality: ${q.label}`;
  }
}

function triggerHaptic(ms = 12) {
  if (navigator.vibrate) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

// --- UNIFIED KEYBOARD + MOBILE TOUCH INPUT STATE ---
const keys = {};
const touchState = {
  joyX: 0, // -1..+1 (right positive)
  joyY: 0, // -1..+1 (forward positive)
  joyPointerId: null,
  runToggle: false,
  jumpQueued: false,
  steerJoyX: 0, // Unified circular analog steering joystick (-1 full left .. +1 full right)
  steerJoyY: 0, // Subtle vertical circular thumb travel matching the on-foot joystick feel!
  steerPointerId: null,
  clutch: false,
  brake: false,
  accel: false,
  kick: false
};

const playerState = {
  velY: 0,
  onGround: true,
  health: 100,
  maxHealth: 100,
  camShake: 0,
  lastSafePos: new THREE.Vector3(),
  lastSafeFloor: 0,
  hasSafePos: false,
  yaw: Math.PI,
  speed: 0,
  currentVehicle: null,
  camMode: 0,
  camYaw: 0.32,
  camPitch: 0.24,
  camDist: 6.2,
  stepTimer: 0,
  speechTimer: 0,
  shootTimer: 0,
  shootCooldown: 0,
  smoothSteerInput: 0, // Unified smoothed analog steering (-1..+1) shared by Joystick & Keyboard A/D!
  // Double-tap W/GAS (Wheelie) & S/BRAKE (Stoppie)
  lastWPress: 0,
  lastSPress: 0,
  stuntMode: 'none',
  stuntHoldTimer: 0,
  // Kick-Start & Left-Foot Gear Shift Animations
  kickTimer: 0,
  kickActive: false,
  kickStruck: false,
  kickCooldown: 0,
  gearShiftDir: 0,
  gearShiftTimer: 0,
  // Bike Hand Levers (Clutch / Front Brake), Spacebar Rear Brake, Choke & Manual Reverse State
  clutchPull: 0,
  frontBrakePull: 0,
  rearBrakeHoldTime: 0,
  rearBrakePull: 0,
  chokeAnimTimer: 0,
  chokeSoundPlayed: false,
  reverseHoldTimer: 0,
  bikeReversePhase: 0,
  bikeReverseStepSign: 1,
  bikeLockupTimer: 0,
  // Bike Dismount Side-Stand Animation
  dismounting: false,
  dismountTimer: 0,
  dismountVehicle: null,
  dismountStandClicked: false,
  // Car Driver-Side Door Entry Animation
  enteringCar: false,
  enterCarTimer: 0,
  enterCarVehicle: null,
  enterDoorOpenedSfx: false,
  enterDoorClosedSfx: false
};

const DOUBLE_TAP_MS = 380;
const KICK_DURATION = 1.02;
const CHOKE_ANIM_DUR = 1.20;
const GEAR_SHIFT_DUR = 0.44;
const DISMOUNT_DURATION = 1.48;
const CAR_ENTER_DURATION = 2.35;
const SHOOT_ANIM_DUR = 0.28;

let mapOpen = false;
let menuOpen = false;

function isClutchHeld(eventShiftKey = false) {
  return !!(eventShiftKey || keys['ShiftLeft'] || keys['ShiftRight'] || touchState.clutch);
}

// --- SHOOT ACTION (Mobile SHOOT Button) ---
function firePlayerShot() {
  if (playerState.currentVehicle || playerState.dismounting || playerState.enteringCar || playerState.shootCooldown > 0) return;
  soundEngine.init();
  soundEngine.playGunshot();
  playerState.shootTimer = SHOOT_ANIM_DUR;
  playerState.shootCooldown = 0.22;

  // Aim in player's facing direction (or camera forward if walking)
  const dir = new THREE.Vector3(Math.sin(playerState.yaw), 0, Math.cos(playerState.yaw)).normalize();
  const origin = new THREE.Vector3(
    player.group.position.x - dir.z * 0.22 + dir.x * 0.65,
    player.group.position.y + 1.38,
    player.group.position.z + dir.x * 0.22 + dir.z * 0.65
  );

  // Brief muzzle flash
  const flash = new THREE.Mesh(muzzleGeo, muzzleMat);
  flash.position.copy(origin);
  scene.add(flash);
  setTimeout(() => scene.remove(flash), 55);

  // Glowing tracer bolt flying forward
  const bolt = new THREE.Mesh(tracerGeo, tracerMat);
  bolt.position.copy(origin);
  bolt.rotation.y = playerState.yaw;
  scene.add(bolt);
  activeTracers.push({ mesh: bolt, vx: dir.x * 95, vz: dir.z * 95, life: 0.45 });
}

// --- TRIGGER WHEELIE / STOPPIE DOUBLE-TAP HELPERS (Works on BOTH Keyboard & Mobile Pedals!) ---
function handleAccelTap(shiftHeld) {
  const v = playerState.currentVehicle;
  if (!v) return;
  const nowMs = performance.now();
  if (nowMs - playerState.lastWPress <= DOUBLE_TAP_MS) {
    if (v.category === 'bike' && shiftHeld) {
      // Clutch held -> rev only!
    } else if (v.engineOn && v.gear > 0 && (v.category === 'bike' || v.category === 'auto')) {
      playerState.stuntMode = 'wheelie';
      playerState.stuntHoldTimer = 0.20;
      v.stuntDropping = null;
      v.stuntDropVel = 0;
      const gearCap = v.gears[v.gear].maxSpeed;
      if (v.speed < Math.min(9.5, gearCap)) v.speed = Math.min(9.5, gearCap);
    }
    playerState.lastWPress = 0;
  } else {
    playerState.lastWPress = nowMs;
  }
}

function handleBrakeTap() {
  const v = playerState.currentVehicle;
  if (!v) return;
  const nowMs = performance.now();
  if (nowMs - playerState.lastSPress <= DOUBLE_TAP_MS) {
    if (v.category === 'bike' && v.engineOn) {
      playerState.stuntMode = 'stoppie';
      playerState.stuntHoldTimer = 0.20;
      v.stuntDropping = null;
      v.stuntDropVel = 0;
      if (v.speed < 7.5) v.speed = 8.5;
    }
    playerState.lastSPress = 0;
  } else {
    playerState.lastSPress = nowMs;
  }
}

// --- MULTI-TOUCH CAMERA ORBIT ON 3D CANVAS ---
let camPointerId = null;
let lastCamX = 0;
let lastCamY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (mapOpen || menuOpen) return;
  soundEngine.init();
  if (camPointerId === null) {
    camPointerId = e.pointerId;
    lastCamX = e.clientX;
    lastCamY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerId !== camPointerId || mapOpen || menuOpen) return;
  const dx = e.clientX - lastCamX;
  const dy = e.clientY - lastCamY;
  lastCamX = e.clientX;
  lastCamY = e.clientY;
  playerState.camYaw -= dx * 0.0068;
  playerState.camPitch = THREE.MathUtils.clamp(playerState.camPitch + dy * 0.0052, -0.15, 1.15);
});

const releaseCamPointer = (e) => {
  if (e.pointerId === camPointerId) camPointerId = null;
};
renderer.domElement.addEventListener('pointerup', releaseCamPointer);
renderer.domElement.addEventListener('pointercancel', releaseCamPointer);

renderer.domElement.addEventListener('wheel', (e) => {
  playerState.camDist = THREE.MathUtils.clamp(playerState.camDist + e.deltaY * 0.005, 2.4, 16);
}, { passive: true });

// --- UNIFIED CIRCULAR ANALOG JOYSTICK (Exact same geometry, feel & physics for On-Foot AND Vehicles!) ---
function getCircularJoyMaxR(baseEl, knobEl) {
  if (!baseEl) return 40;
  const baseR = baseEl.clientWidth * 0.5;
  const knobR = knobEl ? knobEl.offsetWidth * 0.5 : 24;
  return Math.max(18, baseR - knobR - 6);
}

const joystickBase = document.getElementById('joystick-base');

function updateJoystickFromClient(clientX, clientY) {
  const rect = (joystickBase || joystickZone).getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxR = getCircularJoyMaxR(joystickBase || joystickZone, joystickKnob);
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joystickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  touchState.joyX = dx / maxR;
  touchState.joyY = -dy / maxR; // Up on screen = forward (+1)
}

joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  soundEngine.init();
  triggerHaptic(8);
  touchState.joyPointerId = e.pointerId;
  if (joystickBase) joystickBase.classList.add('active');
  joystickZone.setPointerCapture(e.pointerId);
  updateJoystickFromClient(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touchState.joyPointerId) return;
  e.preventDefault();
  updateJoystickFromClient(e.clientX, e.clientY);
});

const releaseJoystick = (e) => {
  if (e.pointerId !== touchState.joyPointerId) return;
  touchState.joyPointerId = null;
  touchState.joyX = 0;
  touchState.joyY = 0;
  if (joystickBase) joystickBase.classList.remove('active');
  joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
};
joystickZone.addEventListener('pointerup', releaseJoystick);
joystickZone.addEventListener('pointercancel', releaseJoystick);

// --- HELPER FOR MULTI-TOUCH HOLD BUTTONS ---
function bindHoldButton(el, onDown, onUp) {
  let activeId = null;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    soundEngine.init();
    activeId = e.pointerId;
    el.setPointerCapture(e.pointerId);
    el.classList.add('pressed');
    triggerHaptic(10);
    onDown();
  });
  const end = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    el.classList.remove('pressed');
    onUp();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

// On-Foot Right Buttons: RUN, JUMP, SHOOT
btnRun.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  soundEngine.init();
  triggerHaptic(12);
  touchState.runToggle = !touchState.runToggle;
  btnRun.classList.toggle('active', touchState.runToggle);
});

btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  soundEngine.init();
  triggerHaptic(12);
  btnJump.classList.add('pressed');
  touchState.jumpQueued = true;
});
btnJump.addEventListener('pointerup', () => btnJump.classList.remove('pressed'));
btnJump.addEventListener('pointercancel', () => btnJump.classList.remove('pressed'));

btnShoot.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  triggerHaptic(14);
  btnShoot.classList.add('pressed');
  firePlayerShot();
});
btnShoot.addEventListener('pointerup', () => btnShoot.classList.remove('pressed'));
btnShoot.addEventListener('pointercancel', () => btnShoot.classList.remove('pressed'));

ctxActionBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  soundEngine.init();
  triggerHaptic(14);
  if (ctxMode === 'petrol_pump') {
    openPetrolModal();
  } else if (ctxMode === 'door_open' && nearestClosedDoor) {
    startDoorOpenAnim(nearestClosedDoor);
  } else if (ctxMode === 'bike_invite' || ctxMode === 'bike_drop' || ctxMode === 'make_friend' || ctxMode === 'ask_bike') {
    handleFriendOrInteract();
  } else {
    handleInteract();
  }
});

// Vehicle Left Circular Analog Joystick (IDENTICAL look, feel & circular thumb travel as On-Foot Joystick!)
function getSteerJoyMaxTravel() {
  return getCircularJoyMaxR(steerJoyBase, steerJoyKnob);
}

function updateSteerJoyFromEvent(e) {
  if (!steerJoyBase) return;
  const r = steerJoyBase.getBoundingClientRect();
  const cx = r.left + r.width * 0.5;
  const cy = r.top + r.height * 0.5;
  const maxTravel = getSteerJoyMaxTravel();
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxTravel) {
    dx = (dx / dist) * maxTravel;
    dy = (dy / dist) * maxTravel;
  }
  let normX = dx / maxTravel;
  const normY = dy / maxTravel;
  // Tiny deadzone (0.04) near center for effortless straight-line driving
  if (Math.abs(normX) < 0.04) normX = 0;
  touchState.steerJoyX = THREE.MathUtils.clamp(normX, -1, 1);
  touchState.steerJoyY = THREE.MathUtils.clamp(normY, -1, 1);
}

function renderSteerJoyKnob(normX, normY = 0) {
  if (!steerJoyBase || !steerJoyKnob) return;
  const maxTravel = getSteerJoyMaxTravel();
  let nx = THREE.MathUtils.clamp(normX, -1, 1);
  let ny = THREE.MathUtils.clamp(normY, -1, 1);
  const mag = Math.hypot(nx, ny);
  if (mag > 1) {
    nx /= mag;
    ny /= mag;
  }
  const px = nx * maxTravel;
  const py = ny * maxTravel;
  steerJoyKnob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  steerJoyBase.setAttribute('aria-valuenow', String(Math.round(nx * 100)));
}

if (steerJoyBase) {
  steerJoyBase.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    soundEngine.init();
    triggerHaptic(8);
    touchState.steerPointerId = e.pointerId;
    steerJoyBase.classList.add('active');
    steerJoyBase.setPointerCapture(e.pointerId);
    updateSteerJoyFromEvent(e);
    renderSteerJoyKnob(touchState.steerJoyX, touchState.steerJoyY);
  });
  steerJoyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchState.steerPointerId) return;
    e.preventDefault();
    updateSteerJoyFromEvent(e);
    renderSteerJoyKnob(touchState.steerJoyX, touchState.steerJoyY);
  });
  const endSteerJoy = (e) => {
    if (e.pointerId !== touchState.steerPointerId) return;
    touchState.steerPointerId = null;
    touchState.steerJoyX = 0;
    touchState.steerJoyY = 0;
    steerJoyBase.classList.remove('active');
  };
  steerJoyBase.addEventListener('pointerup', endSteerJoy);
  steerJoyBase.addEventListener('pointercancel', endSteerJoy);
}

// Vehicle Clutch Lever, Brake, Accelerator, Kick-Start
bindHoldButton(btnClutch, () => { touchState.clutch = true; }, () => { touchState.clutch = false; });
bindHoldButton(btnKick, () => { touchState.kick = true; }, () => { touchState.kick = false; });

bindHoldButton(
  btnBrake,
  () => {
    touchState.brake = true;
    handleBrakeTap();
  },
  () => { touchState.brake = false; }
);

bindHoldButton(
  btnAccel,
  () => {
    touchState.accel = true;
    handleAccelTap(isClutchHeld(false));
  },
  () => { touchState.accel = false; }
);

// Vehicle Mini Top Action Icons
btnIndLeft.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!playerState.currentVehicle) return;
  const v = playerState.currentVehicle;
  const next = v.indicatorMode === 'left' ? 'none' : 'left';
  v.setIndicatorMode(next);
  soundEngine.playIndicatorTick(next !== 'none');
});
btnIndRight.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!playerState.currentVehicle) return;
  const v = playerState.currentVehicle;
  const next = v.indicatorMode === 'right' ? 'none' : 'right';
  v.setIndicatorMode(next);
  soundEngine.playIndicatorTick(next !== 'none');
});
btnIndHazard.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!playerState.currentVehicle) return;
  const v = playerState.currentVehicle;
  const next = v.indicatorMode === 'hazard' ? 'none' : 'hazard';
  v.setIndicatorMode(next);
  soundEngine.playIndicatorTick(next !== 'none');
});
btnLights.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!playerState.currentVehicle) return;
  const v = playerState.currentVehicle;
  v.setHeadlights(!v.headlightsOn);
  btnLights.classList.toggle('on', v.headlightsOn);
});
btnHorn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (playerState.currentVehicle) soundEngine.playHorn(playerState.currentVehicle.category);
});
btnChoke.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  soundEngine.init();
  triggerBikeChoke();
});
btnExitVeh.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  exitVehicle(false);
});

// --- CAR H-FORMAT GEARBOX (Supports BOTH tap on slot AND dragging knob through H-gate!) ---
const H_KNOB_POS = {
  1: { x: '20%', y: '22%', label: '1' },
  3: { x: '50%', y: '22%', label: '3' },
  5: { x: '80%', y: '22%', label: '5' },
  0: { x: '50%', y: '50%', label: 'N' },
  2: { x: '20%', y: '78%', label: '2' },
  4: { x: '50%', y: '78%', label: '4' },
  '-1': { x: '80%', y: '78%', label: 'R' }
};

function updateCarHShifterUI(v) {
  if (!v) return;
  const key = String(v.gear);
  const pos = H_KNOB_POS[key] || H_KNOB_POS[0];
  hKnob.style.left = pos.x;
  hKnob.style.top = pos.y;
  hKnob.textContent = pos.label;

  hSlots.forEach((slot) => {
    const g = Number(slot.dataset.gear);
    slot.classList.toggle('disabled', g > v.maxGear);
    slot.classList.toggle('active', g === v.gear);
  });
}

function selectHSlotFromPoint(clientX, clientY) {
  const v = playerState.currentVehicle;
  if (!v || v.category === 'bike') return;
  let bestSlot = null;
  let bestDist = Infinity;
  hSlots.forEach((slot) => {
    if (slot.classList.contains('disabled')) return;
    const r = slot.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const d = Math.hypot(clientX - cx, clientY - cy);
    if (d < bestDist) {
      bestDist = d;
      bestSlot = slot;
    }
  });
  if (bestSlot && bestDist < 38) {
    const g = Number(bestSlot.dataset.gear);
    if (g !== v.gear) {
      shiftGear(v, g, isClutchHeld(false));
    }
  }
}

let hPointerId = null;
carHShifter.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  soundEngine.init();
  hPointerId = e.pointerId;
  carHShifter.setPointerCapture(e.pointerId);
  selectHSlotFromPoint(e.clientX, e.clientY);
});
carHShifter.addEventListener('pointermove', (e) => {
  if (e.pointerId !== hPointerId) return;
  e.preventDefault();
  selectHSlotFromPoint(e.clientX, e.clientY);
});
const releaseH = (e) => { if (e.pointerId === hPointerId) hPointerId = null; };
carHShifter.addEventListener('pointerup', releaseH);
carHShifter.addEventListener('pointercancel', releaseH);

// --- BIKE GEAR STICK LEVER: Right [+] Button = Gear UP, Left [-] Button = Gear DOWN! ---
let bikeStickTimeout = null;
function animateBikeStick(dir) {
  bikeStick.classList.remove('tilt-up', 'tilt-down');
  bikeStick.classList.add(dir > 0 ? 'tilt-up' : 'tilt-down');
  clearTimeout(bikeStickTimeout);
  bikeStickTimeout = setTimeout(() => {
    bikeStick.classList.remove('tilt-up', 'tilt-down');
  }, 190);
}

// Right side [+] button => Gear UP (N -> 1 -> 2 -> 3 -> 4 -> 5)
btnBikeUp.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  soundEngine.init();
  triggerHaptic(14);
  btnBikeUp.classList.add('pressed');
  const v = playerState.currentVehicle;
  if (!v || v.category !== 'bike') return;
  animateBikeStick(1);
  const nextGear = Math.min(v.maxGear, Math.max(0, v.gear) + 1);
  if (nextGear !== v.gear) {
    shiftGear(v, nextGear, isClutchHeld(false));
  }
});
btnBikeUp.addEventListener('pointerup', () => btnBikeUp.classList.remove('pressed'));
btnBikeUp.addEventListener('pointercancel', () => btnBikeUp.classList.remove('pressed'));

// Left side [-] button => Gear DOWN (5 -> 4 -> 3 -> 2 -> 1 -> N)
btnBikeDown.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  soundEngine.init();
  triggerHaptic(14);
  btnBikeDown.classList.add('pressed');
  const v = playerState.currentVehicle;
  if (!v || v.category !== 'bike') return;
  animateBikeStick(-1);
  const nextGear = Math.max(0, v.gear - 1);
  if (nextGear !== v.gear) {
    shiftGear(v, nextGear, isClutchHeld(false));
  }
});
btnBikeDown.addEventListener('pointerup', () => btnBikeDown.classList.remove('pressed'));
btnBikeDown.addEventListener('pointercancel', () => btnBikeDown.classList.remove('pressed'));

// --- KEYBOARD SHORTCUTS (Fully Preserved for Desktop Alongside Mobile Controls!) ---
window.addEventListener('keydown', (e) => {
  const code = e.code;
  const isRepeat = e.repeat;
  keys[code] = true;
  soundEngine.init();

  const shiftHeld = isClutchHeld(e.shiftKey);

  if (!isRepeat && playerState.currentVehicle) {
    const v = playerState.currentVehicle;

    // Shift + N => Neutral (N)
    if (code === 'KeyN' && shiftHeld) {
      shiftGear(v, 0, shiftHeld);
    }

    // 1..5 => Gears
    const gearKeyMap = {
      Digit1: 1, Numpad1: 1,
      Digit2: 2, Numpad2: 2,
      Digit3: 3, Numpad3: 3,
      Digit4: 4, Numpad4: 4,
      Digit5: 5, Numpad5: 5
    };
    if (gearKeyMap[code] !== undefined) {
      shiftGear(v, gearKeyMap[code], shiftHeld);
    }

    if (code === 'KeyW' || code === 'ArrowUp') {
      handleAccelTap(shiftHeld);
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      handleBrakeTap();
    }
  }

  if (code === 'KeyM') {
    toggleFullMap();
  } else if (code === 'Escape') {
    if (petrolModalOpen) closePetrolModal();
    else if (mapOpen) toggleFullMap(false);
    else if (menuOpen) toggleMenu(false);
  } else if (code === 'KeyI' && !isRepeat) {
    if (petrolModalOpen) {
      closePetrolModal();
    } else if (nearestPetrolStation && !petrolCutscene.active) {
      openPetrolModal();
    }
  } else if (code === 'Backspace' && !isRepeat) {
    respawnAtSafehouse();
  } else if (code === 'KeyT') {
    applyTimePreset(timeIndex + 1);
  } else if (code === 'KeyV') {
    cycleCamera();
  } else if (code === 'KeyG' && !isRepeat) {
    applyGraphicsQuality(qualityIdx + 1);
  } else if (code === 'KeyB' && !isRepeat) {
    toggleDebugBboxes();
  } else if (code === 'KeyR' && !isRepeat) {
    applyViewRangePreset(viewRangeIdx + 1);
  } else if (code === 'KeyL' && !isRepeat) {
    if (playerState.currentVehicle) {
      const v = playerState.currentVehicle;
      v.setHeadlights(!v.headlightsOn);
      btnLights.classList.toggle('on', v.headlightsOn);
    }
  } else if (code === 'KeyZ' && !isRepeat) {
    if (playerState.currentVehicle) {
      const v = playerState.currentVehicle;
      const next = v.indicatorMode === 'left' ? 'none' : 'left';
      v.setIndicatorMode(next);
      soundEngine.playIndicatorTick(next !== 'none');
    }
  } else if (code === 'KeyC' && !isRepeat) {
    if (playerState.currentVehicle) {
      const v = playerState.currentVehicle;
      if (shiftHeld && v.category === 'bike') {
        // Shift + C => Bike Choke ("Chalk") Start: turns under-tank nozzle upward so bike starts in 1 kick!
        triggerBikeChoke();
      } else {
        const next = v.indicatorMode === 'right' ? 'none' : 'right';
        v.setIndicatorMode(next);
        soundEngine.playIndicatorTick(next !== 'none');
      }
    }
  } else if (code === 'KeyX' && !isRepeat) {
    if (playerState.currentVehicle) {
      const v = playerState.currentVehicle;
      const next = v.indicatorMode === 'hazard' ? 'none' : 'hazard';
      v.setIndicatorMode(next);
      soundEngine.playIndicatorTick(next !== 'none');
    }
  } else if (code === 'KeyE') {
    handleInteract();
  } else if (code === 'KeyF') {
    handleFriendOrInteract();
  } else if (code === 'KeyH') {
    if (playerState.currentVehicle) soundEngine.playHorn(playerState.currentVehicle.category);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  touchState.steerJoyX = 0;
  touchState.steerPointerId = null;
  playerState.smoothSteerInput = 0;
  renderSteerJoyKnob(0);
  touchState.clutch = false;
  touchState.brake = false;
  touchState.accel = false;
  touchState.kick = false;
});

// --- ORIGINAL ROTATING HORIZONTAL BOTTOM NAVIGATION & FULL-SCREEN MAP CONTROLS ---
const bnavCards = Array.from(document.querySelectorAll('.bnav-card'));
const bnavTabBodies = Array.from(document.querySelectorAll('.bnav-tab-body'));
const bnavViewport = document.getElementById('bnav-viewport');
let bnavActiveIdx = 0;

function renderBottomNavWheel(idx) {
  const n = bnavCards.length;
  if (!n) return;
  bnavActiveIdx = ((idx % n) + n) % n;
  const isCompact = window.innerWidth <= 720;
  const spacing = isCompact ? 114 : 136;

  bnavCards.forEach((card, i) => {
    // Circular shortest-path horizontal offset (-3..+3) for endless rotating feel!
    let delta = i - bnavActiveIdx;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    const absD = Math.abs(delta);
    const tx = delta * spacing;
    const tz = absD === 0 ? 40 : -absD * 44;
    const ry = -delta * 17;
    const sc = absD === 0 ? 1.12 : Math.max(0.72, 1.0 - absD * 0.11);
    const op = absD > 3 ? 0 : Math.max(0.28, 1.0 - absD * 0.22);

    card.style.transform = `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
    card.style.opacity = String(op);
    card.style.zIndex = String(20 - absD);
    card.classList.toggle('is-selected', delta === 0);
  });

  const activeKey = bnavCards[bnavActiveIdx]?.dataset.bnavKey || 'map';
  bnavTabBodies.forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.bnavTab !== activeKey);
  });
}

function refreshBottomNavStats() {
  const p = getPlayerWorldPos();
  const dist = getDistrictAt(p.x, p.z);
  const isl = getIslandAt(p.x, p.z);
  const hpEl = document.getElementById('bnav-hp-val');
  const locEl = document.getElementById('bnav-loc-val');
  const islEl = document.getElementById('bnav-isl-val');
  const modeEl = document.getElementById('bnav-mode-val');
  const fuelEl = document.getElementById('bnav-fuel-val');
  const vehNameEl = document.getElementById('bnav-veh-name');
  const vehGearEl = document.getElementById('bnav-veh-gear');
  const vehEngEl = document.getElementById('bnav-veh-eng');

  if (hpEl) hpEl.textContent = `${Math.round(playerState.health)} / ${playerState.maxHealth}`;
  if (locEl) locEl.textContent = dist.name;
  if (islEl) islEl.textContent = `Island ${isl.id} (${isl.areaKm2} km²)`;
  const v = playerState.currentVehicle;
  if (modeEl) modeEl.textContent = v ? `Driving ${v.name}` : 'On Foot';
  if (fuelEl) fuelEl.textContent = v ? `${v.fuelLiters.toFixed(1)} / ${v.maxFuelLiters.toFixed(1)} L` : '4.5 / 12.0 L';
  if (vehNameEl) vehNameEl.textContent = v ? v.name : 'On Foot (Nearest Vehicle Ready)';
  if (vehGearEl) {
    vehGearEl.textContent = v
      ? (v.gearPattern === 'all_up' ? `All-Up (N-1-2-3-4) • G${v.gear || 'N'}` : (v.category === 'bike' ? `1-Down 5-Up • G${v.gear || 'N'}` : `H-Gate • G${v.gear || 'N'}`))
      : '—';
  }
  if (vehEngEl) vehEngEl.textContent = v ? (v.engineOn ? 'Running' : 'OFF (Shift + K)') : 'Standby';
}

bnavCards.forEach((card, i) => {
  card.addEventListener('click', () => {
    if (i === bnavActiveIdx && card.dataset.bnavKey === 'map') {
      toggleFullMap(true);
    } else {
      renderBottomNavWheel(i);
      refreshBottomNavStats();
    }
  });
});
const bnavPrevBtn = document.getElementById('bnav-prev');
const bnavNextBtn = document.getElementById('bnav-next');
if (bnavPrevBtn) bnavPrevBtn.addEventListener('click', () => { renderBottomNavWheel(bnavActiveIdx - 1); refreshBottomNavStats(); });
if (bnavNextBtn) bnavNextBtn.addEventListener('click', () => { renderBottomNavWheel(bnavActiveIdx + 1); refreshBottomNavStats(); });

if (bnavViewport) {
  let swipeStartX = null;
  bnavViewport.addEventListener('pointerdown', (e) => { swipeStartX = e.clientX; });
  bnavViewport.addEventListener('pointerup', (e) => {
    if (swipeStartX === null) return;
    const dx = e.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 36) {
      renderBottomNavWheel(bnavActiveIdx + (dx < 0 ? 1 : -1));
      refreshBottomNavStats();
    }
  });
  bnavViewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    renderBottomNavWheel(bnavActiveIdx + (e.deltaY > 0 || e.deltaX > 0 ? 1 : -1));
    refreshBottomNavStats();
  }, { passive: false });
}

document.querySelectorAll('.bnav-time-chip').forEach((btn) => {
  btn.addEventListener('click', () => applyTimePreset(Number(btn.dataset.timeIdx) || 0));
});
document.querySelectorAll('[data-tp-x]').forEach((btn) => {
  btn.addEventListener('click', () => teleportTo(Number(btn.dataset.tpX), Number(btn.dataset.tpZ)));
});
const bnavGoHomeBtn = document.getElementById('bnav-go-home');
if (bnavGoHomeBtn) bnavGoHomeBtn.addEventListener('click', () => respawnAtSafehouse());

window.addEventListener('keydown', (e) => {
  if (!menuOpen || mapOpen) return;
  if (e.code === 'ArrowLeft') { e.preventDefault(); renderBottomNavWheel(bnavActiveIdx - 1); refreshBottomNavStats(); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); renderBottomNavWheel(bnavActiveIdx + 1); refreshBottomNavStats(); }
});

function toggleMenu(force = null) {
  menuOpen = force !== null ? force : !menuOpen;
  menuOverlay.classList.toggle('hidden', !menuOpen);
  if (menuOpen) {
    renderBottomNavWheel(bnavActiveIdx);
    refreshBottomNavStats();
  }
}

function cycleCamera() {
  playerState.camMode = (playerState.camMode + 1) % 5; // 0: 3rd-Person, 1: Close, 2: Front Avatar, 3: Wide, 4: High Aerial Island Panorama!
  applyViewRangePreset(viewRangeIdx);
}

function getPlayerHeadingYaw() {
  if (playerState.currentVehicle) return playerState.currentVehicle.group.rotation.y;
  return playerState.yaw;
}

// Cinematic Pure-3D World Atlas -> Ground Dive -> Swoop Beside Player!
const mapDive = {
  active: false,
  timer: 0,
  approachDur: 0.72,    // Smoothly glides from current 3D World Atlas camera position over the clicked target
  swoopPhaseDur: 1.55,  // Dives straight down through live 3D LODs onto teleported player & arcs beside/behind them!
  targetX: 0,
  targetZ: 0,
  groundY: 0,
  startPos: new THREE.Vector3(),
  startLook: new THREE.Vector3(),
  midAlt: 96
};

function cancelMapDive() {
  if (!mapDive.active) return;
  mapDive.active = false;
  if (worldAtlas3D) worldAtlas3D.close();
  fullmapModal.classList.remove('diving');
  fullmapModal.style.opacity = '';
  if (fullmapCanvas) fullmapCanvas.style.transform = '';
  applyViewRangePreset(viewRangeIdx);
}

function toggleFullMap(force = null) {
  if (mapDive.active) cancelMapDive();
  mapOpen = force !== null ? force : !mapOpen;
  fullmapModal.classList.toggle('hidden', !mapOpen);
  fullmapModal.classList.remove('diving');
  fullmapModal.style.opacity = '';
  if (fullmapCanvas) fullmapCanvas.style.transform = '';
  if (mapOpen) {
    toggleMenu(false);
    // Hide on-foot / vehicle HUD controls cleanly while inspecting the Live 3D World Atlas!
    onfootControls.classList.add('hidden');
    vehicleControls.classList.add('hidden');
    menuBtn.classList.add('hidden');
    if (worldAtlas3D) {
      const p = getPlayerWorldPos();
      worldAtlas3D.openAtPlayer(p.x, p.z);
    }
    if (world && world.smartRender) world.smartRender.markDirty();
    refreshFullMapNow();
  } else {
    mapPointers.clear();
    fullmapCanvas.classList.remove('dragging');
    if (worldAtlas3D) worldAtlas3D.close();
    menuBtn.classList.remove('hidden');
    if (playerState.currentVehicle) vehicleControls.classList.remove('hidden');
    else onfootControls.classList.remove('hidden');
    applyViewRangePreset(viewRangeIdx);
  }
}

function respawnAtSafehouse() {
  // Respawns ONLY the player back inside the Safehouse Hall; NEVER respawns lost garage vehicles!
  if (petrolModalOpen) closePetrolModal();
  if (petrolCutscene.active) finishPetrolCutscene();
  if (doorAnim.active) {
    doorAnim.active = false;
    doorAnim.door = null;
  }
  if (playerState.enteringCar) {
    if (playerState.enterCarVehicle && playerState.enterCarVehicle.driverDoorPivot) {
      playerState.enterCarVehicle.driverDoorPivot.rotation.y = 0;
    }
    scene.add(player.group);
    playerState.enteringCar = false;
    playerState.enterCarVehicle = null;
    onfootControls.classList.remove('hidden');
  }
  if (playerState.dismounting) finishBikeDismount(true);
  if (bikeCrash.active) finishBikeCrash(true);
  if (playerState.currentVehicle) exitVehicle(true);

  playerState.health = playerState.maxHealth;
  updateHealthUI();

  const hall = world.safehouse.hallSpawnPos;
  world.prewarmAround(hall.x, hall.z);
  player.group.position.copy(hall);
  playerState.yaw = Math.PI;
  player.group.rotation.set(0, Math.PI, 0);
  playerState.velY = 0;
  playerState.onGround = true;
  playerState.lastSafePos.copy(hall);
  playerState.lastSafeFloor = 0;
  playerState.hasSafePos = true;
  playerState.camYaw = 0;
  toggleFullMap(false);
  toggleMenu(false);
  showVendorSpeech('HOME', '"Welcome home! Your 2BHK Hall & Attached Garage."', 2.8);
}

function teleportTo(x, z, { keepMapOpen = false } = {}) {
  if (petrolModalOpen) closePetrolModal();
  if (petrolCutscene.active) finishPetrolCutscene();
  if (doorAnim.active) {
    doorAnim.active = false;
    doorAnim.door = null;
  }
  if (playerState.enteringCar) {
    if (playerState.enterCarVehicle && playerState.enterCarVehicle.driverDoorPivot) {
      playerState.enterCarVehicle.driverDoorPivot.rotation.y = 0;
    }
    scene.add(player.group);
    playerState.enteringCar = false;
    playerState.enterCarVehicle = null;
    onfootControls.classList.remove('hidden');
  }
  if (playerState.dismounting) finishBikeDismount(true);
  if (bikeCrash.active) finishBikeCrash(true);

  // Ensure teleport target is dry land (if clicking ocean, ignore safely)
  const gy = getGroundHeight(x, z);
  if (gy < 0.25) return false;
  if (world) world.prewarmAround(x, z);

  if (playerState.currentVehicle) {
    // Teleport the player TOGETHER WITH their current vehicle (and any pillion passenger!)
    const v = playerState.currentVehicle;
    v.speed = 0;
    v.stuntPitch = 0;
    v.suspPitch = 0;
    v.suspPitchVel = 0;
    v.suspComp = 0;
    v.suspCompVel = 0;
    v.bodyGroup.rotation.x = 0;
    v.bodyGroup.position.set(0, 0, 0);
    if (v.rearWheelPivot) v.rearWheelPivot.position.y = v.rearWheelBaseY;
    v.group.rotation.z = 0;
    const fx = Math.sin(v.group.rotation.y);
    const fz = Math.cos(v.group.rotation.y);
    const span = v.category === 'truck' ? 2.6 : v.category === 'bike' ? 0.73 : v.category === 'auto' ? 0.95 : 1.35;
    const hF = Math.max(0.25, getGroundHeight(x + fx * span, z + fz * span));
    const hB = Math.max(0.25, getGroundHeight(x - fx * span, z - fz * span));
    v.group.position.set(x, Math.max(gy, (hF + hB) * 0.5), z);
    v.group.rotation.x = THREE.MathUtils.clamp(-Math.atan2(hF - hB, span * 2), -0.68, 0.68);
  } else {
    player.group.position.set(x, gy + 0.15, z);
    playerState.velY = 0;
    playerState.onGround = true;
    playerState.lastSafePos.set(x, gy + 0.15, z);
    playerState.lastSafeFloor = 0;
    playerState.hasSafePos = true;
  }
  if (!keepMapOpen) {
    toggleFullMap(false);
    toggleMenu(false);
  }
  return true;
}

/**
 * Click anywhere on the Live 3D World Atlas -> teleport player (and current vehicle!)
 * immediately -> stream real 3D chunks around target -> smoothly swoop the SAME live 3D camera
 * straight down from aerial altitude onto the player and glide beside them into gameplay camera!
 */
function startMapZoomTeleport(x, z) {
  if (mapDive.active) return;
  const ok = teleportTo(x, z, { keepMapOpen: true });
  if (!ok) {
    showVendorSpeech('WORLD ATLAS', '"Click anywhere on dry land to zoom & teleport there!"', 2.2);
    return;
  }

  const gy = getGroundHeight(x, z);
  const startFocus = worldAtlas3D ? worldAtlas3D.getFocus() : { x, z };
  const startAlt = worldAtlas3D ? worldAtlas3D.getAltitude() : 1200;

  mapDive.active = true;
  mapDive.timer = 0;
  mapDive.targetX = x;
  mapDive.targetZ = z;
  mapDive.groundY = gy;
  mapDive.startPos.copy(camera.position);
  mapDive.startLook.set(startFocus.x, Math.max(0, getGroundHeight(startFocus.x, startFocus.z)), startFocus.z);
  mapDive.midAlt = THREE.MathUtils.clamp(startAlt * 0.28, 86, 260);
  // Longer glide if diving all the way down from 25km orbit, snappy if already zoomed into neighbourhood!
  mapDive.approachDur = startAlt > 3500 ? 0.85 : 0.45;
  mapDive.swoopPhaseDur = 1.48;

  // Hide atlas overlay immediately so the player watches the pure, unobstructed 3D world rush closer!
  mapOpen = false;
  fullmapModal.classList.add('hidden');
  fullmapModal.classList.remove('diving');
  mapPointers.clear();
  fullmapCanvas.classList.remove('dragging');
  menuBtn.classList.remove('hidden');
  if (playerState.currentVehicle) vehicleControls.classList.remove('hidden');
  else onfootControls.classList.remove('hidden');

  if (playerState.camMode === 4) playerState.camMode = 0;

  // Keep Macro 3D archipelago visible during the upper half of the descent while SmartRender prewarms street 3D!
  if (worldAtlas3D) {
    worldAtlas3D.close();
    worldAtlas3D.setMacroVisible(true);
  }
  if (world) {
    if (world.smartRender) world.smartRender.markDirty();
    world.updateRenderMaster(getPlayerWorldPos(), camera, vehicles, walkers, 0.016);
  }
}

menuBtn.addEventListener('click', () => toggleMenu());
menuCloseBtn.addEventListener('click', () => toggleMenu(false));
menuOverlay.addEventListener('click', (e) => {
  if (e.target === menuOverlay || e.target.classList.contains('bnav-backdrop')) toggleMenu(false);
});
document.getElementById('m-respawn-home').addEventListener('click', () => respawnAtSafehouse());
document.getElementById('m-open-map').addEventListener('click', () => toggleFullMap(true));
document.getElementById('m-cam').addEventListener('click', () => { cycleCamera(); toggleMenu(false); });
document.getElementById('m-time').addEventListener('click', () => applyTimePreset(timeIndex + 1));
document.getElementById('m-range').addEventListener('click', () => applyViewRangePreset(viewRangeIdx + 1));
if (menuQualityBtn) menuQualityBtn.addEventListener('click', () => applyGraphicsQuality(qualityIdx + 1));

// --- DEBUG PART BOUNDING BOX VISUALIZER (Catches floating/misaligned Vehicle & Safehouse Interior objects live!) ---
let debugBboxEnabled = false;
let debugBboxMode = 'none'; // 'vehicle' | 'interior' | 'none'
let debugBboxTarget = null;
const debugBboxHelpers = [];

function clearDebugBboxes() {
  for (let i = 0; i < debugBboxHelpers.length; i++) {
    const h = debugBboxHelpers[i].helper;
    scene.remove(h);
    if (h.geometry) h.geometry.dispose();
    if (h.material) h.material.dispose();
  }
  debugBboxHelpers.length = 0;
  debugBboxTarget = null;
  debugBboxMode = 'none';
}

function attachDebugBboxes(v) {
  clearDebugBboxes();
  if (!v || !v.group) return;
  debugBboxMode = 'vehicle';
  debugBboxTarget = v;
  const targets = [];
  if (v.bodyGroup) targets.push({ obj: v.bodyGroup, color: 0x22c55e });
  if (v.steeringAssembly) targets.push({ obj: v.steeringAssembly, color: 0xf97316 });
  if (v.wheels) {
    v.wheels.forEach((w) => targets.push({ obj: w, color: 0x06b6d4 }));
  }
  if (v.driverDoorPivot) targets.push({ obj: v.driverDoorPivot, color: 0xeab308 });
  if (v.steerWheel) targets.push({ obj: v.steerWheel, color: 0xec4899 });
  if (v.gearPedal) targets.push({ obj: v.gearPedal, color: 0xfacc15 });
  if (v.rearBrakePedal) targets.push({ obj: v.rearBrakePedal, color: 0xef4444 });
  if (v.kickLever) targets.push({ obj: v.kickLever, color: 0xa855f7 });
  if (v.sideStand) targets.push({ obj: v.sideStand, color: 0x38bdf8 });
  if (v.bodyGroup) {
    v.bodyGroup.children.forEach((ch) => {
      if (ch.isMesh && ch.visible && ch.material && !ch.material.isMeshBasicMaterial) {
        targets.push({ obj: ch, color: 0xfef08a });
      }
    });
  }
  if (v.drivenByPlayer && player && player.group) {
    targets.push({ obj: player.group, color: 0xf43f5e });
  }
  const seen = new Set();
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!t.obj || seen.has(t.obj)) continue;
    seen.add(t.obj);
    const helper = new THREE.BoxHelper(t.obj, t.color);
    helper.matrixAutoUpdate = false;
    scene.add(helper);
    debugBboxHelpers.push({ obj: t.obj, helper });
  }
}

function attachSafehouseDebugBboxes(sh) {
  clearDebugBboxes();
  if (!sh || !sh.interiorObjects) return;
  debugBboxMode = 'interior';
  debugBboxTarget = sh;
  sh.group.updateMatrixWorld(true);
  for (let i = 0; i < sh.interiorObjects.length; i++) {
    const it = sh.interiorObjects[i];
    const col = it.mount === 'floor' ? 0x22c55e : it.mount === 'surface' ? 0xf97316 : 0x38bdf8;
    const helper = new THREE.BoxHelper(it.obj, col);
    helper.matrixAutoUpdate = false;
    scene.add(helper);
    debugBboxHelpers.push({ obj: it.obj, helper });
  }
  if (player && player.group) {
    const pHelper = new THREE.BoxHelper(player.group, 0xf43f5e);
    pHelper.matrixAutoUpdate = false;
    scene.add(pHelper);
    debugBboxHelpers.push({ obj: player.group, helper: pHelper });
  }
}

function toggleDebugBboxes() {
  debugBboxEnabled = !debugBboxEnabled;
  if (!debugBboxEnabled) {
    clearDebugBboxes();
  } else if (world && world.safehouse && world.safehouse.validateSafehouseLayout) {
    world.safehouse.validateSafehouseLayout();
  }
  if (menuDebugBboxBtn) {
    menuDebugBboxBtn.textContent = `📦 Debug Part Boxes: ${debugBboxEnabled ? 'ON' : 'OFF'} (B)`;
  }
}

if (menuDebugBboxBtn) menuDebugBboxBtn.addEventListener('click', () => toggleDebugBboxes());
document.getElementById('m-fullscreen').addEventListener('click', () => {
  if (isInFullscreen()) exitBrowserFullscreen();
  else requestBrowserFullscreen();
  toggleMenu(false);
});
document.getElementById('m-tp-corp').addEventListener('click', () => teleportTo(220, -850));
document.getElementById('m-tp-shops').addEventListener('click', () => teleportTo(1220, 760));
document.getElementById('m-tp-bazar').addEventListener('click', () => teleportTo(-2150, 232));
document.getElementById('m-tp-hills').addEventListener('click', () => teleportTo(120, -4680));
document.getElementById('m-tp-port').addEventListener('click', () => teleportTo(-3100, -2700));
document.getElementById('m-tp-res').addEventListener('click', () => teleportTo(3420, -2520));
document.getElementById('m-tp-air').addEventListener('click', () => teleportTo(-1650, 2200));
document.getElementById('m-tp-beach').addEventListener('click', () => teleportTo(4520, 1350));
document.getElementById('m-tp-pump').addEventListener('click', () => teleportTo(552, 725));
// Island 2 (24×24 km) & Island 3 (15×15 km) District Teleports
[
  ['m-tp-i2-mega', 18400, -600],
  ['m-tp-i2-biz', 12200, -1200],
  ['m-tp-i2-ind', 24200, -5600],
  ['m-tp-i2-res', 24400, -600],
  ['m-tp-i2-uni', 12400, 4600],
  ['m-tp-i2-park', 18400, 5400],
  ['m-tp-i2-trade', 24200, 5400],
  ['m-tp-i3-valley', 37200, -2400],
  ['m-tp-i3-fish', 41200, -200],
  ['m-tp-i3-tour', 38400, 3600]
].forEach(([id, tx, tz]) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', () => teleportTo(tx, tz));
});
document.getElementById('close-map-btn').addEventListener('click', () => toggleFullMap(false));

// --- INTERACTIVE FULL MAP: DRAG PAN, MOUSE WHEEL ZOOM, 2-FINGER PINCH ZOOM (100%..500%) & TAP-TO-TELEPORT ---
const fullmapCanvas = document.getElementById('fullmap-canvas');
const mapZoomPctBtn = document.getElementById('map-zoom-reset');
const mapZoomInBtn = document.getElementById('map-zoom-in');
const mapZoomOutBtn = document.getElementById('map-zoom-out');
const mapCenterBtn = document.getElementById('map-center-player');

function refreshFullMapNow() {
  if (!worldAtlas3D) return;
  if (mapZoomPctBtn) mapZoomPctBtn.textContent = `${worldAtlas3D.getZoomPercent()}%`;
}

if (mapZoomInBtn) {
  mapZoomInBtn.addEventListener('click', () => {
    if (!worldAtlas3D) return;
    worldAtlas3D.zoomBy(1.55);
    refreshFullMapNow();
  });
}
if (mapZoomOutBtn) {
  mapZoomOutBtn.addEventListener('click', () => {
    if (!worldAtlas3D) return;
    worldAtlas3D.zoomBy(1 / 1.55);
    refreshFullMapNow();
  });
}
if (mapZoomPctBtn) {
  mapZoomPctBtn.addEventListener('click', () => {
    if (!worldAtlas3D) return;
    worldAtlas3D.resetToArchipelago();
    refreshFullMapNow();
  });
}
if (mapCenterBtn) {
  mapCenterBtn.addEventListener('click', () => {
    if (!worldAtlas3D) return;
    const p = getPlayerWorldPos();
    worldAtlas3D.returnToPlayer(p.x, p.z);
    refreshFullMapNow();
  });
}

// Mouse wheel zoom directly on the Live 3D World Atlas Camera
fullmapCanvas.addEventListener('wheel', (e) => {
  if (!worldAtlas3D || !mapOpen) return;
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.24 : 1 / 1.24;
  worldAtlas3D.zoomBy(factor);
  refreshFullMapNow();
}, { passive: false });

// Unified Pointer Events for 1-finger/mouse 3D pan, 2-finger mobile pinch-to-zoom, District fly-to & 3D terrain raycast teleport!
const mapPointers = new Map();
let mapDragMoved = 0;
let mapWasPinching = false;
let mapLastPinchDist = 0;
let mapLastPinchMidX = 0;
let mapLastPinchMidY = 0;

fullmapCanvas.addEventListener('pointerdown', (e) => {
  if (!worldAtlas3D || !mapOpen) return;
  fullmapCanvas.setPointerCapture(e.pointerId);
  mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (mapPointers.size === 1) {
    mapDragMoved = 0;
    mapWasPinching = false;
    fullmapCanvas.classList.add('dragging');
  } else if (mapPointers.size === 2) {
    mapWasPinching = true;
    const [p1, p2] = Array.from(mapPointers.values());
    mapLastPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    mapLastPinchMidX = (p1.x + p2.x) * 0.5;
    mapLastPinchMidY = (p1.y + p2.y) * 0.5;
  }
});

fullmapCanvas.addEventListener('pointermove', (e) => {
  if (!worldAtlas3D || !mapOpen || !mapPointers.has(e.pointerId)) return;
  const prev = mapPointers.get(e.pointerId);
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (mapPointers.size === 1 && !mapWasPinching) {
    mapDragMoved += Math.hypot(dx, dy);
    worldAtlas3D.panByScreenDelta(dx, dy);
    refreshFullMapNow();
  } else if (mapPointers.size >= 2) {
    const [p1, p2] = Array.from(mapPointers.values());
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const midX = (p1.x + p2.x) * 0.5;
    const midY = (p1.y + p2.y) * 0.5;
    if (mapLastPinchDist > 8) {
      worldAtlas3D.zoomBy(dist / mapLastPinchDist);
    }
    worldAtlas3D.panByScreenDelta(midX - mapLastPinchMidX, midY - mapLastPinchMidY);
    mapLastPinchDist = dist;
    mapLastPinchMidX = midX;
    mapLastPinchMidY = midY;
    refreshFullMapNow();
  }
});

function handleMapPointerEnd(e, allowTap) {
  if (!mapPointers.has(e.pointerId)) return;
  const wasSingleTap = allowTap && mapPointers.size === 1 && !mapWasPinching && mapDragMoved < 8;
  mapPointers.delete(e.pointerId);
  if (mapPointers.size < 2) mapLastPinchDist = 0;
  if (mapPointers.size === 0) {
    fullmapCanvas.classList.remove('dragging');
    if (wasSingleTap && worldAtlas3D && mapOpen && !mapDive.active) {
      // Clicking a projected 3D District Pill smoothly flies the 3D World Atlas right over that district!
      const hitDist = worldAtlas3D.pickDistrictPill(e.clientX, e.clientY);
      if (hitDist) {
        worldAtlas3D.flyToDistrict(hitDist);
      } else {
        const pt = worldAtlas3D.screenToWorld3D(e.clientX, e.clientY);
        if (pt) startMapZoomTeleport(pt.x, pt.z);
      }
    }
    mapWasPinching = false;
  }
}

fullmapCanvas.addEventListener('pointerup', (e) => handleMapPointerEnd(e, true));
fullmapCanvas.addEventListener('pointercancel', (e) => handleMapPointerEnd(e, false));

// --- MOBILE ROTATE-TO-FULLSCREEN & VIEWPORT RESIZE HANDLER ---
let pendingLandscapeFullscreen = false;
let autoEnteredFullscreen = false;
let wasMobileLandscape = false;
let resizeSettleTimer = null;

function isMobileTouchDevice() {
  return (
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
  );
}

function isLandscapeOrientation() {
  if (screen.orientation && typeof screen.orientation.type === 'string') {
    return screen.orientation.type.startsWith('landscape');
  }
  return window.innerWidth > window.innerHeight;
}

function isInFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
}

function requestBrowserFullscreen() {
  const el = document.documentElement;
  if (isInFullscreen()) return Promise.resolve(true);
  try {
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!req) return Promise.resolve(false);
    const res = el.requestFullscreen
      ? el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen())
      : req.call(el);
    if (res && typeof res.then === 'function') {
      return res.then(() => true).catch(() => false);
    }
    return Promise.resolve(true);
  } catch {
    return Promise.resolve(false);
  }
}

function exitBrowserFullscreen() {
  if (!isInFullscreen()) return;
  try {
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (exit) {
      const res = exit.call(document);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    }
  } catch {
    // ignore
  }
}

function syncRendererViewport() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
}

function handleMobileRotationFullscreen() {
  syncRendererViewport();
  clearTimeout(resizeSettleTimer);
  resizeSettleTimer = setTimeout(syncRendererViewport, 150);

  if (!isMobileTouchDevice()) return;
  const nowLandscape = isLandscapeOrientation();

  if (nowLandscape && !isInFullscreen()) {
    // Try fullscreen immediately on rotate; if mobile browser requires a touch gesture, arm first-touch auto-fullscreen!
    pendingLandscapeFullscreen = true;
    requestBrowserFullscreen().then((ok) => {
      if (ok) {
        pendingLandscapeFullscreen = false;
        autoEnteredFullscreen = true;
      }
    });
  } else if (!nowLandscape && wasMobileLandscape) {
    pendingLandscapeFullscreen = false;
    if (autoEnteredFullscreen && isInFullscreen()) {
      autoEnteredFullscreen = false;
      exitBrowserFullscreen();
    }
  }
  wasMobileLandscape = nowLandscape;
}

// First-touch fallback when mobile Chrome/Safari requires a user gesture after rotating to landscape!
function consumePendingFullscreenGesture() {
  if (!pendingLandscapeFullscreen || !isMobileTouchDevice() || !isLandscapeOrientation()) return;
  if (isInFullscreen()) {
    pendingLandscapeFullscreen = false;
    return;
  }
  requestBrowserFullscreen().then((ok) => {
    if (ok) {
      pendingLandscapeFullscreen = false;
      autoEnteredFullscreen = true;
    }
  });
}

window.addEventListener('pointerdown', consumePendingFullscreenGesture, { capture: true, passive: true });
window.addEventListener('touchend', consumePendingFullscreenGesture, { capture: true, passive: true });
window.addEventListener('resize', handleMobileRotationFullscreen);
window.addEventListener('orientationchange', handleMobileRotationFullscreen);
if (screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener('change', handleMobileRotationFullscreen);
}
document.addEventListener('fullscreenchange', () => {
  syncRendererViewport();
  if (!isInFullscreen()) autoEnteredFullscreen = false;
});
document.addEventListener('webkitfullscreenchange', () => {
  syncRendererViewport();
  if (!isInFullscreen()) autoEnteredFullscreen = false;
});
// Arm immediately if mobile user already opens the page rotated in landscape!
handleMobileRotationFullscreen();

function showVendorSpeech(name, quote, duration = 3.5) {
  vendorNameEl.textContent = name;
  vendorQuoteEl.textContent = quote;
  vendorSpeech.classList.remove('hidden');
  playerState.speechTimer = duration;
}

function updateHealthUI() {
  if (!healthHud || !hpFill || !hpText) return;
  const hp = THREE.MathUtils.clamp(Math.round(playerState.health), 0, playerState.maxHealth);
  const pct = (hp / playerState.maxHealth) * 100;
  hpFill.style.width = `${pct}%`;
  hpFill.classList.toggle('med', pct <= 60 && pct > 30);
  hpFill.classList.toggle('low', pct <= 30);
  hpText.textContent = String(hp);
  healthHud.classList.toggle('hidden', hp >= playerState.maxHealth);
}

let damageFlashTimer = null;
function applyPlayerDamage(amount) {
  playerState.health = Math.max(0, Math.round(playerState.health - amount));
  updateHealthUI();
  triggerHaptic(65);
  if (damageFlash) {
    damageFlash.classList.add('hit');
    clearTimeout(damageFlashTimer);
    damageFlashTimer = setTimeout(() => damageFlash.classList.remove('hit'), 320);
  }
}

// --- BIKE DISBALANCE -> PANIC BALANCE STRUGGLE -> HARD GROUND SLAM & RIDER FALL-OFF ---
const bikeCrash = {
  active: false,
  vehicle: null,
  phase: 'panic_wobble', // 'panic_wobble' | 'hard_drop' | 'recover_getup'
  timer: 0,
  side: 1, // +1 = falls to LEFT (+X), -1 = falls to RIGHT (-X)
  entrySpeed: 0,
  detached: false,
  impactDone: false,
  detachOrigin: new THREE.Vector3(),
  fallLandPos: new THREE.Vector3()
};

function startBikeDisbalanceCrash(v) {
  if (!v || v.category !== 'bike' || bikeCrash.active) return;

  // Step off any pillion friend cleanly before the bike goes down
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    if (w.targetBike === v && (w.friendState === 'riding_pillion' || w.friendState === 'mount_bike')) {
      dismountPillionFriend(w, scene, true);
    }
  }

  bikeCrash.active = true;
  bikeCrash.vehicle = v;
  bikeCrash.phase = 'panic_wobble';
  bikeCrash.timer = 0;
  bikeCrash.entrySpeed = Math.abs(v.speed);
  bikeCrash.detached = false;
  bikeCrash.impactDone = false;
  // Pick fall side based on current lean/steering, else random left/right
  if (Math.abs(v.group.rotation.z) > 0.04) {
    bikeCrash.side = v.group.rotation.z < 0 ? 1 : -1;
  } else if (Math.abs(v.steerAngle) > 0.06) {
    bikeCrash.side = v.steerAngle > 0 ? 1 : -1;
  } else {
    bikeCrash.side = Math.random() < 0.5 ? 1 : -1;
  }

  playerState.currentVehicle = null;
  playerState.stuntMode = 'none';
  playerState.bikeLockupTimer = 0;
  playerState.kickActive = false;
  playerState.chokeAnimTimer = 0;
  v.drivenByPlayer = false;
  v.stuntPitch = 0;
  vehicleControls.classList.add('hidden');
  ctxActionBtn.classList.add('hidden');
  onfootControls.classList.add('hidden');

  soundEngine.playBikeSkid();
}

function finishBikeCrash(immediate = false) {
  const v = bikeCrash.vehicle;
  if (v) {
    const gY = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
    v.group.position.y = gY + 0.14;
    v.group.rotation.z = -bikeCrash.side * 1.44; // Bike stays lying flat on its side on the asphalt!
    v.bodyGroup.rotation.set(0, 0, 0);
    v.bodyGroup.position.set(0, 0, 0);
    if (v.frontForkLower) v.frontForkLower.position.set(0, 0, 0);
    if (v.rearWheelPivot) v.rearWheelPivot.position.y = v.rearWheelBaseY;
    v.speed = 0;
    v.engineOn = false;
    v.rpm = 0;
    v.isFallen = true;
    v.fallenSide = bikeCrash.side;
    v.setHeadlights(false);
    v.setTailLightMode('off');
  }

  playerHeadSpot.intensity = 0;
  playerBrakeLight.intensity = 0;
  scene.add(playerHeadSpot);
  scene.add(playerHeadSpot.target);
  scene.add(playerBrakeLight);
  soundEngine.updateEngine(false, 0);

  if (player.group.parent !== scene) {
    const wp = new THREE.Vector3();
    player.group.getWorldPosition(wp);
    scene.add(player.group);
    wp.y = Math.max(0.25, getGroundHeight(wp.x, wp.z));
    player.group.position.copy(wp);
  }
  player.group.rotation.set(0, playerState.yaw, 0);
  playerState.velY = 0;
  playerState.onGround = true;

  bikeCrash.active = false;
  bikeCrash.vehicle = null;

  if (!immediate && playerState.health <= 0) {
    showVendorSpeech('KNOCKED OUT', 'You fell too hard! Recovering back at home...', 3.2);
    respawnAtSafehouse();
    return;
  }
  onfootControls.classList.remove('hidden');
}

function updateBikeCrash(dt) {
  const v = bikeCrash.vehicle;
  if (!v) {
    finishBikeCrash(true);
    return;
  }

  bikeCrash.timer += dt;
  const side = bikeCrash.side;
  const fx = Math.sin(v.group.rotation.y);
  const fz = Math.cos(v.group.rotation.y);
  const rightX = Math.cos(v.group.rotation.y); // Local +X (bike left) in world coords!
  const rightZ = -Math.sin(v.group.rotation.y);

  if (bikeCrash.phase === 'panic_wobble') {
    const DUR = 0.82;
    const p = Math.min(1, bikeCrash.timer / DUR);

    // Locked-brake skid slows bike rapidly while wobbling out of control!
    v.speed = Math.max(0, v.speed - v.brake * 1.25 * dt);
    if (v.speed > 0.05) {
      const nx = v.group.position.x + fx * v.speed * dt;
      const nz = v.group.position.z + fz * v.speed * dt;
      if (getGroundHeight(nx, nz) >= 0.25) {
        v.group.position.x = nx;
        v.group.position.z = nz;
      }
    }
    const gY = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
    v.group.position.y = gY;

    // Bike loses balance -> fights back briefly around p=0.45 -> tips past point of no return (~0.56 rad)!
    const fightBack = Math.sin(p * Math.PI * 3.0) * 0.14 * (1 - p * 0.45);
    const tipAngle = THREE.MathUtils.clamp(0.14 + p * p * 0.46 + fightBack, 0.05, 0.62);
    v.group.rotation.order = 'YXZ';
    v.group.rotation.z = -side * tipAngle;
    v.bodyGroup.rotation.x = THREE.MathUtils.lerp(v.bodyGroup.rotation.x, 0.10 * (1 - p), Math.min(1, dt * 10));

    // Handlebar violently shakes side-to-side as rider panics!
    const panicSteer = Math.sin(p * Math.PI * 7.5) * 0.46 * (1 - p * 0.25) + side * 0.16;
    v.applySteeringVisuals(panicSteer);
    v.group.updateMatrixWorld(true);

    player.animate(dt, {
      bikeCrashAnim: { phase: 'panic_wobble', progress: p, side, steerAngle: v.steerAngle, detached: false }
    });

    if (p >= 1) {
      bikeCrash.phase = 'hard_drop';
      bikeCrash.timer = 0;
    }
  } else if (bikeCrash.phase === 'hard_drop') {
    const DUR = 0.56;
    const p = Math.min(1, bikeCrash.timer / DUR);

    // Accelerating gravity slam: bike crashes HARD from 0.58 rad -> 1.44 rad (~82.5° flat on road) + rebound shudder!
    const slamT = Math.min(1, p / 0.62);
    const slamEase = slamT * slamT; // Gravity acceleration!
    const rebound = p > 0.62 ? Math.sin(((p - 0.62) / 0.38) * Math.PI * 2.0) * 0.08 * (1 - (p - 0.62) / 0.38) : 0;
    const fallAngle = THREE.MathUtils.lerp(0.58, 1.44, slamEase) - Math.abs(rebound);
    v.group.rotation.z = -side * fallAngle;
    const gY = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
    v.group.position.y = gY + 0.14 * slamEase;
    v.bodyGroup.rotation.x = THREE.MathUtils.lerp(v.bodyGroup.rotation.x, 0, Math.min(1, dt * 14));
    v.applySteeringVisuals(-side * 0.48);

    // Mid-drop (p >= 0.34): detach player from falling bike and throw him hard onto the road beside it!
    if (!bikeCrash.detached && p >= 0.34) {
      bikeCrash.detached = true;
      v.group.updateMatrixWorld(true);
      player.group.getWorldPosition(bikeCrash.detachOrigin);
      scene.add(player.group);
      player.group.position.copy(bikeCrash.detachOrigin);
      player.group.rotation.set(0, v.group.rotation.y, 0);
      playerState.yaw = v.group.rotation.y;

      // Landing spot: thrown ~1.6m to the falling side + forward skid slide!
      const slideFwd = Math.min(2.4, bikeCrash.entrySpeed * 0.22);
      const lx = v.group.position.x + rightX * (side * 1.62) + fx * slideFwd;
      const lz = v.group.position.z + rightZ * (side * 1.62) + fz * slideFwd;
      bikeCrash.fallLandPos.set(lx, Math.max(0.25, getGroundHeight(lx, lz)), lz);
    }

    if (bikeCrash.detached) {
      const dropT = THREE.MathUtils.clamp((p - 0.34) / 0.66, 0, 1);
      const ease = 1 - Math.pow(1 - dropT, 2.2);
      player.group.position.x = THREE.MathUtils.lerp(bikeCrash.detachOrigin.x, bikeCrash.fallLandPos.x, ease);
      player.group.position.z = THREE.MathUtils.lerp(bikeCrash.detachOrigin.z, bikeCrash.fallLandPos.z, ease);
      const pyGround = Math.max(0.25, getGroundHeight(player.group.position.x, player.group.position.z));
      player.group.position.y = THREE.MathUtils.lerp(bikeCrash.detachOrigin.y, pyGround, ease);
      resolveCollisions(player.group.position, 0.44, 0, 0, 78, bikeCrash.vehicle);
    }

    // Hard ground slam impact moment (p >= 0.62)!
    if (!bikeCrash.impactDone && p >= 0.62) {
      bikeCrash.impactDone = true;
      v.engineOn = false;
      v.speed = 0;
      v.rpm = 0;
      v.isFallen = true;
      v.fallenSide = side;
      v.setHeadlights(false);
      v.setTailLightMode('off');
      playerHeadSpot.intensity = 0;
      playerBrakeLight.intensity = 0;
      soundEngine.updateEngine(false, 0);
      soundEngine.playBikeCrash();
      playerState.camShake = 0.58;

      const kmh = bikeCrash.entrySpeed * 3.6;
      const dmg = Math.round(18 + Math.min(24, kmh * 0.45));
      applyPlayerDamage(dmg);
      showVendorSpeech('BIKE CRASH!', `Lost balance & slammed hard! (-${dmg} HP)`, 2.8);
    }

    player.animate(dt, {
      bikeCrashAnim: { phase: 'hard_drop', progress: p, side, steerAngle: v.steerAngle, detached: bikeCrash.detached }
    });

    if (p >= 1) {
      bikeCrash.phase = 'recover_getup';
      bikeCrash.timer = 0;
    }
  } else if (bikeCrash.phase === 'recover_getup') {
    const DUR = 1.15;
    const p = Math.min(1, bikeCrash.timer / DUR);
    player.animate(dt, {
      bikeCrashAnim: { phase: 'recover_getup', progress: p, side, steerAngle: 0, detached: true }
    });
    if (p >= 1) {
      finishBikeCrash(false);
    }
  }
}

function getPlayerWorldPos() {
  if (playerState.dismounting || playerState.enteringCar || (bikeCrash.active && !bikeCrash.detached)) {
    const wp = new THREE.Vector3();
    player.group.getWorldPosition(wp);
    return wp;
  }
  if (playerState.currentVehicle) {
    return playerState.currentVehicle.group.position;
  }
  return player.group.position;
}

// --- UNIFIED COLLISION & PROPORTIONAL HITBACK RESOLUTION ---
function resolveCollisions(pos, radius, velX = 0, velZ = 0, mass = 78, selfVehicle = null) {
  const staticCols = world ? world.getCollidersNear(pos.x, pos.z) : [];
  const envHit = resolveActorHitboxAndPhysics({
    pos,
    velX,
    velZ,
    radius,
    mass,
    staticColliders: staticCols,
    safehouse: world ? world.safehouse : null,
    ignoreDoorId: doorAnim.active && doorAnim.door ? doorAnim.door.id : null
  });
  const vehHit = vehicles
    ? resolveActorVsVehicles({ pos, velX, velZ, radius, mass, selfVehicle, vehicles })
    : { hit: false, normalImpactSpeed: 0, hitbackRatio: 0, nx: 0, nz: 0, material: 'metal', soundIntensity: 0 };

  if (!envHit.hit && !vehHit.hit) return envHit;
  const envForce = envHit.normalImpactSpeed * envHit.hitbackRatio;
  const vehForce = vehHit.normalImpactSpeed * vehHit.hitbackRatio;
  if (vehHit.hit && vehForce >= envForce) {
    return {
      ...vehHit,
      hitHardStatic: true,
      soundIntensity: Math.max(envHit.soundIntensity, vehHit.soundIntensity)
    };
  }
  return {
    ...envHit,
    soundIntensity: Math.max(envHit.soundIntensity, vehHit.soundIntensity)
  };
}

// --- VEHICLE GEARBOX, STALL, ENTER, EXIT, MALE NPC FRIEND & PETROL PUMP CUTSCENE ---
let nearestVehicle = null;
let nearestVendor = null;
let nearestMaleNpc = null;
let nearestBikeForFriend = null;
let nearestPetrolStation = null;
let nearestRefuelBike = null;
let nearestClosedDoor = null;
let petrolModalOpen = false;
let pendingPetrolStation = null;
let pendingPetrolBike = null;
let ctxMode = 'none'; // 'vehicle' | 'vendor' | 'make_friend' | 'ask_bike' | 'bike_invite' | 'bike_drop' | 'petrol_pump' | 'door_open'

// 1-Hand Finger-Gripped Door Open State (Push Inward into Room / Pull Toward Self Going Outside!)
const doorAnim = {
  active: false,
  door: null,
  mode: 'push', // 'push' | 'pull'
  timer: 0,
  duration: 1.25,
  faceSign: 1,
  startPos: new THREE.Vector3(),
  endPos: new THREE.Vector3(),
  targetYaw: 0,
  clickPlayed: false
};
const _doorHandleWorld = new THREE.Vector3();
const _doorHandleLocal = new THREE.Vector3();

function getDoorApproachMode(door, playerPos) {
  const sh = world.safehouse;
  const dwx = sh.x + door.centerLocal.x;
  const dwz = sh.z + door.centerLocal.z;
  const dot = (playerPos.x - dwx) * door.inwardNormal.x + (playerPos.z - dwz) * door.inwardNormal.z;
  return dot < 0 ? 'push' : 'pull';
}

function startDoorOpenAnim(door) {
  if (!door || doorAnim.active || playerState.currentVehicle || petrolCutscene.active) return;
  const sh = world.safehouse;
  const mode = getDoorApproachMode(door, player.group.position);
  const inN = door.inwardNormal;
  const dwx = sh.x + door.centerLocal.x;
  const dwz = sh.z + door.centerLocal.z;
  // Unit tangent along door from hinge toward handle
  const tanX = door.axis === 'x' ? 1 : 0;
  const tanZ = door.axis === 'z' ? 1 : 0;

  doorAnim.active = true;
  doorAnim.door = door;
  doorAnim.mode = mode;
  doorAnim.timer = 0;
  doorAnim.duration = mode === 'pull' ? 1.32 : 1.15;
  doorAnim.clickPlayed = false;

  // Determine exact exterior vs interior handle face sign!
  const inwardAxisSign = door.axis === 'x' ? Math.sign(inN.z) : Math.sign(inN.x);
  doorAnim.faceSign = mode === 'pull' ? inwardAxisSign : -inwardAxisSign;

  // Position player neatly in front of the brass door handle
  const standDist = mode === 'pull' ? 0.68 : 0.62;
  const sideDir = mode === 'pull' ? 1 : -1;
  const baseStandX = dwx + inN.x * (sideDir * standDist) + tanX * 0.24;
  const baseStandZ = dwz + inN.z * (sideDir * standDist) + tanZ * 0.24;
  doorAnim.startPos.set(baseStandX, player.group.position.y, baseStandZ);

  if (mode === 'push') {
    // Going INSIDE: push door inward and step smoothly into the doorway!
    doorAnim.targetYaw = Math.atan2(inN.x, inN.z);
    doorAnim.endPos.set(dwx + inN.x * 0.52 + tanX * 0.08, player.group.position.y, dwz + inN.z * 0.52 + tanZ * 0.08);
  } else {
    // Going OUTSIDE: pull door toward himself, stepping smoothly back & aside just enough to clear the swinging leaf!
    doorAnim.targetYaw = Math.atan2(-inN.x, -inN.z);
    doorAnim.endPos.set(
      dwx + inN.x * 1.28 + tanX * 0.42,
      player.group.position.y,
      dwz + inN.z * 1.28 + tanZ * 0.42
    );
  }
}

function updateDoorOpenAnim(dt) {
  const da = doorAnim;
  const d = da.door;
  if (!d) {
    da.active = false;
    return;
  }
  da.timer += dt;
  const p = Math.min(1, da.timer / da.duration);

  // Face door cleanly
  let dYaw = da.targetYaw - playerState.yaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  playerState.yaw += dYaw * Math.min(1, dt * 14);
  player.group.rotation.y = playerState.yaw;

  // Smooth door leaf rotation synced with hand push/pull phase (0.22..0.82)!
  const swingT = THREE.MathUtils.clamp((p - 0.22) / 0.60, 0, 1);
  const swingEase = swingT * swingT * (3 - 2 * swingT);
  const openTargetRad = d.openSign * (da.mode === 'pull' ? 1.40 : 1.50);
  d.openAngle = openTargetRad * swingEase;
  d.targetAngle = openTargetRad;
  d.pivot.rotation.y = d.openAngle;

  if (swingT > 0.08 && !da.clickPlayed) {
    da.clickPlayed = true;
    soundEngine.playChokeClick();
  }

  // Smooth player footwork: approach handle (0..0.24), then step inward (push) OR step back/aside (pull) (0.24..0.88)!
  if (p < 0.24) {
    const t = p / 0.24;
    player.group.position.lerp(da.startPos, Math.min(1, dt * 12 + t * 0.25));
  } else {
    const moveT = THREE.MathUtils.clamp((p - 0.24) / 0.64, 0, 1);
    const moveEase = moveT * moveT * (3 - 2 * moveT);
    player.group.position.lerpVectors(da.startPos, da.endPos, moveEase);
  }
  const fInfo = world.safehouse.getFloorInfo(player.group.position.x, player.group.position.z, player.group.position.y);
  if (fInfo) player.group.position.y = fInfo.y;

  // Transform live 3D brass door handle position into player.group local space for exact 2-bone Arm IK!
  d.getHandleWorld(da.faceSign, _doorHandleWorld);
  const dx = _doorHandleWorld.x - player.group.position.x;
  const dy = _doorHandleWorld.y - player.group.position.y;
  const dz = _doorHandleWorld.z - player.group.position.z;
  const cosY = Math.cos(-playerState.yaw);
  const sinY = Math.sin(-playerState.yaw);
  _doorHandleLocal.set(
    dx * cosY + dz * sinY,
    dy,
    -dx * sinY + dz * cosY
  );

  player.animate(dt, {
    driving: false,
    doorOpen: {
      mode: da.mode,
      progress: p,
      handleLocal: _doorHandleLocal,
      walking: p > 0.24 && p < 0.88
    }
  });

  if (p >= 1) {
    d.isOpen = true;
    d.targetAngle = openTargetRad;
    d.openAngle = openTargetRad;
    d.pivot.rotation.y = openTargetRad;
    d.autoCloseTimer = 0;
    da.active = false;
    da.door = null;
  }
}

// Complete 6-Phase 3D Petrol Refueling Cutscene State!
const petrolCutscene = {
  active: false,
  station: null,
  bike: null,
  selectedLiters: 5,
  filledLiters: 0,
  phase: 'reset_meter', // 'reset_meter' | 'open_and_unholster' | 'insert_nozzle' | 'filling' | 'return_nozzle' | 'close_tank_cap'
  timer: 0,
  phaseDur: 1.25,
  beepPlayed: false,
  capOpenSfx: false,
  capCloseSfx: false,
  holsterClickSfx: false,
  flowTickAcc: 0,
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3()
};

// Build 1 Ltr .. 12 Ltr Selector Buttons dynamically!
for (let ltr = 1; ltr <= 12; ltr++) {
  const btn = document.createElement('button');
  btn.className = 'petrol-opt-btn';
  btn.innerHTML = `<strong>${ltr} Ltr</strong><small>₹${ltr * PETROL_PRICE_PER_LTR}</small>`;
  btn.addEventListener('click', () => {
    soundEngine.init();
    const st = pendingPetrolStation;
    const bk = pendingPetrolBike;
    closePetrolModal();
    if (st && bk) {
      startPetrolCutscene(st, bk, ltr);
    }
  });
  petrolLitreGrid.appendChild(btn);
}

function closePetrolModal() {
  petrolModalOpen = false;
  petrolModal.classList.add('hidden');
}

closePetrolBtn.addEventListener('click', closePetrolModal);
petrolModal.addEventListener('click', (e) => {
  if (e.target === petrolModal) closePetrolModal();
});

function openPetrolModal() {
  if (petrolCutscene.active || playerState.dismounting || playerState.enteringCar) return;
  const st = nearestPetrolStation;
  if (!st) return;

  // Use player's current bike, OR nearest parked bike at the pump!
  let targetBike = (playerState.currentVehicle && playerState.currentVehicle.category === 'bike')
    ? playerState.currentVehicle
    : nearestRefuelBike;

  if (!targetBike) {
    showVendorSpeech('Petrol Man', '"Bhaiya bike leke aao pump ke paas, petrol bhar deta hoon!"', 3.4);
    return;
  }

  pendingPetrolStation = st;
  pendingPetrolBike = targetBike;
  petrolStationSub.textContent = `${st.name} • ₹${PETROL_PRICE_PER_LTR} / Ltr`;
  const curFuel = targetBike.fuelLiters ?? 4.5;
  const maxFuel = targetBike.maxFuelLiters ?? 12.0;
  petrolTankFill.style.width = `${Math.min(100, (curFuel / maxFuel) * 100)}%`;
  petrolTankText.textContent = `${curFuel.toFixed(1)} / ${maxFuel.toFixed(0)} L`;

  petrolModalOpen = true;
  petrolModal.classList.remove('hidden');
}

function startPetrolCutscene(station, bike, liters) {
  if (!station || !bike) return;
  // Seat player neatly on the bike if they walked up beside it
  if (playerState.currentVehicle !== bike) {
    if (playerState.currentVehicle) exitVehicle(true);
    enterVehicle(bike);
  }

  // Stop & park bike smoothly in the station's fueling bay right beside the dispenser & petrol man!
  bike.speed = 0;
  bike.engineOn = false;
  bike.gear = 0;
  bike.rpm = 0;
  bike.stuntPitch = 0;
  bike.suspPitch = 0;
  bike.suspComp = 0;
  bike.applySteeringVisuals(0);
  bike.bodyGroup.rotation.set(0, 0, 0);
  bike.bodyGroup.position.set(0, 0, 0);
  bike.group.rotation.set(0, station.rotY + station.bayLocalRotY, 0);
  const bayWorld = station.localToWorld(station.bayLocalPos);
  bike.group.position.set(bayWorld.x, getGroundHeight(bayWorld.x, bayWorld.z), bayWorld.z);
  playerState.yaw = bike.group.rotation.y;
  soundEngine.updateEngine(false, 0);

  // Hide gameplay controls cleanly during the cutscene!
  vehicleControls.classList.add('hidden');
  onfootControls.classList.add('hidden');
  ctxActionBtn.classList.add('hidden');
  petrolCutsceneHud.classList.remove('hidden');

  petrolCutscene.active = true;
  petrolCutscene.station = station;
  petrolCutscene.bike = bike;
  petrolCutscene.selectedLiters = liters;
  petrolCutscene.filledLiters = 0;
  petrolCutscene.phase = 'reset_meter';
  petrolCutscene.timer = 0;
  petrolCutscene.phaseDur = 1.30;
  petrolCutscene.beepPlayed = false;
  petrolCutscene.capOpenSfx = false;
  petrolCutscene.capCloseSfx = false;
  petrolCutscene.holsterClickSfx = false;
  petrolCutscene.flowTickAcc = 0;

  station.resetNozzleToStand();
  station.setMeterDisplay(18.42, PETROL_PRICE_PER_LTR, 'PREVIOUS SALE • RESETTING');
  pcStage.textContent = 'SETTING METER TO ZERO';
  pcLitres.textContent = `0.00 / ${liters.toFixed(2)} L`;
  pcRupees.textContent = '₹0';
  showVendorSpeech('Petrol Man', '"Zero check kar lijiye bhaiya!"', 2.4);
}

function finishPetrolCutscene() {
  const { station, bike, selectedLiters } = petrolCutscene;
  if (station) {
    station.resetNozzleToStand();
    station.attendant.group.position.copy(station.attendantHomePos);
    station.attendant.group.rotation.y = 0.25;
    station.resetBtnMat.emissiveIntensity = 0.75;
    station.setMeterDisplay(selectedLiters, PETROL_PRICE_PER_LTR, 'FILLED • SHUKRIYA!');
  }
  if (bike) {
    if (bike.fuelCapPivot) bike.fuelCapPivot.rotation.x = 0;
    bike.fuelLiters = Math.min(bike.maxFuelLiters || 12, (bike.fuelLiters || 0) + selectedLiters);
    updateVehicleUI(bike, false);
  }
  petrolCutscene.active = false;
  petrolCutscene.station = null;
  petrolCutscene.bike = null;
  petrolCutsceneHud.classList.add('hidden');
  if (playerState.currentVehicle) {
    vehicleControls.classList.remove('hidden');
  } else {
    onfootControls.classList.remove('hidden');
  }
  showVendorSpeech('Petrol Man', `"${selectedLiters} Ltr petrol full ho gaya bhaiya — ₹${selectedLiters * PETROL_PRICE_PER_LTR}! Safe drive!"`, 4.0);
}

const _pcNozPos = new THREE.Vector3();
const _pcNozRot = new THREE.Euler(0, 0, 0, 'YXZ');
const _pcAttPos = new THREE.Vector3();

function updatePetrolCutscene(dt) {
  const cs = petrolCutscene;
  const st = cs.station;
  const bike = cs.bike;
  if (!st || !bike) {
    finishPetrolCutscene();
    return;
  }

  cs.timer += dt;
  const p = Math.min(1, cs.timer / cs.phaseDur);
  const ease = p * p * (3 - 2 * p);

  // Canonical station-local keypoints (aligned with bike parked at bayLocalPos (0.05, 0.04, 1.98), rotY = PI/2!)
  // Bike open fuel tank mouth is at station-local (+0.26, 1.105, +1.98)
  const attResetPos = { x: 0.04, z: 0.94, yaw: Math.PI };
  const attHolsterPos = { x: 0.68, z: 0.96, yaw: Math.PI + 0.22 };
  const attTankPos = { x: 0.54, z: 1.26, yaw: -0.32 };

  // Nozzle pose when chrome filling spout is inserted squarely INSIDE the open bike tank mouth!
  const nozPullOutPos = new THREE.Vector3(0.64, 1.34, 0.72);
  const nozPullOutRot = new THREE.Euler(-0.35, -0.35, 0, 'YXZ');
  const nozHoverTankPos = new THREE.Vector3(0.40, 1.34, 1.62);
  const nozInsertedPos = new THREE.Vector3(0.36, 1.22, 1.68);
  const nozInsertedRot = new THREE.Euler(0.14, -0.32, 0, 'YXZ');

  let refuelCloseCapProgress = 0;

  if (cs.phase === 'reset_meter') {
    // PHASE 1: Petrol man walks to dispenser & presses zero-reset button -> 3D count meter resets to 0.00!
    _pcAttPos.set(
      THREE.MathUtils.lerp(st.attendantHomePos.x, attResetPos.x, Math.min(1, ease * 1.45)),
      0.04,
      THREE.MathUtils.lerp(st.attendantHomePos.z, attResetPos.z, Math.min(1, ease * 1.45))
    );
    st.attendant.group.position.copy(_pcAttPos);
    st.attendant.group.rotation.y = THREE.MathUtils.lerp(0.25, attResetPos.yaw, Math.min(1, ease * 1.6));
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: 'press_reset',
      progress: p,
      walking: p < 0.45
    });

    if (p >= 0.56 && !cs.beepPlayed) {
      cs.beepPlayed = true;
      soundEngine.playPumpResetBeep();
      st.resetBtnMat.emissiveIntensity = 2.4;
      st.setMeterDisplay(0, PETROL_PRICE_PER_LTR, '0.00 ZERO • READY');
    } else if (p > 0.78) {
      st.resetBtnMat.emissiveIntensity = 0.75;
    }

    if (p >= 1) {
      cs.phase = 'open_and_unholster';
      cs.timer = 0;
      cs.phaseDur = 1.65;
      pcStage.textContent = 'OPENING TANK & PULLING NOZZLE';
    }
  } else if (cs.phase === 'open_and_unholster') {
    // PHASE 2: Bike tank cap opens upward + Petrol man pulls handle nozzle cleanly out of pump stand!
    _pcAttPos.set(
      THREE.MathUtils.lerp(attResetPos.x, attHolsterPos.x, Math.min(1, ease * 1.4)),
      0.04,
      THREE.MathUtils.lerp(attResetPos.z, attHolsterPos.z, Math.min(1, ease * 1.4))
    );
    st.attendant.group.position.copy(_pcAttPos);
    st.attendant.group.rotation.y = THREE.MathUtils.lerp(attResetPos.yaw, attHolsterPos.yaw, Math.min(1, ease * 1.5));
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: 'grab_nozzle',
      progress: p,
      walking: p < 0.35
    });

    // Bike petrol cap pops open upward during first half
    if (bike.fuelCapPivot) {
      const capT = THREE.MathUtils.clamp((p - 0.10) / 0.42, 0, 1);
      const capEase = capT * capT * (3 - 2 * capT);
      bike.fuelCapPivot.rotation.x = -1.72 * capEase;
      if (capT > 0.15 && !cs.capOpenSfx) {
        cs.capOpenSfx = true;
        soundEngine.playTankCapClick(false);
      }
    }

    // Pull handle nozzle smoothly out of the pump stand holster during second half
    if (p > 0.35) {
      const pullT = (p - 0.35) / 0.65;
      const pullEase = pullT * pullT * (3 - 2 * pullT);
      _pcNozPos.lerpVectors(st.nozzleHolsterPos, nozPullOutPos, pullEase);
      _pcNozRot.set(
        THREE.MathUtils.lerp(st.nozzleHolsterRot.x, nozPullOutRot.x, pullEase),
        THREE.MathUtils.lerp(st.nozzleHolsterRot.y, nozPullOutRot.y, pullEase),
        0,
        'YXZ'
      );
      st.setNozzlePose(_pcNozPos, _pcNozRot, 0);
    }

    if (p >= 1) {
      cs.phase = 'insert_nozzle';
      cs.timer = 0;
      cs.phaseDur = 1.25;
      pcStage.textContent = 'INSERTING NOZZLE IN TANK';
    }
  } else if (cs.phase === 'insert_nozzle') {
    // PHASE 3: Petrol man brings handle nozzle to bike & inserts chrome filling spout INSIDE open tank!
    _pcAttPos.set(
      THREE.MathUtils.lerp(attHolsterPos.x, attTankPos.x, ease),
      0.04,
      THREE.MathUtils.lerp(attHolsterPos.z, attTankPos.z, ease)
    );
    st.attendant.group.position.copy(_pcAttPos);
    // Smooth shortest-angle turn from holster (+PI+0.22) toward bike (-0.32)
    st.attendant.group.rotation.y = THREE.MathUtils.lerp(attHolsterPos.yaw, Math.PI * 2 + attTankPos.yaw, ease);
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: 'insert_nozzle',
      progress: p,
      walking: p < 0.55
    });

    if (p < 0.58) {
      const t = p / 0.58;
      const e = t * t * (3 - 2 * t);
      _pcNozPos.lerpVectors(nozPullOutPos, nozHoverTankPos, e);
      _pcNozRot.set(
        THREE.MathUtils.lerp(nozPullOutRot.x, nozInsertedRot.x, e),
        THREE.MathUtils.lerp(nozPullOutRot.y, nozInsertedRot.y, e),
        0,
        'YXZ'
      );
    } else {
      const t = (p - 0.58) / 0.42;
      const e = t * t * (3 - 2 * t);
      _pcNozPos.lerpVectors(nozHoverTankPos, nozInsertedPos, e);
      _pcNozRot.copy(nozInsertedRot);
    }
    st.setNozzlePose(_pcNozPos, _pcNozRot, 0);

    if (p >= 1) {
      cs.phase = 'filling';
      cs.timer = 0;
      cs.phaseDur = 1.55 + cs.selectedLiters * 0.45;
      pcStage.textContent = `FILLING ${cs.selectedLiters} LTR PETROL`;
    }
  } else if (cs.phase === 'filling') {
    // PHASE 4: Press nozzle trigger lever UPWARD & fill exact selected litres on live 3D count meter!
    st.attendant.group.position.set(attTankPos.x, 0.04, attTankPos.z);
    st.attendant.group.rotation.y = attTankPos.yaw;
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: 'hold_filling',
      progress: p,
      walking: false
    });

    // Press nozzle lever UPWARD smoothly over first 0.25s and keep squeezed UPWARD while pumping!
    const triggerAmt = THREE.MathUtils.clamp(cs.timer / 0.26, 0, 1);
    const microVibe = Math.sin(cs.timer * 24) * 0.0025;
    _pcNozPos.copy(nozInsertedPos);
    _pcNozPos.y += microVibe;
    st.setNozzlePose(_pcNozPos, nozInsertedRot, triggerAmt);

    // Count up live litres cleanly from 0.00 to exact selectedLiters!
    cs.filledLiters = cs.selectedLiters * p;
    st.setMeterDisplay(cs.filledLiters, PETROL_PRICE_PER_LTR, 'FILLING PETROL...');
    pcLitres.textContent = `${cs.filledLiters.toFixed(2)} / ${cs.selectedLiters.toFixed(2)} L`;
    pcRupees.textContent = `₹${Math.round(cs.filledLiters * PETROL_PRICE_PER_LTR)}`;

    cs.flowTickAcc += dt;
    if (cs.flowTickAcc >= 0.23) {
      cs.flowTickAcc = 0;
      soundEngine.playFuelFlowTick();
    }

    if (p >= 1) {
      cs.filledLiters = cs.selectedLiters;
      st.setMeterDisplay(cs.selectedLiters, PETROL_PRICE_PER_LTR, `${cs.selectedLiters}.00 LTR COMPLETE`);
      pcLitres.textContent = `${cs.selectedLiters.toFixed(2)} / ${cs.selectedLiters.toFixed(2)} L`;
      pcRupees.textContent = `₹${cs.selectedLiters * PETROL_PRICE_PER_LTR}`;
      soundEngine.playPumpResetBeep();
      cs.phase = 'return_nozzle';
      cs.timer = 0;
      cs.phaseDur = 2.15;
      pcStage.textContent = 'RETURNING NOZZLE TO STAND';
    }
  } else if (cs.phase === 'return_nozzle') {
    // PHASE 5: Release trigger lever, take nozzle OUT of bike tank & place it BACK onto pump stand!
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: 'return_nozzle',
      progress: p,
      walking: p > 0.28 && p < 0.85
    });

    if (p < 0.26) {
      // Release trigger downward & lift chrome filling spout cleanly UP and OUT of bike tank!
      const t = p / 0.26;
      const e = t * t * (3 - 2 * t);
      _pcNozPos.lerpVectors(nozInsertedPos, nozHoverTankPos, e);
      st.setNozzlePose(_pcNozPos, nozInsertedRot, 1 - e);
      st.attendant.group.position.set(attTankPos.x, 0.04, attTankPos.z);
      st.attendant.group.rotation.y = attTankPos.yaw;
    } else {
      // Swing back to dispenser & click nozzle neatly back onto pump stand holster!
      const t = (p - 0.26) / 0.74;
      const e = t * t * (3 - 2 * t);
      _pcAttPos.set(
        THREE.MathUtils.lerp(attTankPos.x, attHolsterPos.x, e),
        0.04,
        THREE.MathUtils.lerp(attTankPos.z, attHolsterPos.z, e)
      );
      st.attendant.group.position.copy(_pcAttPos);
      st.attendant.group.rotation.y = THREE.MathUtils.lerp(attTankPos.yaw, -Math.PI + 0.22, e);

      _pcNozPos.lerpVectors(nozHoverTankPos, st.nozzleHolsterPos, e);
      _pcNozRot.set(
        THREE.MathUtils.lerp(nozInsertedRot.x, st.nozzleHolsterRot.x, e),
        THREE.MathUtils.lerp(nozInsertedRot.y, st.nozzleHolsterRot.y, e),
        0,
        'YXZ'
      );
      st.setNozzlePose(_pcNozPos, _pcNozRot, 0);
      if (t > 0.90 && !cs.holsterClickSfx) {
        cs.holsterClickSfx = true;
        soundEngine.playChokeClick();
      }
    }

    if (p >= 1) {
      st.resetNozzleToStand();
      cs.phase = 'close_tank_cap';
      cs.timer = 0;
      cs.phaseDur = 1.65;
      pcStage.textContent = 'CLOSING TANK CAP';
    }
  } else if (cs.phase === 'close_tank_cap') {
    // PHASE 6: Our player character lifts right hand ABOVE fuel tank & closes cap FROM UPSIDE!
    refuelCloseCapProgress = p;
    _pcAttPos.lerpVectors(new THREE.Vector3(attHolsterPos.x, 0.04, attHolsterPos.z), st.attendantHomePos, Math.min(1, ease * 1.5));
    st.attendant.group.position.copy(_pcAttPos);
    st.attendant.group.rotation.y = THREE.MathUtils.lerp(attHolsterPos.yaw, 0.25, Math.min(1, ease * 1.4));
    st.attendant.animate(dt, 'petrol_attendant', 0, {
      action: p > 0.45 ? 'wave_done' : 'idle',
      progress: p,
      walking: p < 0.45
    });

    // Synchronize hinged 3D fuel cap shutting smoothly as player's right hand pushes down from upside (0.36..0.72)!
    if (bike.fuelCapPivot) {
      const shutT = THREE.MathUtils.clamp((p - 0.36) / 0.36, 0, 1);
      const shutEase = shutT * shutT * (3 - 2 * shutT);
      bike.fuelCapPivot.rotation.x = -1.72 * (1 - shutEase);
      if (shutT >= 0.85 && !cs.capCloseSfx) {
        cs.capCloseSfx = true;
        soundEngine.playTankCapClick(true);
      }
    }

    if (p >= 1) {
      finishPetrolCutscene();
      return;
    }
  }

  // Animate player seated on bike (watching meter calmly in Phases 1-5, closing cap from upside in Phase 6!)
  player.animate(dt, {
    driving: true,
    vehicleType: 'bike',
    bikeMoving: false,
    steerAngle: 0,
    refuelWaiting: cs.phase !== 'close_tank_cap',
    refuelCloseCapProgress
  });

  // Cinematic 3/4 Cutscene Camera showing live 3D count meter, petrol man, nozzle/hose & bike tank!
  const camLocal = cs.phase === 'close_tank_cap'
    ? new THREE.Vector3(1.55, 1.72, 2.85)
    : new THREE.Vector3(2.05, 2.02, 3.25);
  const lookLocal = cs.phase === 'close_tank_cap'
    ? new THREE.Vector3(0.20, 1.18, 1.92)
    : new THREE.Vector3(0.18, 1.25, 1.15);
  st.localToWorld(camLocal, cs.camPos);
  st.localToWorld(lookLocal, cs.camLook);
}

function requestNpcBikeRide(w, bike) {
  if (!w || !bike) return;
  if (bike.pillionPassenger && bike.pillionPassenger !== w) return;

  // Release any other previous friend currently approaching this bike
  for (let i = 0; i < walkers.length; i++) {
    const o = walkers[i];
    if (o !== w && o.targetBike === bike && o.friendState === 'approach_bike') {
      o.targetBike = null;
      o.friendState = o.isFriend ? 'follow' : 'roam';
    }
  }

  // NPC reacts to the request! (~85% accepts warmly, ~15% politely declines so interaction feels alive!)
  const accepts = w.isFriend ? (Math.random() < 0.90) : (Math.random() < 0.85);
  if (accepts) {
    w.isFriend = true;
    w.targetBike = bike;
    w.friendState = 'react_accept';
    w.afterReactState = 'approach_bike';
    w.reactTimer = 1.15;
    soundEngine.playHorn('bike');
    const acceptLines = [
      '"Haan bhai bilkul! Peeche baith raha hoon, chalo!"',
      '"Arre pakke dost! Bike pe aa raha hoon, sambhal ke chalana!"',
      '"Done boss! Aata hoon back seat pe!"'
    ];
    showVendorSpeech(`${w.name} (Dost)`, acceptLines[Math.floor(Math.random() * acceptLines.length)], 3.8);
  } else {
    w.friendState = 'react_decline';
    w.reactTimer = 1.25;
    w.declineCooldown = 4.5;
    const declineLines = [
      '"Sorry bhai, abhi ghar jaldi jana hai — phir kabhi!"',
      '"Abhi thoda zaroori kaam hai dost, next time pakka!"'
    ];
    showVendorSpeech(w.name, declineLines[Math.floor(Math.random() * declineLines.length)], 3.2);
  }
}

function makeNpcFriend(w) {
  if (!w) return;
  // Keep one active walking friend at a time so he follows cleanly
  for (let i = 0; i < walkers.length; i++) {
    const o = walkers[i];
    if (o !== w && o.isFriend && o.friendState === 'follow') {
      o.isFriend = false;
      o.friendState = 'roam';
    }
  }
  w.isFriend = true;
  w.friendState = 'react_accept';
  w.afterReactState = 'follow';
  w.reactTimer = 1.15;
  const greetLines = [
    `"Arre bhai! Main ${w.name} — ab hum pakke dost! Bike pe chalna hai toh bolna!"`,
    `"Namaste dost! ${w.name} naam hai mera — chalo saath ghoomte hain!"`,
    `"Badiya bhai! Main ${w.name}, pakka dost ban gaya!"`
  ];
  showVendorSpeech(`${w.name} (New Friend)`, greetLines[Math.floor(Math.random() * greetLines.length)], 4.0);
}

function handleFriendOrInteract() {
  if (petrolCutscene.active || petrolModalOpen || playerState.dismounting || playerState.enteringCar) return;
  const v = playerState.currentVehicle;
  if (v && v.category === 'bike') {
    if (v.pillionPassenger && Math.abs(v.speed) < 1.5) {
      const fr = v.pillionPassenger;
      dismountPillionFriend(fr, scene, true);
      showVendorSpeech(`${fr.name} (Dost)`, '"Mast ride thi bhai! Milte hain!"', 3.0);
      return;
    }
    if (!v.pillionPassenger && nearestMaleNpc && Math.abs(v.speed) < 3.0) {
      requestNpcBikeRide(nearestMaleNpc, v);
      return;
    }
    return;
  }
  // On foot: prioritize friend / bike-lift interaction!
  if (nearestMaleNpc) {
    if (!nearestMaleNpc.isFriend) {
      makeNpcFriend(nearestMaleNpc);
    } else if (nearestBikeForFriend) {
      requestNpcBikeRide(nearestMaleNpc, nearestBikeForFriend);
    } else {
      showVendorSpeech(`${nearestMaleNpc.name} (Dost)`, '"Koi bike paas mein le aao bhai, main peeche baith jaunga!"', 3.2);
    }
    return;
  }
  handleInteract();
}

function triggerBikeChoke() {
  const v = playerState.currentVehicle;
  if (!v || v.category !== 'bike' || playerState.dismounting || playerState.enteringCar) return;
  if (playerState.chokeAnimTimer > 0 || playerState.kickActive || Math.abs(v.speed) > 1.5) return;
  if (v.engineOn) return;

  // Turn on Choke/Reserve: play left-bend upward nozzle animation & guarantee next 1 kick starts the bike!
  v.chokeOn = true;
  v.kicksRequired = (v.kicksDone || 0) + 1;
  playerState.chokeAnimTimer = CHOKE_ANIM_DUR;
  playerState.chokeSoundPlayed = false;
  updateVehicleUI(v, false);
}

function updateVehicleUI(v, blinkPhaseOn = true) {
  if (!v) return;
  const gText = v.gear === -1 ? 'R' : (v.gear === 0 ? 'N' : String(v.gear));
  vehGearMini.textContent = gText;
  vehEngDot.classList.toggle('off', !v.engineOn);
  btnLights.classList.toggle('on', v.headlightsOn);
  btnKick.classList.toggle('hidden', v.engineOn);
  btnChoke.classList.toggle('hidden', v.category !== 'bike' || v.engineOn);
  btnChoke.classList.toggle('on', !!v.chokeOn);

  const leftLit = blinkPhaseOn && (v.indicatorMode === 'left' || v.indicatorMode === 'hazard');
  const rightLit = blinkPhaseOn && (v.indicatorMode === 'right' || v.indicatorMode === 'hazard');
  const hazLit = blinkPhaseOn && v.indicatorMode === 'hazard';
  btnIndLeft.classList.toggle('lit', leftLit);
  btnIndRight.classList.toggle('lit', rightLit);
  btnIndHazard.classList.toggle('haz-lit', hazLit);

  if (v.category === 'bike') {
    bikeGearReadout.textContent = gText;
  } else {
    updateCarHShifterUI(v);
  }
}

function triggerStall(v) {
  v.engineOn = false;
  v.parkedSeconds = 0;
  v.kicksRequired = 1;
  v.kicksDone = 0;
  v.startBlinkTimer = 0;
  v.setTailLightMode('off');
  v.rpm = 0;
  v.speed = 0;
  v.stallJerkTimer = 0.44;
  playerState.stuntMode = 'none';
  soundEngine.playStall();
  soundEngine.updateEngine(false, 0);
  updateVehicleUI(v, false);
}

function shiftGear(v, targetGear, shiftHeld = false) {
  if (!v) return;
  if (targetGear > v.maxGear) return;

  // Bike foot & heel-toe lever shift patterns:
  //  - Hero Splendor Plus ('all_up': N-1-2-3-4):
  //      * Upshifts (N->1 via Shift+1, 1->2->3->4): BACKWARD heel press (-1)
  //      * Downshifts & Neutral (4->3->2->1->N via Shift+N): DOWNWARD front toe press (+1)
  //  - All other bikes ('1_down_5_up': 1-N-2-3-4-5):
  //      * 1st from Neutral (N->1) & downshifts from gears 2..5 (5->4->3->2->1, 2..5->N): DOWNWARD front toe press (+1)
  //      * Upshifts (1->2->3->4->5, 0->2..5) & Neutral from 1st (1->N): BACKWARD heel press (-1)
  const prevGear = v.gear;
  if (v.category === 'bike' && targetGear !== prevGear) {
    let clickDown;
    if (v.gearPattern === 'all_up' || v.variant === 'splendor') {
      clickDown = targetGear < prevGear; // All-Up: N->1..4 presses BACKWARDS (-1), down/Neutral presses DOWN (+1)
    } else {
      clickDown = (prevGear === 0 && targetGear === 1) || (prevGear >= 2 && targetGear < prevGear);
    }
    playerState.gearShiftDir = clickDown ? 1 : -1;
    playerState.gearShiftTimer = GEAR_SHIFT_DUR;
  }

  // Applying 1st Gear requires HOLDING Clutch (Shift / Clutch Lever)!
  // If Clutch is NOT held while engine is ON -> STALL with jerk & engine OFF!
  if (targetGear === 1 && !shiftHeld) {
    if (v.engineOn) {
      v.gear = 1;
      triggerStall(v);
    } else {
      v.gear = 1;
      soundEngine.playGearShift(1);
      updateVehicleUI(v, false);
    }
    return;
  }

  if (v.gear === targetGear) return;
  const currentKmh = Math.abs(v.speed) * 3.6;

  v.gear = targetGear;
  soundEngine.playGearShift(Math.max(0, targetGear));
  updateVehicleUI(v, false);

  // Smooth Engine Jerk when a high gear is applied while speed > 20 km/h!
  if (v.engineOn && targetGear > prevGear && targetGear >= 2 && currentKmh > 20) {
    const prevBandKmh = v.gears[targetGear - 1].maxSpeed * 3.6;
    const gearJump = targetGear - Math.max(1, prevGear);
    const underSpeedRatio = Math.max(0, (prevBandKmh - currentKmh) / Math.max(1, prevBandKmh));
    const strength = THREE.MathUtils.clamp(0.48 + underSpeedRatio * 0.65 + (gearJump - 1) * 0.22, 0.48, 1.15);
    v.smoothJerkDur = 0.55 + strength * 0.35;
    v.smoothJerkTimer = v.smoothJerkDur;
    v.smoothJerkStrength = strength;
    soundEngine.playSmoothShiftCatch(strength);
  }
}

function startCarEntry(v) {
  playerState.enteringCar = true;
  playerState.enterCarTimer = 0;
  playerState.enterCarVehicle = v;
  playerState.enterDoorOpenedSfx = false;
  playerState.enterDoorClosedSfx = false;

  v.isTraffic = false;
  v.speed = 0;
  v.setBraking(false);
  if (v.npcDriver) v.npcDriver.group.visible = false;
  if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = 0;

  onfootControls.classList.add('hidden');
  ctxActionBtn.classList.add('hidden');

  const spec = v.carDoorSpec;
  v.bodyGroup.add(player.group);
  player.group.position.set(-spec.wid * 0.5 - 0.56, 0, spec.seatZ - 0.06);
  player.group.rotation.set(0, Math.PI / 2, 0);
}

function enterVehicle(v) {
  if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = 0;
  playerState.currentVehicle = v;
  playerState.stuntMode = 'none';
  playerState.stuntHoldTimer = 0;
  playerState.kickTimer = 0;
  playerState.kickActive = false;
  playerState.kickStruck = false;
  playerState.kickCooldown = 0;
  playerState.gearShiftTimer = 0;
  playerState.gearShiftDir = 0;
  playerState.clutchPull = 0;
  playerState.frontBrakePull = 0;
  playerState.rearBrakeHoldTime = 0;
  playerState.rearBrakePull = 0;
  playerState.chokeAnimTimer = 0;
  playerState.chokeSoundPlayed = false;
  playerState.reverseHoldTimer = 0;
  playerState.bikeReversePhase = 0;
  playerState.bikeReverseStepSign = 1;

  touchState.steerJoyX = 0;
  touchState.steerPointerId = null;
  playerState.smoothSteerInput = 0;
  renderSteerJoyKnob(0);
  touchState.clutch = false;
  touchState.brake = false;
  touchState.accel = false;
  touchState.kick = false;

  v.drivenByPlayer = true;
  v.isTraffic = false;
  v.speed = 0;
  v.gear = 0; // Every vehicle starts in Neutral (N)!
  v.engineOn = v.category !== 'bike'; // Bikes start OFF so you Kick-Start!
  if (v.category === 'bike') {
    v.kicksDone = 0;
    v.chokeOn = false;
    v.chokeWarmupTimer = 0;
    if (v.chokeNozzle) v.chokeNozzle.rotation.x = 0;
    v.kicksRequired = v.parkedSeconds > 10 ? (3 + Math.floor(Math.random() * 4)) : 1;
  } else {
    v.kicksDone = 0;
    v.kicksRequired = 1;
  }
  v.rpm = v.engineOn ? 0.15 : 0;
  v.stallJerkTimer = 0;
  v.smoothJerkTimer = 0;
  v.smoothJerkStrength = 0;
  v.stuntPitch = 0;

  if (v.sideStand) {
    v.sideStandDeployed = false;
    v.sideStand.rotation.set(1.48, 0, 0);
    v.group.rotation.z = 0;
  }
  if (v.isFallen) {
    // Hoist fallen bike cleanly back upright onto its tires!
    v.isFallen = false;
    v.group.rotation.z = 0;
    v.group.position.y = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
  }
  if (v.npcDriver) v.npcDriver.group.visible = false;

  v.bodyGroup.add(player.group);
  player.group.position.copy(v.seatPos);
  player.group.rotation.set(0, 0, 0);

  // Configure physical SpotLight specifically for this vehicle class (Car / Taxi / Truck / Bike / Auto)
  const prof = v.lights.profile;
  v.bodyGroup.add(playerHeadSpot);
  v.bodyGroup.add(playerHeadSpot.target);
  playerHeadSpot.position.copy(v.headLightPos);
  playerHeadSpot.target.position.set(0, -0.35, v.headLightPos.z + prof.spotTargetZ);
  playerHeadSpot.distance = prof.spotDistance;
  playerHeadSpot.angle = prof.spotAngle;
  playerHeadSpot.penumbra = prof.spotPenumbra;
  playerHeadSpot.color.setHex(v.category === 'auto' ? 0xffe5aa : 0xfff4d6);

  v.bodyGroup.add(playerBrakeLight);
  playerBrakeLight.position.copy(v.tailLightPos);
  playerBrakeLight.intensity = 0;

  v.setHeadlights(true);
  v.syncHeadlightVisuals();
  v.startBlinkTimer = 0;
  v.setTailLightMode('off');
  const lightTier = getLightTier();
  const initSpot = lightTier === 2 ? prof.spotNightInt : lightTier === 1 ? prof.spotSunsetInt : prof.spotDayInt;
  playerHeadSpot.intensity = v.category === 'bike' ? initSpot * v.bikeLightDim : initSpot;

  // Toggle On-Foot vs Vehicle Mobile Controls cleanly!
  onfootControls.classList.add('hidden');
  ctxActionBtn.classList.add('hidden');
  vehicleControls.classList.remove('hidden');

  // Show Bike +/- Gear Lever OR Car H-Format Gearbox right beside Brake!
  const isBike = v.category === 'bike';
  bikeGearLever.classList.toggle('hidden', !isBike);
  carHShifter.classList.toggle('hidden', isBike);

  updateVehicleUI(v, false);
  if (!isBike) soundEngine.playHorn(v.category);
}

function finishBikeDismount(immediate = false) {
  const v = playerState.dismountVehicle;
  if (!v) {
    playerState.dismounting = false;
    return;
  }

  if (v.sideStand) {
    v.sideStandDeployed = true;
    v.sideStand.rotation.set(0.24, 0, 0.68);
  }
  v.group.rotation.z = -0.255;
  // Keep bike parked on its side stand with the EXACT handlebar angle held while exiting!
  if (v.parkedSteerAngle !== undefined) {
    v.applySteeringVisuals(v.parkedSteerAngle);
  }
  if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = 0;
  v.bodyGroup.rotation.x = 0;
  v.bodyGroup.position.set(0, 0, 0);
  // Keep parked bike wheels flush to local 2-axle ground height & slope (NEVER sink into sloped courtyards/hills!)
  {
    const fx = Math.sin(v.group.rotation.y);
    const fz = Math.cos(v.group.rotation.y);
    const span = 0.73;
    const hF = Math.max(0.25, getGroundHeight(v.group.position.x + fx * span, v.group.position.z + fz * span));
    const hB = Math.max(0.25, getGroundHeight(v.group.position.x - fx * span, v.group.position.z - fz * span));
    const hC = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
    v.group.rotation.order = 'YXZ';
    v.group.rotation.x = THREE.MathUtils.clamp(-Math.atan2(hF - hB, span * 2), -0.45, 0.45);
    v.group.position.y = Math.max(0.25, Math.max((hF + hB) * 0.5, hC - 0.015));
  }

  const landedWorld = new THREE.Vector3();
  if (immediate) {
    const leftSide = new THREE.Vector3(0.92, 0, -0.18)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), v.group.rotation.y);
    const lx = v.group.position.x + leftSide.x;
    const lz = v.group.position.z + leftSide.z;
    landedWorld.set(lx, getGroundHeight(lx, lz), lz);
  } else {
    player.group.getWorldPosition(landedWorld);
    landedWorld.y = getGroundHeight(landedWorld.x, landedWorld.z);
  }

  scene.add(player.group);
  player.group.position.copy(landedWorld);
  player.group.rotation.set(0, v.group.rotation.y, 0);
  playerState.yaw = v.group.rotation.y;

  playerState.dismounting = false;
  playerState.dismountTimer = 0;
  playerState.dismountVehicle = null;
  playerState.dismountStandClicked = false;
  onfootControls.classList.remove('hidden');
}

function exitVehicle(immediate = false) {
  const v = playerState.currentVehicle;
  if (!v) return;
  // If a pillion friend is riding or mounting this bike, step him off cleanly onto the ground beside it!
  if (v.category === 'bike') {
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.targetBike === v && (w.friendState === 'riding_pillion' || w.friendState === 'mount_bike' || w.friendState === 'approach_bike')) {
        dismountPillionFriend(w, scene, true);
      }
    }
  }

  v.drivenByPlayer = false;
  v.speed = 0;
  v.engineOn = false;
  v.startBlinkTimer = 0;
  v.rpm = 0;
  v.setHeadlights(false);
  v.setTailLightMode('off');

  v.stuntPitch = 0;
  v.stallJerkTimer = 0;
  v.smoothJerkTimer = 0;
  v.smoothJerkStrength = 0;
  v.suspPitch = 0;
  v.suspPitchVel = 0;
  v.suspComp = 0;
  v.suspCompVel = 0;
  v.brakeHoldTime = 0;
  if (v.category === 'bike') {
    // Preserve exact handlebar & front-wheel angle held by the rider while exiting onto the side stand!
    v.parkedSteerAngle = v.steerAngle;
    v.applySteeringVisuals(v.parkedSteerAngle);
  } else {
    v.applySteeringVisuals(0);
  }
  if (v.frontForkLower) v.frontForkLower.position.set(0, 0, 0);
  if (v.rearWheelPivot) v.rearWheelPivot.position.y = v.rearWheelBaseY;
  if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = 0;
  v.bodyGroup.rotation.x = 0;
  v.bodyGroup.position.set(0, 0, 0);
  // Keep parked vehicle wheels flush to local 2-axle ground height & slope (NEVER sink into sloped courtyards/hills!)
  {
    const fx = Math.sin(v.group.rotation.y);
    const fz = Math.cos(v.group.rotation.y);
    const span = v.category === 'truck' ? 2.6 : v.category === 'bike' ? 0.73 : v.category === 'auto' ? 0.95 : 1.35;
    const hF = Math.max(0.25, getGroundHeight(v.group.position.x + fx * span, v.group.position.z + fz * span));
    const hB = Math.max(0.25, getGroundHeight(v.group.position.x - fx * span, v.group.position.z - fz * span));
    const hC = Math.max(0.25, getGroundHeight(v.group.position.x, v.group.position.z));
    v.group.rotation.order = 'YXZ';
    v.group.rotation.x = THREE.MathUtils.clamp(-Math.atan2(hF - hB, span * 2), -0.45, 0.45);
    v.group.position.y = Math.max(0.25, Math.max((hF + hB) * 0.5, hC - 0.015));
  }
  v.group.rotation.z = 0;
  if (v.kickLever) v.kickLever.rotation.x = 0;
  if (v.kickPadPivot) v.kickPadPivot.rotation.y = 0;
  v.kickUnfold = 0;
  v.kickShaftAngle = 0;
  if (v.gearPedal) v.gearPedal.rotation.x = 0;
  if (v.rearBrakePedal) v.rearBrakePedal.rotation.x = 0;
  if (v.clutchLever) v.clutchLever.rotation.y = 0;
  if (v.frontBrakeLever) v.frontBrakeLever.rotation.y = 0;
  if (v.chokeNozzle) v.chokeNozzle.rotation.x = 0;
  v.chokeOn = false;
  v.chokeWarmupTimer = 0;

  playerHeadSpot.intensity = 0;
  playerBrakeLight.intensity = 0;
  scene.add(playerHeadSpot);
  scene.add(playerHeadSpot.target);
  scene.add(playerBrakeLight);

  playerState.currentVehicle = null;
  playerState.stuntMode = 'none';
  playerState.stuntHoldTimer = 0;
  playerState.kickActive = false;
  playerState.kickTimer = 0;
  playerState.chokeAnimTimer = 0;
  playerState.chokeSoundPlayed = false;
  playerState.reverseHoldTimer = 0;
  playerState.bikeReversePhase = 0;
  vehicleControls.classList.add('hidden');
  soundEngine.updateEngine(false, 0);

  if (v.category === 'bike' && !immediate) {
    playerState.dismounting = true;
    playerState.dismountTimer = 0;
    playerState.dismountVehicle = v;
    playerState.dismountStandClicked = false;
    v.group.add(player.group);
    player.group.position.copy(v.seatPos);
    player.group.rotation.set(0, 0, 0);
    return;
  }

  const exitOffset = new THREE.Vector3(-(v.halfWidth + 1.15), 0, 0)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), v.group.rotation.y);
  const ex = v.group.position.x + exitOffset.x;
  const ez = v.group.position.z + exitOffset.z;
  scene.add(player.group);
  player.group.position.set(ex, getGroundHeight(ex, ez), ez);
  player.group.rotation.set(0, v.group.rotation.y, 0);
  playerState.yaw = v.group.rotation.y;
  onfootControls.classList.remove('hidden');
}

function handleInteract() {
  if (bikeCrash.active || petrolCutscene.active || petrolModalOpen || doorAnim.active || playerState.dismounting || playerState.enteringCar) return;
  if (playerState.currentVehicle) {
    // Tapping context button while on bike runs friend invite/drop; pressing E exits vehicle!
    exitVehicle(false);
    return;
  }
  if (ctxMode === 'door_open' && nearestClosedDoor) {
    startDoorOpenAnim(nearestClosedDoor);
    return;
  }
  if (ctxMode === 'make_friend' && nearestMaleNpc) {
    makeNpcFriend(nearestMaleNpc);
    return;
  }
  if (ctxMode === 'ask_bike' && nearestMaleNpc && nearestBikeForFriend) {
    requestNpcBikeRide(nearestMaleNpc, nearestBikeForFriend);
    return;
  }
  if (nearestVehicle) {
    if (nearestVehicle.category === 'car' && nearestVehicle.driverDoorPivot && nearestVehicle.carDoorSpec) {
      startCarEntry(nearestVehicle);
    } else {
      enterVehicle(nearestVehicle);
    }
    return;
  }
  if (nearestVendor) {
    const q = nearestVendor.quotes[Math.floor(Math.random() * nearestVendor.quotes.length)];
    showVendorSpeech(nearestVendor.vendorName, q, 3.8);
  }
}

// --- MAIN GAME LOOP ---
let lastTime = performance.now();
let fpsFrames = 0;
let fpsAcc = 0;
let uiTick = 0;
let prevBlinkPhase = false;

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  perfProfiler.beginFrame();
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Turn-signal / hazard blink phase (360ms ON / 360ms OFF)
  const blinkPhaseOn = Math.floor(now / 360) % 2 === 0;
  const blinkEdge = blinkPhaseOn !== prevBlinkPhase;
  prevBlinkPhase = blinkPhaseOn;

  // Step active rigid-body world props (only awake moving/swaying/toppling props — 0 CPU when asleep!)
  stepPhysicsWorld(dt);

  // Update active bullet tracers & test physical bullet hits against dustbins, crates, signs, lamps, trees!
  for (let i = activeTracers.length - 1; i >= 0; i--) {
    const t = activeTracers[i];
    t.life -= dt;
    t.mesh.position.x += t.vx * dt;
    t.mesh.position.z += t.vz * dt;
    const sp = Math.hypot(t.vx, t.vz) || 1;
    const propHit = testBulletPropHit(t.mesh.position.x, t.mesh.position.y, t.mesh.position.z, t.vx / sp, t.vz / sp);
    if (propHit) {
      soundEngine.playImpact(propHit.soundIntensity, propHit.material);
      t.life = 0;
    }
    if (t.life <= 0) {
      scene.remove(t.mesh);
      activeTracers.splice(i, 1);
    }
  }

  // Real FPS & Adaptive Quality telemetry is driven cleanly by perfProfiler (zero fake FPS!)
  fpsFrames++;
  fpsAcc += dt;
  if (fpsAcc >= 0.5) {
    fpsFrames = 0;
    fpsAcc = 0;
  }

  if (playerState.speechTimer > 0) {
    playerState.speechTimer -= dt;
    if (playerState.speechTimer <= 0) vendorSpeech.classList.add('hidden');
  }
  if (playerState.shootTimer > 0) playerState.shootTimer = Math.max(0, playerState.shootTimer - dt);
  if (playerState.shootCooldown > 0) playerState.shootCooldown = Math.max(0, playerState.shootCooldown - dt);

  if (world.flagGroup) {
    world.flagGroup.rotation.y = Math.sin(now * 0.0025) * 0.22;
  }

  // Combine Keyboard + Mobile Touch Inputs seamlessly!
  const kbFwd = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const kbSide = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const clutchHeld = isClutchHeld(false);
  const sprint = clutchHeld || touchState.runToggle;
  const space = !!keys['Space'] || touchState.jumpQueued;
  touchState.jumpQueued = false;

  const vehFwd = (keys['KeyW'] || keys['ArrowUp'] || touchState.accel ? 1 : 0) -
                 (keys['KeyS'] || keys['ArrowDown'] || touchState.brake ? 1 : 0);
  // Analog horizontal steering input (-1 = full left, +1 = full right): Joystick takes priority when dragged, else Keyboard A/D!
  const kbSteerTarget = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const rawSteerTarget = touchState.steerPointerId !== null ? touchState.steerJoyX : kbSteerTarget;
  // Smooth steering follow + smooth center return when released (zero jerky snaps for both joystick AND keyboard!)
  const steerFollowRate = rawSteerTarget !== 0 ? (touchState.steerPointerId !== null ? 14.0 : 8.5) : 7.0;
  playerState.smoothSteerInput = THREE.MathUtils.lerp(
    playerState.smoothSteerInput,
    rawSteerTarget,
    Math.min(1, dt * steerFollowRate)
  );
  if (rawSteerTarget === 0 && Math.abs(playerState.smoothSteerInput) < 0.004) {
    playerState.smoothSteerInput = 0;
  }
  const vehSide = playerState.smoothSteerInput;
  if (playerState.currentVehicle && touchState.steerPointerId === null) {
    // Visually mirror smooth return-to-center & keyboard steering right on the on-screen joystick knob!
    renderSteerJoyKnob(vehSide, touchState.steerPointerId !== null ? touchState.steerJoyY : 0);
  }

  // Pre-check Bike Disbalance Trigger: Holding Clutch + Front Brake (S) + Back Brake (Space) with NO stand!
  if (!bikeCrash.active && playerState.currentVehicle && playerState.currentVehicle.category === 'bike' &&
      !petrolCutscene.active && !petrolModalOpen && !playerState.dismounting &&
      clutchHeld && vehFwd < 0 && keys['Space'] && !playerState.kickActive && playerState.chokeAnimTimer <= 0) {
    playerState.bikeLockupTimer += dt;
    if (playerState.bikeLockupTimer >= 0.14) {
      startBikeDisbalanceCrash(playerState.currentVehicle);
    }
  } else {
    playerState.bikeLockupTimer = 0;
  }

  // 1. UPDATE PLAYER (BIKE CRASH, PETROL CUTSCENE, DOOR OPEN, CAR DOOR ENTRY, BIKE DISMOUNT, DRIVING, OR ON FOOT)
  if (bikeCrash.active) {
    updateBikeCrash(dt);
  } else if (petrolCutscene.active) {
    updatePetrolCutscene(dt);
  } else if (doorAnim.active) {
    updateDoorOpenAnim(dt);
  } else if (petrolModalOpen) {
    // Keep vehicle stopped peacefully while player picks 1..12 Litres!
    if (playerState.currentVehicle) {
      const v = playerState.currentVehicle;
      v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * 8));
      player.animate(dt, { driving: true, vehicleType: v.category, bikeMoving: false, steerAngle: v.steerAngle });
    } else {
      player.animate(dt, { speed: 0, driving: false });
    }
  } else if (playerState.enteringCar && playerState.enterCarVehicle) {
    const v = playerState.enterCarVehicle;
    const spec = v.carDoorSpec;
    playerState.enterCarTimer += dt;
    const p = Math.min(1, playerState.enterCarTimer / CAR_ENTER_DURATION);

    // Synchronized hinged driver door ("gate") swing: opens with right hand (0.04..0.22), closes with right hand (0.80..0.94)!
    if (v.driverDoorPivot) {
      let doorAngle = 0;
      if (p < 0.04) {
        doorAngle = 0;
      } else if (p < 0.22) {
        const t = (p - 0.04) / 0.18;
        const ease = t * t * (3 - 2 * t);
        doorAngle = 1.15 * ease;
        if (!playerState.enterDoorOpenedSfx && t > 0.15) {
          playerState.enterDoorOpenedSfx = true;
          soundEngine.playGearShift(1);
        }
      } else if (p < 0.80) {
        doorAngle = 1.15;
      } else if (p < 0.94) {
        const t = (p - 0.80) / 0.14;
        const ease = t * t * (3 - 2 * t);
        doorAngle = 1.15 * (1 - ease);
        if (!playerState.enterDoorClosedSfx && t > 0.88) {
          playerState.enterDoorClosedSfx = true;
          soundEngine.playGearShift(0);
        }
      } else {
        doorAngle = 0;
      }
      v.driverDoorPivot.rotation.y = doorAngle;
    }

    // Smooth player body path from beside the open gate -> stepping left leg in -> sitting on seat -> leaning to close gate!
    const standX = -spec.wid * 0.5 - 0.56;
    const sillX = -spec.wid * 0.5 - 0.16;
    let lx = standX;
    let ly = 0;
    let lz = spec.seatZ - 0.06;
    let lRotY = Math.PI / 2;

    if (p < 0.22) {
      // Step slightly back as right hand swings the driver gate open
      const t = p / 0.22;
      const ease = t * t * (3 - 2 * t);
      lx = THREE.MathUtils.lerp(standX, standX - 0.10, ease);
      ly = 0;
      lz = spec.seatZ - 0.06;
      lRotY = Math.PI / 2;
    } else if (p < 0.44) {
      // Place LEFT leg first into footwell & bend slightly forward into open doorway
      const t = (p - 0.22) / 0.22;
      const ease = t * t * (3 - 2 * t);
      lx = THREE.MathUtils.lerp(standX - 0.10, sillX, ease);
      ly = THREE.MathUtils.lerp(0, v.seatPos.y * 0.38, ease);
      lz = THREE.MathUtils.lerp(spec.seatZ - 0.06, spec.seatZ + 0.04, ease);
      lRotY = THREE.MathUtils.lerp(Math.PI / 2, 0.82, ease);
    } else if (p < 0.64) {
      // Slide cleanly onto driver seat while staying bent forward below roof
      const t = (p - 0.44) / 0.20;
      const ease = t * t * (3 - 2 * t);
      lx = THREE.MathUtils.lerp(sillX, v.seatPos.x, ease);
      ly = THREE.MathUtils.lerp(v.seatPos.y * 0.38, v.seatPos.y, ease);
      lz = THREE.MathUtils.lerp(spec.seatZ + 0.04, v.seatPos.z, ease);
      lRotY = THREE.MathUtils.lerp(0.82, 0, ease);
    } else if (p < 0.78) {
      // Seated inside car while RIGHT leg crosses inside last!
      lx = v.seatPos.x;
      ly = v.seatPos.y;
      lz = v.seatPos.z;
      lRotY = 0;
    } else if (p < 0.94) {
      // Move slightly forward toward gate to catch handle & pull door closed with right hand!
      const t = (p - 0.78) / 0.16;
      const reachArc = Math.sin(t * Math.PI);
      lx = v.seatPos.x - 0.07 * reachArc;
      ly = v.seatPos.y;
      lz = v.seatPos.z + 0.06 * reachArc;
      lRotY = -0.14 * reachArc;
    } else {
      // Settle cleanly upright into driving seat
      lx = v.seatPos.x;
      ly = v.seatPos.y;
      lz = v.seatPos.z;
      lRotY = 0;
    }

    player.group.position.set(lx, ly, lz);
    player.group.rotation.set(0, lRotY, 0);
    player.animate(dt, { carEnterProgress: p });

    if (p >= 1) {
      playerState.enteringCar = false;
      playerState.enterCarTimer = 0;
      playerState.enterCarVehicle = null;
      enterVehicle(v);
    }
  } else if (playerState.dismounting && playerState.dismountVehicle) {
    const v = playerState.dismountVehicle;
    playerState.dismountTimer += dt;
    const p = Math.min(1, playerState.dismountTimer / DISMOUNT_DURATION);

    if (v.sideStand) {
      const standT = THREE.MathUtils.clamp((p - 0.05) / 0.23, 0, 1);
      const standEase = standT * standT * (3 - 2 * standT);
      v.sideStand.rotation.x = THREE.MathUtils.lerp(1.48, 0.24, standEase);
      v.sideStand.rotation.z = THREE.MathUtils.lerp(0, 0.68, standEase);
      if (standT >= 0.9 && !playerState.dismountStandClicked) {
        playerState.dismountStandClicked = true;
        soundEngine.playGearShift(0);
      }
    }

    const leanT = THREE.MathUtils.clamp((p - 0.26) / 0.24, 0, 1);
    const leanEase = leanT * leanT * (3 - 2 * leanT);
    const bikeLean = THREE.MathUtils.lerp(0, -0.255, leanEase);
    v.group.rotation.z = bikeLean;
    player.group.rotation.z = -bikeLean;

    let localX = v.seatPos.x;
    let localY = v.seatPos.y;
    let localZ = v.seatPos.z;
    if (p < 0.48) {
      const t = THREE.MathUtils.clamp((p - 0.24) / 0.24, 0, 1);
      localX = THREE.MathUtils.lerp(0, 0.28, t * t * (3 - 2 * t));
    } else if (p < 0.84) {
      const t = (p - 0.48) / 0.36;
      const ease = t * t * (3 - 2 * t);
      localX = THREE.MathUtils.lerp(0.28, 0.86, ease);
      localY = THREE.MathUtils.lerp(0.16, 0.14, ease);
      localZ = THREE.MathUtils.lerp(v.seatPos.z, v.seatPos.z - 0.06, ease);
    } else {
      const t = (p - 0.84) / 0.16;
      localX = THREE.MathUtils.lerp(0.86, 0.92, t);
      localY = 0.14;
      localZ = v.seatPos.z - 0.06;
    }
    player.group.position.set(localX, localY, localZ);
    player.animate(dt, {
      dismountProgress: p,
      steerAngle: v.parkedSteerAngle !== undefined ? v.parkedSteerAngle : v.steerAngle,
      dismountOffsetX: localX,
      dismountOffsetZ: localZ - v.seatPos.z
    });

    if (p >= 1) finishBikeDismount(false);
  } else if (playerState.currentVehicle) {
    const v = playerState.currentVehicle;
    const bikeClutchHeld = v.category === 'bike' && clutchHeld;
    const bikeClutchRevving = bikeClutchHeld && v.engineOn && vehFwd > 0;
    const boost = v.category === 'bike' ? 1.0 : (clutchHeld ? 1.0 : 1.0);

    if (playerState.stuntHoldTimer > 0) playerState.stuntHoldTimer -= dt;

    // --- BIKE CHOKE ("CHALK") START ANIMATION (Shift + C / CHOKE button) ---
    let chokeProgress = 0;
    if (playerState.chokeAnimTimer > 0) {
      playerState.chokeAnimTimer = Math.max(0, playerState.chokeAnimTimer - dt);
      chokeProgress = 1 - playerState.chokeAnimTimer / CHOKE_ANIM_DUR;
      if (chokeProgress >= 0.48 && !playerState.chokeSoundPlayed) {
        playerState.chokeSoundPlayed = true;
        soundEngine.playChokeClick();
      }
      if (playerState.chokeAnimTimer <= 0) {
        chokeProgress = 0;
      }
    }
    if (v.category === 'bike' && v.chokeNozzle) {
      if (v.engineOn && v.chokeOn) {
        v.chokeWarmupTimer = (v.chokeWarmupTimer || 0) + dt;
        if (v.chokeWarmupTimer > 4.2) {
          v.chokeOn = false;
          v.chokeWarmupTimer = 0;
        }
      }
      let targetNozzleX = v.chokeOn ? -2.85 : 0;
      if (chokeProgress > 0 && chokeProgress < 0.72) {
        // Rotate 3D choke nozzle smoothly UPWARD in exact sync with left hand turning it!
        const t = THREE.MathUtils.clamp((chokeProgress - 0.32) / 0.40, 0, 1);
        const ease = t * t * (3 - 2 * t);
        targetNozzleX = -2.85 * ease;
      }
      v.chokeNozzle.rotation.x = THREE.MathUtils.lerp(v.chokeNozzle.rotation.x, targetNozzleX, Math.min(1, dt * 18));
    }

    // --- KICK-START SEQUENCE (Clutch + Hold K / Hold KICK button) ---
    if (playerState.kickCooldown > 0) {
      playerState.kickCooldown = Math.max(0, playerState.kickCooldown - dt);
    }
    const holdingKick = clutchHeld && (!!keys['KeyK'] || touchState.kick);
    if (!v.engineOn && holdingKick && !playerState.kickActive && playerState.chokeAnimTimer <= 0 && playerState.kickCooldown <= 0 && Math.abs(v.speed) < 1.2) {
      playerState.kickActive = true;
      playerState.kickTimer = 0;
      playerState.kickStruck = false;
    }

    let kickProgress = 0;
    if (playerState.kickActive) {
      if (holdingKick || playerState.kickStruck) {
        playerState.kickTimer += dt;
        kickProgress = Math.min(1, playerState.kickTimer / KICK_DURATION);

        if (kickProgress >= 0.53 && !playerState.kickStruck) {
          playerState.kickStruck = true;
          v.kicksDone = (v.kicksDone || 0) + 1;

          // Physical suspension thump as the rider's weight slams the kick lever down!
          v.suspCompVel = (v.suspCompVel || 0) + 0.48;

          if (v.category === 'bike' && v.kicksDone < (v.kicksRequired || 1)) {
            v.rpm = 0.28;
            soundEngine.playKickStart(false);
          } else {
            v.engineOn = true;
            v.parkedSeconds = 0;
            v.kicksDone = 0;
            v.kicksRequired = 1;
            v.chokeWarmupTimer = 0;
            v.startBlinkTimer = v.category === 'bike' ? 0.36 : 0;
            v.rpm = v.chokeOn ? 0.94 : 0.82;
            soundEngine.playKickStart(true);
            updateVehicleUI(v, blinkPhaseOn);
          }
        }
        if (kickProgress >= 1) {
          playerState.kickActive = false;
          playerState.kickTimer = 0;
          playerState.kickCooldown = 0.18;
          kickProgress = 0;
        }
      } else {
        if (playerState.kickTimer > 0.18) soundEngine.playKickStart(false);
        playerState.kickActive = false;
        playerState.kickTimer = 0;
        kickProgress = 0;
      }
    }

    // Exact 1:1 2-Joint Folding Kick-Start Lever Sync (matches rider's right boot IK with zero lag!):
    // - Default CLOSED (kickUnfold = 0, kickShaftAngle = 0)
    // - Holding K: Phase 1 (0..0.24) rotates black rubber pad outward to right side (kickUnfold: 0 -> 1)
    // - Phase 2 (0.24..0.42): held unfolded while rider stands slightly off bike shifting weight onto kick foot
    // - Phase 3 (0.42..0.74): pushes kick ALL THE WAY BACK & DOWN (kickShaftAngle: 0 -> -2.05 rad)
    // - Phase 4 (0.74..0.90): return spring brings shaft back up (-2.05 -> 0)
    // - Phase 5 (0.90..1.00 & after bike starts!): folds black rubber pad smoothly back to DEFAULT CLOSED (1 -> 0)!
    if (v.kickLever) {
      let targetUnfold = 0;
      let targetShaft = 0;
      if (kickProgress > 0) {
        if (kickProgress < 0.24) {
          const t = kickProgress / 0.24;
          targetUnfold = t * t * (3 - 2 * t);
          targetShaft = 0;
        } else if (kickProgress < 0.42) {
          targetUnfold = 1;
          targetShaft = -0.06 * ((kickProgress - 0.24) / 0.18); // Slight pre-compression under rider's standing weight!
        } else if (kickProgress < 0.56) {
          // FAST, snappy backward kick power stroke (~0.14s full -2.05 rad stomp!)
          const t = (kickProgress - 0.42) / 0.14;
          const powerCurve = 1 - Math.pow(1 - t, 2.4);
          targetUnfold = 1;
          targetShaft = -0.06 - powerCurve * 1.99;
        } else if (kickProgress < 0.63) {
          // Brief weighty bottom-stop follow-through at full backward kick angle
          targetUnfold = 1;
          targetShaft = -2.05;
        } else if (kickProgress < 0.80) {
          const t = (kickProgress - 0.63) / 0.17;
          const ease = t * t * (3 - 2 * t);
          targetUnfold = 1;
          targetShaft = -2.05 * (1 - ease);
        } else {
          // Once bike starts (or at end of stroke), fold kick pad cleanly back to default closed position!
          const t = (kickProgress - 0.80) / 0.20;
          const ease = t * t * (3 - 2 * t);
          targetUnfold = (v.engineOn || !holdingKick) ? (1 - ease) : 1;
          targetShaft = 0;
        }
        v.kickUnfold = targetUnfold;
        v.kickShaftAngle = targetShaft;
      } else {
        // After bike starts (or when not kicking), always fold smoothly back to default CLOSED position!
        const foldRate = v.engineOn ? 14 : 11;
        v.kickUnfold = THREE.MathUtils.lerp(v.kickUnfold || 0, 0, Math.min(1, dt * foldRate));
        v.kickShaftAngle = THREE.MathUtils.lerp(v.kickShaftAngle || 0, 0, Math.min(1, dt * 16));
      }
      v.kickLever.rotation.x = v.kickShaftAngle;
      if (v.kickPadPivot) {
        v.kickPadPivot.rotation.y = -v.kickUnfold * (Math.PI * 0.5);
      }
    }

    // Left-Foot Gear Shift Animation & 3D Gear Pedal
    let gearShiftProgress = 0;
    if (playerState.gearShiftTimer > 0) {
      playerState.gearShiftTimer = Math.max(0, playerState.gearShiftTimer - dt);
      gearShiftProgress = 1 - playerState.gearShiftTimer / GEAR_SHIFT_DUR;
      if (playerState.gearShiftTimer <= 0) {
        playerState.gearShiftDir = 0;
        gearShiftProgress = 0;
      }
    }
    if (v.gearPedal) {
      // Exact 1:1 synchronized heel-toe gear lever angle matching rider's left-foot IK (zero lag, zero pass-through!)
      let targetPedalX = 0;
      if (gearShiftProgress >= 0.24 && gearShiftProgress <= 0.66 && playerState.gearShiftDir !== 0) {
        const clickT = (gearShiftProgress - 0.24) / 0.42;
        const clickWave = Math.sin(clickT * Math.PI);
        targetPedalX = playerState.gearShiftDir > 0 ? (0.34 * clickWave) : (-0.34 * clickWave);
      }
      v.gearPedal.rotation.x = targetPedalX;
    }

    // --- SMART BRAKE -> FULL STOP -> 1.0s PAUSE -> MANUAL FOOT REVERSE (BIKE <= 3 KM/H) / REVERSE (CAR) ---
    const isBikeVeh = v.category === 'bike';
    const holdingS = vehFwd < 0 && !keys['Space'] && playerState.stuntMode !== 'stoppie';
    if (holdingS) {
      if (v.speed > 0.12) {
        // Still moving forward: S ONLY brakes — never starts reverse countdown until completely stopped!
        playerState.reverseHoldTimer = 0;
      } else {
        // Completely stopped (or already reversing): count up 1.0 full second before reversing!
        playerState.reverseHoldTimer = Math.min(2.0, playerState.reverseHoldTimer + dt);
      }
    } else {
      playerState.reverseHoldTimer = 0;
    }

    const canReverseNow = holdingS && playerState.reverseHoldTimer >= 1.0;
    const bikeManualReversing = isBikeVeh && canReverseNow && !playerState.kickActive && playerState.chokeAnimTimer <= 0;

    // Bike Left-Hand Clutch Lever, Right-Hand Front Brake Lever & Spacebar Hold-Duration Right-Foot Rear Brake!
    // Release front brake visually once rider starts manually paddling the bike backward with feet!
    const frontBrakeHeld = (vehFwd < 0 && !bikeManualReversing) || playerState.stuntMode === 'stoppie';
    const rearBrakeHeld = !!keys['Space'];
    playerState.clutchPull = THREE.MathUtils.lerp(
      playerState.clutchPull,
      clutchHeld ? 1 : 0,
      Math.min(1, dt * (clutchHeld ? 14 : 16))
    );
    playerState.frontBrakePull = THREE.MathUtils.lerp(
      playerState.frontBrakePull,
      frontBrakeHeld ? 1 : 0,
      Math.min(1, dt * (frontBrakeHeld ? 14 : 16))
    );
    if (rearBrakeHeld) {
      playerState.rearBrakeHoldTime = Math.min(1.5, playerState.rearBrakeHoldTime + dt);
      const targetRearPull = THREE.MathUtils.clamp(0.28 + (playerState.rearBrakeHoldTime / 0.65) * 0.72, 0.28, 1.0);
      playerState.rearBrakePull = THREE.MathUtils.lerp(playerState.rearBrakePull, targetRearPull, Math.min(1, dt * 16));
    } else {
      playerState.rearBrakeHoldTime = 0;
      playerState.rearBrakePull = THREE.MathUtils.lerp(playerState.rearBrakePull, 0, Math.min(1, dt * 14));
    }
    if (v.clutchLever) v.clutchLever.rotation.y = playerState.clutchPull * 0.42;
    if (v.frontBrakeLever) v.frontBrakeLever.rotation.y = -playerState.frontBrakePull * 0.42;
    if (v.rearBrakePedal) v.rearBrakePedal.rotation.x = playerState.rearBrakePull * 0.44;

    const pressingBrake = rearBrakeHeld || frontBrakeHeld;
    const gearSpec = v.gear > 0 ? v.gears[v.gear] : v.gears[0];

    const prevStuntMode = playerState.stuntMode;
    if (bikeManualReversing) {
      // Manual Foot-Walk Reverse on Bike: rider paddles backward up to 3 km/h (0.833 m/s) synced to alternating footsteps!
      playerState.stuntMode = 'none';
      playerState.bikeReversePhase = (playerState.bikeReversePhase + dt * 3.15) % (Math.PI * 2);
      const stepSin = Math.sin(playerState.bikeReversePhase);
      const curSign = stepSin >= 0 ? 1 : -1;
      if (curSign !== playerState.bikeReverseStepSign) {
        playerState.bikeReverseStepSign = curSign;
        soundEngine.playFootstep();
      }
      // Realistic rhythmic push pulse peaking cleanly at 3.0 km/h (0.833 m/s)!
      const pushPulse = 0.64 + 0.36 * Math.abs(stepSin);
      const targetRevSpeed = -(3.0 / 3.6) * pushPulse;
      v.speed = THREE.MathUtils.lerp(v.speed, targetRevSpeed, Math.min(1, dt * 6.5));
    } else if (!v.engineOn) {
      v.speed = THREE.MathUtils.lerp(v.speed, 0, dt * (pressingBrake ? 6.5 : 2.4));
      if (Math.abs(v.speed) < 0.03) v.speed = 0;
      playerState.stuntMode = 'none';
    } else if (playerState.stuntMode === 'stoppie') {
      v.speed = Math.max(0, v.speed - v.brake * 0.58 * dt);
      // Release stoppie IMMEDIATELY when S / BRAKE is released from keyboard/touch (or when bike stops / accelerates)!
      const holdingStoppieKey = vehFwd < 0;
      if (!holdingStoppieKey || (v.speed <= 0.35 && playerState.stuntHoldTimer <= 0) || vehFwd > 0) {
        playerState.stuntMode = 'none';
      }
    } else if (v.gear === 0 || bikeClutchHeld || (v.category !== 'bike' && clutchHeld)) {
      // NEUTRAL (N) OR CLUTCH HELD: Disengages engine from wheels completely!
      if (vehFwd < 0) {
        if (v.speed > 0.12) {
          v.speed = Math.max(0, v.speed - v.brake * dt);
        } else if (!isBikeVeh && !clutchHeld && canReverseNow) {
          v.speed = Math.max(-7.5, v.speed - v.accel * 0.55 * dt);
        } else {
          // Hold stopped cleanly during the 1-second pause!
          v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * 12));
          if (Math.abs(v.speed) < 0.03) v.speed = 0;
        }
      } else {
        v.speed = THREE.MathUtils.lerp(v.speed, 0, dt * (v.speed < 0 ? 6.0 : 0.75));
        if (Math.abs(v.speed) < 0.02) v.speed = 0;
      }
    } else if (v.gear === -1) {
      // H-SHIFTER REVERSE GEAR (R) in Cars/Trucks/Autos!
      if (vehFwd > 0) {
        v.speed = Math.max(-9.5, v.speed - v.accel * 0.72 * dt);
      } else if (vehFwd < 0) {
        v.speed = THREE.MathUtils.lerp(v.speed, 0, dt * 6.5);
      } else {
        v.speed = THREE.MathUtils.lerp(v.speed, 0, dt * 2.0);
      }
    } else {
      // ACTIVE DRIVE GEAR (1..maxGear)
      const gearCap = gearSpec.maxSpeed * boost;
      const prevCap = v.gear > 1 ? v.gears[v.gear - 1].maxSpeed : 0;

      if (vehFwd > 0) {
        if (v.speed < gearCap) {
          const idealFloor = prevCap * 0.6;
          const lugFactor = v.speed < idealFloor ? Math.max(0.38, v.speed / Math.max(0.1, idealFloor)) : 1.0;
          const effAccel = v.accel * gearSpec.torque * lugFactor * boost;
          v.speed = Math.min(gearCap, v.speed + effAccel * dt);
        } else {
          v.speed = THREE.MathUtils.lerp(v.speed, gearCap, dt * 3.8);
        }
      } else if (vehFwd < 0) {
        if (v.speed > 0.12) {
          // S ONLY presses brakes while moving forward!
          v.speed = Math.max(0, v.speed - v.brake * dt);
        } else if (!isBikeVeh && canReverseNow) {
          // Cars/Trucks/Autos reverse only AFTER stopping completely and holding S for 1 full second!
          v.speed = Math.max(-8.5, v.speed - v.accel * 0.65 * dt);
        } else {
          // Complete stop pause (1 full second before reversing!)
          v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * 12));
          if (Math.abs(v.speed) < 0.03) v.speed = 0;
        }
      } else {
        const drag = v.speed < 0 ? 6.0 : (v.speed > gearCap ? 3.8 : 1.65);
        v.speed = THREE.MathUtils.lerp(v.speed, 0, dt * drag);
        if (Math.abs(v.speed) < 0.02) v.speed = 0;
      }
    }

    if (keys['Space']) {
      const rearBrakeRate = v.category === 'bike' ? (3.8 + 6.5 * playerState.rearBrakePull) : 8.0;
      v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * rearBrakeRate));
    }

    if (playerState.stuntMode === 'wheelie') {
      // Release wheelie IMMEDIATELY when W / GAS is released from keyboard/touch (or braking/clutching)!
      if (!v.engineOn || v.gear <= 0 || bikeClutchHeld || vehFwd <= 0 || keys['Space'] || v.speed < 2.2) {
        playerState.stuntMode = 'none';
      }
    }

    // Trigger gravity-accelerated HARD GROUND SLAM the instant a wheelie or stoppie is released!
    if (prevStuntMode !== 'none' && playerState.stuntMode === 'none' && Math.abs(v.stuntPitch) > 0.07) {
      v.stuntDropping = prevStuntMode; // 'wheelie' or 'stoppie'
      v.stuntDropPeak = Math.abs(v.stuntPitch);
      v.stuntDropVel = prevStuntMode === 'wheelie' ? 2.2 : -2.2;
    }

    // Live RPM calculation
    let targetRpm = 0;
    if (v.engineOn) {
      if (v.gear === 0 || clutchHeld) {
        targetRpm = vehFwd > 0 ? 0.96 : 0.14;
      } else if (v.gear === -1 || v.speed < -0.2) {
        targetRpm = Math.min(0.85, 0.2 + Math.abs(v.speed) / 9);
      } else {
        const cap = Math.max(1, gearSpec.maxSpeed * boost);
        const prevFloor = v.gear > 1 ? v.gears[v.gear - 1].maxSpeed * 0.45 : 0;
        const ratio = (v.speed - prevFloor) / Math.max(1, cap - prevFloor);
        targetRpm = THREE.MathUtils.clamp(0.16 + ratio * 0.84, 0.14, 1.06);
      }
    }
    v.rpm = THREE.MathUtils.lerp(v.rpm, targetRpm, Math.min(1, dt * 10));

    // --- HEADLIGHTS, SPEED-DIMMED BIKE LIGHTS, KICK DOUBLE-BLINK, BRAKE LIGHTS & INDICATORS ---
    const brakeLightOn = pressingBrake;
    const lightTier = getLightTier();
    const isLowLight = lightTier >= 1;
    const prof = v.lights.profile;
    const overlapFactor = 0.72 + 0.28 * (v.overlapDamp ?? 1.0);
    const baseHeadSpot = (lightTier === 2 ? prof.spotNightInt : lightTier === 1 ? prof.spotSunsetInt : prof.spotDayInt) * overlapFactor;
    let tailPointIntensity = 0;
    let headSpotIntensity = v.headlightsOn ? baseHeadSpot : 0;

    if (v.category === 'bike') {
      const speedRatio = THREE.MathUtils.clamp(Math.abs(v.speed) / 8.0, 0, 1);
      const targetDim = bikeClutchRevving ? 1.0 : (0.32 + speedRatio * 0.68);
      const dimRate = bikeClutchRevving ? 8.0 : 4.5;
      v.bikeLightDim = THREE.MathUtils.lerp(v.bikeLightDim ?? 0.32, targetDim, Math.min(1, dt * dimRate));

      if (v.startBlinkTimer > 0) {
        v.startBlinkTimer = Math.max(0, v.startBlinkTimer - dt);
        const elapsed = 0.36 - v.startBlinkTimer;
        const flashOn = (elapsed < 0.085) || (elapsed >= 0.17 && elapsed < 0.255);
        v.setTailLightMode(flashOn ? 'flash' : 'off');
        tailPointIntensity = flashOn ? 5.5 : 0;
      } else if (v.engineOn) {
        if (brakeLightOn) {
          v.setTailLightMode('brake');
          tailPointIntensity = 4.2;
        } else {
          v.setTailLightMode('slow');
          tailPointIntensity = 1.5 * v.bikeLightDim;
        }
      } else if (playerState.kickActive && kickProgress > 0.12) {
        v.setTailLightMode('slow');
        tailPointIntensity = 1.4 * v.bikeLightDim;
      } else {
        v.setTailLightMode(brakeLightOn ? 'brake' : 'off');
        tailPointIntensity = brakeLightOn ? 4.0 : 0;
      }

      v.applyBikeLightDim(v.bikeLightDim);
      headSpotIntensity = v.headlightsOn ? baseHeadSpot * v.bikeLightDim : 0;
    } else {
      const runningTail = isLowLight && v.headlightsOn;
      v.setBraking(brakeLightOn, runningTail);
      tailPointIntensity = brakeLightOn ? 4.2 : (runningTail ? 1.35 : 0);
    }

    v.updateIndicators(blinkPhaseOn);
    if (blinkEdge && v.indicatorMode !== 'none') {
      soundEngine.playIndicatorTick(blinkPhaseOn);
    }
    playerHeadSpot.intensity = headSpotIntensity;
    playerBrakeLight.intensity = tailPointIntensity;
    updateVehicleUI(v, blinkPhaseOn);

    // --- STRICT SINGLE-ORDER VEHICLE UPDATE ---
    // 1) PHYSICS: Speed-sensitive proportional steering, yaw turning, suspension spring-damper & position
    const absSpeed = Math.abs(v.speed);
    const speedKmhForSteer = absSpeed * 3.6;
    // Speed-sensitive max steering angle: 100% lock at low speed, smoothly tapered down to 36% at highway speed for stability!
    const highSpeedSteerScale = 1.0 - 0.64 * THREE.MathUtils.clamp((speedKmhForSteer - 14) / 86, 0, 1);
    const effectiveMaxSteer = v.suspProfile.maxSteer * highSpeedSteerScale;
    const targetSteer = -vehSide * effectiveMaxSteer;
    const steerVisualRate = Math.abs(vehSide) > 0.01 ? 13.5 : (absSpeed > 0.5 ? 10.5 : 8.0);
    const nextSteerAngle = THREE.MathUtils.lerp(v.steerAngle, targetSteer, Math.min(1, dt * steerVisualRate));

    // Proportional yaw turning when rolling (uses smooth analog steering & speed-sensitive stability!)
    if (absSpeed > 0.35 && Math.abs(vehSide) > 0.004) {
      const lowSpeedFactor = Math.min(1, absSpeed / 6);
      const dirSign = v.speed >= 0 ? 1 : -1;
      v.group.rotation.y -= vehSide * v.turnRate * lowSpeedFactor * highSpeedSteerScale * dirSign * dt;
    }

    // Real-time Spring-Damper Brake Suspension Physics (scales with brake intensity, hold duration & speed/deceleration!)
    let brakeForce = 0;
    if (keys['Space']) brakeForce += 1.3;
    if (vehFwd < 0 && !bikeManualReversing && (v.speed >= -0.35 || v.gear !== -1)) brakeForce = Math.max(brakeForce, keys['Space'] ? 1.45 : 1.0);
    if (vehFwd > 0 && v.speed < -0.5) brakeForce = Math.max(brakeForce, 0.9);
    const throttleForce = (vehFwd > 0 && v.engineOn && v.gear > 0 && !clutchHeld && !keys['Space']) ? 1.0 : 0;
    v.updateSuspensionPhysics(dt, {
      brakeForce,
      throttleForce,
      stuntActive: playerState.stuntMode !== 'none'
    });

    const fx = Math.sin(v.group.rotation.y);
    const fz = Math.cos(v.group.rotation.y);

    // Stall Jerk + Smooth High-Gear Engine Jerk (> 20 km/h)
    let jerkSpeed = 0;
    let stallPitch = 0;
    if (v.stallJerkTimer > 0) {
      v.stallJerkTimer = Math.max(0, v.stallJerkTimer - dt);
      const p = 1 - v.stallJerkTimer / 0.44;
      const damp = 1 - p;
      jerkSpeed = Math.max(0, Math.sin(p * Math.PI * 2.2)) * 3.8 * damp;
      stallPitch = Math.sin(p * Math.PI * 3.2) * 0.16 * damp;
    }

    let smoothJerkVel = 0;
    let smoothJerkPitch = 0;
    let smoothRpmPulse = 0;
    const liveKmh = v.speed * 3.6;

    if (v.engineOn && v.smoothJerkTimer > 0) {
      v.smoothJerkTimer = Math.max(0, v.smoothJerkTimer - dt);
      const p = 1 - v.smoothJerkTimer / Math.max(0.1, v.smoothJerkDur);
      const envelope = Math.sin(p * Math.PI) * (1 - p * 0.45);
      const wave = Math.sin(p * Math.PI * 3.0);
      smoothJerkVel += wave * 1.45 * v.smoothJerkStrength * envelope;
      smoothJerkPitch += -wave * 0.085 * v.smoothJerkStrength * envelope;
      smoothRpmPulse += wave * 0.12 * v.smoothJerkStrength * envelope;
    }

    let isHighGearLugging = false;
    if (v.engineOn && v.gear >= 3 && liveKmh > 20 && vehFwd > 0 && !clutchHeld && playerState.stuntMode === 'none') {
      const prevCapSpeed = v.gears[v.gear - 1].maxSpeed;
      const sweetFloor = prevCapSpeed * 0.82;
      if (v.speed < sweetFloor) {
        isHighGearLugging = true;
        const lugDepth = THREE.MathUtils.clamp((sweetFloor - v.speed) / Math.max(1, sweetFloor), 0.15, 1.0);
        const lugWave = Math.sin(now * 0.0155);
        smoothJerkVel += lugWave * 0.95 * lugDepth;
        smoothJerkPitch += -lugWave * 0.055 * lugDepth;
        smoothRpmPulse += lugWave * 0.1 * lugDepth;
      }
    }

    // Integrate any decaying vehicle hitback recoil velocity smoothly
    v.hitVelX = v.hitVelX || 0;
    v.hitVelZ = v.hitVelZ || 0;
    const totalForwardVel = v.speed + jerkSpeed + smoothJerkVel;
    const vehVelX = fx * totalForwardVel + v.hitVelX;
    const vehVelZ = fz * totalForwardVel + v.hitVelZ;
    const prevX = v.group.position.x;
    const prevZ = v.group.position.z;
    const nextX = prevX + vehVelX * dt;
    const nextZ = prevZ + vehVelZ * dt;
    const hitDecay = Math.exp(-7.5 * dt);
    v.hitVelX *= hitDecay;
    v.hitVelZ *= hitDecay;
    if (Math.abs(v.hitVelX) < 0.02) v.hitVelX = 0;
    if (Math.abs(v.hitVelZ) < 0.02) v.hitVelZ = 0;

    // Keep vehicles safely on dry land & 3D bridges (prevent driving straight into deep ocean!)
    const nextGroundY = getGroundHeight(nextX, nextZ);
    if (nextGroundY < 0.25) {
      v.speed *= 0.25;
    } else {
      v.group.position.x = nextX;
      v.group.position.z = nextZ;
      const vehMass = VEHICLE_MASS[v.category] || 1200;
      const hitRes = resolveCollisions(
        v.group.position,
        Math.max(v.halfWidth, v.halfLength * 0.65),
        vehVelX,
        vehVelZ,
        vehMass,
        v
      );
      if (hitRes.hit && hitRes.normalImpactSpeed > 0.65) {
        const effImpact = hitRes.normalImpactSpeed * hitRes.hitbackRatio;
        if (hitRes.soundIntensity > 0.10) {
          soundEngine.playImpact(hitRes.soundIntensity, hitRes.material);
        }
        // Proportional Hitback Physics ("Not extreme, reacted as hard as hitted!")
        if (effImpact > 0.75) {
          const headOnDot = -(fx * hitRes.nx + fz * hitRes.nz); // +1 straight nose hit, -1 rear hit, 0 side scrape
          if (Math.abs(headOnDot) > 0.28) {
            // Smooth proportional bounce-back along vehicle axis (gentle bump = subtle stop; fast crash = solid recoil!)
            const bounceMag = THREE.MathUtils.clamp(effImpact * 0.26, 0.35, 5.4);
            v.speed = -Math.sign(headOnDot) * bounceMag;
          } else {
            // Glancing scrape slows proportionally without harsh dead-stop
            v.speed *= Math.max(0.45, 1 - THREE.MathUtils.clamp(effImpact * 0.055, 0.04, 0.45));
          }
          // Lateral + normal hitback kick (decays smoothly over ~0.25s)
          const recoilMag = THREE.MathUtils.clamp(effImpact * 0.34, 0.35, 5.8);
          v.hitVelX += hitRes.nx * recoilMag;
          v.hitVelZ += hitRes.nz * recoilMag;

          // Real-time suspension impact dive/compression & subtle camera jolt!
          const impactNorm = THREE.MathUtils.clamp((effImpact - 0.75) / 14.0, 0.05, 1.0);
          v.suspPitchVel += (headOnDot >= 0 ? 1 : -1) * (1.2 + impactNorm * 3.6);
          v.suspCompVel += 0.6 + impactNorm * 2.1;
          playerState.camShake = Math.max(playerState.camShake || 0, impactNorm * 0.72);
          triggerHaptic(Math.round(10 + impactNorm * 28));

          // Realistic damage ONLY on genuinely hard crashes (> 38 km/h into solid big objects!)
          if (hitRes.hitHardStatic && effImpact > 10.5) {
            const dmg = Math.round(THREE.MathUtils.clamp((effImpact - 9.5) * 1.65, 4, 24));
            applyPlayerDamage(dmg);
            // Very hard head-on motorcycle crash into a solid wall/tree/car (> 52 km/h) -> realistic bike fall-off!
            if (v.category === 'bike' && effImpact > 14.5 && headOnDot > 0.55 && !bikeCrash.active) {
              startBikeDisbalanceCrash(v);
            }
          }
        }
      }
    }

    // 2) PARENT VEHICLE GROUP TRANSFORM (Exact 2-axle wheel contact height + YXZ slope pitch + bike lean!)
    const sampleVehY = (vx, vz) => {
      const shF = world && world.safehouse ? world.safehouse.getFloorInfo(vx, vz, v.group.position.y) : null;
      const gY = getGroundHeight(vx, vz);
      return Math.max(0.25, shF && shF.floor === 0 ? Math.max(gY, shF.y) : gY);
    };
    const axleSpan = v.category === 'truck' ? 2.6 : v.category === 'bike' ? 0.73 : v.category === 'auto' ? 0.95 : 1.35;
    const hFront = sampleVehY(v.group.position.x + fx * axleSpan, v.group.position.z + fz * axleSpan);
    const hBack = sampleVehY(v.group.position.x - fx * axleSpan, v.group.position.z - fz * axleSpan);
    const hCenter = sampleVehY(v.group.position.x, v.group.position.z);
    const terrainSlopePitch = THREE.MathUtils.clamp(-Math.atan2(hFront - hBack, axleSpan * 2), -0.68, 0.68);

    v.group.rotation.order = 'YXZ';
    const wheelPlaneY = (hFront + hBack) * 0.5;
    v.group.position.y = Math.max(0.25, Math.max(wheelPlaneY, hCenter - 0.035));

    if (v.category === 'bike') {
      v.group.rotation.x = terrainSlopePitch;
      // Smooth proportional bike lean with analog steering & speed (pivots right around ground contact line y=0!)
      const kickLean = kickProgress > 0 ? 0.08 * Math.sin(kickProgress * Math.PI) : 0;
      const speedLeanFactor = THREE.MathUtils.clamp(absSpeed / 12.0, 0, 1);
      const targetLean = -vehSide * speedLeanFactor * 0.34 + kickLean;
      v.group.rotation.z = THREE.MathUtils.lerp(v.group.rotation.z, targetLean, Math.min(1, dt * 9));
    } else {
      v.group.rotation.x = THREE.MathUtils.lerp(v.group.rotation.x, terrainSlopePitch, Math.min(1, dt * 16));
      v.group.rotation.z = 0;
    }

    // 3) CHILDREN TRANSFORMS (Sprung bodyGroup, steering pivots, wheels spin & ground-locked bike rear wheel!)
    const combinedEnginePitch = stallPitch + smoothJerkPitch;
    if (v.category === 'bike' || v.category === 'auto') {
      const isBike = v.category === 'bike';
      let targetPitch = combinedEnginePitch;
      let pivotZ = v.stuntPivotZ;

      if (playerState.stuntMode === 'wheelie') {
        const wobble = Math.sin(now * 0.0085) * 0.045;
        targetPitch = (isBike ? -0.64 : -0.3) + wobble + smoothJerkPitch * 0.5;
        pivotZ = isBike ? -0.72 : -0.82;
      } else if (playerState.stuntMode === 'stoppie' && isBike) {
        const wobble = Math.sin(now * 0.011) * 0.03;
        targetPitch = 0.56 + wobble;
        pivotZ = 0.74;
      }

      v.stuntPivotZ = pivotZ;

      if (playerState.stuntMode === 'none' && v.stuntDropping) {
        // REAL GRAVITY SLAM: Bike accelerates directly downward until the raised wheel SLAMS HARD into the asphalt!
        const dropDir = v.stuntDropping === 'wheelie' ? 1 : -1; // Wheelie pitches negative -> slams +X toward 0; Stoppie positive -> slams -X toward 0!
        v.stuntDropVel = (v.stuntDropVel || 0) + dropDir * 32.0 * dt;
        v.stuntPitch += v.stuntDropVel * dt;

        const hitGround = (dropDir > 0 && v.stuntPitch >= 0) || (dropDir < 0 && v.stuntPitch <= 0);
        if (hitGround) {
          const impactPower = THREE.MathUtils.clamp((v.stuntDropPeak || 0.45) / 0.52, 0.45, 1.25);
          const wasWheelie = v.stuntDropping === 'wheelie';
          v.stuntPitch = 0;
          v.stuntDropping = null;
          v.stuntDropVel = 0;

          // Hard suspension bottom-out + real spring-damper rebound jolt!
          const sp = v.suspProfile;
          v.suspComp = sp.maxComp * 1.28 * impactPower;
          v.suspCompVel = 2.8 * impactPower;
          v.suspPitch = (wasWheelie ? 1 : -0.82) * sp.maxDive * 1.32 * impactPower;
          v.suspPitchVel = (wasWheelie ? 3.2 : -2.8) * impactPower;

          // Punchy tire-slam & fork bottom-out sound + camera impact thud + haptic!
          soundEngine.playStuntLand(impactPower);
          playerState.camShake = Math.max(playerState.camShake, 0.30 * impactPower);
          triggerHaptic(34);
        }
      } else {
        const lerpRate = v.stallJerkTimer > 0 ? 22 : (v.smoothJerkTimer > 0 || isHighGearLugging) ? 14 : (targetPitch === 0 ? 9.5 : 7.5);
        v.stuntPitch = THREE.MathUtils.lerp(v.stuntPitch, targetPitch, Math.min(1, dt * lerpRate));
      }

      if (playerState.stuntMode !== 'none' || v.stuntDropping || Math.abs(v.stuntPitch) > 0.012) {
        const totalPitch = v.stuntPitch + (playerState.stuntMode === 'none' && !v.stuntDropping ? v.suspPitch : 0);
        const activePivotZ = totalPitch < 0 ? (isBike ? -0.72 : -0.82) : 0.74;
        const bodyDrop = playerState.stuntMode === 'none' && !v.stuntDropping ? v.suspComp * 0.75 : 0;
        v.bodyGroup.rotation.x = totalPitch;
        v.bodyGroup.position.set(
          0,
          activePivotZ * Math.sin(totalPitch) - bodyDrop,
          activePivotZ * (1 - Math.cos(totalPitch))
        );
        if (isBike && v.rearWheelPivot) v.rearWheelPivot.position.y = v.rearWheelBaseY;
      } else {
        v.stuntPitch = 0;
        const bodyDrop = v.suspComp * 0.75;
        v.bodyGroup.rotation.x = v.suspPitch;
        v.bodyGroup.position.set(0, -bodyDrop, 0);
        // Keep bike rear tire firmly on the road surface (y = wheelRadius) while sprung frame dips on shocks!
        if (isBike && v.rearWheelPivot) v.rearWheelPivot.position.y = v.rearWheelBaseY + bodyDrop;
      }
    } else {
      v.bodyGroup.rotation.x = v.suspPitch + stallPitch * 0.5 + smoothJerkPitch * 0.65;
      v.bodyGroup.position.set(0, -v.suspComp, 0);
    }

    // Apply live steering visuals (front tires, bike fork/handlebar, interior steering wheel)
    v.applySteeringVisuals(nextSteerAngle);

    // Wheel spin calibrated to exact vehicle wheel radius!
    const wheelR = v.wheelRadius || 0.36;
    const spin = (totalForwardVel * dt) / wheelR;
    v.wheels.forEach((w, idx) => {
      if (v.category === 'bike' && playerState.stuntMode === 'wheelie' && idx === 0) {
        w.rotation.x += spin * 0.25;
      } else if (v.category === 'bike' && playerState.stuntMode === 'stoppie' && idx === 1) {
        w.rotation.x += spin * 0.12;
      } else {
        w.rotation.x += spin;
      }
    });

    // Update vehicle world matrices BEFORE animating rider & interior so ZERO lag or part drift occurs!
    v.group.updateMatrixWorld(true);

    // 4) RIDER & INTERIOR ANIMATIONS (Hands locked to handlebar/steering wheel, feet locked to footrest/pedals!)
    player.animate(dt, {
      driving: true,
      vehicleType: v.category,
      bikeMoving: !bikeManualReversing && absSpeed >= 0.45,
      bikeReversing: bikeManualReversing,
      bikeReversePhase: playerState.bikeReversePhase,
      clutchHeld,
      clutchPull: playerState.clutchPull,
      frontBrakePull: playerState.frontBrakePull,
      rearBrakePull: playerState.rearBrakePull,
      chokeProgress,
      kickProgress,
      kickUnfold: v.kickUnfold || 0,
      kickShaftAngle: v.kickShaftAngle || 0,
      gearShiftDir: playerState.gearShiftDir,
      gearShiftProgress,
      steerAngle: v.steerAngle,
      brakeDive: v.suspPitch
    });
    if (v.updateInteriorAnim) {
      v.updateInteriorAnim(absSpeed * 3.6, v.rpm, v.gear);
    }
    playerState.yaw = v.group.rotation.y;

    vehSpeedMini.textContent = Math.round(absSpeed * 3.6);
    const effectiveRpm = THREE.MathUtils.clamp(v.rpm + smoothRpmPulse, 0, 1.08);
    soundEngine.updateEngine(v.engineOn, effectiveRpm, v.category);
  } else {
    // ON-FOOT MOVEMENT (Virtual Joystick + Keyboard WASD!)
    const prevPlayerZ = player.group.position.z;
    const prevPlayerYaw = playerState.yaw;
    const inFwd = Math.abs(touchState.joyY) > 0.08 ? touchState.joyY : kbFwd;
    const inSide = Math.abs(touchState.joyX) > 0.08 ? touchState.joyX : kbSide;
    const mag = Math.min(1, Math.hypot(inFwd, inSide));
    let moveX = 0;
    let moveZ = 0;

    if (mag > 0.06) {
      const camFwdX = -Math.sin(playerState.camYaw);
      const camFwdZ = -Math.cos(playerState.camYaw);
      const camRightX = Math.cos(playerState.camYaw);
      const camRightZ = -Math.sin(playerState.camYaw);

      moveX = camFwdX * inFwd + camRightX * inSide;
      moveZ = camFwdZ * inFwd + camRightZ * inSide;
      const len = Math.hypot(moveX, moveZ);
      if (len > 0.001) {
        moveX /= len;
        moveZ /= len;
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      let dYaw = targetYaw - playerState.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      playerState.yaw += dYaw * Math.min(1, dt * 11);

      const curFloorPre = world.safehouse ? world.safehouse.getFloorInfo(player.group.position.x, player.group.position.z, player.group.position.y) : null;
      const onStairsNow = !!(curFloorPre && curFloorPre.onStairs);
      const moveSpeed = onStairsNow ? (2.15 * mag) : ((sprint ? 9.8 : 4.6) * mag);
      const nx = player.group.position.x + moveX * moveSpeed * dt;
      const nz = player.group.position.z + moveZ * moveSpeed * dt;
      // Allow walking inside Safehouse (both floors + stairs), on beaches & bridges; stop before deep ocean!
      const nextHouseFloor = world.safehouse ? world.safehouse.getFloorInfo(nx, nz, player.group.position.y) : null;
      if (nextHouseFloor || getGroundHeight(nx, nz) >= 0.25) {
        player.group.position.x = nx;
        player.group.position.z = nz;
      }
      playerState.speed = moveSpeed;

      if (playerState.onGround) {
        playerState.stepTimer += dt * (onStairsNow ? 2.0 : (sprint ? 2.15 : 1.15));
        if (playerState.stepTimer > 0.65) {
          playerState.stepTimer = 0;
          soundEngine.playFootstep();
        }
      }
    } else {
      playerState.speed = 0;
    }

    // Apply decaying on-foot shoulder-bump hitback velocity + unified prop/wall/vehicle hitboxes!
    playerState.hitVelX = playerState.hitVelX || 0;
    playerState.hitVelZ = playerState.hitVelZ || 0;
    if (Math.abs(playerState.hitVelX) > 0.02 || Math.abs(playerState.hitVelZ) > 0.02) {
      const hnx = player.group.position.x + playerState.hitVelX * dt;
      const hnz = player.group.position.z + playerState.hitVelZ * dt;
      const hFloor = world.safehouse ? world.safehouse.getFloorInfo(hnx, hnz, player.group.position.y) : null;
      if (hFloor || getGroundHeight(hnx, hnz) >= 0.25) {
        player.group.position.x = hnx;
        player.group.position.z = hnz;
      }
      const pDecay = Math.exp(-10.5 * dt);
      playerState.hitVelX *= pDecay;
      playerState.hitVelZ *= pDecay;
    } else {
      playerState.hitVelX = 0;
      playerState.hitVelZ = 0;
    }

    const footVelX = (mag > 0.08 ? moveX * playerState.speed : 0) + playerState.hitVelX;
    const footVelZ = (mag > 0.08 ? moveZ * playerState.speed : 0) + playerState.hitVelZ;
    const footHit = resolveCollisions(player.group.position, 0.44, footVelX, footVelZ, 78, null);
    if (footHit.hit && footHit.normalImpactSpeed > 1.8) {
      const eff = footHit.normalImpactSpeed * footHit.hitbackRatio;
      if (footHit.soundIntensity > 0.14) {
        soundEngine.playImpact(Math.min(0.55, footHit.soundIntensity * 0.65), footHit.material);
      }
      if (footHit.hitHardStatic && eff > 2.8) {
        // Tactile shoulder-bump hitback when sprinting into a solid wall, pole, tree, or car (never extreme!)
        const kick = THREE.MathUtils.clamp(eff * 0.36, 0.7, 3.2);
        playerState.hitVelX += footHit.nx * kick;
        playerState.hitVelZ += footHit.nz * kick;
        playerState.camShake = Math.max(playerState.camShake || 0, THREE.MathUtils.clamp(eff * 0.028, 0.05, 0.22));
      }
    }
    const houseFloor = world.safehouse ? world.safehouse.getFloorInfo(player.group.position.x, player.group.position.z, player.group.position.y) : null;
    const groundY = Math.max(0.25, getGroundHeight(player.group.position.x, player.group.position.z));
    const playerFloorY = houseFloor ? houseFloor.y : groundY;

    if (space && playerState.onGround && !(houseFloor && houseFloor.onStairs)) {
      playerState.velY = 6.8;
      playerState.onGround = false;
    }
    if (houseFloor && houseFloor.onStairs) {
      // Exact stair-tread surface adhesion (zero bouncing on steps!)
      player.group.position.y = playerFloorY;
      playerState.velY = 0;
      playerState.onGround = true;
    } else if (playerState.onGround && Math.abs(player.group.position.y - playerFloorY) < 0.55) {
      // Smooth step-up (entry steps / balcony thresholds) & step-down adhesion with zero micro-hops!
      player.group.position.y = playerFloorY;
      playerState.velY = 0;
    } else {
      playerState.velY -= 18.5 * dt;
      player.group.position.y += playerState.velY * dt;
      if (player.group.position.y <= playerFloorY) {
        player.group.position.y = playerFloorY;
        playerState.velY = 0;
        playerState.onGround = true;
      }
    }

    // Balcony / Upper-Floor Safety Recovery: if player ever clips below an upper floor unexpectedly (outside stairs),
    // restore them cleanly to their last safe upper-floor position!
    if (world.safehouse) {
      const shBaseY = world.safehouse.baseY;
      const inHouseArea = Math.abs(player.group.position.x - (world.safehouse.x + 3.5)) < 14 &&
                          Math.abs(player.group.position.z - (world.safehouse.z + 1.5)) < 11;
      if (houseFloor && playerState.onGround && !houseFloor.onStairs) {
        if (playerState.lastSafeFloor === 1 && houseFloor.floor === 0 && playerState.hasSafePos && inHouseArea) {
          // Unexpected fall from upper floor / balcony outside staircase -> restore to last safe upper position!
          player.group.position.copy(playerState.lastSafePos);
          playerState.velY = 0;
          playerState.onGround = true;
        } else {
          playerState.lastSafePos.copy(player.group.position);
          playerState.lastSafeFloor = houseFloor.floor;
          playerState.hasSafePos = true;
        }
      } else if (houseFloor && houseFloor.onStairs) {
        // On staircase -> smoothly update floor state so walking down stairs is 100% allowed!
        playerState.lastSafePos.copy(player.group.position);
        playerState.lastSafeFloor = houseFloor.floor;
        playerState.hasSafePos = true;
      } else if (!inHouseArea && playerState.onGround) {
        playerState.lastSafePos.copy(player.group.position);
        playerState.lastSafeFloor = 0;
        playerState.hasSafePos = true;
      } else if (player.group.position.y < shBaseY - 0.5 && playerState.hasSafePos) {
        player.group.position.copy(playerState.lastSafePos);
        playerState.velY = 0;
        playerState.onGround = true;
      }
    }

    player.group.rotation.y = playerState.yaw;
    const stairAnimData = (houseFloor && houseFloor.onStairs)
      ? {
          active: true,
          stepFloat: houseFloor.stepFloat,
          goingUp: (player.group.position.z - prevPlayerZ) <= 0.0005,
          moving: mag > 0.06
        }
      : null;

    let yawDelta = playerState.yaw - prevPlayerYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const turnRateNorm = THREE.MathUtils.clamp((yawDelta / Math.max(0.008, dt)) / 5.5, -1, 1);

    player.animate(dt, {
      speed: playerState.speed,
      sprinting: sprint && mag > 0.4 && !stairAnimData,
      airborne: !playerState.onGround,
      turnRate: turnRateNorm,
      driving: false,
      stairClimb: stairAnimData,
      shootProgress: playerState.shootTimer > 0 ? (1 - playerState.shootTimer / SHOOT_ANIM_DUR) : 0
    });
  }

  const pPos = getPlayerWorldPos();

  // 2. UPDATE ROAMING INDIAN TRAFFIC (CURVED 3D SPLINES), LIGHT OVERLAP, COLD BIKE PARK TIMER & PEDESTRIANS/VENDORS
  updateTrafficAI(vehicles, pPos, dt, blinkPhaseOn, world.trafficRoutes, getLightTier());
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.category === 'bike' && !v.isTraffic) {
      if (v.engineOn) v.parkedSeconds = 0;
      else if (!v.drivenByPlayer) v.parkedSeconds += dt;
    }
    if (!v.isTraffic && !v.drivenByPlayer && v.group.visible) {
      if (v.indicatorMode !== 'none') {
        v.updateIndicators(blinkPhaseOn);
      }
      // Integrate any realistic knockback momentum & suspension rock when a parked vehicle gets bumped or rammed!
      if (v.hitVelX || v.hitVelZ) {
        const hx = v.group.position.x + (v.hitVelX || 0) * dt;
        const hz = v.group.position.z + (v.hitVelZ || 0) * dt;
        if (getGroundHeight(hx, hz) >= 0.25) {
          v.group.position.x = hx;
          v.group.position.z = hz;
        }
        const decay = Math.exp(-6.5 * dt);
        v.hitVelX = (v.hitVelX || 0) * decay;
        v.hitVelZ = (v.hitVelZ || 0) * decay;
        if (Math.hypot(v.hitVelX, v.hitVelZ) < 0.03) { v.hitVelX = 0; v.hitVelZ = 0; }
      }
      if (v.suspPitchVel !== undefined && (Math.abs(v.suspPitch) > 0.001 || Math.abs(v.suspPitchVel) > 0.005 || Math.abs(v.suspComp) > 0.001)) {
        v.updateSuspensionPhysics(dt, { brakeForce: 0, throttleForce: 0 });
        v.bodyGroup.rotation.x = v.suspPitch;
        v.bodyGroup.position.y = -v.suspComp;
      }
      // Continuously keep nearby parked player/colony vehicles flush to ground surfaces (even as SmartRender chunks stream in!)
      if (!v.isFallen && !(petrolCutscene.active && petrolCutscene.bike === v)) {
        const dxp = v.group.position.x - pPos.x;
        const dzp = v.group.position.z - pPos.z;
        if (dxp * dxp + dzp * dzp < 140 * 140) {
          const fx = Math.sin(v.group.rotation.y);
          const fz = Math.cos(v.group.rotation.y);
          const span = v.category === 'truck' ? 2.6 : v.category === 'bike' ? 0.73 : v.category === 'auto' ? 0.95 : 1.35;
          const sampY = (vx, vz) => {
            const shF = world.safehouse ? world.safehouse.getFloorInfo(vx, vz, v.group.position.y) : null;
            const gY = getGroundHeight(vx, vz);
            return Math.max(0.25, shF && shF.floor === 0 ? Math.max(gY, shF.y) : gY);
          };
          const hF = sampY(v.group.position.x + fx * span, v.group.position.z + fz * span);
          const hB = sampY(v.group.position.x - fx * span, v.group.position.z - fz * span);
          const hC = sampY(v.group.position.x, v.group.position.z);
          const targetY = Math.max(0.25, Math.max((hF + hB) * 0.5, hC - 0.015));
          v.group.rotation.order = 'YXZ';
          v.group.rotation.x = THREE.MathUtils.clamp(-Math.atan2(hF - hB, span * 2), -0.45, 0.45);
          if (Math.abs(v.group.position.y - targetY) > 0.002) {
            v.group.position.y = targetY;
          }
        }
      }
    }
  }
  updatePedestrians(walkers, pPos, dt, scene, world.trafficRoutes);
  world.animateVisibleVendors(pPos, dt);
  if (world.petrolStations) {
    for (let i = 0; i < world.petrolStations.length; i++) {
      const st = world.petrolStations[i];
      if (st.group.visible && (!petrolCutscene.active || petrolCutscene.station !== st)) {
        st.attendant.animate(dt, 'vendor', 0);
      }
    }
  }
  if (world.safehouse) {
    world.safehouse.updateDoors(dt, pPos, doorAnim.active && doorAnim.door ? doorAnim.door.id : null);
  }

  // 3. CONTEXT TAP BUTTON (Safehouse Doors / Petrol Pump / Male NPC Friend / Bike Back Seat / Vehicle / Vendor!)
  nearestVehicle = null;
  nearestVendor = null;
  nearestMaleNpc = null;
  nearestBikeForFriend = null;
  nearestPetrolStation = null;
  nearestRefuelBike = null;
  nearestClosedDoor = null;
  ctxMode = 'none';

  // Detect nearby closed Safehouse door when on foot!
  if (!playerState.currentVehicle && !doorAnim.active && !petrolCutscene.active && !petrolModalOpen && world.safehouse) {
    nearestClosedDoor = world.safehouse.findNearestClosedDoor(pPos, 2.05);
  }

  // Detect nearby Petrol Pump & Petrol Man (within 8.5m of the dispenser/attendant!)
  if (!petrolCutscene.active && !petrolModalOpen && world.petrolStations) {
    let bestPumpDist = 8.5;
    for (let i = 0; i < world.petrolStations.length; i++) {
      const st = world.petrolStations[i];
      const d = Math.hypot(st.x - pPos.x, st.z - pPos.z);
      if (d < bestPumpDist) {
        bestPumpDist = d;
        nearestPetrolStation = st;
      }
    }
    if (nearestPetrolStation) {
      let bestBkDist = 14.0;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.category === 'bike' && !v.isTraffic) {
          const d = Math.hypot(v.group.position.x - nearestPetrolStation.x, v.group.position.z - nearestPetrolStation.z);
          if (d < bestBkDist) {
            bestBkDist = d;
            nearestRefuelBike = v;
          }
        }
      }
    }
  }

  if (petrolCutscene.active || petrolModalOpen || doorAnim.active || playerState.dismounting || playerState.enteringCar) {
    ctxActionBtn.classList.add('hidden');
  } else if (nearestClosedDoor) {
    const dMode = getDoorApproachMode(nearestClosedDoor, pPos);
    ctxMode = 'door_open';
    ctxActionBtn.textContent = dMode === 'push'
      ? `PUSH ${nearestClosedDoor.label.toUpperCase()}  •  E`
      : `PULL ${nearestClosedDoor.label.toUpperCase()}  •  E`;
    ctxActionBtn.classList.remove('hidden');
  } else if (nearestPetrolStation && (!playerState.currentVehicle || (playerState.currentVehicle.category === 'bike' && Math.abs(playerState.currentVehicle.speed) < 2.5))) {
    ctxMode = 'petrol_pump';
    ctxActionBtn.textContent = 'FILL PETROL  •  I';
    ctxActionBtn.classList.remove('hidden');
  } else if (playerState.currentVehicle) {
    const curV = playerState.currentVehicle;
    if (curV.category === 'bike' && Math.abs(curV.speed) < 3.0) {
      if (curV.pillionPassenger) {
        ctxMode = 'bike_drop';
        ctxActionBtn.textContent = `DROP ${curV.pillionPassenger.name.toUpperCase()}  •  F`;
        ctxActionBtn.classList.remove('hidden');
      } else {
        // Find active Friend (within 24m) OR any roaming Male NPC (within 9.5m) to invite onto bike back seat!
        let bestNpc = null;
        let bestDist = Infinity;
        for (let i = 0; i < walkers.length; i++) {
          const w = walkers[i];
          if (w.gender !== 'male' || w.declineCooldown > 0) continue;
          if (w.friendState !== 'roam' && w.friendState !== 'follow') continue;
          const d = Math.hypot(w.npc.group.position.x - pPos.x, w.npc.group.position.z - pPos.z);
          const maxR = w.isFriend ? 24.0 : 9.5;
          if (d < maxR && (w.isFriend ? d * 0.35 : d) < bestDist) {
            bestDist = w.isFriend ? d * 0.35 : d;
            bestNpc = w;
          }
        }
        if (bestNpc) {
          nearestMaleNpc = bestNpc;
          ctxMode = 'bike_invite';
          ctxActionBtn.textContent = bestNpc.isFriend
            ? `SIT ON BIKE: ${bestNpc.name.toUpperCase()}  •  F`
            : `INVITE FRIEND  •  F`;
          ctxActionBtn.classList.remove('hidden');
        } else {
          ctxActionBtn.classList.add('hidden');
        }
      }
    } else {
      ctxActionBtn.classList.add('hidden');
    }
  } else {
    let bestVehDist = 5.2;
    let bestBikeDist = 26.0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const d = Math.hypot(v.group.position.x - pPos.x, v.group.position.z - pPos.z);
      if (d < bestVehDist) {
        bestVehDist = d;
        nearestVehicle = v;
      }
      if (v.category === 'bike' && !v.isTraffic && !v.pillionPassenger && d < bestBikeDist) {
        bestBikeDist = d;
        nearestBikeForFriend = v;
      }
    }

    // Check for nearby Male NPC (within 4.8m) to Make Friend or Ask to Sit on Bike!
    let bestMaleDist = 4.8;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.gender !== 'male' || w.declineCooldown > 0) continue;
      if (w.friendState !== 'roam' && w.friendState !== 'follow') continue;
      const d = Math.hypot(w.npc.group.position.x - pPos.x, w.npc.group.position.z - pPos.z);
      if (d < bestMaleDist) {
        bestMaleDist = d;
        nearestMaleNpc = w;
      }
    }

    if (nearestMaleNpc && (!nearestVehicle || bestMaleDist < bestVehDist + 0.6)) {
      if (!nearestMaleNpc.isFriend) {
        ctxMode = 'make_friend';
        ctxActionBtn.textContent = `MAKE FRIEND (${nearestMaleNpc.name.toUpperCase()})`;
        ctxActionBtn.classList.remove('hidden');
      } else if (nearestBikeForFriend) {
        ctxMode = 'ask_bike';
        ctxActionBtn.textContent = `ASK ${nearestMaleNpc.name.toUpperCase()} TO RIDE`;
        ctxActionBtn.classList.remove('hidden');
      } else if (nearestVehicle) {
        ctxMode = 'vehicle';
        ctxActionBtn.textContent = nearestVehicle.category === 'bike' ? 'RIDE BIKE  •  E' : 'DRIVE VEHICLE  •  E';
        ctxActionBtn.classList.remove('hidden');
      } else {
        ctxActionBtn.classList.add('hidden');
      }
    } else if (nearestVehicle) {
      ctxMode = 'vehicle';
      ctxActionBtn.textContent = nearestVehicle.category === 'bike'
        ? (nearestVehicle.isFallen ? 'LIFT & RIDE  •  E' : 'RIDE BIKE  •  E')
        : 'DRIVE VEHICLE  •  E';
      ctxActionBtn.classList.remove('hidden');
    } else {
      let bestVendDist = 4.6;
      const ints = world.getInteractablesNear(pPos.x, pPos.z);
      for (let i = 0; i < ints.length; i++) {
        const item = ints[i];
        const d = Math.hypot(item.x - pPos.x, item.z - pPos.z);
        if (d < bestVendDist) {
          bestVendDist = d;
          nearestVendor = item;
        }
      }
      if (nearestVendor) {
        ctxMode = 'vendor';
        ctxActionBtn.textContent = 'TALK  •  E';
        ctxActionBtn.classList.remove('hidden');
      } else {
        ctxActionBtn.classList.add('hidden');
      }
    }
  }

  // 4. FOLLOW DISTANCE-REACTIVE SHADOW LIGHT & COOL BOUNCE WITH PLAYER (forward-biased texel-snapped frustum!)
  const curTime = TIME_PRESETS[timeIndex];
  const sunDir = curTime.sunDir;
  camera.getWorldDirection(_camForwardTmp);
  const fwdLen = Math.hypot(_camForwardTmp.x, _camForwardTmp.z) || 1;
  const fwdLead = mapOpen ? 0 : shadowBounds * 0.22;
  const leadX = pPos.x + (_camForwardTmp.x / fwdLen) * fwdLead;
  const leadZ = pPos.z + (_camForwardTmp.z / fwdLen) * fwdLead;
  const snapStep = sunLight.castShadow ? (shadowBounds * 2) / Math.max(512, sunLight.shadow.mapSize.width) : 1;
  const snapX = Math.round(leadX / snapStep) * snapStep;
  const snapZ = Math.round(leadZ / snapStep) * snapStep;
  sunLight.position.set(snapX + sunDir[0], pPos.y + sunDir[1], snapZ + sunDir[2]);
  sunLight.target.position.set(snapX, pPos.y, snapZ);
  sunLight.target.updateMatrixWorld();

  // Keep opposite-sky cool bounce fill anchored to player for sculpted shady contrast
  bounceLight.position.set(pPos.x - sunDir[0] * 0.65, pPos.y + Math.max(55, sunDir[1] * 0.85), pPos.z - sunDir[2] * 0.65);
  bounceLight.target.position.set(pPos.x, pPos.y, pPos.z);
  bounceLight.target.updateMatrixWorld();

  // View-direction atmospheric aerial haze: warm golden in-scattering toward Sunrise/Sunset sun, cool twilight shade away!
  if (!mapOpen && curTime.sunHorizonGlow > 0.25) {
    _sunDirNormTmp.set(sunDir[0], sunDir[1], sunDir[2]).normalize();
    const sunAlign = THREE.MathUtils.clamp(_camForwardTmp.dot(_sunDirNormTmp) * 0.5 + 0.5, 0, 1);
    _fogSunColor.setHex(curTime.fog);
    _fogShadeColor.setHex(curTime.skyAntiHorizon ?? curTime.fog);
    scene.fog.color.copy(_fogShadeColor).lerp(_fogSunColor, 0.35 + 0.65 * Math.pow(sunAlign, 1.35));
  }

  if (renderer.shadowMap.enabled && sunLight.castShadow && !mapOpen) {
    shadowFrameCounter++;
    const cadence = perfProfiler.getTierConfig().shadowCadence || 1;
    const movedForShadow = Math.abs(snapX - lastShadowAnchorX) > 0.01 || Math.abs(snapZ - lastShadowAnchorZ) > 0.01;
    if (shadowFrameCounter >= cadence && (movedForShadow || playerState.speed > 0.1 || (playerState.currentVehicle && Math.abs(playerState.currentVehicle.speed) > 0.1) || shadowFrameCounter >= cadence * 3)) {
      shadowFrameCounter = 0;
      lastShadowAnchorX = snapX;
      lastShadowAnchorZ = snapZ;
      renderer.shadowMap.needsUpdate = true;
    }
  }
  skyUniforms.uTime.value += dt;
  if (birdFlockGroup.visible) {
    for (let b = 0; b < birds.length; b++) {
      const bd = birds[b];
      bd.ang += bd.spd * dt;
      const bx = pPos.x + Math.cos(bd.ang) * bd.rad;
      const bz = pPos.z + Math.sin(bd.ang) * bd.rad;
      const by = pPos.y + bd.alt + Math.sin(skyUniforms.uTime.value * 0.8 + bd.phase) * 2.2;
      bd.group.position.set(bx, by, bz);
      bd.group.rotation.y = -bd.ang;
      const flap = Math.sin(skyUniforms.uTime.value * 5.2 + bd.phase) * 0.34;
      bd.lw.rotation.z = flap;
      bd.rw.rotation.z = -flap;
    }
  }

  // 5. UPDATE SMOOTH CAMERA (Live 3D World Atlas / Petrol Refueling Cutscene / Pure-3D Dive Swoop / Gameplay!)
  let atlasStreamState = null;
  if (mapOpen && worldAtlas3D) {
    scene.fog.density = 0.000016; // Crystal-clear atmospheric aerial clarity across all 945 km²!
    atlasStreamState = worldAtlas3D.updateAndDrawOverlay(dt, pPos, getPlayerHeadingYaw(), world);
    if (mapZoomPctBtn) mapZoomPctBtn.textContent = `${worldAtlas3D.getZoomPercent()}%`;
  } else if (petrolCutscene.active) {
    camera.position.lerp(petrolCutscene.camPos, Math.min(1, dt * 6.5));
    camera.lookAt(petrolCutscene.camLook);
  } else if (mapDive.active) {
    mapDive.timer += dt;
    const lookTarget = new THREE.Vector3(pPos.x, pPos.y + (playerState.currentVehicle ? 1.65 : 1.48), pPos.z);

    // Desired final gameplay follow camera position (exact match so handoff has ZERO jump!)
    const endDist = playerState.currentVehicle
      ? Math.max(playerState.camDist, playerState.currentVehicle.category === 'truck' ? 11.5 : 7.8)
      : playerState.camDist;
    const endPitch = playerState.camPitch;
    const endYaw = getPlayerHeadingYaw() + Math.PI + (playerState.currentVehicle ? 0 : 0.24);
    const AERIAL_PITCH = 1.38;

    const midCamPos = new THREE.Vector3(
      lookTarget.x,
      lookTarget.y + Math.sin(AERIAL_PITCH) * mapDive.midAlt,
      lookTarget.z + Math.cos(AERIAL_PITCH) * mapDive.midAlt
    );

    if (mapDive.timer < mapDive.approachDur) {
      // PHASE 1: Smoothly glide the live 3D camera from its World Atlas orbit straight over the clicked spot!
      const u = THREE.MathUtils.clamp(mapDive.timer / mapDive.approachDur, 0, 1);
      const ease = u * u * (3 - 2 * u);
      camera.position.lerpVectors(mapDive.startPos, midCamPos, ease);
      const curLook = new THREE.Vector3().lerpVectors(mapDive.startLook, lookTarget, ease);
      camera.near = THREE.MathUtils.lerp(camera.position.y > 4000 ? 24 : 2.0, 0.8, ease);
      camera.far = Math.max(6000, camera.position.y * 3.0);
      camera.updateProjectionMatrix();
      camera.lookAt(curLook);
      scene.fog.density = THREE.MathUtils.lerp(0.000018, TIME_PRESETS[timeIndex].fogDensity * 0.24, ease);
    } else {
      // PHASE 2: Live 3D Aerial Zoom-In Swoop straight down to teleported player & sweeping beside/behind them!
      const rawS = THREE.MathUtils.clamp((mapDive.timer - mapDive.approachDur) / mapDive.swoopPhaseDur, 0, 1);
      const e = rawS < 0.5
        ? 4 * rawS * rawS * rawS
        : 1 - Math.pow(-2 * rawS + 2, 3) / 2;

      // Turn off macro LOD0 once we descend cleanly inside street-level SmartRender chunks!
      if (worldAtlas3D && e > 0.35) {
        worldAtlas3D.setMacroVisible(false);
      }

      const curDist = Math.exp(THREE.MathUtils.lerp(Math.log(mapDive.midAlt), Math.log(Math.max(2.5, endDist)), e));
      const curPitch = THREE.MathUtils.lerp(AERIAL_PITCH, endPitch, e);

      let yawDelta = endYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const besideArc = Math.sin(e * Math.PI) * 0.68;
      const curYaw = yawDelta * e + besideArc;

      const camX = lookTarget.x + Math.sin(curYaw) * Math.cos(curPitch) * curDist;
      let camY = lookTarget.y + Math.sin(curPitch) * curDist;
      const camZ = lookTarget.z + Math.cos(curYaw) * Math.cos(curPitch) * curDist;
      const camGroundY = getGroundHeight(camX, camZ);
      camY = Math.max(camGroundY + 1.25, camY);

      camera.near = THREE.MathUtils.lerp(0.8, 0.2, e);
      const preset = VIEW_RANGE_PRESETS[viewRangeIdx];
      camera.far = THREE.MathUtils.lerp(6000, preset.range + 1600, e);
      camera.updateProjectionMatrix();
      camera.position.set(camX, camY, camZ);
      camera.lookAt(lookTarget);

      const targetFog = TIME_PRESETS[timeIndex].fogDensity * preset.fogScale;
      scene.fog.density = THREE.MathUtils.lerp(TIME_PRESETS[timeIndex].fogDensity * 0.24, targetFog, e);

      if (rawS >= 1) {
        mapDive.active = false;
        playerState.camYaw = endYaw;
        if (worldAtlas3D) worldAtlas3D.setMacroVisible(false);
        applyViewRangePreset(viewRangeIdx);
      }
    }
  } else {
  const lookTarget = new THREE.Vector3(pPos.x, pPos.y + (playerState.currentVehicle ? 1.65 : 1.48), pPos.z);

  if (playerState.currentVehicle && camPointerId === null && playerState.camMode === 0) {
    const behindYaw = playerState.currentVehicle.group.rotation.y + Math.PI;
    let diff = behindYaw - playerState.camYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    playerState.camYaw += diff * Math.min(1, dt * 3.0);
  }

  let dist = playerState.camDist;
  let yaw = playerState.camYaw;
  let pitch = playerState.camPitch;

  if (playerState.currentVehicle) {
    dist = Math.max(dist, playerState.currentVehicle.category === 'truck' ? 11.5 : 7.8);
  } else if (world && world.safehouse && world.safehouse.getFloorInfo(pPos.x, pPos.z, pPos.y) && playerState.camMode === 0) {
    // Keep camera comfortably inside the 2BHK Safehouse rooms, hall & stairwell!
    dist = Math.min(dist, 3.35);
    pitch = THREE.MathUtils.clamp(pitch, 0.05, 0.28);
  }
  if (playerState.camMode === 1) {
    dist = 3.1;
    pitch = 0.14;
  } else if (playerState.camMode === 2) {
    dist = 2.9;
    yaw = playerState.yaw;
    pitch = 0.1;
  } else if (playerState.camMode === 3) {
    dist = 22.0;
    pitch = 0.55;
  } else if (playerState.camMode === 4) {
    // High Aerial Island Panorama View — showcases the full organic 12.4 km 3D island, river & coastline!
    dist = 3400;
    pitch = 0.92;
    yaw = 0.15;
  }

  const camTarget = playerState.camMode === 4 ? new THREE.Vector3(0, 10, 0) : lookTarget;
  const desiredCamPos = new THREE.Vector3(
    camTarget.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    camTarget.y + Math.sin(pitch) * dist,
    camTarget.z + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  // Keep camera above local ground surface so it never clips inside hills!
  if (playerState.camMode !== 4) {
    const camGroundY = getGroundHeight(desiredCamPos.x, desiredCamPos.z);
    desiredCamPos.y = Math.max(camGroundY + 1.15, desiredCamPos.y);
  }

  camera.position.lerp(desiredCamPos, Math.min(1, dt * (playerState.camMode === 4 ? 4 : 10)));
  if (playerState.camShake > 0.001) {
    playerState.camShake = Math.max(0, playerState.camShake - dt * 1.45);
    const sh = playerState.camShake * 0.42;
    camera.position.x += (Math.random() - 0.5) * sh;
    camera.position.y += (Math.random() - 0.5) * sh;
    camera.position.z += (Math.random() - 0.5) * sh;
  }
  camera.lookAt(camTarget);
  }

  // Keep atmospheric skyDome centered on camera during street play, and hide it during high-altitude World Atlas so distant 3D islands up to 65km away are never occluded!
  skyDome.visible = !mapOpen && !mapDive.active && camera.position.y < 1600;
  if (skyDome.visible) skyDome.position.copy(camera.position);

  // 5.5 RENDER-MASTER STREAMING (Multi-LOD: streams around live 3D World Atlas focus when zoomed in, or player during gameplay!)
  assetManager.updateAssetMixers(dt);
  if (atlasStreamState) {
    world.updateRenderMaster(pPos, camera, vehicles, walkers, dt, atlasStreamState.focusPos, {
      macroOnly: atlasStreamState.macroOnly,
      streamRadius: atlasStreamState.streamRadius
    });
  } else {
    world.updateRenderMaster(pPos, camera, vehicles, walkers, dt);
  }

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.group.visible) continue;
    if (v.updateLOD) {
      const dx = v.group.position.x - camera.position.x;
      const dy = v.group.position.y - camera.position.y;
      const dz = v.group.position.z - camera.position.z;
      v.updateLOD(dx * dx + dy * dy + dz * dz);
    }
  }

  if (player && player.updateLOD) {
    const pdx = pPos.x - camera.position.x;
    const pdy = pPos.y - camera.position.y;
    const pdz = pPos.z - camera.position.z;
    player.updateLOD(pdx * pdx + pdy * pdy + pdz * pdz);
  }

  if (debugBboxEnabled) {
    const sh = world && world.safehouse;
    const nearHome = sh && !playerState.currentVehicle && Math.hypot(pPos.x - (sh.x + 2), pPos.z - sh.z) < 26;
    if (nearHome) {
      if (debugBboxMode !== 'interior' || debugBboxTarget !== sh) {
        attachSafehouseDebugBboxes(sh);
      }
      sh.group.updateMatrixWorld(true);
    } else {
      const targetV = playerState.currentVehicle || nearestVehicle;
      if (debugBboxMode !== 'vehicle' || debugBboxTarget !== targetV) {
        attachDebugBboxes(targetV);
      }
      if (targetV && targetV.group) targetV.group.updateMatrixWorld(true);
    }
    for (let i = 0; i < debugBboxHelpers.length; i++) {
      debugBboxHelpers[i].helper.update();
    }
  }

  // 5.5. LIVE INDIAN INTERSECTION TRAFFIC SIGNAL CYCLE (0 extra lights — 3 shared emissive materials!)
  if (world && world.signalMats) {
    const cycle = (performance.now() * 0.001) % 16;
    const isNightBoost = TIME_PRESETS[timeIndex].nightAmt >= 0.45 ? 1.35 : 1.0;
    world.signalMats.green.emissiveIntensity = cycle < 7 ? 2.4 * isNightBoost : 0.12;
    world.signalMats.amber.emissiveIntensity = cycle >= 7 && cycle < 9 ? 2.4 * isNightBoost : 0.12;
    world.signalMats.red.emissiveIntensity = cycle >= 9 ? 2.4 * isNightBoost : 0.12;
  }

  // 6. UPDATE MENU STATS
  uiTick += dt;
  if (uiTick > 0.12) {
    uiTick = 0;
    const district = getDistrictAt(pPos.x, pPos.z);
    menuDistrictEl.textContent = district.name;
    const rm = world.renderMasterState;
    menuRmEl.textContent = `T:${rm.visibleTerrainTiles} R:${rm.visibleRoadChunks} B:${rm.visibleChunks}/${rm.loadedChunks} • ${rm.viewRange}m`;
  }

  if (postFxEnabled && !mapOpen) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
  const perfRep = perfProfiler.endFrame(dt, world ? world.renderMasterState : null, !mapOpen && !mapDive.active);
  if (uiTick === 0 && menuFpsEl) {
    menuFpsEl.textContent = `${Math.round(perfRep.fps)} FPS • ${perfRep.drawCalls} DC • ${perfRep.adaptiveLabel}`;
  }
}

initGame();
