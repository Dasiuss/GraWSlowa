export type SoundName =
  | 'select'
  | 'back'
  | 'solve'
  | 'hint'
  | 'error'
  | 'level'
  | 'final'
  | 'click'
  | 'info';

interface ToneOptions {
  type?: OscillatorType;
  volume?: number;
  slideTo?: number;
  attack?: number;
}

/** Skalapentatoniczna używana przy zaznaczaniu kolejnych kafelków (od C5). */
const SELECT_SCALE = [
  523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32,
  2637.02, 2793.83,
];

const SOLVE_NOTES = [523.25, 659.25, 783.99, 1046.5];
const LEVEL_NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.51];
const FINAL_NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093];

/**
 * Prosty syntezator oparty na WebAudio — bez plików dźwiękowych.
 * KONTEKST audio tworzony jest dopiero przy pierwszej interakcji użytkownika
 * (wymóg przeglądarek mobilnych, zwłaszcza Safari na iOS).
 */
export class SoundEngine {
  enabled = true;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  /** Tworzy/wznawia kontekst audio. Wywołuj w obsłudze gestu użytkownika. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor: typeof AudioContext | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  play(name: SoundName, step = 0): void {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    try {
      switch (name) {
        case 'select': {
          const freq = SELECT_SCALE[Math.min(Math.max(step, 0), SELECT_SCALE.length - 1)];
          this.tone(freq, 0, 0.1, { type: 'triangle', volume: 0.055 });
          this.tone(freq * 2, 0, 0.055, { type: 'sine', volume: 0.016 });
          break;
        }
        case 'back': {
          this.tone(329.63, 0, 0.07, { type: 'triangle', volume: 0.032 });
          break;
        }
        case 'solve': {
          SOLVE_NOTES.forEach((freq, index) => {
            const at = index * 0.075;
            this.tone(freq, at, 0.3, { type: 'triangle', volume: 0.062 });
            this.tone(freq * 2, at, 0.18, { type: 'sine', volume: 0.018 });
          });
          this.tone(261.63, 0.24, 0.4, { type: 'sine', volume: 0.04 });
          break;
        }
        case 'hint': {
          this.tone(880, 0, 0.16, { type: 'sine', volume: 0.05 });
          this.tone(1174.66, 0.09, 0.22, { type: 'triangle', volume: 0.042 });
          this.tone(1760, 0.18, 0.16, { type: 'sine', volume: 0.02 });
          break;
        }
        case 'error': {
          this.tone(196, 0, 0.17, { type: 'triangle', volume: 0.075, slideTo: 148 });
          this.tone(146.83, 0.14, 0.22, { type: 'triangle', volume: 0.065, slideTo: 110 });
          break;
        }
        case 'level': {
          LEVEL_NOTES.forEach((freq, index) => {
            const at = index * 0.105;
            this.tone(freq, at, 0.32, { type: 'triangle', volume: 0.065 });
            this.tone(freq * 2, at, 0.2, { type: 'sine', volume: 0.02 });
          });
          this.tone(523.25, 0.56, 0.55, { type: 'triangle', volume: 0.06 });
          this.tone(659.25, 0.56, 0.55, { type: 'triangle', volume: 0.045 });
          this.tone(783.99, 0.56, 0.55, { type: 'triangle', volume: 0.045 });
          break;
        }
        case 'final': {
          FINAL_NOTES.forEach((freq, index) => {
            const at = index * 0.115;
            this.tone(freq, at, 0.34, { type: 'triangle', volume: 0.062 });
            this.tone(freq * 2, at, 0.22, { type: 'sine', volume: 0.018 });
          });
          const chordAt = 0.86;
          this.tone(523.25, chordAt, 0.8, { type: 'triangle', volume: 0.058 });
          this.tone(659.25, chordAt, 0.8, { type: 'triangle', volume: 0.05 });
          this.tone(783.99, chordAt, 0.8, { type: 'triangle', volume: 0.05 });
          this.tone(1046.5, chordAt, 0.95, { type: 'sine', volume: 0.05 });
          this.tone(261.63, chordAt, 0.9, { type: 'sine', volume: 0.045 });
          break;
        }
        case 'click': {
          this.tone(659.25, 0, 0.055, { type: 'triangle', volume: 0.04 });
          break;
        }
        case 'info': {
          this.tone(523.25, 0, 0.11, { type: 'sine', volume: 0.042 });
          this.tone(659.25, 0.085, 0.16, { type: 'sine', volume: 0.042 });
          break;
        }
      }
    } catch {
      // Dźwięk jest dodatkiem — jego brak nie może psuć gry.
    }
  }

  private tone(freq: number, startOffset: number, duration: number, options: ToneOptions = {}): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const { type = 'sine', volume = 0.06, slideTo, attack = 0.008 } = options;

    const t0 = ctx.currentTime + startOffset;
    const end = t0 + duration;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), end);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t0 + Math.min(attack, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(end + 0.04);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
  }
}
