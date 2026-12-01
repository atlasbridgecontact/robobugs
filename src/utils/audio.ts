import { BugShape, GadgetId, PetId, ZoneToyVariant } from '../types/game';

// Sensory-friendly audio engine:
// - Live WebAudio 32-bar evolving warm marimba, felt chord pad & breeze melody
// - Gentle master compressor + lowpass warmth filter + smooth fade/voice-ducking
// - Clean 44.1kHz cartoon sound effects (boinks, snores, quacks, chases, bug chirps)
// - Cheerful modern female AI voice ("Ava") via /api/tts with memory cache

const SAMPLE_RATE = 44100;

interface NoteSpec {
  start: number;
  dur: number;
  freqStart: number;
  freqEnd?: number;
  wave?: 'sine' | 'triangle' | 'squawk' | 'kalimba';
  vol?: number;
}

function renderSamples(notes: NoteSpec[], totalDuration: number): Float32Array {
  const totalSamples = Math.floor(SAMPLE_RATE * totalDuration);
  const buf = new Float32Array(totalSamples);

  for (const n of notes) {
    const sStart = Math.floor(n.start * SAMPLE_RATE);
    const sCount = Math.floor(n.dur * SAMPLE_RATE);
    const f0 = n.freqStart;
    const f1 = n.freqEnd ?? f0;
    const vol = n.vol ?? 0.36;
    const wave = n.wave ?? 'triangle';

    let phase = 0;
    for (let i = 0; i < sCount; i++) {
      const idx = sStart + i;
      if (idx >= totalSamples) break;
      const p = i / sCount;
      const freq = f0 + (f1 - f0) * p;
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;

      const attack = Math.min(1, i / (SAMPLE_RATE * 0.014));
      const decay = wave === 'kalimba' ? Math.pow(1 - p, 2.3) : Math.pow(1 - p, 1.35);

      let sample = 0;
      if (wave === 'sine') {
        sample = Math.sin(phase);
      } else if (wave === 'kalimba') {
        // Warm wooden marimba / kalimba pluck
        sample =
          0.78 * Math.sin(phase) +
          0.17 * Math.sin(phase * 2) * Math.pow(1 - p, 3.2) +
          0.05 * Math.sin(phase * 3) * Math.pow(1 - p, 4.5);
      } else if (wave === 'squawk') {
        const vib = Math.sin(i * 0.0075) * 0.3;
        sample =
          0.62 * Math.sin(phase + vib) +
          0.26 * Math.sin(phase * 2 + vib) +
          0.12 * Math.sin(phase * 3);
      } else {
        sample = 0.8 * Math.sin(phase) + 0.2 * Math.sin(phase * 2);
      }

      buf[idx] += sample * vol * attack * decay;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    buf[i] = Math.tanh(buf[i] * 0.9);
  }
  return buf;
}

function encodeWavDataUri(samples: Float32Array): string {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

// MIDI note number -> Hz helper for our cozy 32-bar background soundtrack
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Warm 32-bar evolving soundtrack at 78 BPM (step = 8th note = ~0.3846s)
// Total cycle = 32 bars * 8 eighth-notes = 256 steps (~98 seconds before even repeating,
// plus subtle harmonic/passing-note variations on each cycle so it stays fresh and calming).
const STEP_SECONDS = 60 / 78 / 2; // ~0.3846s per eighth-note
const TOTAL_STEPS = 256;

interface BarArrangement {
  // Warm low/mid felt pad chord (MIDI notes)
  chord: number[];
  // Optional gentle bass anchor on beat 1 & beat 3
  bass: number;
  // 8 eighth-note slots for marimba melody (null = gentle breathing rest)
  melody: (number | null)[];
  // Optional alternate melody variation for later cycles
  altMelody?: (number | null)[];
}

// MIDI reference:
// C3=48, D3=50, E3=52, F3=53, G3=55, A3=57, B3=59
// C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71
// C5=72, D5=74, E5=76, G5=79
const SONG_BARS: BarArrangement[] = [
  // --- Section A: "Sunny Meadow Porch" (Bars 1-8) ---
  { bass: 48, chord: [60, 64, 67, 71], melody: [64, null, 67, null, 72, null, 71, 67], altMelody: [64, null, 67, 69, 72, null, 67, null] },
  { bass: 47, chord: [59, 62, 67, 69], melody: [69, null, 67, null, 64, null, null, null] },
  { bass: 45, chord: [57, 60, 64, 67], melody: [60, null, 64, null, 67, null, 69, 67] },
  { bass: 40, chord: [55, 59, 64, 67], melody: [64, null, 62, null, null, null, null, null] },
  { bass: 41, chord: [53, 57, 60, 64], melody: [65, null, 64, null, 60, null, 62, 64], altMelody: [65, null, 69, null, 67, null, 64, null] },
  { bass: 40, chord: [55, 60, 64, 67], melody: [67, null, 64, null, 60, null, null, null] },
  { bass: 38, chord: [53, 57, 60, 64], melody: [62, null, 64, null, 65, null, 69, null] },
  { bass: 43, chord: [55, 60, 62, 65], melody: [67, null, null, 65, 62, null, null, null] },

  // --- Section B: "Garden Breeze" (Bars 9-16) ---
  { bass: 41, chord: [57, 60, 64, 69], melody: [69, null, 67, null, 65, null, 64, null] },
  { bass: 43, chord: [59, 62, 67, 71], melody: [67, null, 69, null, 71, null, null, null] },
  { bass: 40, chord: [55, 59, 64, 67], melody: [72, null, 71, null, 67, null, 64, null], altMelody: [72, null, 69, null, 67, null, 64, null] },
  { bass: 45, chord: [57, 60, 64, 69], melody: [69, null, 67, null, 64, null, null, null] },
  { bass: 38, chord: [53, 57, 60, 64], melody: [65, null, 64, 62, 60, null, 62, null] },
  { bass: 43, chord: [55, 60, 62, 67], melody: [64, null, 67, null, 62, null, null, null] },
  { bass: 48, chord: [60, 64, 67, 74], melody: [64, null, 67, null, 72, null, null, null] },
  { bass: 48, chord: [60, 64, 69, 72], melody: [null, null, 67, null, 64, null, null, null] },

  // --- Section C: "Cloud Float" (Spacious calm breath, Bars 17-24) ---
  { bass: 45, chord: [57, 60, 64, 71], melody: [72, null, null, null, 69, null, 67, null] },
  { bass: 41, chord: [57, 60, 64, 69], melody: [65, null, null, null, 64, null, null, null] },
  { bass: 48, chord: [60, 64, 67, 71], melody: [67, null, 69, null, 72, null, null, null], altMelody: [67, null, 71, null, 72, null, 74, null] },
  { bass: 43, chord: [59, 62, 67, 69], melody: [71, null, null, null, 67, null, null, null] },
  { bass: 38, chord: [53, 57, 60, 64], melody: [69, null, 67, null, 65, null, 64, null] },
  { bass: 40, chord: [55, 59, 64, 67], melody: [64, null, null, null, 62, null, null, null] },
  { bass: 41, chord: [53, 57, 60, 64], melody: [60, null, 62, null, 64, null, 67, null] },
  { bass: 43, chord: [55, 60, 62, 69], melody: [65, null, 64, null, 62, null, null, null] },

  // --- Section D: "Starry Home" (Peaceful resolution, Bars 25-32) ---
  { bass: 48, chord: [60, 64, 67, 74], melody: [64, null, 67, null, 71, null, 72, null] },
  { bass: 48, chord: [60, 65, 69, 72], melody: [69, null, null, 67, 65, null, 64, null] },
  { bass: 48, chord: [60, 64, 67, 71], melody: [67, null, 64, null, 62, null, 60, null] },
  { bass: 47, chord: [59, 62, 67, 69], melody: [62, null, 64, null, 67, null, null, null] },
  { bass: 45, chord: [57, 60, 64, 67], melody: [69, null, 67, null, 64, null, 62, null] },
  { bass: 38, chord: [53, 57, 62, 64], melody: [60, null, 62, null, 64, null, null, null] },
  { bass: 43, chord: [55, 60, 65, 69], melody: [65, null, 64, null, 62, null, null, null] },
  { bass: 48, chord: [60, 64, 67, 74], melody: [60, null, null, null, null, null, null, null] },
];

const TARGET_MUSIC_GAIN = 0.25;
const DUCKED_MUSIC_GAIN = 0.065;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sampleCache: Map<string, Float32Array> = new Map();
  private dataUriCache: Map<string, string> = new Map();
  private audioUnlocked = false;

  // WebAudio SFX master chain (prevents clipping when multiple sounds trigger)
  private sfxMasterGain: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;

  // Warm evolving WebAudio music scheduler state
  private musicMasterGain: GainNode | null = null;
  private musicWarmthFilter: BiquadFilterNode | null = null;
  private musicSchedulerTimer: ReturnType<typeof setInterval> | null = null;
  private musicSessionToken = 0;
  private musicStepIndex = 0;
  private musicCycleCount = 0;
  private musicNextStepTime = 0;
  private isMusicPlaying = false;
  private musicDesired = false;
  private isSpeechDucking = false;

  // Active speech & chirp state
  private speechToken = 0;
  private activeSpeechAudio: HTMLAudioElement | null = null;
  private speechCache: Map<string, string> = new Map();
  private pendingSpeechFetches: Map<string, Promise<string>> = new Map();
  private chirpFinishTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const prime = () => {
        this.unlock();
      };
      window.addEventListener('click', prime, { passive: true });
      window.addEventListener('touchend', prime, { passive: true });
      window.addEventListener('pointerdown', prime, { passive: true });
      window.addEventListener('keydown', prime, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return null;

    if (!this.sfxCompressor) {
      try {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(4, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.005, this.ctx.currentTime);
        comp.release.setValueAtTime(0.15, this.ctx.currentTime);

        const sfxGain = this.ctx.createGain();
        sfxGain.gain.setValueAtTime(0.9, this.ctx.currentTime);
        sfxGain.connect(comp);
        comp.connect(this.ctx.destination);

        this.sfxMasterGain = sfxGain;
        this.sfxCompressor = comp;
      } catch {
        // ignore
      }
    }

    if (!this.musicMasterGain) {
      try {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, this.ctx.currentTime);
        filter.Q.setValueAtTime(0.5, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

        filter.connect(gain);
        gain.connect(this.ctx.destination);

        this.musicWarmthFilter = filter;
        this.musicMasterGain = gain;
      } catch {
        // ignore
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const finishUnlock = () => {
      if (!this.audioUnlocked && ctx.state === 'running') {
        try {
          const buf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start(0);
          this.audioUnlocked = true;
        } catch {
          // ignore
        }
      }
      if (this.musicDesired && !this.isMusicPlaying) {
        this.startAmbientMusic();
      }
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(finishUnlock)
        .catch(() => {});
    } else {
      finishUnlock();
    }
  }

  private playSound(
    key: string,
    notes: NoteSpec[],
    totalDuration: number,
    vol = 0.78
  ): void {
    if (typeof window === 'undefined') return;

    let samples = this.sampleCache.get(key);
    if (!samples) {
      samples = renderSamples(notes, totalDuration);
      this.sampleCache.set(key, samples);
    }

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'running') {
      try {
        const audioBuf = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
        audioBuf.getChannelData(0).set(samples);
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        src.connect(gain);
        gain.connect(this.sfxMasterGain ?? ctx.destination);
        src.start(0);
        return;
      } catch {
        // fall through
      }
    }

    try {
      let uri = this.dataUriCache.get(key);
      if (!uri) {
        uri = encodeWavDataUri(samples);
        this.dataUriCache.set(key, uri);
      }
      const audio = new Audio(uri);
      audio.volume = Math.min(1, vol * 0.85);
      audio.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  public playCollectSpark(enabled: boolean, comboIndex = 0): void {
    if (!enabled) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = comboIndex % pentatonic.length;
    const freq = pentatonic[idx];
    this.playSound(
      `spark-${idx}`,
      [
        { start: 0, dur: 0.24, freqStart: freq, freqEnd: freq * 1.12, wave: 'kalimba', vol: 0.45 },
        { start: 0.04, dur: 0.2, freqStart: freq * 1.5, wave: 'sine', vol: 0.24 },
      ],
      0.3
    );
  }

  public playBugDiscovery(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'discovery',
      [
        { start: 0, dur: 0.2, freqStart: 523.25, wave: 'kalimba', vol: 0.44 },
        { start: 0.07, dur: 0.2, freqStart: 659.25, wave: 'kalimba', vol: 0.44 },
        { start: 0.14, dur: 0.22, freqStart: 783.99, wave: 'kalimba', vol: 0.45 },
        { start: 0.22, dur: 0.42, freqStart: 1046.5, wave: 'kalimba', vol: 0.5 },
      ],
      0.7
    );
  }

  public playQuizWin(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'quiz-win',
      [
        { start: 0, dur: 0.16, freqStart: 587.33, wave: 'kalimba', vol: 0.46 },
        { start: 0.07, dur: 0.16, freqStart: 739.99, wave: 'kalimba', vol: 0.46 },
        { start: 0.14, dur: 0.18, freqStart: 880.0, wave: 'kalimba', vol: 0.46 },
        { start: 0.22, dur: 0.44, freqStart: 1174.66, wave: 'kalimba', vol: 0.52 },
      ],
      0.7
    );
  }

  public playPurchase(enabled: boolean): void {
    this.playGiftOpen(enabled);
  }

  public playGiftOpen(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'gift-open',
      [
        { start: 0, dur: 0.12, freqStart: 523.25, freqEnd: 659.25, wave: 'kalimba', vol: 0.44 },
        { start: 0.09, dur: 0.14, freqStart: 783.99, wave: 'kalimba', vol: 0.46 },
        { start: 0.18, dur: 0.16, freqStart: 987.77, wave: 'kalimba', vol: 0.48 },
        { start: 0.26, dur: 0.36, freqStart: 1318.5, wave: 'sine', vol: 0.36 },
      ],
      0.66
    );
  }

  public playUiPop(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'ui-pop',
      [{ start: 0, dur: 0.08, freqStart: 420, freqEnd: 740, wave: 'sine', vol: 0.3 }],
      0.1,
      0.55
    );
  }

  public playGentleBump(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'bump',
      [
        { start: 0, dur: 0.16, freqStart: 270, freqEnd: 135, wave: 'squawk', vol: 0.4 },
        { start: 0.08, dur: 0.22, freqStart: 210, freqEnd: 390, wave: 'triangle', vol: 0.36 },
      ],
      0.34
    );
  }

  public playWallBonk(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'wall-bonk',
      [
        { start: 0, dur: 0.1, freqStart: 175, freqEnd: 115, wave: 'sine', vol: 0.26 },
        { start: 0.04, dur: 0.09, freqStart: 140, freqEnd: 210, wave: 'triangle', vol: 0.2 },
      ],
      0.16,
      0.52
    );
  }

  public playHop(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'hop',
      [
        { start: 0, dur: 0.16, freqStart: 280, freqEnd: 690, wave: 'sine', vol: 0.42 },
        { start: 0.08, dur: 0.1, freqStart: 540, freqEnd: 760, wave: 'triangle', vol: 0.24 },
      ],
      0.24
    );
  }

  public playFootStep(enabled: boolean, stepIdx = 0): void {
    if (!enabled) return;
    const f = stepIdx % 2 === 0 ? 155 : 175;
    this.playSound(
      `step-${stepIdx % 2}`,
      [{ start: 0, dur: 0.045, freqStart: f, freqEnd: f * 0.72, wave: 'sine', vol: 0.09 }],
      0.055,
      0.32
    );
  }

  public playPortalTravel(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'portal',
      [
        { start: 0, dur: 0.2, freqStart: 440, wave: 'kalimba', vol: 0.38 },
        { start: 0.06, dur: 0.2, freqStart: 554.37, wave: 'kalimba', vol: 0.38 },
        { start: 0.12, dur: 0.24, freqStart: 659.25, wave: 'kalimba', vol: 0.4 },
        { start: 0.18, dur: 0.35, freqStart: 880, wave: 'kalimba', vol: 0.42 },
      ],
      0.56
    );
  }

  public playBotChaseAlert(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'bot-chase',
      [
        { start: 0, dur: 0.09, freqStart: 440, freqEnd: 620, wave: 'squawk', vol: 0.32 },
        { start: 0.08, dur: 0.12, freqStart: 620, freqEnd: 760, wave: 'triangle', vol: 0.32 },
      ],
      0.24,
      0.62
    );
  }

  public playBotNapStun(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'bot-nap-stun',
      [
        { start: 0, dur: 0.16, freqStart: 780, freqEnd: 320, wave: 'sine', vol: 0.44 },
        { start: 0.14, dur: 0.18, freqStart: 480, freqEnd: 170, wave: 'squawk', vol: 0.42 },
        { start: 0.34, dur: 0.24, freqStart: 150, freqEnd: 195, wave: 'squawk', vol: 0.34 },
        { start: 0.56, dur: 0.2, freqStart: 523.25, wave: 'kalimba', vol: 0.32 },
      ],
      0.8
    );
  }

  public playGadget(enabled: boolean, gadget: GadgetId): void {
    if (!enabled) return;
    if (gadget === 'bubble') {
      this.playSound(
        'gadget-bubble',
        [
          { start: 0, dur: 0.12, freqStart: 300, freqEnd: 740, wave: 'sine', vol: 0.42 },
          { start: 0.08, dur: 0.14, freqStart: 440, freqEnd: 940, wave: 'sine', vol: 0.4 },
          { start: 0.16, dur: 0.14, freqStart: 580, freqEnd: 1120, wave: 'sine', vol: 0.34 },
        ],
        0.34
      );
    } else if (gadget === 'slime') {
      this.playSound(
        'gadget-slime',
        [
          { start: 0, dur: 0.22, freqStart: 250, freqEnd: 95, wave: 'squawk', vol: 0.42 },
          { start: 0.07, dur: 0.2, freqStart: 190, freqEnd: 330, wave: 'sine', vol: 0.36 },
        ],
        0.32
      );
    } else if (gadget === 'chicken') {
      this.playSound(
        'gadget-chicken',
        [
          { start: 0, dur: 0.15, freqStart: 620, freqEnd: 510, wave: 'squawk', vol: 0.44 },
          { start: 0.12, dur: 0.28, freqStart: 560, freqEnd: 260, wave: 'squawk', vol: 0.46 },
        ],
        0.44
      );
    } else if (gadget === 'boing') {
      this.playSound(
        'gadget-boing',
        [
          { start: 0, dur: 0.26, freqStart: 200, freqEnd: 760, wave: 'triangle', vol: 0.46 },
          { start: 0.12, dur: 0.22, freqStart: 380, freqEnd: 920, wave: 'sine', vol: 0.38 },
        ],
        0.38
      );
    }
  }

  public playPetSound(enabled: boolean, pet: PetId): void {
    if (!enabled) return;
    if (pet === 'duckbot') {
      this.playSound(
        'pet-duck',
        [
          { start: 0, dur: 0.1, freqStart: 520, freqEnd: 410, wave: 'squawk', vol: 0.42 },
          { start: 0.12, dur: 0.12, freqStart: 560, freqEnd: 430, wave: 'squawk', vol: 0.42 },
        ],
        0.26
      );
    } else if (pet === 'slimecube') {
      this.playSound(
        'pet-slime',
        [
          { start: 0, dur: 0.14, freqStart: 220, freqEnd: 420, wave: 'sine', vol: 0.4 },
          { start: 0.08, dur: 0.12, freqStart: 420, freqEnd: 260, wave: 'sine', vol: 0.36 },
        ],
        0.24
      );
    } else if (pet === 'toast') {
      this.playSound(
        'pet-toast',
        [
          { start: 0, dur: 0.08, freqStart: 380, freqEnd: 820, wave: 'triangle', vol: 0.4 },
          { start: 0.09, dur: 0.16, freqStart: 880, wave: 'kalimba', vol: 0.38 },
        ],
        0.26
      );
    } else {
      this.playBugWave(enabled, 1);
    }
  }

  public playTestSound(): void {
    this.unlock();
    this.playSound(
      'test-sound',
      [
        { start: 0, dur: 0.22, freqStart: 523.25, wave: 'kalimba', vol: 0.48 },
        { start: 0.11, dur: 0.22, freqStart: 659.25, wave: 'kalimba', vol: 0.48 },
        { start: 0.22, dur: 0.36, freqStart: 783.99, wave: 'kalimba', vol: 0.52 },
      ],
      0.6
    );
  }

  public playSpringPad(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'spring-pad',
      [
        { start: 0, dur: 0.32, freqStart: 240, freqEnd: 880, wave: 'sine', vol: 0.44 },
        { start: 0.08, dur: 0.26, freqStart: 440, freqEnd: 1046.5, wave: 'kalimba', vol: 0.36 },
      ],
      0.38
    );
  }

  public playCratePop(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'crate-pop',
      [
        { start: 0, dur: 0.1, freqStart: 320, freqEnd: 620, wave: 'sine', vol: 0.44 },
        { start: 0.06, dur: 0.18, freqStart: 659.25, wave: 'kalimba', vol: 0.44 },
        { start: 0.13, dur: 0.22, freqStart: 880.0, wave: 'kalimba', vol: 0.46 },
        { start: 0.2, dur: 0.3, freqStart: 1046.5, wave: 'kalimba', vol: 0.48 },
      ],
      0.52
    );
  }

  public playTurboStar(enabled: boolean): void {
    if (!enabled) return;
    this.playSound(
      'turbo-star',
      [
        { start: 0, dur: 0.14, freqStart: 523.25, wave: 'kalimba', vol: 0.42 },
        { start: 0.06, dur: 0.14, freqStart: 659.25, wave: 'kalimba', vol: 0.44 },
        { start: 0.12, dur: 0.16, freqStart: 783.99, wave: 'kalimba', vol: 0.46 },
        { start: 0.18, dur: 0.32, freqStart: 1174.66, wave: 'sine', vol: 0.42 },
      ],
      0.52
    );
  }

  public playToyReaction(enabled: boolean, variant?: ZoneToyVariant): void {
    if (!enabled) return;
    if (variant === 'giantDucky') {
      this.playSound(
        'toy-ducky',
        [
          { start: 0, dur: 0.11, freqStart: 540, freqEnd: 460, wave: 'squawk', vol: 0.44 },
          { start: 0.13, dur: 0.15, freqStart: 580, freqEnd: 420, wave: 'squawk', vol: 0.44 },
        ],
        0.3
      );
    } else if (variant === 'fridgeFizz' || variant === 'bubbleTub') {
      this.playSound(
        `toy-${variant}`,
        [
          { start: 0, dur: 0.1, freqStart: 360, freqEnd: 780, wave: 'sine', vol: 0.42 },
          { start: 0.07, dur: 0.1, freqStart: 480, freqEnd: 960, wave: 'sine', vol: 0.4 },
          { start: 0.14, dur: 0.12, freqStart: 620, freqEnd: 1180, wave: 'sine', vol: 0.36 },
        ],
        0.3
      );
    } else if (variant === 'gearHorn') {
      this.playSound(
        'toy-gearhorn',
        [
          { start: 0, dur: 0.16, freqStart: 440, freqEnd: 523.25, wave: 'squawk', vol: 0.38 },
          { start: 0.12, dur: 0.24, freqStart: 659.25, wave: 'kalimba', vol: 0.44 },
        ],
        0.38
      );
    } else if (variant === 'frogTrampoline' || variant === 'jackBox') {
      this.playSound(
        `toy-${variant}`,
        [
          { start: 0, dur: 0.18, freqStart: 260, freqEnd: 680, wave: 'triangle', vol: 0.44 },
          { start: 0.12, dur: 0.24, freqStart: 783.99, wave: 'kalimba', vol: 0.42 },
        ],
        0.38
      );
    } else {
      this.playSound(
        'toy-flowerbell',
        [
          { start: 0, dur: 0.22, freqStart: 659.25, wave: 'kalimba', vol: 0.42 },
          { start: 0.07, dur: 0.24, freqStart: 783.99, wave: 'kalimba', vol: 0.42 },
          { start: 0.14, dur: 0.3, freqStart: 1046.5, wave: 'kalimba', vol: 0.44 },
        ],
        0.46
      );
    }
  }

  public playBugWave(enabled: boolean, index = 0): void {
    if (!enabled) return;
    const notes = [523.25, 587.33, 659.25, 783.99];
    const base = notes[index % notes.length];
    this.playSound(
      `bug-wave-${index % notes.length}`,
      [
        { start: 0, dur: 0.14, freqStart: base, freqEnd: base * 1.12, wave: 'kalimba', vol: 0.38 },
        { start: 0.09, dur: 0.2, freqStart: base * 1.25, wave: 'kalimba', vol: 0.42 },
      ],
      0.32
    );
  }

  public playBugShapeVoice(enabled: boolean, shape: BugShape, index = 0): void {
    if (!enabled) return;
    if (shape === 'bee' || shape === 'dragonfly' || shape === 'butterfly') {
      this.playSound(
        `bug-buzz-${shape}`,
        [
          { start: 0, dur: 0.1, freqStart: 420, freqEnd: 580, wave: 'squawk', vol: 0.28 },
          { start: 0.09, dur: 0.14, freqStart: 580, freqEnd: 740, wave: 'kalimba', vol: 0.36 },
        ],
        0.26
      );
    } else if (shape === 'grasshopper' || shape === 'cricket') {
      this.playSound(
        `bug-hop-${shape}`,
        [
          { start: 0, dur: 0.11, freqStart: 360, freqEnd: 720, wave: 'triangle', vol: 0.34 },
          { start: 0.1, dur: 0.14, freqStart: 783.99, wave: 'kalimba', vol: 0.34 },
        ],
        0.26
      );
    } else if (shape === 'caterpillar' || shape === 'snail' || shape === 'roboroly') {
      this.playSound(
        `bug-boop-${shape}`,
        [
          { start: 0, dur: 0.09, freqStart: 330, freqEnd: 480, wave: 'sine', vol: 0.34 },
          { start: 0.09, dur: 0.12, freqStart: 480, freqEnd: 620, wave: 'sine', vol: 0.36 },
        ],
        0.24
      );
    } else {
      this.playBugWave(enabled, index);
    }
  }

  // Smoothly lower/restore background music while Ava is reading facts
  private setMusicDucking(duck: boolean): void {
    this.isSpeechDucking = duck;
    if (!this.ctx || !this.musicMasterGain || !this.isMusicPlaying) return;
    const now = this.ctx.currentTime;
    const target = duck ? DUCKED_MUSIC_GAIN : TARGET_MUSIC_GAIN;
    try {
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(target, now + (duck ? 0.25 : 0.65));
    } catch {
      // ignore
    }
  }

  // Warm Evolving WebAudio Soundtrack (Marimba, Felt Pad Chords & Breeze Harmony)
  public setAmbientMusic(enabled: boolean): void {
    this.musicDesired = enabled;
    if (enabled) {
      if (!this.isMusicPlaying) {
        this.startAmbientMusic();
      }
    } else {
      this.stopAmbientMusic();
    }
  }

  private scheduleMusicNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    role: 'marimba' | 'pad' | 'bass' | 'shimmer'
  ): void {
    if (!this.musicWarmthFilter) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    let osc2: OscillatorNode | null = null;
    let env2: GainNode | null = null;

    if (role === 'marimba') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      // Soft wooden overtone bloom
      osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      env2 = ctx.createGain();
      env2.gain.setValueAtTime(0.0001, startTime);
      env2.gain.linearRampToValueAtTime(peakGain * 0.16, startTime + 0.018);
      env2.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.45, duration * 0.55));
      osc2.connect(env2);
      env2.connect(this.musicWarmthFilter);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    } else if (role === 'pad') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    } else if (role === 'bass') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    } else {
      // Airy breeze chime shimmer
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    }

    osc.connect(env);
    env.connect(this.musicWarmthFilter);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
    if (osc2) {
      osc2.start(startTime);
      osc2.stop(startTime + duration + 0.05);
    }
  }

  private scheduleStep(ctx: AudioContext, stepIdx: number, cycle: number, time: number): void {
    const barIdx = Math.floor(stepIdx / 8) % SONG_BARS.length;
    const subStep = stepIdx % 8;
    const bar = SONG_BARS[barIdx];

    // Subtle harmonic pad on bar downbeat (every 8 steps = ~3.08s per bar)
    if (subStep === 0) {
      this.scheduleMusicNote(ctx, midiToFreq(bar.bass), time, STEP_SECONDS * 7.6, 0.22, 'bass');
      const padDuration = STEP_SECONDS * 7.8;
      bar.chord.forEach((midi, idx) => {
        // Gentle strum stagger (12ms per voice) for a warm acoustic harp/felt-piano pad feel
        this.scheduleMusicNote(
          ctx,
          midiToFreq(midi),
          time + idx * 0.015,
          padDuration,
          0.085,
          'pad'
        );
      });
    } else if (subStep === 4) {
      // Soft secondary thumb-bass pulse on beat 3 (half-bar) for gentle forward sway
      this.scheduleMusicNote(
        ctx,
        midiToFreq(bar.bass + 7),
        time,
        STEP_SECONDS * 3.6,
        0.11,
        'bass'
      );
    }

    // Marimba melody (use alternate phrasing on odd cycles for living variation)
    const useAlt = cycle % 2 === 1 && bar.altMelody;
    const activeMelody = useAlt ? bar.altMelody! : bar.melody;
    const melMidi = activeMelody[subStep];
    if (melMidi !== null) {
      const humanize = subStep === 0 ? 1.0 : subStep % 2 === 0 ? 0.88 : 0.76;
      this.scheduleMusicNote(
        ctx,
        midiToFreq(melMidi),
        time,
        STEP_SECONDS * 2.7,
        0.22 * humanize,
        'marimba'
      );
    }

    // Gentle airy breeze sparkle on sparse off-beats in Sections B & D
    const inSparkleSection = (barIdx >= 8 && barIdx < 16) || barIdx >= 24;
    if (inSparkleSection && subStep === 6 && barIdx % 2 === 0) {
      const shimmerMidi = bar.chord[bar.chord.length - 1] + 12;
      this.scheduleMusicNote(
        ctx,
        midiToFreq(shimmerMidi),
        time + 0.02,
        STEP_SECONDS * 3.2,
        0.05,
        'shimmer'
      );
    }
  }

  private beginScheduler(token: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicMasterGain || !this.musicDesired || token !== this.musicSessionToken) {
      return;
    }

    if (this.musicSchedulerTimer) {
      clearInterval(this.musicSchedulerTimer);
      this.musicSchedulerTimer = null;
    }

    this.isMusicPlaying = true;
    const now = ctx.currentTime;
    const targetGain = this.isSpeechDucking ? DUCKED_MUSIC_GAIN : TARGET_MUSIC_GAIN;
    try {
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(0.0001, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(targetGain, now + 1.0);
    } catch {
      // ignore
    }

    this.musicNextStepTime = now + 0.08;

    const tick = () => {
      if (!this.ctx || !this.musicDesired || token !== this.musicSessionToken) return;
      if (this.ctx.state !== 'running') return;

      // Guard against background tab sleep causing a burst of old steps
      if (this.musicNextStepTime < this.ctx.currentTime - 0.5) {
        this.musicNextStepTime = this.ctx.currentTime + 0.05;
      }

      const lookaheadEnd = this.ctx.currentTime + 0.25;
      while (this.musicNextStepTime < lookaheadEnd) {
        this.scheduleStep(this.ctx, this.musicStepIndex, this.musicCycleCount, this.musicNextStepTime);
        this.musicStepIndex += 1;
        if (this.musicStepIndex >= TOTAL_STEPS) {
          this.musicStepIndex = 0;
          this.musicCycleCount += 1;
        }
        this.musicNextStepTime += STEP_SECONDS;
      }
    };

    tick();
    this.musicSchedulerTimer = setInterval(tick, 90);
  }

  private startAmbientMusic(): void {
    if (typeof window === 'undefined' || !this.musicDesired) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const myToken = ++this.musicSessionToken;

    if (ctx.state === 'running') {
      this.beginScheduler(myToken);
    } else {
      ctx
        .resume()
        .then(() => {
          if (this.musicDesired && myToken === this.musicSessionToken && ctx.state === 'running') {
            this.beginScheduler(myToken);
          }
        })
        .catch(() => {});
    }
  }

  private stopAmbientMusic(): void {
    this.musicSessionToken += 1;
    this.isMusicPlaying = false;
    if (this.musicSchedulerTimer) {
      clearInterval(this.musicSchedulerTimer);
      this.musicSchedulerTimer = null;
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      try {
        this.musicMasterGain.gain.cancelScheduledValues(now);
        this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
        this.musicMasterGain.gain.linearRampToValueAtTime(0.0001, now + 0.32);
      } catch {
        // ignore
      }
    }
  }

  private playChirpPhrase(
    text: string,
    myToken: number,
    onStart?: () => void,
    onEnd?: () => void
  ): void {
    if (myToken !== this.speechToken) {
      this.setMusicDucking(false);
      onEnd?.();
      return;
    }
    const wordCount = Math.max(4, Math.min(10, text.split(/\s+/).length));
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const notes: NoteSpec[] = [];
    for (let i = 0; i < wordCount; i++) {
      const f = scale[(i * 2 + text.charCodeAt(i % text.length)) % scale.length];
      notes.push({
        start: i * 0.11,
        dur: 0.14,
        freqStart: f,
        freqEnd: f * (i % 2 === 0 ? 1.08 : 0.96),
        wave: 'kalimba',
        vol: 0.34,
      });
    }
    const totalDur = wordCount * 0.11 + 0.16;
    this.setMusicDucking(true);
    onStart?.();
    this.playSound(`chirp-${wordCount}-${text.length % 5}`, notes, totalDur, 0.72);
    this.chirpFinishTimer = setTimeout(() => {
      this.chirpFinishTimer = null;
      this.setMusicDucking(false);
      if (myToken === this.speechToken) {
        onEnd?.();
      }
    }, Math.round(totalDur * 1000));
  }

  private async fetchNeuralSpeechUri(text: string): Promise<string> {
    const cached = this.speechCache.get(text);
    if (cached) return cached;

    const inflight = this.pendingSpeechFetches.get(text);
    if (inflight) return inflight;

    const promise = (async () => {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        throw new Error(`Voice server returned ${res.status}`);
      }
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!data.audioBase64) {
        throw new Error('Voice server returned empty audio');
      }
      const mime = data.mimeType || 'audio/mpeg';
      const uri = `data:${mime};base64,${data.audioBase64}`;
      if (this.speechCache.size > 120) {
        const firstKey = this.speechCache.keys().next().value;
        if (firstKey) this.speechCache.delete(firstKey);
      }
      this.speechCache.set(text, uri);
      return uri;
    })().finally(() => {
      this.pendingSpeechFetches.delete(text);
    });

    this.pendingSpeechFetches.set(text, promise);
    return promise;
  }

  public prefetchSpeech(text: string): void {
    const clean = text.trim().slice(0, 360);
    if (!clean || this.speechCache.has(clean)) return;
    void this.fetchNeuralSpeechUri(clean).catch(() => {});
  }

  // Cheerful Natural Female Neural Voice via /api/tts
  public async speakText(
    text: string,
    onLoading?: () => void,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: (message: string) => void
  ): Promise<void> {
    this.stopSpeech();
    this.unlock();
    const myToken = ++this.speechToken;
    const clean = text.trim().slice(0, 360);
    if (!clean) {
      onEnd?.();
      return;
    }

    try {
      let uri = this.speechCache.get(clean);
      if (!uri) {
        onLoading?.();
        uri = await this.fetchNeuralSpeechUri(clean);
      }

      if (myToken !== this.speechToken) {
        return;
      }

      const audio = new Audio(uri);
      audio.volume = 0.96;
      this.activeSpeechAudio = audio;

      let started = false;
      let finished = false;
      const notifyStart = () => {
        if (started || finished || myToken !== this.speechToken) return;
        started = true;
        this.setMusicDucking(true);
        onStart?.();
      };
      const finish = () => {
        if (finished) return;
        finished = true;
        if (this.activeSpeechAudio === audio) {
          this.activeSpeechAudio = null;
        }
        this.setMusicDucking(false);
        if (myToken === this.speechToken) {
          onEnd?.();
        }
      };

      audio.onplay = notifyStart;
      audio.onended = finish;
      audio.onerror = () => {
        if (finished || myToken !== this.speechToken) return;
        finished = true;
        if (this.activeSpeechAudio === audio) {
          this.activeSpeechAudio = null;
        }
        this.playChirpPhrase(clean, myToken, onStart, onEnd);
      };

      try {
        await audio.play();
        notifyStart();
      } catch (playErr) {
        if (myToken !== this.speechToken) return;
        const isNotAllowed =
          playErr instanceof DOMException && playErr.name === 'NotAllowedError';
        if (isNotAllowed) {
          if (this.activeSpeechAudio === audio) {
            this.activeSpeechAudio = null;
          }
          this.setMusicDucking(false);
          onEnd?.();
          return;
        }
        throw playErr;
      }
    } catch (err) {
      if (myToken !== this.speechToken) return;
      this.setMusicDucking(false);
      onError?.(err instanceof Error ? err.message : 'Voice playback unavailable');
      this.playChirpPhrase(clean, myToken, onStart, onEnd);
    }
  }

  public stopSpeech(): void {
    this.speechToken += 1;
    this.setMusicDucking(false);
    if (this.chirpFinishTimer) {
      clearTimeout(this.chirpFinishTimer);
      this.chirpFinishTimer = null;
    }
    if (this.activeSpeechAudio) {
      try {
        this.activeSpeechAudio.pause();
        this.activeSpeechAudio.currentTime = 0;
        this.activeSpeechAudio.src = '';
      } catch {
        // ignore
      }
      this.activeSpeechAudio = null;
    }
  }
}

export const soundEngine = new SoundEngine();

export function speakFact(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  onLoading?: () => void,
  onError?: (message: string) => void
): void {
  void soundEngine.speakText(text, onLoading, onStart, onEnd, onError);
}

export function stopSpeaking(): void {
  soundEngine.stopSpeech();
}
