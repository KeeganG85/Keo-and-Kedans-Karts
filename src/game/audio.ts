import { GameSettings } from './types';

/**
 * 100% procedural Web Audio arcade sound & upbeat toybox music engine.
 * Never autoplays before the first user gesture, respects mute/volume settings.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private settings: GameSettings;

  constructor(initialSettings: GameSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.55, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.22, now, 0.05);
  }

  public startEngineLoop(): void {
    if (!this.ctx || !this.sfxGain || this.engineOsc) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 65;
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      gain.gain.value = 0.0001;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();

      this.engineOsc = osc;
      this.engineGain = gain;
    } catch {
      // ignore
    }
  }

  public updateEngine(speedRatio: number, drifting: boolean, boosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.settings.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }
    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const freq = 62 + clamped * 115 + (boosting ? 35 : 0) + (drifting ? 14 : 0);
    const vol = 0.045 + clamped * 0.065;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.08);
  }

  public stopEngineLoop(): void {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
  }

  public startMusic(): void {
    if (this.musicPlaying || !this.ctx || !this.musicGain) return;
    this.musicPlaying = true;
    // Cheerful original toybox melody (C major pentatonic + playful bounce bass)
    const melody = [
      523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0,
      659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
      440.0, 523.25, 659.25, 523.25, 587.33, 698.46, 783.99, 0,
      880.0, 783.99, 659.25, 587.33, 523.25, 0, 523.25, 0,
    ];
    const bass = [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicPlaying || this.settings.muted) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const mNote = melody[this.musicStep % melody.length];
      if (mNote > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(mNote, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      const bNote = bass[this.musicStep % bass.length];
      if (bNote > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bNote, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.24, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }
      this.musicStep += 1;
    }, 190);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.28,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.unlock();
    this.playTone(540, 680, 0.08, 'triangle', 0.18);
  }

  public playCelebrate(): void {
    this.unlock();
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.26, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.26, 0.09);
    this.playTone(783.99, 783.99, 0.14, 'triangle', 0.28, 0.18);
    this.playTone(1046.5, 1046.5, 0.28, 'sine', 0.3, 0.28);
  }

  public playCountdown(isGo: boolean): void {
    if (isGo) {
      this.playTone(784, 1046, 0.32, 'triangle', 0.34);
      this.playTone(523, 784, 0.28, 'sine', 0.22, 0.02);
    } else {
      this.playTone(440, 410, 0.16, 'triangle', 0.24);
    }
  }

  public playBoost(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(280 * jitter, 820 * jitter, 0.28, 'sawtooth', 0.16);
    this.playTone(420 * jitter, 980 * jitter, 0.22, 'triangle', 0.2);
  }

  public playTurboGate(): void {
    this.playTone(587.33, 880, 0.12, 'sine', 0.26, 0);
    this.playTone(880, 1174.66, 0.22, 'triangle', 0.26, 0.07);
  }

  public playPowerUpPickup(): void {
    this.playTone(440, 660, 0.09, 'triangle', 0.24, 0);
    this.playTone(660, 880, 0.11, 'triangle', 0.24, 0.07);
    this.playTone(880, 1320, 0.16, 'sine', 0.26, 0.14);
  }

  public playCollision(intensity = 0.5): void {
    const level = 0.12 + intensity * 0.18;
    this.playTone(170, 75, 0.12, 'square', level);
  }

  public playLap(finalLap = false): void {
    if (finalLap) {
      this.playTone(523, 659, 0.12, 'triangle', 0.28, 0);
      this.playTone(659, 784, 0.12, 'triangle', 0.28, 0.11);
      this.playTone(784, 1046, 0.26, 'triangle', 0.3, 0.22);
    } else {
      this.playTone(587, 880, 0.18, 'triangle', 0.24, 0);
      this.playTone(784, 1046, 0.2, 'sine', 0.22, 0.12);
    }
  }

  public playBubbleBlock(): void {
    this.playTone(620, 980, 0.16, 'sine', 0.26);
    this.playTone(320, 180, 0.18, 'triangle', 0.18, 0.04);
  }

  public playSlow(): void {
    this.playTone(360, 130, 0.25, 'sawtooth', 0.16);
  }

  public dispose(): void {
    this.stopEngineLoop();
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
