import type { AmbientSoundOption } from '../types/typewriter';

class MechanicalSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private customKeyBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.78;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx, 1.0);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public buildNoiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setConfig(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public async setCustomKeyAudio(arrayBuffer: ArrayBuffer | null): Promise<void> {
    if (!arrayBuffer) {
      this.customKeyBuffer = null;
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      this.customKeyBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    } catch {
      this.customKeyBuffer = null;
    }
  }

  public playKeyStrike(char = 'a', isSpace = false): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleKeyStrike(ctx, this.masterGain, ctx.currentTime, char, isSpace, this.customKeyBuffer);
  }

  public playBackspace(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleBackspace(ctx, this.masterGain, ctx.currentTime);
  }

  public playCarriageReturn(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleCarriageReturn(ctx, this.masterGain, ctx.currentTime);
  }

  public playMarginBell(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleMarginBell(ctx, this.masterGain, ctx.currentTime);
  }

  public scheduleKeyStrike(
    ctx: BaseAudioContext,
    dest: AudioNode,
    time: number,
    char: string,
    isSpace: boolean,
    customBuffer: AudioBuffer | null = null
  ): void {
    if (customBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = customBuffer;
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.85, time);
      src.connect(g);
      g.connect(dest);
      src.start(time);
      return;
    }

    const noiseBuf = this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate
      ? this.noiseBuffer
      : this.buildNoiseBuffer(ctx, 0.35);

    const pitchSeed = ((char.charCodeAt(0) || 65) % 13) / 13;
    const jitter = (Math.random() - 0.5) * 0.08;

    // 1. Key linkage click (initial finger press)
    const keyNoise = ctx.createBufferSource();
    keyNoise.buffer = noiseBuf;
    const keyFilter = ctx.createBiquadFilter();
    keyFilter.type = 'bandpass';
    keyFilter.frequency.setValueAtTime(isSpace ? 420 : 1250 + pitchSeed * 350, time);
    keyFilter.Q.value = 1.8;
    const keyGain = ctx.createGain();
    keyGain.gain.setValueAtTime(isSpace ? 0.32 : 0.24, time);
    keyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
    keyNoise.connect(keyFilter);
    keyFilter.connect(keyGain);
    keyGain.connect(dest);
    keyNoise.start(time);
    keyNoise.stop(time + 0.038);

    // 2. Platen impact thump & metal slug snap (delayed 18ms for typebar travel)
    const strikeTime = time + (isSpace ? 0.006 : 0.018);

    if (!isSpace) {
      const slugNoise = ctx.createBufferSource();
      slugNoise.buffer = noiseBuf;
      const slugFilter = ctx.createBiquadFilter();
      slugFilter.type = 'bandpass';
      slugFilter.frequency.setValueAtTime(2700 + pitchSeed * 900 + jitter * 400, strikeTime);
      slugFilter.Q.value = 2.6;
      const slugGain = ctx.createGain();
      slugGain.gain.setValueAtTime(0.45, strikeTime);
      slugGain.gain.exponentialRampToValueAtTime(0.001, strikeTime + 0.042);
      slugNoise.connect(slugFilter);
      slugFilter.connect(slugGain);
      slugGain.connect(dest);
      slugNoise.start(strikeTime);
      slugNoise.stop(strikeTime + 0.05);
    }

    // 3. Platen rubber cylinder resonance body thump
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    const baseFreq = isSpace ? 115 : 175 + pitchSeed * 35;
    bodyOsc.frequency.setValueAtTime(baseFreq, strikeTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(52, strikeTime + 0.045);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(isSpace ? 0.38 : 0.28, strikeTime);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, strikeTime + 0.052);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(dest);
    bodyOsc.start(strikeTime);
    bodyOsc.stop(strikeTime + 0.055);

    // 4. Escapement ratchet tick (when carriage advances)
    const tickTime = strikeTime + 0.022;
    const tickOsc = ctx.createOscillator();
    tickOsc.type = 'sine';
    tickOsc.frequency.setValueAtTime(3400 + pitchSeed * 400, tickTime);
    tickOsc.frequency.exponentialRampToValueAtTime(1400, tickTime + 0.015);
    const tickGain = ctx.createGain();
    tickGain.gain.setValueAtTime(0.07, tickTime);
    tickGain.gain.exponentialRampToValueAtTime(0.001, tickTime + 0.018);
    tickOsc.connect(tickGain);
    tickGain.connect(dest);
    tickOsc.start(tickTime);
    tickOsc.stop(tickTime + 0.02);
  }

  public scheduleBackspace(ctx: BaseAudioContext, dest: AudioNode, time: number): void {
    const noiseBuf = this.buildNoiseBuffer(ctx, 0.15);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, time);
    filter.Q.value = 3.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + 0.05);

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(310, time);
    osc.frequency.exponentialRampToValueAtTime(140, time + 0.035);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.09, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(oGain);
    oGain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.042);
  }

  public scheduleCarriageReturn(ctx: BaseAudioContext, dest: AudioNode, time: number): void {
    const noiseBuf = this.buildNoiseBuffer(ctx, 0.45);
    // Ratchet slide zip (multiple rapid gear clicks)
    for (let i = 0; i < 6; i++) {
      const t = time + i * 0.032;
      const click = ctx.createOscillator();
      click.type = 'triangle';
      click.frequency.setValueAtTime(1850 + i * 95, t);
      click.frequency.exponentialRampToValueAtTime(650, t + 0.018);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      click.connect(g);
      g.connect(dest);
      click.start(t);
      click.stop(t + 0.022);
    }

    // Slide friction noise
    const slideNoise = ctx.createBufferSource();
    slideNoise.buffer = noiseBuf;
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(1200, time);
    slideFilter.frequency.linearRampToValueAtTime(1950, time + 0.22);
    slideFilter.Q.value = 1.4;
    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.02, time);
    slideGain.gain.linearRampToValueAtTime(0.16, time + 0.08);
    slideGain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    slideNoise.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(dest);
    slideNoise.start(time);
    slideNoise.stop(time + 0.26);

    // Heavy carriage stop clunk
    const clunkTime = time + 0.22;
    const clunkOsc = ctx.createOscillator();
    clunkOsc.type = 'sine';
    clunkOsc.frequency.setValueAtTime(135, clunkTime);
    clunkOsc.frequency.exponentialRampToValueAtTime(42, clunkTime + 0.09);
    const clunkGain = ctx.createGain();
    clunkGain.gain.setValueAtTime(0.45, clunkTime);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, clunkTime + 0.11);
    clunkOsc.connect(clunkGain);
    clunkGain.connect(dest);
    clunkOsc.start(clunkTime);
    clunkOsc.stop(clunkTime + 0.12);
  }

  public scheduleMarginBell(ctx: BaseAudioContext, dest: AudioNode, time: number): void {
    const partials = [
      { freq: 2480, amp: 0.22, decay: 0.95 },
      { freq: 4965, amp: 0.12, decay: 0.55 },
      { freq: 7420, amp: 0.05, decay: 0.3 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(p.amp, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, time + p.decay);
      osc.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + p.decay + 0.02);
    }
  }

  public scheduleAmbientTrack(
    ctx: BaseAudioContext,
    dest: AudioNode,
    option: AmbientSoundOption,
    durationSec: number
  ): void {
    if (option === 'none') return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * Math.min(durationSec + 1, 60)));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink/brownish warmth
      lastOut = (lastOut + 0.03 * white) / 1.03;
      const crackle = option === 'room' && Math.random() < 0.0004 ? (Math.random() - 0.5) * 0.25 : 0;
      data[i] = lastOut * (option === 'rain' ? 1.8 : 0.85) + crackle;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = option === 'rain' ? 1450 : 620;

    const gain = ctx.createGain();
    gain.gain.value = option === 'rain' ? 0.12 : 0.09;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(0);
    src.stop(durationSec + 0.5);
  }
}

export const soundEngine = new MechanicalSoundEngine();
