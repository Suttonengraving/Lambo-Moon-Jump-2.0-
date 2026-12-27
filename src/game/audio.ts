/**
 * Dual Audio Engine for Lambo Moon Jump:
 * - Streaming HTML5 Audio for the official mystical space intro & level soundtracks
 * - Soft, dreamy space-tuned Web Audio API synthesizer for SFX, fall thud, and cute "baa"
 * - Independent Music and SFX mute toggles persisted in localStorage
 */

const SFX_MUTE_KEY = 'lambo_moon_jump_sfx_muted_v2';
const MUSIC_MUTE_KEY = 'lambo_moon_jump_music_muted_v2';

const INTRO_TRACK_URL = '/assets/aistudio/intro_e6aa5aba.mp3';
const LEVEL_TRACK_URL = '/assets/aistudio/level_091be39d.mp3';

type ActiveTrack = 'none' | 'intro' | 'level';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private musicMuted = false;
  private unlocked = false;

  private introAudio: HTMLAudioElement | null = null;
  private levelAudio: HTMLAudioElement | null = null;
  private activeTrack: ActiveTrack = 'none';
  private pendingIntroTimeout: number | null = null;

  constructor() {
    try {
      this.sfxMuted = window.localStorage.getItem(SFX_MUTE_KEY) === '1';
      this.musicMuted = window.localStorage.getItem(MUSIC_MUTE_KEY) === '1';
    } catch {
      this.sfxMuted = false;
      this.musicMuted = false;
    }
  }

  private ensureTracksInitialized(): void {
    if (typeof window === 'undefined') return;
    if (!this.introAudio) {
      const intro = new Audio(INTRO_TRACK_URL);
      intro.loop = true;
      intro.preload = 'auto';
      intro.volume = 0.48;
      this.introAudio = intro;
    }
    if (!this.levelAudio) {
      const level = new Audio(LEVEL_TRACK_URL);
      level.loop = true;
      level.preload = 'auto';
      level.volume = 0.42;
      this.levelAudio = level;
    }
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public toggleSfxMute(): boolean {
    this.sfxMuted = !this.sfxMuted;
    try {
      window.localStorage.setItem(SFX_MUTE_KEY, this.sfxMuted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    if (!this.sfxMuted) {
      this.unlock();
      this.playSoftTone('sine', 523.25, 659.25, 0.14, 0.055);
    }
    return this.sfxMuted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    try {
      window.localStorage.setItem(MUSIC_MUTE_KEY, this.musicMuted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    this.ensureTracksInitialized();
    if (this.musicMuted) {
      this.introAudio?.pause();
      this.levelAudio?.pause();
    } else {
      this.unlock();
      this.syncActiveTrackPlayback();
    }
    return this.musicMuted;
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureTracksInitialized();
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore Web Audio errors
    }

    if (this.activeTrack !== 'none' && !this.musicMuted) {
      this.syncActiveTrackPlayback();
    }
  }

  private cancelPendingIntro(): void {
    if (this.pendingIntroTimeout !== null) {
      window.clearTimeout(this.pendingIntroTimeout);
      this.pendingIntroTimeout = null;
    }
  }

  private syncActiveTrackPlayback(): void {
    if (this.musicMuted || !this.unlocked) return;
    this.ensureTracksInitialized();

    if (this.activeTrack === 'intro' && this.introAudio) {
      if (this.introAudio.paused) {
        this.introAudio.play().catch(() => {});
      }
    } else if (this.activeTrack === 'level' && this.levelAudio) {
      if (this.levelAudio.paused) {
        this.levelAudio.play().catch(() => {});
      }
    }
  }

  public playIntroMusic(restart = false): void {
    this.cancelPendingIntro();
    this.ensureTracksInitialized();
    if (this.levelAudio) {
      this.levelAudio.pause();
      this.levelAudio.currentTime = 0;
    }
    this.activeTrack = 'intro';
    if (this.introAudio) {
      if (restart) {
        this.introAudio.currentTime = 0;
      }
      if (!this.musicMuted && this.unlocked) {
        this.introAudio.play().catch(() => {});
      }
    }
  }

  public playLevelMusic(restart = true): void {
    this.cancelPendingIntro();
    this.ensureTracksInitialized();
    if (this.introAudio) {
      this.introAudio.pause();
      this.introAudio.currentTime = 0;
    }
    this.activeTrack = 'level';
    if (this.levelAudio) {
      if (restart) {
        this.levelAudio.currentTime = 0;
      }
      if (!this.musicMuted && this.unlocked) {
        this.levelAudio.play().catch(() => {});
      }
    }
  }

  public pauseMusic(): void {
    this.introAudio?.pause();
    this.levelAudio?.pause();
  }

  public resumeMusic(): void {
    this.syncActiveTrackPlayback();
  }

  public stopAllMusic(): void {
    this.cancelPendingIntro();
    this.activeTrack = 'none';
    if (this.introAudio) {
      this.introAudio.pause();
      this.introAudio.currentTime = 0;
    }
    if (this.levelAudio) {
      this.levelAudio.pause();
      this.levelAudio.currentTime = 0;
    }
  }

  /**
   * Stops the level song, plays a soft cosmic fall thud, then starts the intro music
   * cleanly after the thud completes until a new run starts.
   */
  public playFallThudThenIntro(isNewRecord = false): void {
    this.cancelPendingIntro();
    this.ensureTracksInitialized();
    if (this.levelAudio) {
      this.levelAudio.pause();
      this.levelAudio.currentTime = 0;
    }
    this.activeTrack = 'none';

    this.playFallThud();
    if (isNewRecord) {
      this.playNewRecordShimmer(0.32);
    }

    const introDelayMs = isNewRecord ? 920 : 440;
    this.pendingIntroTimeout = window.setTimeout(() => {
      this.pendingIntroTimeout = null;
      this.playIntroMusic(true);
    }, introDelayMs);
  }

  // =========================================================================
  // SPACE-TUNED WEB AUDIO SYNTHESIS (Soft, Dreamy, Mystical Space Palette)
  // =========================================================================

  private playSoftTone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    dur: number,
    vol: number,
    delay = 0,
    cutoffHz = 2200
  ): void {
    if (this.sfxMuted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, fStart), now);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), now + dur * 0.9);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoffHz, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.018, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Ignore audio errors
    }
  }

  /** Soft pillowy moon-bounce tuned to the slow mystical space atmosphere */
  public playJump(): void {
    this.playSoftTone('triangle', 246.94, 493.88, 0.14, 0.065, 0, 1450);
    this.playSoftTone('sine', 493.88, 659.25, 0.12, 0.028, 0.02, 1800);
  }

  /** Crystalline chime bounce for ice ledges */
  public playIceJump(): void {
    this.playSoftTone('sine', 523.25, 880, 0.17, 0.065, 0, 2600);
    this.playSoftTone('triangle', 783.99, 1046.5, 0.14, 0.032, 0.035, 2800);
  }

  /** Soft crumbly stardust puff for fragile clouds */
  public playBreak(): void {
    this.playSoftTone('triangle', 220, 110, 0.12, 0.06, 0, 900);
    this.playSoftTone('sine', 165, 88, 0.14, 0.045, 0.02, 650);
  }

  /** Dreamy rising space harp-spring */
  public playSpring(): void {
    this.playSoftTone('triangle', 261.63, 783.99, 0.28, 0.095, 0, 2100);
    this.playSoftTone('sine', 523.25, 1046.5, 0.26, 0.045, 0.03, 2400);
  }

  /** Celestial harmonic chord lift for trampoline somersault */
  public playTrampoline(): void {
    this.playSoftTone('triangle', 293.66, 880, 0.24, 0.085, 0, 2000);
    this.playSoftTone('sine', 440, 1174.66, 0.28, 0.05, 0.05, 2400);
  }

  /** Soft starry pentatonic chime for donuts (scales gently with combo) */
  public playDonut(combo = 1, isGolden = false): void {
    const scaleNotes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const base = scaleNotes[Math.min(combo - 1, scaleNotes.length - 1)] * (isGolden ? 1.25 : 1);
    this.playSoftTone('sine', base, base * 1.02, 0.11, 0.065, 0, 2400);
    this.playSoftTone('triangle', base * 1.5, base * 1.51, 0.18, 0.055, 0.055, 2200);
    if (isGolden) {
      this.playSoftTone('sine', base * 2, base * 2.02, 0.24, 0.05, 0.11, 2800);
    }
  }

  /** Soft cosmic boop-bounce on stomping a bat or UFO */
  public playStomp(): void {
    this.playSoftTone('triangle', 174.61, 392, 0.12, 0.085, 0, 1300);
    this.playSoftTone('sine', 440, 783.99, 0.18, 0.06, 0.045, 2100);
  }

  /** Ethereal shimmering bubble aura pickup */
  public playShieldPickup(): void {
    this.playSoftTone('sine', 392, 587.33, 0.16, 0.065, 0, 2000);
    this.playSoftTone('sine', 587.33, 880, 0.24, 0.065, 0.08, 2200);
  }

  /** Bubble shield deflection chime */
  public playShieldSave(): void {
    this.playSoftTone('triangle', 493.88, 246.94, 0.16, 0.075, 0, 1500);
    this.playSoftTone('sine', 392, 987.77, 0.28, 0.08, 0.06, 2200);
  }

  /** Gentle magnetic hum pulse */
  public playMagnetPickup(): void {
    this.playSoftTone('sine', 293.66, 587.33, 0.2, 0.07, 0, 1600);
    this.playSoftTone('triangle', 440, 659.25, 0.2, 0.045, 0.09, 1800);
  }

  /** Soft airy propeller flutter */
  public playPropeller(): void {
    if (this.sfxMuted || !this.ctx) return;
    for (let i = 0; i < 5; i++) {
      this.playSoftTone('sine', 260 + i * 38, 340 + i * 38, 0.08, 0.045, i * 0.085, 1400);
    }
  }

  /** Mystical descending time-warp chime */
  public playSlowMo(): void {
    this.playSoftTone('sine', 659.25, 220, 0.45, 0.075, 0, 1500);
    this.playSoftTone('triangle', 440, 164.81, 0.5, 0.05, 0.08, 1200);
  }

  /** Muffled distant space thunder crackle */
  public playLightning(): void {
    if (this.sfxMuted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 0.24;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.5);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.Q.value = 1.1;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + dur);
    } catch {
      // Ignore
    }
  }

  /** Subtle radar ping before a meteor streaks in */
  public playMeteorWarn(): void {
    this.playSoftTone('sine', 783.99, 587.33, 0.11, 0.042, 0, 1800);
    this.playSoftTone('sine', 783.99, 587.33, 0.11, 0.042, 0.16, 1800);
  }

  /** Light stardust graze shimmer */
  public playNearMiss(): void {
    this.playSoftTone('sine', 783.99, 1174.66, 0.13, 0.045, 0, 2600);
  }

  /** Warm filtered cosmic thruster whoosh */
  public playRocket(): void {
    if (this.sfxMuted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 2.0;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.linearRampToValueAtTime(580, now + 1.7);
      filter.Q.value = 1.8;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.005, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.16);
      gain.gain.setValueAtTime(0.075, now + 1.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + dur);
    } catch {
      // Ignore
    }
  }

  /** Celestial 4-note arpeggio for altitude milestones & saved scores */
  public playMilestone(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playSoftTone('sine', freq, freq, 0.26, 0.06, idx * 0.085, 2500);
      this.playSoftTone('triangle', freq * 0.5, freq * 0.5, 0.24, 0.03, idx * 0.085, 1600);
    });
  }

  private playNewRecordShimmer(startDelay = 0): void {
    [587.33, 739.99, 880, 1174.66, 1318.51].forEach((freq, idx) => {
      this.playSoftTone('sine', freq, freq, 0.22, 0.058, startDelay + idx * 0.075, 2600);
    });
  }

  /** Soft deep cosmic thud when Lambo falls back down */
  public playFallThud(): void {
    if (this.sfxMuted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;

      // Low resonant body thump
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

      // Soft wooly low-pass puff
      const dur = 0.16;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(340, now);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.09, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(lpf);
      lpf.connect(nGain);
      nGain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + dur);
    } catch {
      // Ignore
    }
  }

  /**
   * Cute little synthesized sheep "baa!" for clicking Lambo on the Title Screen.
   * Uses a warm bleating pitch curve, gentle vocal vibrato, and dual vowel formants.
   */
  public playBaa(): void {
    if (this.sfxMuted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 0.38;

      // Vocal cord carrier (soft sawtooth shaped by formants)
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(315, now);
      osc.frequency.linearRampToValueAtTime(360, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(280, now + dur);

      // Cute sheep vibrato (~15 Hz wobble)
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(15.5, now);
      vibGain.gain.setValueAtTime(14, now);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      // Vowel "aa" dual bandpass formants (~740 Hz + ~1650 Hz)
      const formant1 = this.ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(740, now);
      formant1.Q.value = 3.2;

      const formant2 = this.ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(1620, now);
      formant2.Q.value = 4.0;

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.linearRampToValueAtTime(0.14, now + 0.035);
      masterGain.gain.setValueAtTime(0.125, now + 0.22);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant1);
      osc.connect(formant2);
      formant1.connect(masterGain);
      formant2.connect(masterGain);
      masterGain.connect(this.ctx.destination);

      osc.start(now);
      vib.start(now);
      osc.stop(now + dur + 0.02);
      vib.stop(now + dur + 0.02);
    } catch {
      // Ignore
    }
  }
}

export const arcadeAudio = new ArcadeAudio();
