// Procedural Web Audio API Winter Music Box & Tactile Foley Engine
// Zero external audio assets needed — crisp celesta chimes + warm hall reverb.

const NOTE_FREQ: Record<string, number> = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
};

// Gentle music-box arrangement of Silent Night + Winter Nocturne
const MELODY_SEQ: Array<[string | null, string | null, number]> = [
  ['G4', 'C4', 1.5],
  ['A4', null, 0.5],
  ['G4', 'G4', 1.0],
  ['E4', 'C4', 2.8],

  ['G4', 'C4', 1.5],
  ['A4', null, 0.5],
  ['G4', 'G4', 1.0],
  ['E4', 'C4', 2.8],

  ['D5', 'G4', 2.0],
  ['D5', null, 1.0],
  ['B4', 'G4', 2.8],

  ['C5', 'C4', 2.0],
  ['C5', null, 1.0],
  ['G4', 'E4', 2.8],

  ['A4', 'F4', 2.0],
  ['A4', null, 1.0],
  ['C5', 'F4', 1.5],
  ['B4', null, 0.5],
  ['A4', 'C4', 1.0],
  ['G4', 'C4', 1.5],
  ['A4', null, 0.5],
  ['G4', 'G4', 1.0],
  ['E4', 'C4', 2.8],

  ['D5', 'G4', 2.0],
  ['D5', null, 1.0],
  ['F5', 'G4', 1.5],
  ['D5', null, 0.5],
  ['B4', 'G4', 1.0],
  ['C5', 'C4', 2.6],
  ['E5', 'G4', 2.8],

  ['C5', 'C4', 1.5],
  ['G4', null, 0.5],
  ['E4', 'C4', 1.0],
  ['G4', 'G4', 1.5],
  ['F4', null, 0.5],
  ['D4', 'G4', 1.0],
  ['C4', 'C4', 3.6],
  [null, null, 1.5],
];

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

class WinterSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private musicEnabled = false;
  private timerId: number | null = null;
  private stepIdx = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;

      // Synthesize a lush, warm winter concert-hall impulse response
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 2.4);
      const impulse = this.ctx.createBuffer(2, length, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const decay = Math.pow(1 - i / length, 2.7);
          data[i] = (Math.random() * 2 - 1) * decay * 0.45;
        }
      }
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = impulse;

      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.36;
      const dryGain = this.ctx.createGain();
      dryGain.gain.value = 0.78;

      this.masterGain.connect(dryGain);
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      dryGain.connect(this.ctx.destination);
      wetGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playCelestaNote(freq: number, volume = 0.14, duration = 2.0, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Subtle bell overtone (2x harmonic) for celesta music-box sparkle
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.16, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.45);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.ensureContext();
      this.scheduleNextNote();
    } else if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    return this.musicEnabled;
  }

  public isMusicOn(): boolean {
    return this.musicEnabled;
  }

  private scheduleNextNote = (): void => {
    if (!this.musicEnabled) return;
    const [melody, bass, beats] = MELODY_SEQ[this.stepIdx];
    this.stepIdx = (this.stepIdx + 1) % MELODY_SEQ.length;

    if (melody && NOTE_FREQ[melody]) {
      this.playCelestaNote(NOTE_FREQ[melody] * 2, 0.095, 2.3);
    }
    if (bass && NOTE_FREQ[bass]) {
      this.playCelestaNote(NOTE_FREQ[bass], 0.055, 2.6);
    }

    const beatMs = 460;
    this.timerId = window.setTimeout(this.scheduleNextNote, beats * beatMs);
  };

  /** Soft crystalline glass chime scaled by height ratio when hovering/selecting an ornament */
  public playOrnamentChime(heightRatio = 0.5): void {
    if (!this.musicEnabled) return;
    const idx = Math.min(
      PENTATONIC.length - 1,
      Math.max(0, Math.floor(heightRatio * PENTATONIC.length))
    );
    this.playCelestaNote(PENTATONIC[idx], 0.08, 1.3);
  }

  /** Warm arpeggiated chord when unwrapping a gift or placing a new ornament */
  public playUnwrapChord(): void {
    if (!this.musicEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playCelestaNote(f, 0.085, 1.9, i * 0.075);
    });
  }

  /** Shimmering ascending harp glissando for the Crowning Star Wish Spectacle */
  public playWishGlissando(): void {
    if (!this.musicEnabled) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    scale.forEach((f, i) => {
      this.playCelestaNote(f, 0.09, 2.2, i * 0.06);
    });
  }

  public playSnowShimmer(): void {
    if (!this.musicEnabled) return;
    [1318.51, 1174.66, 1046.5, 880.0].forEach((f, i) => {
      this.playCelestaNote(f, 0.055, 1.4, i * 0.055);
    });
  }
}

export const soundEngine = new WinterSoundEngine();
