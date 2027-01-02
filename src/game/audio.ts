/**
 * Dual Mystical Space Audio Engine for Lambo Moon Jump:
 * - Intro MP3 via HTML5 Audio (starts smoothly on first user gesture; stays untouched in Classic v1.0)
 * - Level MP3 decoded into a Web Audio AudioBufferSourceNode with slower dreamy key shift
 *   (default 0.84x playbackRate), warm low-pass filter, stereo space echo delay, and sparse
 *   in-key celestial chimes layered gently without altering the core arcade tune
 * - Space-tuned Web Audio SFX, fall thud, and cute sheep "baa!" synthesizer
 * - Live Music/SFX volume sliders, tempo slider, and echo/chimes toggle
 */

import { DEFAULT_SETTINGS, loadSettings } from './settings';
import { GameSettings } from './types';

const SFX_MUTE_KEY = 'lambo_moon_jump_sfx_muted_v2';
const MUSIC_MUTE_KEY = 'lambo_moon_jump_music_muted_v2';

const INTRO_TRACK_URL = './assets/aistudio/intro_e6aa5aba.mp3';
const LEVEL_TRACK_URL = './assets/aistudio/level_091be39d.mp3';

type ActiveTrack = 'none' | 'intro' | 'level';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private musicMuted = false;
  private unlocked = false;

  // Live settings
  private musicVolume = DEFAULT_SETTINGS.musicVolume;
  private sfxVolume = DEFAULT_SETTINGS.sfxVolume;
  private levelTempo = DEFAULT_SETTINGS.levelTempo;
  private mysticalEchoEnabled = DEFAULT_SETTINGS.mysticalEchoEnabled;

  // Intro HTML5 track + Level fallback HTML5 track
  private introAudio: HTMLAudioElement | null = null;
  private levelFallbackAudio: HTMLAudioElement | null = null;

  // Web Audio mystical processor for level.mp3
  private levelBuffer: AudioBuffer | null = null;
  private levelLoading = false;
  private levelSource: AudioBufferSourceNode | null = null;
  private levelMasterGain: GainNode | null = null;
  private levelWetGain: GainNode | null = null;
  private levelPausedOffset = 0;
  private levelStartCtxTime = 0;
  private chimeIntervalId: number | null = null;

  private activeTrack: ActiveTrack = 'none';
  private isPaused = false;
  private pendingIntroTimeout: number | null = null;

  constructor() {
    try {
      this.sfxMuted = window.localStorage.getItem(SFX_MUTE_KEY) === '1';
      this.musicMuted = window.localStorage.getItem(MUSIC_MUTE_KEY) === '1';
    } catch {
      this.sfxMuted = false;
      this.musicMuted = false;
    }
    const saved = loadSettings();
    this.musicVolume = saved.musicVolume;
    this.sfxVolume = saved.sfxVolume;
    this.levelTempo = saved.levelTempo;
    this.mysticalEchoEnabled = saved.mysticalEchoEnabled;
  }

  public applySettings(settings: GameSettings): void {
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.levelTempo = Math.max(0.72, Math.min(1.0, settings.levelTempo));
    this.mysticalEchoEnabled = settings.mysticalEchoEnabled;

    if (this.introAudio) {
      this.introAudio.volume = this.musicVolume * 0.56;
    }
    if (this.levelFallbackAudio) {
      this.levelFallbackAudio.volume = this.musicVolume * 0.48;
      this.applyFallbackPitchRate(this.levelFallbackAudio, this.levelTempo);
    }
    if (this.levelSource && this.ctx) {
      try {
        this.levelSource.playbackRate.setTargetAtTime(this.levelTempo, this.ctx.currentTime, 0.04);
      } catch {
        this.levelSource.playbackRate.value = this.levelTempo;
      }
    }
    if (this.levelMasterGain && this.ctx) {
      const targetGain = this.musicMuted ? 0 : this.musicVolume * 0.5;
      this.levelMasterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.04);
    }
    if (this.levelWetGain && this.ctx) {
      const targetWet = this.mysticalEchoEnabled ? 0.34 : 0;
      this.levelWetGain.gain.setTargetAtTime(targetWet, this.ctx.currentTime, 0.06);
    }

    // Start or stop celestial chimes dynamically if level track is currently playing
    if (this.activeTrack === 'level' && !this.isPaused && !this.musicMuted) {
      if (this.mysticalEchoEnabled) {
        this.startMysticalChimes();
      } else {
        this.stopMysticalChimes();
      }
    }
  }

  private applyFallbackPitchRate(audio: HTMLAudioElement, rate: number): void {
    audio.playbackRate = rate;
    const ext = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    ext.preservesPitch = false;
    ext.mozPreservesPitch = false;
    ext.webkitPreservesPitch = false;
  }

  private ensureTracksInitialized(): void {
    if (typeof window === 'undefined') return;
    if (!this.introAudio) {
      const intro = new Audio(INTRO_TRACK_URL);
      intro.loop = true;
      intro.preload = 'auto';
      intro.volume = this.musicVolume * 0.56;
      this.introAudio = intro;
    }
    if (!this.levelFallbackAudio) {
      const level = new Audio(LEVEL_TRACK_URL);
      level.loop = true;
      level.preload = 'auto';
      level.volume = this.musicVolume * 0.48;
      this.applyFallbackPitchRate(level, this.levelTempo);
      this.levelFallbackAudio = level;
    }
  }

  private ensureLevelBufferLoaded(): void {
    if (this.levelBuffer || this.levelLoading || !this.ctx) return;
    this.levelLoading = true;
    fetch(LEVEL_TRACK_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (!this.ctx) throw new Error('AudioContext closed');
        return this.ctx.decodeAudioData(arr);
      })
      .then((decoded) => {
        this.levelBuffer = decoded;
        // If level music is currently playing via HTML5 fallback, upgrade seamlessly to Web Audio node!
        if (this.activeTrack === 'level' && !this.isPaused && !this.musicMuted && !this.levelSource) {
          const offset = this.levelFallbackAudio ? this.levelFallbackAudio.currentTime : 0;
          if (this.levelFallbackAudio) {
            this.levelFallbackAudio.pause();
          }
          this.startWebAudioLevelNode(offset % Math.max(0.1, decoded.duration));
        }
      })
      .catch(() => {
        // Fallback HTMLAudioElement will continue seamlessly
      })
      .finally(() => {
        this.levelLoading = false;
      });
  }

  private startWebAudioLevelNode(offsetSec = 0): void {
    if (!this.ctx || !this.levelBuffer || this.musicMuted) return;
    this.stopWebAudioLevelNode(false);

    try {
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      source.buffer = this.levelBuffer;
      source.loop = true;
      source.playbackRate.value = this.levelTempo;

      // Warm low-pass shaping so the slowed arcade tune feels cosmic and smooth
      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 3800;

      // Master gain for level track
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(this.musicVolume * 0.5, ctx.currentTime + 0.18);

      // Dry path
      source.connect(warmFilter);
      warmFilter.connect(masterGain);

      // Mystical space echo feedback delay bus
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = 0.37;

      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1750;

      const feedback = ctx.createGain();
      feedback.gain.value = 0.32;

      const wetGain = ctx.createGain();
      wetGain.gain.value = this.mysticalEchoEnabled ? 0.34 : 0;

      warmFilter.connect(delay);
      delay.connect(echoFilter);
      echoFilter.connect(feedback);
      feedback.connect(delay);
      echoFilter.connect(wetGain);
      wetGain.connect(masterGain);

      masterGain.connect(ctx.destination);

      const safeOffset = Math.max(0, offsetSec % Math.max(0.1, this.levelBuffer.duration));
      source.start(0, safeOffset);

      this.levelSource = source;
      this.levelMasterGain = masterGain;
      this.levelWetGain = wetGain;
      this.levelPausedOffset = safeOffset;
      this.levelStartCtxTime = ctx.currentTime;

      if (this.mysticalEchoEnabled) {
        this.startMysticalChimes();
      }
    } catch {
      // Fall back to HTML5 audio if node creation fails
      if (this.levelFallbackAudio) {
        this.applyFallbackPitchRate(this.levelFallbackAudio, this.levelTempo);
        this.levelFallbackAudio.play().catch(() => {});
      }
    }
  }

  private stopWebAudioLevelNode(captureOffset: boolean): void {
    this.stopMysticalChimes();
    if (captureOffset && this.ctx && this.levelSource && this.levelBuffer) {
      const elapsed = (this.ctx.currentTime - this.levelStartCtxTime) * this.levelTempo;
      this.levelPausedOffset =
        (this.levelPausedOffset + Math.max(0, elapsed)) % Math.max(0.1, this.levelBuffer.duration);
    } else if (!captureOffset) {
      this.levelPausedOffset = 0;
    }

    if (this.levelSource) {
      try {
        this.levelSource.stop();
        this.levelSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.levelSource = null;
    }
    if (this.levelMasterGain) {
      try {
        this.levelMasterGain.disconnect();
      } catch {
        // Ignore
      }
      this.levelMasterGain = null;
    }
    if (this.levelWetGain) {
      try {
        this.levelWetGain.disconnect();
      } catch {
        // Ignore
      }
      this.levelWetGain = null;
    }
  }

  /**
   * Adds subtle, sparse celestial harmonic notes tuned to the shifted key of level.mp3
   * so the soundtrack feels extra mystical without altering the main melody.
   */
  private startMysticalChimes(): void {
    if (this.chimeIntervalId !== null) return;
    // Ethereal pentatonic constellation notes scaled dynamically by levelTempo
    const baseConstellation = [523.25, 659.25, 783.99, 987.77, 1174.66];
    this.chimeIntervalId = window.setInterval(() => {
      if (
        this.musicMuted ||
        this.isPaused ||
        this.activeTrack !== 'level' ||
        !this.mysticalEchoEnabled ||
        !this.ctx ||
        this.musicVolume <= 0.02
      ) {
        return;
      }
      if (Math.random() > 0.58) return;
      const note =
        baseConstellation[Math.floor(Math.random() * baseConstellation.length)] * this.levelTempo;
      this.playMysticalChimeNote(note);
    }, 2200);
  }

  private stopMysticalChimes(): void {
    if (this.chimeIntervalId !== null) {
      window.clearInterval(this.chimeIntervalId);
      this.chimeIntervalId = null;
    }
  }

  private playMysticalChimeNote(freq: number): void {
    if (!this.ctx || this.musicMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const peak = 0.022 * this.musicVolume;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    } catch {
      // Ignore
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
      this.levelFallbackAudio?.pause();
      this.stopWebAudioLevelNode(true);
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
      this.ensureLevelBufferLoaded();
    } catch {
      // Ignore Web Audio errors
    }

    if (this.activeTrack !== 'none' && !this.musicMuted && !this.isPaused) {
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
    if (this.musicMuted || !this.unlocked || this.isPaused) return;
    this.ensureTracksInitialized();

    if (this.activeTrack === 'intro' && this.introAudio) {
      this.introAudio.volume = this.musicVolume * 0.56;
      if (this.introAudio.paused) {
        this.introAudio.play().catch(() => {});
      }
    } else if (this.activeTrack === 'level') {
      if (this.levelBuffer && this.ctx) {
        if (!this.levelSource) {
          this.startWebAudioLevelNode(this.levelPausedOffset);
        }
      } else {
        this.ensureLevelBufferLoaded();
        if (this.levelFallbackAudio && this.levelFallbackAudio.paused) {
          this.applyFallbackPitchRate(this.levelFallbackAudio, this.levelTempo);
          this.levelFallbackAudio.volume = this.musicVolume * 0.48;
          this.levelFallbackAudio.play().catch(() => {});
        }
      }
    }
  }

  public playIntroMusic(restart = false): void {
    this.cancelPendingIntro();
    this.ensureTracksInitialized();
    this.isPaused = false;
    this.stopWebAudioLevelNode(false);
    if (this.levelFallbackAudio) {
      this.levelFallbackAudio.pause();
      this.levelFallbackAudio.currentTime = 0;
    }
    this.activeTrack = 'intro';
    if (this.introAudio) {
      this.introAudio.volume = this.musicVolume * 0.56;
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
    this.isPaused = false;
    if (this.introAudio) {
      this.introAudio.pause();
      this.introAudio.currentTime = 0;
    }
    this.activeTrack = 'level';
    if (restart) {
      this.levelPausedOffset = 0;
      if (this.levelFallbackAudio) {
        this.levelFallbackAudio.currentTime = 0;
      }
    }
    if (!this.musicMuted && this.unlocked) {
      this.syncActiveTrackPlayback();
    }
  }

  public pauseMusic(): void {
    this.isPaused = true;
    this.introAudio?.pause();
    this.levelFallbackAudio?.pause();
    this.stopWebAudioLevelNode(true);
  }

  public resumeMusic(): void {
    this.isPaused = false;
    this.syncActiveTrackPlayback();
  }

  public stopAllMusic(): void {
    this.cancelPendingIntro();
    this.isPaused = false;
    this.activeTrack = 'none';
    this.stopWebAudioLevelNode(false);
    if (this.introAudio) {
      this.introAudio.pause();
      this.introAudio.currentTime = 0;
    }
    if (this.levelFallbackAudio) {
      this.levelFallbackAudio.pause();
      this.levelFallbackAudio.currentTime = 0;
    }
  }

  /**
   * Stops the level song, plays a soft cosmic fall thud, then starts the intro music
   * cleanly after the thud completes until a new run starts.
   */
  public playFallThudThenIntro(isNewRecord = false): void {
    this.cancelPendingIntro();
    this.ensureTracksInitialized();
    this.isPaused = false;
    this.stopWebAudioLevelNode(false);
    if (this.levelFallbackAudio) {
      this.levelFallbackAudio.pause();
      this.levelFallbackAudio.currentTime = 0;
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

  private scaledSfx(vol: number): number {
    return vol * this.sfxVolume;
  }

  private playSoftTone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    dur: number,
    vol: number,
    delay = 0,
    cutoffHz = 2200
  ): void {
    const finalVol = this.scaledSfx(vol);
    if (this.sfxMuted || !this.ctx || finalVol <= 0.001) return;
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
      gain.gain.linearRampToValueAtTime(finalVol, now + Math.min(0.018, dur * 0.2));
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

  public playJump(): void {
    this.playSoftTone('triangle', 246.94, 493.88, 0.14, 0.068, 0, 1450);
    this.playSoftTone('sine', 493.88, 659.25, 0.12, 0.03, 0.02, 1800);
  }

  public playIceJump(): void {
    this.playSoftTone('sine', 523.25, 880, 0.17, 0.068, 0, 2600);
    this.playSoftTone('triangle', 783.99, 1046.5, 0.14, 0.034, 0.035, 2800);
  }

  public playSlamJump(isIce = false): void {
    // Punchy downward impact thump + crisp ~20% boosted rebound chime
    this.playSoftTone('sine', 165, 78, 0.085, 0.095, 0, 620);
    if (isIce) {
      this.playSoftTone('triangle', 440, 987.77, 0.18, 0.082, 0.015, 2800);
      this.playSoftTone('sine', 880, 1318.51, 0.16, 0.048, 0.04, 3200);
    } else {
      this.playSoftTone('triangle', 277.18, 659.25, 0.17, 0.086, 0.015, 2200);
      this.playSoftTone('sine', 554.37, 880, 0.15, 0.046, 0.038, 2500);
    }
  }

  public playSecondSlamJump(isIce = false): void {
    // Distinct higher harmonic 2nd-consecutive Boost Slam surge!
    this.playSoftTone('sine', 185, 92, 0.095, 0.1, 0, 720);
    if (isIce) {
      this.playSoftTone('triangle', 523.25, 1174.66, 0.22, 0.088, 0.015, 3100);
      this.playSoftTone('sine', 987.77, 1567.98, 0.2, 0.056, 0.045, 3500);
      this.playSoftTone('sine', 1318.51, 1760, 0.18, 0.038, 0.08, 3600);
    } else {
      this.playSoftTone('triangle', 329.63, 783.99, 0.21, 0.092, 0.015, 2500);
      this.playSoftTone('sine', 659.25, 1174.66, 0.2, 0.058, 0.042, 2900);
      this.playSoftTone('sine', 987.77, 1318.51, 0.17, 0.04, 0.08, 3200);
    }
  }

  public playBreak(): void {
    this.playSoftTone('triangle', 220, 110, 0.12, 0.065, 0, 900);
    this.playSoftTone('sine', 165, 88, 0.14, 0.048, 0.02, 650);
  }

  public playSpring(): void {
    this.playSoftTone('triangle', 261.63, 783.99, 0.28, 0.1, 0, 2100);
    this.playSoftTone('sine', 523.25, 1046.5, 0.26, 0.048, 0.03, 2400);
  }

  public playTrampoline(): void {
    this.playSoftTone('triangle', 293.66, 880, 0.24, 0.09, 0, 2000);
    this.playSoftTone('sine', 440, 1174.66, 0.28, 0.052, 0.05, 2400);
  }

  public playDonut(combo = 1, isGolden = false): void {
    const scaleNotes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const base = scaleNotes[Math.min(combo - 1, scaleNotes.length - 1)] * (isGolden ? 1.25 : 1);
    this.playSoftTone('sine', base, base * 1.02, 0.11, 0.068, 0, 2400);
    this.playSoftTone('triangle', base * 1.5, base * 1.51, 0.18, 0.058, 0.055, 2200);
    if (isGolden) {
      this.playSoftTone('sine', base * 2, base * 2.02, 0.24, 0.052, 0.11, 2800);
    }
  }

  public playStomp(): void {
    this.playSoftTone('triangle', 174.61, 392, 0.12, 0.09, 0, 1300);
    this.playSoftTone('sine', 440, 783.99, 0.18, 0.065, 0.045, 2100);
  }

  public playStompSlam(hasMoonBoots = false): void {
    // Punchy enemy Boost Slam crunch + elevated skyward bounce chime
    this.playSoftTone('sine', 155, 72, 0.09, 0.105, 0, 680);
    this.playSoftTone('triangle', 220, hasMoonBoots ? 659.25 : 523.25, 0.18, 0.095, 0.015, 2100);
    this.playSoftTone('sine', 523.25, hasMoonBoots ? 1318.51 : 1046.5, 0.24, 0.072, 0.045, 2800);
  }

  public playShieldPickup(): void {
    this.playSoftTone('sine', 392, 587.33, 0.16, 0.07, 0, 2000);
    this.playSoftTone('sine', 587.33, 880, 0.24, 0.07, 0.08, 2200);
  }

  public playShieldSave(): void {
    this.playSoftTone('triangle', 493.88, 246.94, 0.16, 0.08, 0, 1500);
    this.playSoftTone('sine', 392, 987.77, 0.28, 0.085, 0.06, 2200);
  }

  public playMagnetPickup(): void {
    this.playSoftTone('sine', 293.66, 587.33, 0.2, 0.075, 0, 1600);
    this.playSoftTone('triangle', 440, 659.25, 0.2, 0.05, 0.09, 1800);
  }

  public playPropeller(): void {
    if (this.sfxMuted || !this.ctx) return;
    for (let i = 0; i < 5; i++) {
      this.playSoftTone('sine', 260 + i * 38, 340 + i * 38, 0.08, 0.048, i * 0.085, 1400);
    }
  }

  public playMoonBootsPickup(): void {
    this.playSoftTone('triangle', 329.63, 659.25, 0.16, 0.075, 0, 2100);
    this.playSoftTone('sine', 493.88, 987.77, 0.22, 0.08, 0.07, 2500);
    this.playSoftTone('sine', 659.25, 1318.51, 0.2, 0.06, 0.14, 2800);
  }

  public playMoonBootsJump(isSlam = false): void {
    if (isSlam) {
      this.playSoftTone('triangle', 220, 740, 0.22, 0.095, 0, 2300);
      this.playSoftTone('sine', 392, 1174.66, 0.26, 0.08, 0.04, 2700);
    } else {
      this.playSoftTone('triangle', 261.63, 659.25, 0.18, 0.078, 0, 2100);
      this.playSoftTone('sine', 392, 880, 0.18, 0.055, 0.03, 2400);
    }
  }

  public playMaxMoonSlam(): void {
    this.playSoftTone('triangle', 196, 880, 0.28, 0.105, 0, 2500);
    this.playSoftTone('sine', 392, 1318.51, 0.32, 0.09, 0.045, 2900);
    this.playSoftTone('sine', 587.33, 1567.98, 0.3, 0.072, 0.095, 3200);
  }

  public playPogoPickup(): void {
    // Playful sparkling 3-note blue pogo fanfare
    this.playSoftTone('triangle', 349.23, 698.46, 0.15, 0.08, 0, 2300);
    this.playSoftTone('sine', 523.25, 1046.5, 0.2, 0.082, 0.065, 2700);
    this.playSoftTone('sine', 783.99, 1567.98, 0.22, 0.068, 0.13, 3200);
  }

  public playPogoBounce(isSlam = false): void {
    // Cute springy pogo "boing!" distinct from Moon Boots and standard springs
    if (isSlam) {
      this.playSoftTone('sine', 175, 85, 0.085, 0.095, 0, 700);
      this.playSoftTone('triangle', 261.63, 932.33, 0.24, 0.095, 0.015, 2600);
      this.playSoftTone('sine', 523.25, 1396.91, 0.26, 0.08, 0.045, 3100);
    } else {
      this.playSoftTone('triangle', 293.66, 783.99, 0.2, 0.082, 0, 2400);
      this.playSoftTone('sine', 440, 1046.5, 0.2, 0.06, 0.032, 2800);
    }
  }

  public playSlowMo(): void {
    this.playSoftTone('sine', 659.25, 220, 0.45, 0.08, 0, 1500);
    this.playSoftTone('triangle', 440, 164.81, 0.5, 0.055, 0.08, 1200);
  }

  public playLightning(): void {
    const vol = this.scaledSfx(0.07);
    if (this.sfxMuted || !this.ctx || vol <= 0.001) return;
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
      gain.gain.setValueAtTime(vol, now);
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

  public playMeteorWarn(): void {
    this.playSoftTone('sine', 783.99, 587.33, 0.11, 0.045, 0, 1800);
    this.playSoftTone('sine', 783.99, 587.33, 0.11, 0.045, 0.16, 1800);
  }

  public playNearMiss(): void {
    this.playSoftTone('sine', 783.99, 1174.66, 0.13, 0.048, 0, 2600);
  }

  public playRocket(): void {
    const vol = this.scaledSfx(0.08);
    if (this.sfxMuted || !this.ctx || vol <= 0.001) return;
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
      gain.gain.linearRampToValueAtTime(vol, now + 0.16);
      gain.gain.setValueAtTime(vol, now + 1.55);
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

  public playMilestone(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playSoftTone('sine', freq, freq, 0.26, 0.062, idx * 0.085, 2500);
      this.playSoftTone('triangle', freq * 0.5, freq * 0.5, 0.24, 0.032, idx * 0.085, 1600);
    });
  }

  private playNewRecordShimmer(startDelay = 0): void {
    [587.33, 739.99, 880, 1174.66, 1318.51].forEach((freq, idx) => {
      this.playSoftTone('sine', freq, freq, 0.22, 0.06, startDelay + idx * 0.075, 2600);
    });
  }

  public playFallThud(): void {
    const thumpVol = this.scaledSfx(0.22);
    if (this.sfxMuted || !this.ctx || thumpVol <= 0.001) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);

      gain.gain.setValueAtTime(thumpVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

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
      nGain.gain.setValueAtTime(this.scaledSfx(0.095), now);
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

  public playBaa(): void {
    const vol = this.scaledSfx(0.155);
    if (this.sfxMuted || !this.ctx || vol <= 0.001) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 0.58;

      // Higher-pitched, cuter, slightly drawn-out lamb "baaaaa!" pitch contour
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(430, now);
      osc.frequency.linearRampToValueAtTime(512, now + 0.085);
      osc.frequency.linearRampToValueAtTime(492, now + 0.34);
      osc.frequency.exponentialRampToValueAtTime(412, now + dur);

      // Gentle expressive sheep bleat vibrato
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(16.8, now);
      vibGain.gain.setValueAtTime(10, now);
      vibGain.gain.linearRampToValueAtTime(18, now + 0.14);
      vibGain.gain.linearRampToValueAtTime(13, now + dur);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      // Brighter cute lamb vocal formants ("baa" vowel) with warm top-end softening
      const formant1 = this.ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(920, now);
      formant1.frequency.linearRampToValueAtTime(860, now + dur);
      formant1.Q.value = 2.8;

      const formant2 = this.ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(2040, now);
      formant2.frequency.linearRampToValueAtTime(1920, now + dur);
      formant2.Q.value = 3.6;

      const warmth = this.ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.setValueAtTime(3400, now);

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.linearRampToValueAtTime(vol, now + 0.04);
      masterGain.gain.setValueAtTime(vol * 0.92, now + 0.36);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant1);
      osc.connect(formant2);
      formant1.connect(warmth);
      formant2.connect(warmth);
      warmth.connect(masterGain);
      masterGain.connect(this.ctx.destination);

      osc.start(now);
      vib.start(now);
      osc.stop(now + dur + 0.02);
      vib.stop(now + dur + 0.02);
    } catch {
      // Ignore
    }
  }

  public playFuzzChomp(): void {
    // Crisp playful botanical snap/chomp
    this.playSoftTone('triangle', 320, 120, 0.09, 0.075, 0, 1200);
    this.playSoftTone('square', 180, 95, 0.06, 0.032, 0.04, 800);
  }

  public playFlamethrowerPickup(): void {
    // Warm rising power-up fanfare + pilot flame whoosh
    this.playSoftTone('triangle', 392, 587.33, 0.14, 0.075, 0, 2000);
    this.playSoftTone('sine', 587.33, 880, 0.22, 0.075, 0.08, 2400);
    this.playFlameBurstNoise(0.24, 0.075, 420, 980);
  }

  public playFlameToggle(firing: boolean): void {
    if (firing) {
      // Quick pilot-light ignition puff
      this.playSoftTone('triangle', 220, 440, 0.07, 0.05, 0, 1600);
      this.playFlameBurstNoise(0.16, 0.065, 360, 860);
    } else {
      // Soft valve shutoff click
      this.playSoftTone('sine', 340, 170, 0.08, 0.042, 0, 1100);
    }
  }

  public playFlameRoast(): void {
    // Crisp sizzle + rewarding pop when roasting Mr. Fuzz or another enemy
    this.playFlameBurstNoise(0.22, 0.08, 620, 1450);
    this.playSoftTone('sine', 523.25, 987.77, 0.16, 0.065, 0.03, 2400);
  }

  public playCoffeeRoll(combo: number): void {
    // Rich warm 3-note cinnamon swirl chime
    const boost = Math.min(4, Math.max(0, combo - 1)) * 28;
    this.playSoftTone('sine', 523.25 + boost, 659.25 + boost, 0.12, 0.075, 0, 2600);
    this.playSoftTone('triangle', 659.25 + boost, 783.99 + boost, 0.15, 0.07, 0.06, 2800);
    this.playSoftTone('sine', 783.99 + boost, 1046.5 + boost, 0.22, 0.075, 0.12, 3000);
  }

  public playFrenchCruller(combo: number): void {
    // Sparkling luxury 4-note bakery arpeggio (1,500m+ rare pastry!)
    const boost = Math.min(4, Math.max(0, combo - 1)) * 32;
    this.playSoftTone('sine', 587.33 + boost, 739.99 + boost, 0.1, 0.075, 0, 2800);
    this.playSoftTone('sine', 739.99 + boost, 880 + boost, 0.12, 0.075, 0.055, 3000);
    this.playSoftTone('triangle', 880 + boost, 1174.66 + boost, 0.16, 0.075, 0.11, 3200);
    this.playSoftTone('sine', 1174.66 + boost, 1479.98 + boost, 0.25, 0.08, 0.17, 3400);
  }

  public playFallShieldPickup(): void {
    // Airy upward golden chime for Fall Shield rescue charge
    this.playSoftTone('sine', 440, 659.25, 0.15, 0.07, 0, 2400);
    this.playSoftTone('triangle', 659.25, 987.77, 0.2, 0.07, 0.07, 2600);
  }

  public playAutoShieldReady(): void {
    // Crisp shimmering dual pulse when the 750m Enemy Shield unlocks or finishes 15s recharge
    this.playSoftTone('sine', 523.25, 783.99, 0.12, 0.065, 0, 2500);
    this.playSoftTone('sine', 783.99, 1046.5, 0.18, 0.07, 0.08, 2800);
  }

  public playHornsPickup(): void {
    // Bold two-step brassy ram chime
    this.playSoftTone('triangle', 329.63, 493.88, 0.13, 0.078, 0, 2100);
    this.playSoftTone('sine', 493.88, 739.99, 0.2, 0.072, 0.075, 2500);
  }

  public playHornRam(): void {
    // Punchy upward headbutt impact + triumphant pop
    this.playSoftTone('sawtooth', 190, 95, 0.1, 0.07, 0, 950);
    this.playSoftTone('triangle', 392, 880, 0.18, 0.082, 0.03, 2400);
    this.playSoftTone('sine', 659.25, 1174.66, 0.18, 0.06, 0.07, 2800);
  }

  public playGoldHelicopter(): void {
    // Rich golden turbine spin-up fanfare
    if (this.sfxMuted || !this.ctx) return;
    for (let i = 0; i < 6; i++) {
      this.playSoftTone('triangle', 290 + i * 52, 400 + i * 52, 0.09, 0.056, i * 0.075, 2200);
    }
    this.playSoftTone('sine', 783.99, 1174.66, 0.26, 0.065, 0.14, 3000);
  }

  public playGoldHeliSmash(): void {
    // Crisp golden platform shatter + sparkly donut pop
    this.playSoftTone('triangle', 340, 160, 0.08, 0.055, 0, 1400);
    this.playSoftTone('sine', 783.99, 1046.5, 0.12, 0.052, 0.025, 2800);
  }

  public playGoldHeliDetach(): void {
    // Playful descending chopper release whoosh
    this.playSoftTone('sine', 540, 220, 0.24, 0.055, 0, 1600);
    this.playSoftTone('triangle', 320, 140, 0.2, 0.04, 0.05, 1100);
  }

  private playFlameBurstNoise(dur: number, baseVol: number, fStart: number, fEnd: number): void {
    const vol = this.scaledSfx(baseVol);
    if (this.sfxMuted || !this.ctx || vol <= 0.001) return;
    try {
      const now = this.ctx.currentTime;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 0.9);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(fStart, now);
      filter.frequency.exponentialRampToValueAtTime(fEnd, now + dur * 0.85);
      filter.Q.value = 1.3;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.004, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + dur + 0.01);
    } catch {
      // Ignore
    }
  }
}

export const arcadeAudio = new ArcadeAudio();
