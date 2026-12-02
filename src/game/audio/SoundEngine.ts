/**
 * Lightweight Web Audio synthesizer for Ancient Mythology lyre ambience
 * and crisp MapleStory-inspired arcade SFX (zero external audio files needed!).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicInterval: number | null = null;
  private noteIndex = 0;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
    } else {
      this.startAmbientLyre();
    }
    return this.muted;
  }

  startAmbientLyre(): void {
    if (this.muted || this.musicInterval !== null) return;
    // Gentle sunlit Ancient Greek Lydian/Major pentatonic harp progression
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const pattern = [0, 2, 4, 5, 4, 2, 3, 5, 7, 5, 4, 2, 1, 3, 4, 2];

    this.musicInterval = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const freq = scale[pattern[this.noteIndex % pattern.length]];
      this.noteIndex++;
      this.pluck(ctx, freq, 0.04, 0.9, 'triangle');
    }, 620);
  }

  stopMusic(): void {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private pluck(
    ctx: AudioContext,
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType = 'triangle',
    delay = 0
  ): void {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playJump(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.13);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playAttack(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playHit(isCrit = false): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.pluck(ctx, isCrit ? 660 : 210, 0.12, 0.11, 'square');
    if (isCrit) {
      this.pluck(ctx, 880, 0.1, 0.15, 'triangle', 0.04);
    }
  }

  playCoin(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.pluck(ctx, 987.77, 0.08, 0.12, 'sine', 0);
    this.pluck(ctx, 1318.51, 0.09, 0.22, 'sine', 0.06);
  }

  playPortal(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => this.pluck(ctx, n, 0.08, 0.35, 'sine', i * 0.06));
  }

  playLevelUp(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((n, i) => this.pluck(ctx, n, 0.13, 0.65, 'triangle', i * 0.085));
  }

  playPotion(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.pluck(ctx, 520, 0.08, 0.18, 'sine', 0);
    this.pluck(ctx, 740, 0.09, 0.25, 'sine', 0.07);
  }

  playThunder(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Low rolling thunder rumble using filtered white noise
    const dur = 1.25;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playCycleChime(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.pluck(ctx, 440, 0.07, 0.35, 'sine', 0);
    this.pluck(ctx, 659.25, 0.08, 0.45, 'triangle', 0.1);
  }

  playWarningHorn(severe: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (severe) {
      // Dramatic twin ancient bronze storm-horn blast
      this.pluck(ctx, 196, 0.13, 0.48, 'sawtooth', 0);
      this.pluck(ctx, 146.83, 0.14, 0.65, 'sawtooth', 0.28);
    } else {
      // Mystical temple warning chime
      this.pluck(ctx, 523.25, 0.09, 0.3, 'triangle', 0);
      this.pluck(ctx, 622.25, 0.09, 0.4, 'triangle', 0.14);
    }
  }
}

export const soundEngine = new SoundEngine();
