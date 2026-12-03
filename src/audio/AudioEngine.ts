class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private trafficGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private initialized = false;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private lastBrakeTime = 0;

  setPreferences(sfx: boolean, bgm: boolean): void {
    this.sfxEnabled = sfx;
    this.bgmEnabled = bgm;
    if (!sfx) {
      this.updateEngine(0, false, 0);
    }
  }

  init(): void {
    if (this.initialized) return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Continuous Bus Engine Hum
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();

      // Subtle filtered traffic ambience bed
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const trafficSrc = this.ctx.createBufferSource();
      trafficSrc.buffer = noiseBuf;
      trafficSrc.loop = true;

      const trafficFilter = this.ctx.createBiquadFilter();
      trafficFilter.type = 'bandpass';
      trafficFilter.frequency.value = 340;
      trafficFilter.Q.value = 0.8;

      this.trafficGain = this.ctx.createGain();
      this.trafficGain.gain.value = 0.0;

      trafficSrc.connect(trafficFilter);
      trafficFilter.connect(this.trafficGain);
      this.trafficGain.connect(this.ctx.destination);
      trafficSrc.start();

      this.initialized = true;
      this.startBgmLoop();
    } catch {
      // AudioContext unavailable
    }
  }

  resume(): void {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  updateEngine(speedRatio: number, active: boolean, nearbyTrafficFactor = 0): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOsc) return;
    const now = this.ctx.currentTime;
    if (!active || !this.sfxEnabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.trafficGain) {
        this.trafficGain.gain.setTargetAtTime(0, now, 0.1);
      }
      return;
    }
    const targetFreq = 48 + Math.abs(speedRatio) * 95;
    const targetGain = 0.035 + Math.abs(speedRatio) * 0.055;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);

    if (this.trafficGain) {
      const clampedTraffic = Math.max(0, Math.min(1, nearbyTrafficFactor));
      this.trafficGain.gain.setTargetAtTime(0.004 + clampedTraffic * 0.018, now, 0.15);
    }
  }

  playBrakeHiss(speedRatio: number): void {
    if (!this.sfxEnabled || !this.ctx || speedRatio < 0.12) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBrakeTime < 550) return;
    this.lastBrakeTime = nowMs;
    this.resume();

    const now = this.ctx.currentTime;
    const duration = 0.22;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045 * Math.min(1, speedRatio * 1.4), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playHorn(): void {
    if (!this.sfxEnabled) return;
    this.resume();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [220, 277.18].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  playPassengerChime(): void {
    if (!this.sfxEnabled) return;
    this.resume();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.09, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.36);
    });
  }

  playCrash(): void {
    if (!this.sfxEnabled) return;
    this.resume();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    noise.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
    }
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 349.23];
    let step = 0;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[step % notes.length] * 0.5, now);
      gain.gain.setValueAtTime(0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
      step++;
    }, 420);
  }

  dispose(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    try {
      this.engineOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}

export const AudioEngine = new SoundEngine();
