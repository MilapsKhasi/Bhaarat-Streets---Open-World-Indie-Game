import * as THREE from 'three';

/**
 * BHAARAT STREETS — ULTRA-REALISTIC ATMOSPHERIC LIGHTING, SUNRISE/SUNSET SKY
 * & DISTANCE-REACTIVE CONTACT-HARDENING SHADOW SYSTEM (PCSS-INSPIRED)
 *
 * Features:
 * 1. Distance-Reactive Shadows (`installDistanceReactiveShadowShader`):
 *    - Measures exact blocker-to-receiver distance in shadow space (5-tap blocker search + sunlit early-out).
 *    - Close contact shadows (tires, shoes, curbs, building bases) stay RAZOR-SHARP & DEEP SHADY.
 *    - Far-cast shadows (tall buildings, trees, long sunrise/sunset shadows) dynamically widen their
 *      Vogel-disk PCF penumbra AND softly interact with atmospheric bounced sky light proportional to distance.
 *    - Smooth frustum-edge aerial fade eliminates hard shadow-box cut-off lines in the distance.
 * 2. Physically-Inspired Sunrise/Sunset Sky Dome (`createAtmosphericSkyDome`):
 *    - Multi-band Rayleigh + Mie forward-scattering horizon glow & solar corona.
 *    - Anti-solar "Belt of Venus" rose-indigo band opposite the sun at Sunrise & Sunset.
 *    - Dual-layer drifting clouds (high cirrus + cumulus) with backlit golden silver-linings & dark shady undersides.
 *    - Night starfield + cool lunar halo.
 * 3. Per-Time-of-Day Cached PMREM IBL (`createTimeEnvironmentManager`):
 *    - Tailors metallic/PBR reflections & shadow-side ambient tint to each time of day so shadows stay rich & shady.
 */

let shadowShaderPatched = false;

export function installDistanceReactiveShadowShader() {
  if (shadowShaderPatched) return true;
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const startMarker = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )';
  const endMarker = '#elif defined( SHADOWMAP_TYPE_VSM )';
  const startIdx = src.indexOf(startMarker);
  const endIdx = src.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return false;
  }

  // Distance-Reactive Contact-Hardening PCSS Shader (5-tap blocker search + 9-tap rotated Vogel disk + frustum fade)
  const pcssReplacement = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			vec2 uv = shadowCoord.xy;
			float zRef = shadowCoord.z;

			// 1. Blocker-Distance Search (measures how far the receiving surface is from the shadow-casting object!)
			vec2 bOff = texelSize * ( 2.2 * max( 0.75, shadowRadius ) );
			float d0 = unpackRGBAToDepth( texture2D( shadowMap, uv ) );
			float d1 = unpackRGBAToDepth( texture2D( shadowMap, uv + vec2( bOff.x, 0.0 ) ) );
			float d2 = unpackRGBAToDepth( texture2D( shadowMap, uv - vec2( bOff.x, 0.0 ) ) );
			float d3 = unpackRGBAToDepth( texture2D( shadowMap, uv + vec2( 0.0, bOff.y ) ) );
			float d4 = unpackRGBAToDepth( texture2D( shadowMap, uv - vec2( 0.0, bOff.y ) ) );

			float gapSum = 0.0;
			float blockers = 0.0;
			if ( d0 < zRef ) { gapSum += ( zRef - d0 ); blockers += 1.0; }
			if ( d1 < zRef ) { gapSum += ( zRef - d1 ); blockers += 1.0; }
			if ( d2 < zRef ) { gapSum += ( zRef - d2 ); blockers += 1.0; }
			if ( d3 < zRef ) { gapSum += ( zRef - d3 ); blockers += 1.0; }
			if ( d4 < zRef ) { gapSum += ( zRef - d4 ); blockers += 1.0; }

			if ( blockers < 0.5 ) {
				// Fast sunlit early-out (saves GPU bandwidth across open bright areas!)
				shadow = 1.0;
			} else {
				float avgGap = gapSum / blockers;

				// 2. Contact-Hardening Penumbra: razor-sharp near casters, wide soft scatter on far-cast shadows!
				float penumbraTexels = clamp( 0.65 + avgGap * 82.0 * max( 0.65, shadowRadius ), 0.65, 5.4 );
				vec2 filterR = texelSize * penumbraTexels;

				// Interleaved screen-space rotation eliminates PCF banding on wide sunset/sunrise penumbras
				float rot = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.2831853;
				float cs = cos( rot );
				float sn = sin( rot );
				mat2 rotM = mat2( cs, -sn, sn, cs );

				// 9-tap Vogel golden-angle disk PCF
				float lit = 0.0;
				lit += texture2DCompare( shadowMap, uv + rotM * vec2(  0.18,  0.00 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2( -0.26,  0.34 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2(  0.05, -0.53 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2(  0.46,  0.42 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2( -0.71, -0.06 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2(  0.52, -0.60 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2( -0.06,  0.86 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2( -0.58, -0.73 ) * filterR, zRef );
				lit += texture2DCompare( shadowMap, uv + rotM * vec2(  0.96,  0.19 ) * filterR, zRef );
				shadow = lit * ( 1.0 / 9.0 );

				// 3. Distance-Reactive Light Interaction:
				//    - Close contact shadows stay ultra-deep & dark (tight umbra)
				//    - Far-cast shadows subtly pick up scattered sky/atmospheric light proportional to blocker distance
				float farScatterLift = clamp( avgGap * 4.4, 0.0, 0.28 );
				shadow = mix( shadow, 1.0, farScatterLift * ( 1.0 - shadow ) );

				// 4. Smooth Frustum-Distance Fade (dissolves cleanly into distance haze instead of hard square edge!)
				vec2 edgeUv = abs( uv - vec2( 0.5 ) ) * 2.0;
				float edgeDist = max( edgeUv.x, edgeUv.y );
				float frustumFade = 1.0 - smoothstep( 0.74, 0.99, edgeDist );
				shadow = mix( 1.0, shadow, frustumFade );
			}
		`;

  THREE.ShaderChunk.shadowmap_pars_fragment =
    src.slice(0, startIdx) + pcssReplacement + src.slice(endIdx);
  shadowShaderPatched = true;
  return true;
}

/**
 * 6-Phase Ultra-Realistic Indian Atmospheric Lighting Presets
 * Tuned for high warm-key vs. cool-shadow contrast ("shady" cinematic depth),
 * realistic long-shadow Sunrise & Sunset angles, and distance-reactive shadow softness.
 */
export const ULTRA_TIME_PRESETS = [
  {
    name: 'Sunrise', icon: '🌅',
    sky: 0x6f7ea8,
    skyTop: 0x162952,
    skyMid: 0x6b6088,
    skyHorizon: 0xf69a5c,
    skyAntiHorizon: 0x5c5c8c,
    skyGround: 0x3b3133,
    cloudCol: 0xffc694,
    cloudRim: 0xffe4b5,
    cloudShad: 0x3f3a59,
    cloudDens: 0.62,
    nightAmt: 0.16,
    fog: 0xd99b76,
    fogDensity: 0.00188,
    sunColor: 0xffa65c,
    sunInt: 2.75,
    sunStrength: 1.55,
    sunHorizonGlow: 0.92,
    hemiSky: 0x7a93c7,
    hemiGnd: 0x382d2a,
    hemiInt: 0.42,
    bounceColor: 0x6b84b8,
    bounceInt: 0.24,
    envInt: 0.40,
    shadowRadius: 2.35,
    shadowIntensity: 1.0,
    // Low East sun (~10.5 deg elevation) -> dramatic long shadows stretching West!
    sunDir: [195, 36, -68],
    lampGlow: 0.85,
    windowGlow: 0.18,
    indoorNight: 0.32,
    lowLight: true,
    envScale: 0.42,
    exposure: 1.04,
    bloomStr: 0.28,
    vignetteDark: 0.34
  },
  {
    name: 'Morning', icon: '🌤️',
    sky: 0x7ebde8,
    skyTop: 0x1d62b8,
    skyMid: 0x6aa8e2,
    skyHorizon: 0xd9edf9,
    skyAntiHorizon: 0xc2ddef,
    skyGround: 0x737770,
    cloudCol: 0xfffcf5,
    cloudRim: 0xffffff,
    cloudShad: 0x859cb5,
    cloudDens: 0.54,
    nightAmt: 0.0,
    fog: 0xd3e6f2,
    fogDensity: 0.00142,
    sunColor: 0xfff0d1,
    sunInt: 3.05,
    sunStrength: 1.12,
    sunHorizonGlow: 0.28,
    hemiSky: 0x9cc4ed,
    hemiGnd: 0x574d3d,
    hemiInt: 0.48,
    bounceColor: 0x7ba8d9,
    bounceInt: 0.22,
    envInt: 0.56,
    shadowRadius: 1.65,
    shadowIntensity: 1.0,
    // Crisp angled morning sun (~30 deg elevation) -> long clean architectural shadows
    sunDir: [152, 88, -46],
    lampGlow: 0.05,
    windowGlow: 0.0,
    indoorNight: 0.04,
    lowLight: false,
    envScale: 0.12,
    exposure: 1.05,
    bloomStr: 0.18,
    vignetteDark: 0.28
  },
  {
    name: 'Afternoon', icon: '☀️',
    sky: 0x6eb0e3,
    skyTop: 0x1752a6,
    skyMid: 0x5496d8,
    skyHorizon: 0xd2e6f5,
    skyAntiHorizon: 0xc4dcef,
    skyGround: 0x6a6e6a,
    cloudCol: 0xffffff,
    cloudRim: 0xffffff,
    cloudShad: 0x7a90a8,
    cloudDens: 0.56,
    nightAmt: 0.0,
    fog: 0xc9dff0,
    fogDensity: 0.00128,
    sunColor: 0xfff5df,
    sunInt: 3.30,
    sunStrength: 1.08,
    sunHorizonGlow: 0.18,
    hemiSky: 0x92bce8,
    hemiGnd: 0x594a38,
    hemiInt: 0.50,
    bounceColor: 0x72a2d6,
    bounceInt: 0.20,
    envInt: 0.60,
    shadowRadius: 1.30,
    shadowIntensity: 1.0,
    // Bright tropical Indian midday sun (~56 deg elevation) -> crisp deep shady under-eaves & vehicle contact shadows
    sunDir: [86, 162, 68],
    lampGlow: 0.02,
    windowGlow: 0.0,
    indoorNight: 0.0,
    lowLight: false,
    envScale: 0.10,
    exposure: 1.04,
    bloomStr: 0.17,
    vignetteDark: 0.28
  },
  {
    name: 'Sunset', icon: '🌇',
    sky: 0xb85942,
    skyTop: 0x13204a,
    skyMid: 0x6e3a60,
    skyHorizon: 0xff7c38,
    skyAntiHorizon: 0x4b4372,
    skyGround: 0x352224,
    cloudCol: 0xffa666,
    cloudRim: 0xffdf9e,
    cloudShad: 0x2f2540,
    cloudDens: 0.68,
    nightAmt: 0.20,
    fog: 0xd1774b,
    fogDensity: 0.00178,
    sunColor: 0xff8133,
    sunInt: 3.15,
    sunStrength: 1.75,
    sunHorizonGlow: 1.05,
    hemiSky: 0x6c74b0,
    hemiGnd: 0x332022,
    hemiInt: 0.36,
    bounceColor: 0x5968a8,
    bounceInt: 0.26,
    envInt: 0.38,
    shadowRadius: 2.50,
    shadowIntensity: 1.0,
    // Low West golden-crimson sunset (~9.2 deg elevation) -> ultra-long cinematic shadows across roads & alleys!
    sunDir: [-202, 33, -64],
    lampGlow: 1.55,
    windowGlow: 0.38,
    indoorNight: 0.52,
    lowLight: true,
    envScale: 0.62,
    exposure: 1.05,
    bloomStr: 0.31,
    vignetteDark: 0.38
  },
  {
    name: 'Evening', icon: '🌆',
    sky: 0x242042,
    skyTop: 0x09112b,
    skyMid: 0x2c244c,
    skyHorizon: 0xb8464c,
    skyAntiHorizon: 0x1c2240,
    skyGround: 0x181421,
    cloudCol: 0xd66b63,
    cloudRim: 0xffa87c,
    cloudShad: 0x1a172e,
    cloudDens: 0.50,
    nightAmt: 0.58,
    fog: 0x332642,
    fogDensity: 0.00198,
    sunColor: 0xe66448,
    sunInt: 1.35,
    sunStrength: 0.92,
    sunHorizonGlow: 0.68,
    hemiSky: 0x4b5c94,
    hemiGnd: 0x241a24,
    hemiInt: 0.34,
    bounceColor: 0x3e528c,
    bounceInt: 0.22,
    envInt: 0.28,
    shadowRadius: 2.75,
    shadowIntensity: 0.94,
    // Grazing crimson dusk sun (~4.8 deg elevation) -> deep violet twilight shadows + glowing city lights
    sunDir: [-210, 18, -76],
    lampGlow: 2.25,
    windowGlow: 0.60,
    indoorNight: 0.82,
    lowLight: true,
    envScale: 0.86,
    exposure: 1.00,
    bloomStr: 0.33,
    vignetteDark: 0.40
  },
  {
    name: 'Night', icon: '🌙',
    sky: 0x050a18,
    skyTop: 0x02050f,
    skyMid: 0x091329,
    skyHorizon: 0x14223d,
    skyAntiHorizon: 0x0c162b,
    skyGround: 0x060912,
    cloudCol: 0x1e2c48,
    cloudRim: 0x4e6796,
    cloudShad: 0x080d18,
    cloudDens: 0.28,
    nightAmt: 1.0,
    fog: 0x091124,
    fogDensity: 0.00205,
    sunColor: 0x8bb0e8,
    sunInt: 0.72,
    sunStrength: 0.44,
    sunHorizonGlow: 0.08,
    hemiSky: 0x1e325c,
    hemiGnd: 0x0e1320,
    hemiInt: 0.28,
    bounceColor: 0x263c6b,
    bounceInt: 0.16,
    envInt: 0.22,
    shadowRadius: 2.30,
    shadowIntensity: 0.88,
    // High silver-blue moonlight casting crisp cool nocturnal shadows
    sunDir: [-85, 132, -92],
    lampGlow: 2.75,
    windowGlow: 0.78,
    indoorNight: 1.0,
    lowLight: true,
    envScale: 1.0,
    exposure: 0.98,
    bloomStr: 0.36,
    vignetteDark: 0.42
  }
];

/**
 * Creates the upgraded physically-inspired Sunrise/Sunset Atmospheric Sky Dome
 * with Rayleigh+Mie scatter, Belt of Venus anti-solar twilight band, dual-layer backlit clouds,
 * twinkling starfield, and lunar halo.
 */
export function createAtmosphericSkyDome() {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x1752a6) },
    uMidColor: { value: new THREE.Color(0x5496d8) },
    uHorizonColor: { value: new THREE.Color(0xd2e6f5) },
    uAntiHorizonColor: { value: new THREE.Color(0xc4dcef) },
    uGroundColor: { value: new THREE.Color(0x6a6e6a) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
    uSunColor: { value: new THREE.Color(0xfff5df) },
    uSunStrength: { value: 1.08 },
    uHorizonGlow: { value: 0.18 },
    uCloudColor: { value: new THREE.Color(0xffffff) },
    uCloudRim: { value: new THREE.Color(0xffffff) },
    uCloudShadow: { value: new THREE.Color(0x7a90a8) },
    uCloudDensity: { value: 0.56 },
    uNightAmount: { value: 0.0 },
    uTime: { value: 0.0 }
  };

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 40, 26),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uAntiHorizonColor;
        uniform vec3 uGroundColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        uniform float uHorizonGlow;
        uniform vec3 uCloudColor;
        uniform vec3 uCloudRim;
        uniform vec3 uCloudShadow;
        uniform float uCloudDensity;
        uniform float uNightAmount;
        uniform float uTime;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbmCloud(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          for (int i = 0; i < 4; i++) {
            v += amp * noise2(p);
            p = p * 2.04 + vec2(11.3, 7.1);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 sunDirN = normalize(uSunDir);
          float sunDot = dot(d, sunDirN);
          float sunAmt = max(sunDot, 0.0);

          // Azimuthal blend between sunlit horizon (warm gold/crimson) & anti-solar horizon (cool twilight Belt of Venus!)
          vec2 horizD = normalize(d.xz + vec2(1e-5));
          vec2 horizS = normalize(sunDirN.xz + vec2(1e-5));
          float azMatch = dot(horizD, horizS) * 0.5 + 0.5;
          vec3 horizCol = mix(uAntiHorizonColor, uHorizonColor, smoothstep(0.15, 0.85, azMatch));

          // 3-tier Rayleigh sky gradient (horizon -> mid-sky -> deep zenith)
          vec3 sky;
          if (h >= 0.0) {
            float tLow = smoothstep(0.0, 0.24, h);
            float tHigh = pow(clamp((h - 0.10) / 0.90, 0.0, 1.0), 0.62);
            sky = mix(horizCol, uMidColor, tLow);
            sky = mix(sky, uTopColor, tHigh);

            // Subtle anti-solar Earth's Shadow dark band just above opposite horizon at sunrise/sunset
            float earthShad = (1.0 - azMatch) * exp(-h * 11.0) * uHorizonGlow * 0.35;
            sky *= (1.0 - earthShad);

            // Low-sun atmospheric horizon bloom (warm fiery golden/peach scatter hugging the horizon!)
            float horizonBand = exp(-h * 6.5) * pow(max(azMatch, 0.0), 2.2) * uHorizonGlow;
            sky += uSunColor * horizonBand * 0.42;
          } else {
            sky = mix(horizCol, uGroundColor, pow(clamp(-h, 0.0, 1.0), 0.40));
          }

          // Physically-inspired Mie forward-scattering solar aureole + crisp glowing sun/moon disc!
          float mieWide = pow(sunAmt, 5.0) * 0.20;
          float mieMid = pow(sunAmt, 24.0) * 0.34;
          float mieTight = pow(sunAmt, 160.0) * 0.85;
          float disc = smoothstep(0.9988, 0.99965, sunDot) * (uNightAmount > 0.75 ? 1.4 : 2.8);
          float horizMask = smoothstep(-0.04, 0.03, h);
          sky += uSunColor * (mieWide + mieMid + mieTight + disc) * uSunStrength * horizMask;

          // Dual-Layer Realistic Clouds: high sunlit cirrus streaks + billowing shaded cumulus decks!
          if (h > 0.015 && uCloudDensity > 0.01) {
            float horizFade = smoothstep(0.015, 0.16, h);

            // High altitude wispy cirrus veil catching sunrise/sunset gold first!
            vec2 cirrusUv = d.xz / (h + 0.30) * 2.15 + vec2(uTime * 0.0045, -uTime * 0.0018);
            float cir = fbmCloud(vec2(cirrusUv.x * 1.9, cirrusUv.y * 0.65));
            float cirMask = smoothstep(0.56, 0.84, cir) * horizFade * uCloudDensity * 0.38;
            vec3 cirCol = mix(uCloudColor, uCloudRim, 0.55 + 0.45 * pow(sunAmt, 3.0));
            sky = mix(sky, cirCol, cirMask);

            // Main cumulus cloud deck with dramatic dark shady undersides & backlit golden silver-lining rims!
            vec2 uv = d.xz / (h + 0.21) * 1.28 + vec2(uTime * 0.0075, uTime * 0.0028);
            float c1 = fbmCloud(uv);
            float c2 = fbmCloud(uv * 1.92 - vec2(uTime * 0.0038, 3.1));
            float density = c1 * 0.70 + c2 * 0.36;
            float cloudMask = smoothstep(0.45, 0.77, density);
            float alpha = cloudMask * horizFade * uCloudDensity;

            // Directional self-shadowing across cloud thickness (sample slightly toward sun!)
            vec2 sunStep = sunDirN.xz * 0.085;
            float cTowardSun = fbmCloud(uv + sunStep) * 0.72 + c2 * 0.28;
            float litTop = clamp((density - cTowardSun) * 2.2 + 0.42 + sunAmt * 0.32, 0.0, 1.0);
            vec3 cCol = mix(uCloudShadow, uCloudColor, litTop);

            // Backlit silver-lining / molten-gold rim on thin cloud edges near the sun!
            float edgeThin = smoothstep(0.42, 0.58, density) * (1.0 - smoothstep(0.62, 0.82, density));
            float silverLining = pow(sunAmt, 5.5) * (0.45 + edgeThin * 1.15) * uSunStrength;
            cCol += uCloudRim * silverLining * 0.48;
            sky = mix(sky, cCol, alpha);
          }

          // Crisp twinkling starfield in Evening & Night skies
          if (uNightAmount > 0.15 && h > 0.06) {
            vec2 stUv = floor(d.xz / (h + 0.14) * 205.0);
            float st = hash21(stUv);
            if (st > 0.9958) {
              float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + fract(st * 91.7) * 4.5) + st * 120.0);
              float starVis = smoothstep(0.06, 0.32, h) * smoothstep(0.15, 0.85, uNightAmount);
              sky += vec3(0.86, 0.93, 1.0) * starVis * twinkle * 0.95;
            }
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    })
  );
  skyDome.frustumCulled = false;
  return { skyDome, skyUniforms };
}

/**
 * Generates and caches a physically matched PMREM Environment Map for each Time-of-Day preset
 * so metallic surfaces, windows, chrome & shaded PBR materials reflect true Sunrise/Sunset/Night skies!
 */
export function createTimeEnvironmentManager(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const cache = new Map();

  const envScene = new THREE.Scene();
  const envUniforms = {
    uTop: { value: new THREE.Color() },
    uHoriz: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunStrength: { value: 1.0 }
  };
  const envDome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 28, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: envUniforms,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHoriz;
        uniform vec3 uGround;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uSunStrength;
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float h = d.y;
          vec3 col = h >= 0.0
            ? mix(uHoriz, uTop, pow(clamp(h, 0.0, 1.0), 0.55))
            : mix(uHoriz, uGround, pow(clamp(-h, 0.0, 1.0), 0.35));
          float sun = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * (pow(sun, 14.0) * 0.40 + pow(sun, 140.0) * 1.95) * uSunStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    })
  );
  envScene.add(envDome);

  function getEnvTexture(presetIdx, preset) {
    if (cache.has(presetIdx)) return cache.get(presetIdx).texture;
    envUniforms.uTop.value.setHex(preset.skyTop);
    envUniforms.uHoriz.value.setHex(preset.skyHorizon);
    envUniforms.uGround.value.setHex(preset.skyGround);
    envUniforms.uSunColor.value.setHex(preset.sunColor);
    envUniforms.uSunDir.value.set(preset.sunDir[0], preset.sunDir[1], preset.sunDir[2]).normalize();
    envUniforms.uSunStrength.value = Math.min(1.35, preset.sunStrength || 1.0);
    const rt = pmrem.fromScene(envScene, 0.04);
    cache.set(presetIdx, rt);
    return rt.texture;
  }

  return {
    applyToScene(scene, presetIdx, preset) {
      scene.environment = getEnvTexture(presetIdx, preset);
      if ('environmentIntensity' in scene) {
        scene.environmentIntensity = preset.envInt ?? 0.48;
      }
    }
  };
}
