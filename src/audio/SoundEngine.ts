// Procedural Web Audio API sound & cozy café BGM engine
// Zero external asset dependencies; works offline immediately after first user gesture.

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sizzleGain: GainNode | null = null;
  private sizzleFilter: BiquadFilterNode | null = null;
  private flameGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public muted = false;
  private bgmPlaying = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupContinuousLoops();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupContinuousLoops(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // Sizzle loop
    const sizzleSrc = this.ctx.createBufferSource();
    sizzleSrc.buffer = this.noiseBuffer;
    sizzleSrc.loop = true;

    this.sizzleFilter = this.ctx.createBiquadFilter();
    this.sizzleFilter.type = 'bandpass';
    this.sizzleFilter.frequency.value = 3200;
    this.sizzleFilter.Q.value = 0.9;

    this.sizzleGain = this.ctx.createGain();
    this.sizzleGain.gain.value = 0;

    sizzleSrc.connect(this.sizzleFilter);
    this.sizzleFilter.connect(this.sizzleGain);
    this.sizzleGain.connect(this.masterGain);
    sizzleSrc.start();

    // Gas flame low roar loop
    const flameSrc = this.ctx.createBufferSource();
    flameSrc.buffer = this.noiseBuffer;
    flameSrc.loop = true;

    const flameFilter = this.ctx.createBiquadFilter();
    flameFilter.type = 'lowpass';
    flameFilter.frequency.value = 260;

    this.flameGain = this.ctx.createGain();
    this.flameGain.gain.value = 0;

    flameSrc.connect(flameFilter);
    flameFilter.connect(this.flameGain);
    this.flameGain.connect(this.masterGain);
    flameSrc.start();
  }

  public unlock(): void {
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.bgmPlaying) {
      this.startBgm();
    }
  }

  public bindVisibilityResume(): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        this.ctx.suspend().catch(() => {});
      } else if (!this.muted) {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public startBgm(): void {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    // Cozy warm waltz-like café chord progression (Fmaj7 - Dm7 - Gm7 - C9)
    const melody: (number | null)[] = [
      523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
      698.46, null, 587.33, 659.25,   // F5 - D5 E5
      523.25, 587.33, 659.25, 783.99, // C5 D5 E5 G5
      880.0, null, 783.99, null,      // A5 - G5 -
      698.46, 659.25, 587.33, 523.25, // F5 E5 D5 C5
      587.33, null, 659.25, null,     // D5 - E5 -
      440.0, 523.25, 587.33, 659.25,  // A4 C5 D5 E5
      523.25, null, null, null,       // C5 - - -
    ];
    const bass: (number | null)[] = [
      174.61, null, null, null, 174.61, null, null, null, // F3
      146.83, null, null, null, 146.83, null, null, null, // D3
      196.0, null, null, null, 196.0, null, null, null,   // G3
      130.81, null, null, null, 196.0, null, null, null,  // C3 G3
    ];

    const tick = () => {
      if (!this.bgmPlaying) return;
      if (this.ctx && this.ctx.state === 'running' && this.bgmGain && !this.muted) {
        const now = this.ctx.currentTime;
        const idx = this.bgmStep % melody.length;
        const mFreq = melody[idx];
        const bFreq = bass[idx];

        if (mFreq) {
          this.playBellNote(mFreq, now, 0.42, 0.16);
        }
        if (bFreq) {
          this.playWarmPadNote(bFreq, now, 1.3, 0.14);
        }
        this.bgmStep++;
      }
      this.bgmTimer = window.setTimeout(tick, 380);
    };
    tick();
  }

  private playBellNote(freq: number, startTime: number, duration: number, gainLevel: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainLevel, startTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playWarmPadNote(freq: number, startTime: number, duration: number, gainLevel: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainLevel, startTime + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  public setContinuousAudio(sizzleIntensity: number, flameLevel: number): void {
    if (!this.ctx || !this.sizzleGain || !this.flameGain || !this.sizzleFilter) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, sizzleIntensity));
    this.sizzleGain.gain.setTargetAtTime(s * 0.24, now, 0.08);
    this.sizzleFilter.frequency.setTargetAtTime(2200 + s * 2800, now, 0.1);

    const f = Math.max(0, Math.min(3, flameLevel)) / 3;
    this.flameGain.gain.setTargetAtTime(f * 0.18, now, 0.08);
  }

  public playPop(pitch = 520): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPowderPour(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 600;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random());
    src.stop(now + 0.12);
  }

  public playLiquidPour(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const base = 360 + Math.random() * 180;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.065);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playEggCrack(onDesk: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Crisp shell crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2200;
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.28, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    crack.connect(hp);
    hp.connect(g1);
    g1.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.06);

    // Wet plop or comedic desk splat
    const osc = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc.type = onDesk ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(onDesk ? 180 : 280, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(onDesk ? 68 : 130, now + 0.22);
    g2.gain.setValueAtTime(onDesk ? 0.22 : 0.16, now + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g2);
    g2.connect(this.masterGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.26);
  }

  public playWhisk(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(650 + Math.random() * 350, now);
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random());
    src.stop(now + 0.13);
  }

  public playGasClick(ignite: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(ignite ? 920 : 480, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);

    if (ignite) {
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now + 0.04);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.25);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.24, now + 0.04);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      whoosh.connect(lp);
      lp.connect(wg);
      wg.connect(this.masterGain);
      whoosh.start(now + 0.04);
      whoosh.stop(now + 0.28);
    }
  }

  public playTowelSizzle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.85);
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.95);
  }

  public playFlip(strong: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(strong ? 260 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(strong ? 780 : 480, now + 0.18);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playLand(onDesk: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(onDesk ? 140 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(onDesk ? 55 : 85, now + 0.14);
    g.gain.setValueAtTime(onDesk ? 0.3 : 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCompleteChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    // Cheerfully plays even when you made charcoal — maximum innocent cute contrast!
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
}
