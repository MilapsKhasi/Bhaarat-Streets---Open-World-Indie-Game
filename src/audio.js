// Web Audio API Procedural Sound Engine for Indian City & Vehicle Horns
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.enabled = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.enabled = true;

    // Continuous vehicle engine synth (muted when on foot)
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }

  updateEngine(active, rpmNorm, vehicleType = 'car') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const clampedRpm = Math.max(0, Math.min(1.15, rpmNorm));
    const baseFreq = vehicleType === 'truck' ? 40 : vehicleType === 'bike' ? 74 : vehicleType === 'auto' ? 66 : 52;
    const span = vehicleType === 'bike' ? 165 : vehicleType === 'truck' ? 75 : vehicleType === 'auto' ? 110 : 115;
    this.engineOsc.frequency.setTargetAtTime(baseFreq + clampedRpm * span, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.042 + clampedRpm * 0.04, now, 0.06);
  }

  playGearShift(gear = 1) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const fStart = gear === 0 ? 180 : 140 + gear * 28;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Authentic motorcycle kick-start crank + engine fire thump!
  playKickStart(fired = true) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Mechanical ratchet/kick thump
    const kickOsc = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();
    kickOsc.type = 'sawtooth';
    kickOsc.frequency.setValueAtTime(160, now);
    kickOsc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    kickGain.gain.setValueAtTime(0.09, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    kickOsc.connect(kickGain);
    kickGain.connect(this.ctx.destination);
    kickOsc.start(now);
    kickOsc.stop(now + 0.21);

    if (fired) {
      // Royal Enfield style exhaust startup bark!
      const revOsc = this.ctx.createOscillator();
      const revGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      revOsc.type = 'sawtooth';
      revOsc.frequency.setValueAtTime(58, now + 0.14);
      revOsc.frequency.linearRampToValueAtTime(145, now + 0.34);
      revOsc.frequency.exponentialRampToValueAtTime(78, now + 0.62);
      revGain.gain.setValueAtTime(0.001, now + 0.14);
      revGain.gain.linearRampToValueAtTime(0.11, now + 0.24);
      revGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      revOsc.connect(filter);
      filter.connect(revGain);
      revGain.connect(this.ctx.destination);
      revOsc.start(now + 0.14);
      revOsc.stop(now + 0.66);
    } else {
      // Cold engine failed-kick cough/sputter that dies out!
      const coughOsc = this.ctx.createOscillator();
      const coughGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      coughOsc.type = 'sawtooth';
      coughOsc.frequency.setValueAtTime(72, now + 0.12);
      coughOsc.frequency.exponentialRampToValueAtTime(34, now + 0.36);
      coughGain.gain.setValueAtTime(0.001, now + 0.12);
      coughGain.gain.linearRampToValueAtTime(0.065, now + 0.17);
      coughGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      coughOsc.connect(filter);
      filter.connect(coughGain);
      coughGain.connect(this.ctx.destination);
      coughOsc.start(now + 0.12);
      coughOsc.stop(now + 0.4);
    }
  }

  // Harsh mechanical clutch-stall jerk & engine cough-off sound!
  playStall() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    [0, 0.11].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const t0 = now + offset;
      osc.frequency.setValueAtTime(i === 0 ? 110 : 76, t0);
      osc.frequency.exponentialRampToValueAtTime(28, t0 + 0.12);
      gain.gain.setValueAtTime(0.1, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  // Smooth cushioned high-gear torque-catch thump when shifting up above 20 km/h
  playSmoothShiftCatch(strength = 0.7) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065 * strength, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  // Electronic Indian petrol dispenser zero-reset double beep!
  playPumpResetBeep() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.13].forEach((off, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 1320 : 1760, now + off);
      gain.gain.setValueAtTime(0.06, now + off);
      gain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.1);
    });
  }

  // Metallic bike petrol tank cap open / close-from-upside click!
  playTankCapClick(closing = false) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(closing ? 680 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(closing ? 180 : 620, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Subtle petrol dispenser fuel-flow pulse tick while filling!
  playFuelFlowTick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 + Math.random() * 65, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.055);
    gain.gain.setValueAtTime(0.026, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Crisp mechanical bike choke / reserve petcock valve click!
  playChokeClick() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.065].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + offset;
      osc.frequency.setValueAtTime(i === 0 ? 520 : 880, t0);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 240 : 420, t0 + 0.045);
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.055);
    });
  }

  // Authentic Indian car/bike dashboard indicator relay tick-tock click!
  playIndicatorTick(on = true) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 920 : 680, now);
    gain.gain.setValueAtTime(0.028, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  }

  // Crisp punchy gunshot sound for the Shoot button!
  playGunshot() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // White noise crack burst
    const bufLen = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Low punch thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    subGain.gain.setValueAtTime(0.18, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.11);
  }

  // Authentic Indian horns!
  playHorn(type = 'car') {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (type === 'truck') {
      // Iconic Indian Truck multi-tone musical air horn ("Dhoom" / "Pa-pa-paaa")
      const notes = [330, 392, 440, 392];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        const t0 = now + i * 0.13;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.09, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.13);
      });
    } else if (type === 'bike') {
      // Crisp Indian motorcycle beep-beep
      [0, 0.16].forEach((offset) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 620;
        const t0 = now + offset;
        gain.gain.setValueAtTime(0.05, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } else if (type === 'auto') {
      // Auto-rickshaw horn
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 510;
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // Dual-tone Indian car horn
      [410, 515].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    }
  }

  playFootstep() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.05);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Front + Rear brake lockup tire skid screech when bike loses balance!
  playBikeSkid() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.42);
    filt.type = 'bandpass';
    filt.frequency.value = 1350;
    filt.Q.value = 6.5;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  // Heavy metallic slam + asphalt scrape when bike crashes hard onto the road!
  playBikeCrash() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Deep chassis-on-asphalt impact thud
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    subG.gain.setValueAtTime(0.32, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(subG);
    subG.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.30);

    // 2. Metallic clatter & handlebar/exhaust scrape burst
    const dur = 0.52;
    const bufLen = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.exp(-i / (bufLen * 0.32));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now);

    // 3. Secondary metal ring/bounce clank ~110ms after primary impact
    const clank = this.ctx.createOscillator();
    const clankG = this.ctx.createGain();
    clank.type = 'square';
    clank.frequency.setValueAtTime(310, now + 0.11);
    clank.frequency.exponentialRampToValueAtTime(118, now + 0.25);
    clankG.gain.setValueAtTime(0.001, now);
    clankG.gain.setValueAtTime(0.09, now + 0.11);
    clankG.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    clank.connect(clankG);
    clankG.connect(this.ctx.destination);
    clank.start(now + 0.11);
    clank.stop(now + 0.28);
  }

  // Heavy tire-on-asphalt thud + fork/shock bottom-out clunk when wheelie or stoppie slams hard onto the road!
  playStuntLand(intensity = 1.0) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const str = Math.max(0.35, Math.min(1.2, intensity));

    // Heavy rubber-tire impact boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    subG.gain.setValueAtTime(0.28 * str, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    sub.connect(subG);
    subG.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.20);

    // Metallic suspension fork bottom-out clunk
    const clunk = this.ctx.createOscillator();
    const clunkG = this.ctx.createGain();
    clunk.type = 'sawtooth';
    clunk.frequency.setValueAtTime(240, now);
    clunk.frequency.exponentialRampToValueAtTime(72, now + 0.085);
    clunkG.gain.setValueAtTime(0.085 * str, now);
    clunkG.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    clunk.connect(clunkG);
    clunkG.connect(this.ctx.destination);
    clunk.start(now);
    clunk.stop(now + 0.10);
  }

  // Velocity-scaled material impact sound (metal clang, wood thud, stone crunch, foliage rustle!)
  playImpact(intensity = 0.5, material = 'stone') {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this._lastImpactTime && now - this._lastImpactTime < 0.085) return;
    this._lastImpactTime = now;

    const str = Math.max(0.12, Math.min(1.0, intensity));

    // Low body impact thump (scaled cleanly to impact strength)
    const thump = this.ctx.createOscillator();
    const thumpG = this.ctx.createGain();
    thump.type = material === 'metal' ? 'sawtooth' : 'triangle';
    const baseF = material === 'metal' ? 195 : material === 'wood' ? 145 : material === 'soft' ? 95 : 118;
    thump.frequency.setValueAtTime(baseF * (0.88 + str * 0.25), now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.13 + str * 0.08);
    thumpG.gain.setValueAtTime((material === 'soft' ? 0.09 : 0.22) * str, now);
    thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.15 + str * 0.09);
    thump.connect(thumpG);
    thumpG.connect(this.ctx.destination);
    thump.start(now);
    thump.stop(now + 0.25);

    // Metallic ring / concrete scrape noise layer for authentic material texture
    if (material === 'metal' && str > 0.22) {
      const ring = this.ctx.createOscillator();
      const ringG = this.ctx.createGain();
      ring.type = 'square';
      ring.frequency.setValueAtTime(520 + str * 280, now);
      ring.frequency.exponentialRampToValueAtTime(210, now + 0.16);
      ringG.gain.setValueAtTime(0.055 * str, now);
      ringG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      ring.connect(ringG);
      ringG.connect(this.ctx.destination);
      ring.start(now);
      ring.stop(now + 0.19);
    } else if (str > 0.18) {
      const dur = 0.09 + str * 0.10;
      const bufLen = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.8);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = material === 'soft' ? 1400 : material === 'wood' ? 620 : 880;
      filt.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14 * str, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(this.ctx.destination);
      noise.start(now);
    }
  }
}

export const soundEngine = new SoundEngine();
