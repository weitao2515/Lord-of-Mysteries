class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore WebAudio restrictions on mobile WebViews
    }
  }

  private playNoise(duration: number, volume: number, highpass = 600, lowpass = 3500) {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const sampleCount = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = highpass;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpass;

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } catch {
      // ignore WebAudio restrictions on mobile WebViews
    }
  }

  public revolverShot(isCrit = false) {
    this.playNoise(0.11, isCrit ? 0.24 : 0.16, 500, 4200);
    this.playTone(isCrit ? 240 : 185, 48, 0.12, 'sawtooth', isCrit ? 0.18 : 0.13);
    if (isCrit) {
      this.playTone(980, 620, 0.16, 'triangle', 0.12, 0.02);
    }
  }

  public meleeSwing(heavy = false) {
    this.playNoise(heavy ? 0.18 : 0.09, heavy ? 0.16 : 0.1, 350, heavy ? 1800 : 3000);
    this.playTone(heavy ? 190 : 340, heavy ? 68 : 140, heavy ? 0.19 : 0.1, 'triangle', 0.11);
  }

  public hit(crit = false) {
    this.playTone(crit ? 520 : 210, crit ? 140 : 75, crit ? 0.12 : 0.07, 'square', crit ? 0.12 : 0.08);
    if (crit) {
      this.playTone(1040, 1420, 0.09, 'sine', 0.09);
    }
  }

  public dash() {
    this.playNoise(0.12, 0.11, 1200, 5200);
    this.playTone(460, 210, 0.11, 'sine', 0.08);
  }

  public flameSnap() {
    this.playNoise(0.22, 0.2, 220, 2400);
    this.playTone(320, 60, 0.24, 'sawtooth', 0.15);
    this.playTone(840, 320, 0.1, 'triangle', 0.09);
  }

  public spiritCast() {
    this.playTone(260, 660, 0.16, 'sine', 0.12);
    this.playTone(520, 180, 0.22, 'triangle', 0.1, 0.04);
  }

  public ultimate() {
    this.playTone(110, 55, 0.65, 'sawtooth', 0.16);
    this.playTone(440, 880, 0.45, 'sine', 0.12, 0.05);
    this.playTone(659, 1318, 0.5, 'triangle', 0.1, 0.14);
    this.playNoise(0.45, 0.16, 150, 1800);
  }

  public playerHurt() {
    this.playTone(145, 52, 0.2, 'sawtooth', 0.2);
    this.playNoise(0.14, 0.16, 180, 1200);
  }

  public boonChime() {
    this.playTone(523.25, 523.25, 0.18, 'triangle', 0.1, 0);
    this.playTone(659.25, 659.25, 0.2, 'triangle', 0.1, 0.08);
    this.playTone(783.99, 1046.5, 0.34, 'sine', 0.12, 0.16);
  }

  public doorOpen() {
    this.playTone(140, 92, 0.3, 'triangle', 0.11);
    this.playTone(280, 420, 0.25, 'sine', 0.08, 0.12);
  }

  public lightning() {
    this.playNoise(0.16, 0.18, 1400, 6500);
    this.playTone(920, 160, 0.14, 'sawtooth', 0.1);
  }
}

export const sound = new SoundEngine();
