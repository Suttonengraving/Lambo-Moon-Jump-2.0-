import { arcadeAudio } from './audio';
import { DOWN_ZONE_START_RATIO, InputController } from './controls';
import {
  drawSpriteMatrix,
  LAMBO_BOUNCE,
  LAMBO_NORMAL,
  SPRITE_BAT_A,
  SPRITE_BAT_B,
  SPRITE_COFFEE_ROLL,
  SPRITE_DONUT,
  SPRITE_FALL_SHIELD,
  SPRITE_FLAME_GOGGLES,
  SPRITE_FLAME_TANK,
  SPRITE_FLAMETHROWER,
  SPRITE_FRENCH_CRULLER,
  SPRITE_GOLD_DONUT,
  SPRITE_GOLD_HELI_HAT_A,
  SPRITE_GOLD_HELI_HAT_B,
  SPRITE_GOLD_HELICOPTER,
  SPRITE_HOOF_SPRING_COILED,
  SPRITE_HOOF_SPRING_EXTENDED,
  SPRITE_HORNS,
  SPRITE_LAMBO_HORNS_WORN,
  SPRITE_MAGNET,
  SPRITE_METEOR,
  SPRITE_MINE,
  SPRITE_MOON_BOOTS,
  SPRITE_MR_FUZZ_HEAD,
  SPRITE_MR_FUZZ_HEAD_CHOMP,
  SPRITE_MR_FUZZ_POT,
  SPRITE_PROPELLER,
  SPRITE_PROPELLER_HAT_A,
  SPRITE_PROPELLER_HAT_B,
  SPRITE_ROCKET,
  SPRITE_SHIELD,
  SPRITE_SLOWMO,
  SPRITE_SPRING_COILED,
  SPRITE_SPRING_EXTENDED,
  SPRITE_STORM_CLOUD,
  SPRITE_STORM_CLOUD_CHARGED,
  SPRITE_TRAMPOLINE,
  SPRITE_UFO,
  SPRITE_VORTEX,
} from './sprites';
import {
  ActivePowerUpStatus,
  ALTITUDE_ZONES,
  AltitudeZone,
  GamePhase,
  HudSnapshot,
  ObstacleKind,
  PastryKind,
  PlatformItemKind,
  PlatformKind,
  RivalMarker,
  RunSummary,
} from './types';

// Logical climbing shaft dimensions
const SHAFT_W = 420;
const SHAFT_H = 680;

// Core Physics Constants
const GRAVITY = 1380;
const JUMP_VEL = -660;
const ICE_JUMP_VEL = -730;
const SPRING_VEL = -1170;
const TRAMPOLINE_VEL = -1040;
const ROCKET_VEL = -960;
const PROPELLER_VEL = -540;
const GOLD_HELI_VEL = -605;
const STOMP_VEL = -740;
const SHIELD_RESCUE_VEL = -1090;
const FAST_DROP_VEL = 610;
const SLAM_JUMP_MULT = 1.096; // ~20.1% higher jump height when bouncing down onto a platform
const MOON_BOOTS_JUMP_MULT = Math.sqrt(1.25); // Exact +25% higher jump height with Moon Boots
const MOON_BOOTS_SLAM_MULT = Math.sqrt(1.33); // Exact +33% higher jump height with Moon Boots + Slam
const SPRING_SLAM_MULT = Math.sqrt(1.065); // +6.5% higher bounce (5-8% range) when stomping a regular spring
const FAST_DROP_GRACE = 0.13; // Forgiveness window if Down is released right as feet land
const SLAM_ASCENT_GUARD = 0.2; // Prevents lingering Down press from cutting off Slam Bounce lift

const MOVE_ACCEL = 2350;
const MAX_VX = 325;
const FRICTION = 0.86;
const ICE_FRICTION = 0.96;
const DOWN_BRAKE_FRICTION = 0.72; // Crisp air brake when charging straight down without L/R

const LAMBO_W = 40;
const LAMBO_H = 56;
const LAMBO_SPRITE_URL = './assets/aistudio/lambo-normal_41f68b85.png';
const BAA_COOLDOWN_MS = 2000;
const FALL_MSG_INDEX_KEY = 'lambo_moon_jump_fall_msg_idx';
const FALL_MESSAGES = [
  'Lambo will try again tomorrow',
  'Lambo tried his best today',
  'Lambo tried.',
  'Lambo ate too many donuts',
  "Wherever he fell, he's still smiling",
  'Lambo had a bad day',
  'Lambo flew too close to the sun',
  'Lambo did not make it to the moon',
] as const;

const OBSTACLE_FUNNY_MESSAGES: Record<ObstacleKind, readonly string[]> = {
  ufo: [
    'Lambo got vaporized',
    'Lambo got toasted',
    'Lambo got beamed straight to snack space',
  ],
  storm_cloud: [
    'Lambo got toasted',
    'Lambo got vaporized by lightning',
    'Lambo got extra crispy',
  ],
  meteor: [
    'Lambo got toasted by a space rock',
    'Lambo got vaporized on re-entry',
    'Lambo tried to catch a falling star',
  ],
  mr_fuzz: [
    'Mr. Fuzz mistook Lambo for a donut',
    'Lambo lost a staring contest with Mr. Fuzz',
    'Lambo got chomped by Mr. Fuzz',
  ],
  bat: [
    'Lambo booped a Night Bat',
    'Lambo got out-flapped by a bat',
  ],
  mine: [
    'Lambo got toasted by a lunar mine',
    'Lambo hugged a spiky space mine',
  ],
  vortex: [
    'Lambo got vaporized in a Void Vortex',
    'Lambo got spun into next Tuesday',
  ],
};

// Power-up durations (seconds)
const ROCKET_DURATION = 2.25;
const PROPELLER_DURATION = 3.3;
const GOLD_HELI_DURATION = PROPELLER_DURATION * 1.5; // 4.95s (1.5x normal propeller!)
const GOLD_HELI_COAST_OFF = 0.85; // Detaches early so Lambo never breaks landing platforms above him
const GOLD_HELI_MIN_ALT = 750;
const MAGNET_DURATION = 8.5;
const MOON_BOOTS_DURATION = 12.0;
const SLOWMO_DURATION = 6.5;
const FLAMETHROWER_DURATION = 7.5;
const COMBO_WINDOW = 2.9;

// 3-Shield stack & 750m auto-recharging Enemy Shield constants
const AUTO_SHIELD_ALTITUDE = 750;
const AUTO_SHIELD_RECHARGE = 15.0;
const MAX_TOTAL_SHIELDS = 3;
const SHIELD_VISUAL_DURATION = 3.0; // Close-up shield rings tuck into corner icons after 3s

interface PlatformItem {
  kind: PlatformItemKind;
  collected: boolean;
  extended: boolean;
  offsetX: number;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  vx: number;
  broken: boolean;
  item: PlatformItem | null;
  springAnim: number;
  phaseOffset: number;
  conveyorDir: number;
}

interface Donut {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PastryKind;
  collected: boolean;
  bobPhase: number;
}

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  phase: number;
  defeated: boolean;
  nearMissed: boolean;
  // Storm cloud lightning cycle
  boltTimer: number;
  boltState: 'idle' | 'charging' | 'firing';
  // Meteor telegraph
  telegraphTimer: number;
  active: boolean;
  // Orbit radius for mine
  orbitR: number;
  // Mr. Fuzz potted tendril plant fields
  anchorPlatform?: Platform;
  anchorOffsetX?: number;
  fuzzState?: 'idle' | 'alert' | 'bite' | 'recover';
  fuzzTimer?: number;
  tendrilPhase?: number;
  tendrilLeftReach?: number;
  tendrilRightReach?: number;
  facingLeft?: boolean;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Star {
  x: number; // normalized 0..1 of full viewport width
  y: number; // normalized 0..1 of full viewport height
  size: number;
  parallax: number;
  phase: number;
  speed: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  length: number;
}

interface LamboEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingLeft: boolean;
  squishTimer: number;
  stretchTimer: number;
  spinTimer: number;
  flashTimer: number;
  iceSlideTimer: number;
  rocketTimer: number;
  propellerTimer: number;
  goldHeliTimer: number;
  goldHeliDetached: boolean;
  magnetTimer: number;
  moonBootsTimer: number;
  slowmoTimer: number;
  flamethrowerTimer: number;
  autoShieldUnlocked: boolean;
  autoShieldReady: boolean;
  autoShieldCooldown: number;
  extraEnemyShields: number;
  hasFallShield: boolean;
  hasHorns: boolean;
  shieldVisualTimer: number;
  invulnTimer: number;
  isFastDropping: boolean;
  fastDropGraceTimer: number;
  slamAscentGuardTimer: number;
}

export class LamboGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private hudEmitAccum = 0;

  // Viewport geometry
  private viewW = 800;
  private viewH = 680;
  private dpr = 1;
  private shaftScale = 1;
  private shaftOriginX = 0;
  private shaftOriginY = 0;

  // Game state
  private phase: GamePhase = 'TITLE';
  private globalTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Scoring & progression
  private cameraY = 0;
  private maxAltitude = 0;
  private bonusPoints = 0;
  private donutCount = 0;
  private stompCount = 0;
  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private totalScore = 0;
  private bestScore = 0;
  private currentZoneIndex = 0;
  private fullMoonReached = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private runSummary: RunSummary | null = null;

  // World entities
  private lambo: LamboEntity;
  private platforms: Platform[] = [];
  private donuts: Donut[] = [];
  private obstacles: Obstacle[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private stars: Star[] = [];
  private shootingStars: ShootingStar[] = [];
  private rivalMarkers: RivalMarker[] = [];

  private highestPlatformY = 0;
  private consecutiveUnstable = 0;
  private nextObstacleId = 1;
  private meteorCooldown = 4.5;
  private shootingStarCooldown = 3.0;
  private pruneAccum = 0;
  private gameOverAtMs = 0;
  private screenShakeEnabled = true;
  private fuzzPowerupBoostPlatforms = 0;
  private detachedHeli: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vRot: number;
    life: number;
  } | null = null;

  // Lambo PNG sprite + Title Screen interactive "baa!" state
  private lamboSpriteImg: HTMLImageElement | null = null;
  private lamboSpriteReady = false;
  private lastBaaTimestamp = -BAA_COOLDOWN_MS;
  private titleBaaAnimTimer = 0;
  private titleBaaTextTimer = 0;
  private fallMessageIndex = 0;

  // Unified anti-stick input controller (physical keys + per-pointer touch/mouse zones)
  private controls = new InputController();

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialBestScore: number,
    initialRivals: RivalMarker[]
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.bestScore = initialBestScore;
    this.rivalMarkers = initialRivals.map((m) => ({ ...m, passed: false }));

    // Load rotating fall message index
    try {
      const savedIdx = parseInt(window.localStorage.getItem(FALL_MSG_INDEX_KEY) || '0', 10);
      this.fallMessageIndex = Number.isFinite(savedIdx) ? savedIdx % FALL_MESSAGES.length : 0;
    } catch {
      this.fallMessageIndex = 0;
    }

    // Load official lambo-normal.png sprite
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        this.lamboSpriteReady = true;
      };
      img.src = LAMBO_SPRITE_URL;
      this.lamboSpriteImg = img;
    }

    this.lambo = this.createInitialLambo();
    this.initParticlePool();
    this.initStars();
    this.resize();
    this.resetWorld();
    this.emitHud(true);
  }

  private createInitialLambo(): LamboEntity {
    return {
      x: SHAFT_W / 2 - LAMBO_W / 2,
      y: SHAFT_H - 145,
      vx: 0,
      vy: JUMP_VEL * 0.88,
      facingLeft: false,
      squishTimer: 0,
      stretchTimer: 0,
      spinTimer: 0,
      flashTimer: 0,
      iceSlideTimer: 0,
      rocketTimer: 0,
      propellerTimer: 0,
      goldHeliTimer: 0,
      goldHeliDetached: false,
      magnetTimer: 0,
      moonBootsTimer: 0,
      slowmoTimer: 0,
      flamethrowerTimer: 0,
      autoShieldUnlocked: false,
      autoShieldReady: false,
      autoShieldCooldown: 0,
      extraEnemyShields: 0,
      hasFallShield: false,
      hasHorns: false,
      shieldVisualTimer: 0,
      invulnTimer: 0,
      isFastDropping: false,
      fastDropGraceTimer: 0,
      slamAscentGuardTimer: 0,
    };
  }

  private getEnemyShieldCount(): number {
    return (this.lambo.autoShieldReady ? 1 : 0) + this.lambo.extraEnemyShields;
  }

  private getTotalShieldCount(): number {
    return this.getEnemyShieldCount() + (this.lambo.hasFallShield ? 1 : 0);
  }

  private initParticlePool(): void {
    this.particles = [];
    for (let i = 0; i < 180; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        life: 0,
        maxLife: 0.3,
        color: '#FFFFFF',
      });
    }
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        size: Math.random() < 0.22 ? 2 : 1,
        parallax: 0.08 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.8,
      });
    }
  }

  public setBestScore(score: number): void {
    if (score > this.bestScore) {
      this.bestScore = score;
      this.emitHud(true);
    }
  }

  public setRivalMarkers(markers: RivalMarker[]): void {
    this.rivalMarkers = markers.map((m) => ({
      ...m,
      passed: this.maxAltitude >= m.altitude,
    }));
  }

  public setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
    if (!enabled) {
      this.shakeIntensity = 0;
    }
  }

  public canRestartFromGameOver(): boolean {
    return performance.now() - this.gameOverAtMs >= 650;
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(480, height);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);

    // Reserve clean breathing room on desktop & full-height framing on narrow mobile
    const isNarrow = this.viewW < 540;
    const availH = isNarrow ? this.viewH - 20 : this.viewH - 28;
    const availW = isNarrow ? this.viewW - 4 : this.viewW - 32;
    this.shaftScale = Math.min(availW / SHAFT_W, availH / SHAFT_H);
    this.shaftOriginX = Math.round((this.viewW - SHAFT_W * this.shaftScale) / 2);
    this.shaftOriginY = Math.round((this.viewH - SHAFT_H * this.shaftScale) / 2);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTs = 0;
    const loop = (ts: number) => {
      if (!this.lastFrameTs) this.lastFrameTs = ts;
      const rawDt = (ts - this.lastFrameTs) / 1000;
      this.lastFrameTs = ts;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startNewRun(): void {
    arcadeAudio.unlock();
    arcadeAudio.playLevelMusic(true);
    this.controls.reset();
    this.titleBaaAnimTimer = 0;
    this.titleBaaTextTimer = 0;
    this.resetWorld();
    this.phase = 'PLAYING';
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.controls.reset();
      arcadeAudio.pauseMusic();
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastFrameTs = 0;
      arcadeAudio.resumeMusic();
      this.emitHud(true);
    }
  }

  public pauseIfPlaying(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.controls.reset();
      arcadeAudio.pauseMusic();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.controls.reset();
    this.resetWorld();
    this.phase = 'TITLE';
    arcadeAudio.playIntroMusic(false);
    this.emitHud(true);
  }

  private getTitleLamboBounds(): { x: number; y: number; w: number; h: number } {
    const bounceWave = Math.abs(Math.sin(this.globalTime * 3.8));
    const baaPop = this.titleBaaAnimTimer > 0 ? Math.sin((this.titleBaaAnimTimer / 0.42) * Math.PI) * 16 : 0;
    const w = 60; // 1.5x of 40x56
    const h = 84;
    const x = SHAFT_W / 2 - w / 2;
    const y = 474 - Math.round(bounceWave * 50) - Math.round(baaPop);
    return { x, y, w, h };
  }

  public isPointOnTitleLambo(clientX: number, clientY: number): boolean {
    if (this.phase !== 'TITLE') return false;
    const rect = this.canvas.getBoundingClientRect();
    const sx = (clientX - rect.left - this.shaftOriginX) / this.shaftScale;
    const sy = (clientY - rect.top - this.shaftOriginY) / this.shaftScale;
    const b = this.getTitleLamboBounds();
    const pad = 12;
    return sx >= b.x - pad && sx <= b.x + b.w + pad && sy >= b.y - pad && sy <= b.y + b.h + pad;
  }

  /**
   * Handles clicking or tapping directly on Lambo on the Title Screen.
   * Triggers a cute "baa!" sound and animation, gated to once every 2 seconds.
   */
  public pokeTitleLambo(clientX: number, clientY: number): boolean {
    if (!this.isPointOnTitleLambo(clientX, clientY)) return false;
    arcadeAudio.unlock();
    const now = performance.now();
    if (now - this.lastBaaTimestamp >= BAA_COOLDOWN_MS) {
      this.lastBaaTimestamp = now;
      this.titleBaaAnimTimer = 0.42;
      this.titleBaaTextTimer = 0.95;
      arcadeAudio.playBaa();
    }
    return true;
  }

  private nextFallMessage(): string {
    // Extra playful nod when Lambo hauled a big donut stash before falling!
    if (this.donutCount >= 10 && Math.random() < 0.45) {
      return 'Lambo ate too many donuts';
    }
    const msg = FALL_MESSAGES[this.fallMessageIndex % FALL_MESSAGES.length];
    this.fallMessageIndex = (this.fallMessageIndex + 1) % FALL_MESSAGES.length;
    try {
      window.localStorage.setItem(FALL_MSG_INDEX_KEY, String(this.fallMessageIndex));
    } catch {
      // Ignore storage errors
    }
    return msg;
  }

  private pickObstacleCause(kind: ObstacleKind): string {
    const pool = OBSTACLE_FUNNY_MESSAGES[kind];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  public handleKeyDown(code: string, key: string): boolean {
    return this.controls.setKeyDown(code, key);
  }

  public handleKeyUp(code: string, key: string): boolean {
    return this.controls.setKeyUp(code, key);
  }

  private triggerSlamHaptic(durationMs: number): void {
    if (!this.screenShakeEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(durationMs);
      }
    } catch {
      // Ignore unsupported or blocked vibration APIs
    }
  }

  public handlePointerDown(
    pointerId: number,
    clientX: number,
    clientY: number,
    pointerType = 'touch'
  ): void {
    const wasDown = this.controls.getSnapshot().down;
    const rect = this.canvas.getBoundingClientRect();
    const zone = this.controls.setPointerDown(pointerId, clientX, clientY, rect, pointerType);
    if (zone === 'down' && !wasDown) {
      this.triggerSlamHaptic(12);
    }
  }

  public handlePointerMove(
    pointerId: number,
    clientX: number,
    clientY: number,
    isPrimaryButtonHeld: boolean
  ): void {
    if (!this.controls.hasActivePointer(pointerId)) return;
    const wasDown = this.controls.getSnapshot().down;
    const rect = this.canvas.getBoundingClientRect();
    this.controls.setPointerMove(pointerId, clientX, clientY, rect, isPrimaryButtonHeld);
    if (!wasDown && this.controls.getSnapshot().down) {
      this.triggerSlamHaptic(12);
    }
  }

  public handlePointerUp(pointerId: number): void {
    this.controls.releasePointer(pointerId);
  }

  public clearTouchPointers(): void {
    this.controls.clearTouchPointers();
  }

  public clearInputs(): void {
    this.controls.reset();
  }

  private resetWorld(): void {
    this.cameraY = 0;
    this.maxAltitude = 0;
    this.bonusPoints = 0;
    this.donutCount = 0;
    this.stompCount = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.totalScore = 0;
    this.currentZoneIndex = 0;
    this.fullMoonReached = false;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.runSummary = null;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.consecutiveUnstable = 0;
    this.meteorCooldown = 4.5;
    this.fuzzPowerupBoostPlatforms = 0;
    this.detachedHeli = null;

    this.platforms = [];
    this.donuts = [];
    this.obstacles = [];
    this.floatingTexts = [];
    for (const pt of this.particles) pt.active = false;
    for (const m of this.rivalMarkers) m.passed = false;

    this.lambo = this.createInitialLambo();

    // Guaranteed solid launchpad directly beneath Lambo
    this.platforms.push({
      x: SHAFT_W / 2 - 48,
      y: SHAFT_H - 76,
      w: 96,
      h: 12,
      kind: 'static',
      vx: 0,
      broken: false,
      item: null,
      springAnim: 0,
      phaseOffset: 0,
      conveyorDir: 1,
    });

    // Two generous starter ledges
    this.platforms.push({
      x: SHAFT_W / 2 - 125,
      y: SHAFT_H - 154,
      w: 84,
      h: 12,
      kind: 'static',
      vx: 0,
      broken: false,
      item: null,
      springAnim: 0,
      phaseOffset: 0,
      conveyorDir: 1,
    });
    this.platforms.push({
      x: SHAFT_W / 2 + 38,
      y: SHAFT_H - 226,
      w: 84,
      h: 12,
      kind: 'static',
      vx: 0,
      broken: false,
      item: { kind: 'spring', collected: false, extended: false, offsetX: 30 },
      springAnim: 0,
      phaseOffset: 0,
      conveyorDir: 1,
    });

    this.highestPlatformY = SHAFT_H - 226;
    this.generateWorldUpTo(this.cameraY - SHAFT_H * 1.2);
  }

  private getCurrentZone(): AltitudeZone {
    return ALTITUDE_ZONES[this.currentZoneIndex] ?? ALTITUDE_ZONES[0];
  }

  private computeTotalScore(): number {
    return Math.round(this.maxAltitude + this.bonusPoints);
  }

  private addComboAction(basePoints: number, x: number, y: number, labelPrefix?: string, color = '#FFFFFF'): void {
    const slowMult = this.lambo.slowmoTimer > 0 ? 2 : 1;
    const earned = Math.round(basePoints * this.combo * slowMult);
    this.bonusPoints += earned;

    if (this.comboTimer > 0) {
      this.combo = Math.min(5, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.comboTimer = COMBO_WINDOW;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const text = labelPrefix ? `${labelPrefix} +${earned}` : `+${earned}`;
    this.addFloatingText(x, y, text, slowMult > 1 ? '#8CE8FF' : color);
    this.updateScoreTracking();
  }

  private updateScoreTracking(): void {
    this.totalScore = this.computeTotalScore();
    if (this.totalScore > this.bestScore) {
      this.bestScore = this.totalScore;
    }
  }

  private addFloatingText(x: number, y: number, text: string, color = '#FFFFFF'): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    spreadVx: number,
    minVy: number,
    maxVy: number,
    life: number,
    color = '#FFFFFF'
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      pt.x = x + (Math.random() - 0.5) * 16;
      pt.y = y + (Math.random() - 0.5) * 8;
      pt.vx = (Math.random() - 0.5) * spreadVx;
      pt.vy = minVy + Math.random() * (maxVy - minVy);
      pt.size = Math.random() < 0.5 ? 2 : 3;
      pt.maxLife = life * (0.65 + Math.random() * 0.45);
      pt.life = pt.maxLife;
      pt.color = color;
      spawned++;
    }
  }

  private triggerShake(intensity: number): void {
    if (!this.screenShakeEnabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private generateWorldUpTo(targetY: number): void {
    while (this.highestPlatformY > targetY) {
      const altAtSpawn = Math.max(this.maxAltitude, Math.floor(-this.highestPlatformY / 10));
      const difficulty = Math.min(1, altAtSpawn / 3200);

      // Keep vertical gaps comfortably below Lambo's ~158px jump arc
      const minGap = 48 + difficulty * 18;
      const maxGap = 94 + difficulty * 24;
      const gap = minGap + Math.random() * (maxGap - minGap);
      const nextY = this.highestPlatformY - gap;

      const pw = Math.round(76 - difficulty * 14);
      const px = 14 + Math.random() * (SHAFT_W - pw - 28);

      // Platform kind selection with safety guarantee (never >1 fragile/phase in a row)
      let kind: PlatformKind = 'static';
      const allowUnstable = this.consecutiveUnstable === 0;
      const r = Math.random();
      const movingChance = Math.min(0.32, Math.max(0, (altAtSpawn - 90) / 1400));
      const fragileChance = allowUnstable ? Math.min(0.18, Math.max(0, (altAtSpawn - 210) / 1600)) : 0;
      const phaseChance = allowUnstable ? Math.min(0.13, Math.max(0, (altAtSpawn - 380) / 2100)) : 0;
      const iceChance = Math.min(0.13, Math.max(0, (altAtSpawn - 480) / 2200));
      const conveyorChance = Math.min(0.11, Math.max(0, (altAtSpawn - 820) / 2500));

      if (r < movingChance) {
        kind = 'moving';
      } else if (r < movingChance + fragileChance) {
        kind = 'fragile';
      } else if (r < movingChance + fragileChance + phaseChance) {
        kind = 'phase';
      } else if (r < movingChance + fragileChance + phaseChance + iceChance) {
        kind = 'ice';
      } else if (r < movingChance + fragileChance + phaseChance + iceChance + conveyorChance) {
        kind = 'conveyor';
      }

      if (kind === 'fragile' || kind === 'phase') {
        this.consecutiveUnstable++;
      } else {
        this.consecutiveUnstable = 0;
      }

      const speed = (48 + Math.random() * 54 + difficulty * 42) * (Math.random() < 0.5 ? 1 : -1);

      // Power-ups & boosters on solid (non-fragile, non-phase) platforms
      let item: PlatformItem | null = null;
      if (kind !== 'fragile' && kind !== 'phase') {
        const itemRoll = Math.random();
        const flameBoosted = this.fuzzPowerupBoostPlatforms > 0;
        const canOfferFlame =
          altAtSpawn > 220 &&
          this.lambo.flamethrowerTimer <= 0 &&
          !this.platforms.some(
            (existing) =>
              existing.item?.kind === 'flamethrower' &&
              !existing.item.collected &&
              Math.abs(existing.y - nextY) < 900
          );

        const canOfferGoldHeli =
          altAtSpawn >= GOLD_HELI_MIN_ALT &&
          this.lambo.goldHeliTimer <= 0 &&
          !this.platforms.some(
            (existing) =>
              existing.item?.kind === 'gold_helicopter' &&
              !existing.item.collected &&
              Math.abs(existing.y - nextY) < 950
          );

        if (canOfferFlame && itemRoll < (flameBoosted ? 0.18 : 0.016)) {
          item = { kind: 'flamethrower', collected: false, extended: false, offsetX: pw / 2 - 14 };
          this.fuzzPowerupBoostPlatforms = 0;
        } else if (altAtSpawn > 90 && itemRoll < 0.026) {
          item = { kind: 'rocket', collected: false, extended: false, offsetX: pw / 2 - 10 };
        } else if (canOfferGoldHeli && itemRoll < 0.038) {
          // Rare Golden Helicopter (750m+, 0.012 chance = half of normal propeller's 0.024!)
          item = { kind: 'gold_helicopter', collected: false, extended: false, offsetX: pw / 2 - 16 };
        } else if (altAtSpawn > 130 && itemRoll < 0.062) {
          // Normal Propeller Beanie (0.024 spawn slice)
          item = { kind: 'propeller', collected: false, extended: false, offsetX: pw / 2 - 14 };
        } else if (itemRoll < 0.088) {
          // Moon Boots (available right from 0m+ at normal rarity, 12s duration)
          item = { kind: 'moon_boots', collected: false, extended: false, offsetX: pw / 2 - 14 };
        } else if (altAtSpawn > 190 && !this.lambo.hasHorns && itemRoll < 0.11) {
          // Lambo Horns — separate shield-type power-up (stays until broken headbutting an enemy from below!)
          item = { kind: 'horns', collected: false, extended: false, offsetX: pw / 2 - 14 };
        } else if (altAtSpawn > 160 && itemRoll < 0.138) {
          // Enemy Shield pickup (stackable up to 3 total shields)
          item = { kind: 'shield', collected: false, extended: false, offsetX: pw / 2 - 12 };
        } else if (altAtSpawn > 240 && itemRoll < 0.158) {
          // Dedicated Fall Shield pickup (max 1 held at once)
          item = { kind: 'fall_shield', collected: false, extended: false, offsetX: pw / 2 - 12 };
        } else if (altAtSpawn > 120 && itemRoll < 0.186) {
          item = { kind: 'magnet', collected: false, extended: false, offsetX: pw / 2 - 12 };
        } else if (altAtSpawn > 280 && itemRoll < 0.208) {
          item = { kind: 'slowmo', collected: false, extended: false, offsetX: pw / 2 - 10 };
        } else if (altAtSpawn > 180 && itemRoll < 0.246) {
          item = { kind: 'trampoline', collected: false, extended: false, offsetX: pw / 2 - 18 };
        } else if (itemRoll < 0.331) {
          item = { kind: 'spring', collected: false, extended: false, offsetX: pw / 2 - 12 };
        }

        if (this.fuzzPowerupBoostPlatforms > 0) {
          this.fuzzPowerupBoostPlatforms--;
        }
      }

      const newPlatform: Platform = {
        x: px,
        y: nextY,
        w: pw,
        h: 12,
        kind,
        vx: kind === 'moving' ? speed : 0,
        broken: false,
        item,
        springAnim: 0,
        phaseOffset: Math.random() * 5.0,
        conveyorDir: Math.random() < 0.5 ? -1 : 1,
      };
      this.platforms.push(newPlatform);

      // Occasionally anchor Mr. Fuzz in his flower pot onto solid platforms (240m+)
      const spawnedMrFuzz = this.maybeSpawnMrFuzz(newPlatform, altAtSpawn, difficulty);

      // Spawn Pastries & Donut arcs above platforms without items or Mr. Fuzz
      if (!item && !spawnedMrFuzz && Math.random() < 0.35) {
        const centerX = px + pw / 2;
        const hasActiveCoffeeRoll = this.donuts.some(
          (d) => !d.collected && d.kind === 'coffee_roll'
        );
        const hasActiveCruller = this.donuts.some(
          (d) => !d.collected && d.kind === 'french_cruller'
        );

        const specialRoll = Math.random();
        if (altAtSpawn >= 1500 && !hasActiveCruller && specialRoll < 0.14) {
          // 1,500m+ French Cruller: same larger 26x26 size as Coffee Roll, worth even more!
          const dx = Math.max(18, Math.min(SHAFT_W - 44, centerX - 13));
          this.donuts.push({
            x: dx,
            y: nextY - 38,
            w: 26,
            h: 26,
            kind: 'french_cruller',
            collected: false,
            bobPhase: Math.random() * Math.PI * 2,
          });
        } else if (altAtSpawn >= 280 && !hasActiveCoffeeRoll && specialRoll < 0.28) {
          // Cinnamon Coffee Roll: slightly larger 26x26 pastry, strictly ONE at a time!
          const dx = Math.max(18, Math.min(SHAFT_W - 44, centerX - 13));
          this.donuts.push({
            x: dx,
            y: nextY - 38,
            w: 26,
            h: 26,
            kind: 'coffee_roll',
            collected: false,
            bobPhase: Math.random() * Math.PI * 2,
          });
        } else {
          const count = Math.random() < 0.48 ? 3 : 1;
          const goldenChance = altAtSpawn > 500 ? 0.16 : 0.07;
          for (let i = 0; i < count; i++) {
            const offset = count === 1 ? 0 : (i - 1) * 28;
            const arcY = count === 1 ? -34 : -28 - (i === 1 ? 16 : 0);
            const dx = Math.max(18, Math.min(SHAFT_W - 38, centerX + offset - 10));
            this.donuts.push({
              x: dx,
              y: nextY + arcY,
              w: 20,
              h: 20,
              kind: Math.random() < goldenChance ? 'golden' : 'donut',
              collected: false,
              bobPhase: Math.random() * Math.PI * 2,
            });
          }
        }
      }

      // Spawn Zone-Progressive Obstacles with safe clearance
      this.maybeSpawnObstacle(nextY - 26, altAtSpawn, difficulty, item !== null || spawnedMrFuzz);

      this.highestPlatformY = nextY;
    }
  }

  private maybeSpawnMrFuzz(platform: Platform, altAtSpawn: number, difficulty: number): boolean {
    if (altAtSpawn < 240) return false;
    if (platform.item !== null) return false;
    if (platform.kind !== 'static' && platform.kind !== 'moving') return false;
    if (platform.w < 64) return false;

    // Respect obstacle vertical breathing room
    const minSpacing = Math.max(220, 330 - difficulty * 95);
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (Math.abs(this.obstacles[i].y - platform.y) < minSpacing) {
        return false;
      }
    }

    // Occasional appearance (~9% on eligible solid platforms)
    const chance = 0.08 + difficulty * 0.04;
    if (Math.random() > chance) return false;

    const potW = 32;
    const anchorOffsetX = Math.round((platform.w - potW) / 2);
    const potX = platform.x + anchorOffsetX;
    const potY = platform.y - 16;
    const headY = potY - 76;

    this.obstacles.push({
      id: this.nextObstacleId++,
      kind: 'mr_fuzz',
      x: potX + 1,
      y: headY,
      baseX: potX,
      baseY: potY,
      w: 30,
      h: 76,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
      defeated: false,
      nearMissed: false,
      boltTimer: 0,
      boltState: 'idle',
      telegraphTimer: 0,
      active: true,
      orbitR: 0,
      anchorPlatform: platform,
      anchorOffsetX,
      fuzzState: 'idle',
      fuzzTimer: 0,
      tendrilPhase: Math.random() * Math.PI * 2,
      tendrilLeftReach: 56,
      tendrilRightReach: 48,
      facingLeft: potX > SHAFT_W / 2,
    });

    // Pair Mr. Fuzz encounters with a boosted chance for the rare Flamethrower Pack nearby!
    if (Math.random() < 0.55) {
      this.fuzzPowerupBoostPlatforms = Math.max(this.fuzzPowerupBoostPlatforms, 3);
    }

    return true;
  }

  private maybeSpawnObstacle(
    y: number,
    altAtSpawn: number,
    difficulty: number,
    platformHasItem: boolean
  ): void {
    if (altAtSpawn < 170 || platformHasItem) return;

    // Maintain vertical breathing room between obstacles
    const minObstacleSpacing = Math.max(195, 310 - difficulty * 110);
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (Math.abs(this.obstacles[i].y - y) < minObstacleSpacing) {
        return;
      }
    }

    const spawnChance = 0.12 + difficulty * 0.16;
    if (Math.random() > spawnChance) return;

    const pool: ObstacleKind[] = ['bat'];
    if (altAtSpawn >= 320) pool.push('storm_cloud');
    if (altAtSpawn >= 550) pool.push('ufo');
    if (altAtSpawn >= 950) pool.push('mine');
    if (altAtSpawn >= 1100) pool.push('vortex');

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const margin = 44;
    const x = margin + Math.random() * (SHAFT_W - margin * 2);

    if (chosen === 'bat') {
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind: 'bat',
        x,
        y,
        baseX: x,
        baseY: y,
        w: 32,
        h: 20,
        vx: (68 + difficulty * 55) * (Math.random() < 0.5 ? 1 : -1),
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        defeated: false,
        nearMissed: false,
        boltTimer: 0,
        boltState: 'idle',
        telegraphTimer: 0,
        active: true,
        orbitR: 0,
      });
    } else if (chosen === 'storm_cloud') {
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind: 'storm_cloud',
        x: Math.max(24, Math.min(SHAFT_W - 64, x)),
        y,
        baseX: x,
        baseY: y,
        w: 40,
        h: 24,
        vx: (32 + difficulty * 24) * (Math.random() < 0.5 ? 1 : -1),
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        defeated: false,
        nearMissed: false,
        boltTimer: 1.4 + Math.random() * 1.6,
        boltState: 'idle',
        telegraphTimer: 0,
        active: true,
        orbitR: 0,
      });
    } else if (chosen === 'ufo') {
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind: 'ufo',
        x: Math.max(24, Math.min(SHAFT_W - 64, x)),
        y,
        baseX: x,
        baseY: y,
        w: 40,
        h: 22,
        vx: (58 + difficulty * 45) * (Math.random() < 0.5 ? 1 : -1),
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        defeated: false,
        nearMissed: false,
        boltTimer: 0,
        boltState: 'idle',
        telegraphTimer: 0,
        active: true,
        orbitR: 0,
      });
    } else if (chosen === 'mine') {
      const centerX = Math.max(66, Math.min(SHAFT_W - 66, x));
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind: 'mine',
        x: centerX,
        y,
        baseX: centerX,
        baseY: y,
        w: 28,
        h: 28,
        vx: 0,
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        defeated: false,
        nearMissed: false,
        boltTimer: 0,
        boltState: 'idle',
        telegraphTimer: 0,
        active: true,
        orbitR: 26 + Math.random() * 18,
      });
    } else if (chosen === 'vortex') {
      const cx = Math.max(64, Math.min(SHAFT_W - 96, x));
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind: 'vortex',
        x: cx,
        y,
        baseX: cx,
        baseY: y,
        w: 32,
        h: 32,
        vx: 0,
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        defeated: false,
        nearMissed: false,
        boltTimer: 0,
        boltState: 'idle',
        telegraphTimer: 0,
        active: true,
        orbitR: 0,
      });
    }
  }

  private spawnMeteor(): void {
    // Target near Lambo's X (with generous dodgeable offset)
    const targetX = Math.max(
      28,
      Math.min(SHAFT_W - 52, this.lambo.x + (Math.random() - 0.5) * 160)
    );
    this.obstacles.push({
      id: this.nextObstacleId++,
      kind: 'meteor',
      x: targetX,
      y: this.cameraY - 40,
      baseX: targetX,
      baseY: this.cameraY - 40,
      w: 24,
      h: 28,
      vx: (Math.random() - 0.5) * 45,
      vy: 420 + Math.min(200, this.maxAltitude * 0.08),
      phase: 0,
      defeated: false,
      nearMissed: false,
      boltTimer: 0,
      boltState: 'idle',
      telegraphTimer: 0.95,
      active: false,
      orbitR: 0,
    });
    arcadeAudio.playMeteorWarn();
  }

  private spawnRocketDonutTrail(startX: number, startY: number): void {
    for (let i = 1; i <= 8; i++) {
      this.donuts.push({
        x: Math.max(20, Math.min(SHAFT_W - 40, startX + Math.sin(i * 0.85) * 46)),
        y: startY - i * 160,
        w: 20,
        h: 20,
        kind: i % 4 === 0 ? 'golden' : 'donut',
        collected: false,
        bobPhase: i * 0.6,
      });
    }
  }

  private isPhasePlatformSolid(p: Platform): boolean {
    if (p.kind !== 'phase') return true;
    const cycle = (this.globalTime + p.phaseOffset) % 3.6;
    return cycle < 2.25;
  }

  private isPhasePlatformWarning(p: Platform): boolean {
    if (p.kind !== 'phase') return false;
    const cycle = (this.globalTime + p.phaseOffset) % 3.6;
    return cycle >= 1.55 && cycle < 2.25;
  }

  private handleObstacleCollision(obs: Obstacle, causeText: string): void {
    if (this.lambo.invulnTimer > 0) return;

    // Rocket, Propeller, Active Golden Helicopter, or Flamethrower Pack grants full obstacle immunity!
    const goldHeliImmune = this.lambo.goldHeliTimer > 0 && !this.lambo.goldHeliDetached;
    if (
      this.lambo.rocketTimer > 0 ||
      this.lambo.propellerTimer > 0 ||
      goldHeliImmune ||
      this.lambo.flamethrowerTimer > 0
    ) {
      obs.defeated = true;
      this.stompCount++;
      this.hitstopTimer = this.screenShakeEnabled ? 0.04 : 0;
      this.triggerShake(5);
      if (this.lambo.flamethrowerTimer > 0) {
        arcadeAudio.playFlameRoast();
        this.spawnParticles(obs.x + obs.w / 2, obs.y + obs.h / 2, 18, 240, -160, 140, 0.45, '#FF6B6B');
        this.spawnParticles(obs.x + obs.w / 2, obs.y + obs.h / 2, 10, 200, -140, 120, 0.4, '#F5D061');
        const pts = obs.kind === 'mr_fuzz' ? 150 : 120;
        const label = obs.kind === 'mr_fuzz' ? 'FUZZ TOASTED' : 'IMMUNE';
        this.addComboAction(pts, obs.x + obs.w / 2, obs.y, label, '#FF6B6B');
      } else {
        arcadeAudio.playStomp();
        this.spawnParticles(obs.x + obs.w / 2, obs.y + obs.h / 2, 16, 220, -140, 140, 0.45, '#F5D061');
        this.addComboAction(120, obs.x + obs.w / 2, obs.y, goldHeliImmune ? 'GOLD SMASH' : 'SMASH', '#F5D061');
      }
      return;
    }

    // Separate Lambo Horns Power-Up: defeats any enemy from below (even unstompable hazards!)
    // Breaks after 1 enemy headbutt without touching Enemy Shields or Fall Shield.
    const hittingFromBelow =
      this.lambo.vy <= 45 || this.lambo.y + LAMBO_H * 0.45 >= obs.y + obs.h * 0.35;
    if (this.lambo.hasHorns && hittingFromBelow) {
      this.lambo.hasHorns = false;
      this.lambo.invulnTimer = 0.85;
      this.lambo.vy = Math.min(this.lambo.vy, JUMP_VEL * 1.04);
      this.lambo.stretchTimer = 0.18;
      obs.defeated = true;
      this.stompCount++;
      this.hitstopTimer = this.screenShakeEnabled ? 0.055 : 0;
      this.triggerShake(6.5);
      arcadeAudio.playHornRam();
      this.spawnParticles(
        obs.x + obs.w / 2,
        obs.y + obs.h / 2,
        18,
        240,
        -190,
        120,
        0.46,
        '#F5D061'
      );
      this.spawnParticles(
        obs.x + obs.w / 2,
        obs.y + obs.h / 2,
        12,
        200,
        -160,
        100,
        0.4,
        '#FFFFFF'
      );
      this.addComboAction(140, obs.x + obs.w / 2, obs.y - 8, 'HORN RAM', '#F5D061');
      this.emitHud(true);
      return;
    }

    // Enemy Shields absorb obstacle hits!
    // Spends extra stacked Enemy Shields first; otherwise spends the 750m Auto Enemy Shield
    // and starts its 15-second recharge timer (if hit again while recharging, Lambo dies!).
    // Fall Shield is strictly reserved for bottom falls and never consumed here.
    if (this.lambo.extraEnemyShields > 0 || this.lambo.autoShieldReady) {
      let saveLabel = 'SHIELD SAVE!';
      if (this.lambo.extraEnemyShields > 0) {
        this.lambo.extraEnemyShields--;
        const remainingEnemy = this.getEnemyShieldCount();
        saveLabel = remainingEnemy > 0 ? `SHIELD SAVE (${remainingEnemy} LEFT)` : 'SHIELD SAVE!';
      } else {
        this.lambo.autoShieldReady = false;
        this.lambo.autoShieldCooldown = AUTO_SHIELD_RECHARGE;
        saveLabel = 'AUTO SHIELD · 15S';
      }

      this.lambo.invulnTimer = 1.1;
      this.lambo.vy = JUMP_VEL * 1.15;
      this.lambo.flashTimer = this.screenShakeEnabled ? 0.25 : 0;
      obs.defeated = true;
      this.hitstopTimer = this.screenShakeEnabled ? 0.065 : 0;
      this.triggerShake(8);
      arcadeAudio.playShieldSave();
      this.spawnParticles(
        this.lambo.x + LAMBO_W / 2,
        this.lambo.y + LAMBO_H / 2,
        22,
        280,
        -220,
        220,
        0.5,
        '#8CE8FF'
      );
      this.addFloatingText(this.lambo.x + LAMBO_W / 2, this.lambo.y - 12, saveLabel, '#8CE8FF');
      this.emitHud(true);
      return;
    }

    // Otherwise lethal obstacle hit!
    this.endRun(causeText);
  }

  private endRun(causeOfFall: string): void {
    if (this.phase === 'GAMEOVER') return;
    this.phase = 'GAMEOVER';
    this.gameOverAtMs = performance.now();
    this.hitstopTimer = 0;
    this.triggerShake(9);
    this.controls.reset();
    this.updateScoreTracking();

    const isNewBest = this.totalScore >= this.bestScore && this.totalScore > 0;
    arcadeAudio.playFallThudThenIntro(isNewBest && this.totalScore > 400);

    this.runSummary = {
      score: this.totalScore,
      altitude: this.maxAltitude,
      donuts: this.donutCount,
      stomps: this.stompCount,
      maxCombo: this.maxCombo,
      zoneName: this.getCurrentZone().name,
      fullMoonReached: this.fullMoonReached,
      causeOfFall,
    };

    this.emitHud(true);
  }

  private update(dt: number): void {
    this.globalTime += dt;

    // Ambient shooting stars run even on Title Screen
    this.shootingStarCooldown -= dt;
    if (this.shootingStarCooldown <= 0) {
      this.shootingStarCooldown = 3.5 + Math.random() * 5.5;
      this.shootingStars.push({
        x: Math.random() * this.viewW,
        y: Math.random() * (this.viewH * 0.45),
        vx: (Math.random() < 0.5 ? 1 : -1) * (240 + Math.random() * 180),
        vy: 90 + Math.random() * 90,
        life: 0.75,
        length: 34 + Math.random() * 28,
      });
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.shootingStars.splice(i, 1);
    }

    if (this.titleBaaAnimTimer > 0) {
      this.titleBaaAnimTimer = Math.max(0, this.titleBaaAnimTimer - dt);
    }
    if (this.titleBaaTextTimer > 0) {
      this.titleBaaTextTimer = Math.max(0, this.titleBaaTextTimer - dt);
    }

    if (this.phase !== 'PLAYING') return;

    // Brief tactile hitstop on heavy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Decay camera shake
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - 26 * dt);
    }

    // Update timers
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    // Active power-up timers
    if (this.lambo.magnetTimer > 0) this.lambo.magnetTimer = Math.max(0, this.lambo.magnetTimer - dt);
    if (this.lambo.moonBootsTimer > 0) {
      this.lambo.moonBootsTimer = Math.max(0, this.lambo.moonBootsTimer - dt);
    }
    if (this.lambo.slowmoTimer > 0) this.lambo.slowmoTimer = Math.max(0, this.lambo.slowmoTimer - dt);
    if (this.lambo.flamethrowerTimer > 0) {
      this.lambo.flamethrowerTimer = Math.max(0, this.lambo.flamethrowerTimer - dt);
    }
    if (this.lambo.invulnTimer > 0) this.lambo.invulnTimer = Math.max(0, this.lambo.invulnTimer - dt);
    if (this.lambo.shieldVisualTimer > 0) {
      this.lambo.shieldVisualTimer = Math.max(0, this.lambo.shieldVisualTimer - dt);
    }
    if (this.lambo.squishTimer > 0) this.lambo.squishTimer = Math.max(0, this.lambo.squishTimer - dt);
    if (this.lambo.stretchTimer > 0) this.lambo.stretchTimer = Math.max(0, this.lambo.stretchTimer - dt);
    if (this.lambo.spinTimer > 0) this.lambo.spinTimer = Math.max(0, this.lambo.spinTimer - dt);
    if (this.lambo.flashTimer > 0) this.lambo.flashTimer = Math.max(0, this.lambo.flashTimer - dt);
    if (this.lambo.iceSlideTimer > 0) this.lambo.iceSlideTimer = Math.max(0, this.lambo.iceSlideTimer - dt);
    if (this.lambo.fastDropGraceTimer > 0) {
      this.lambo.fastDropGraceTimer = Math.max(0, this.lambo.fastDropGraceTimer - dt);
    }
    if (this.lambo.slamAscentGuardTimer > 0) {
      this.lambo.slamAscentGuardTimer = Math.max(0, this.lambo.slamAscentGuardTimer - dt);
    }

    // Update falling detached Golden Helicopter visual prop
    if (this.detachedHeli) {
      this.detachedHeli.x += this.detachedHeli.vx * dt;
      this.detachedHeli.y += this.detachedHeli.vy * dt;
      this.detachedHeli.vy += GRAVITY * 0.75 * dt;
      this.detachedHeli.rot += this.detachedHeli.vRot * dt;
      this.detachedHeli.life -= dt;
      if (this.detachedHeli.life <= 0) {
        this.detachedHeli = null;
      }
    }

    // 750m Auto-Recharging Enemy Shield (15-second cooldown after absorbing a hit)
    if (this.lambo.autoShieldUnlocked && !this.lambo.autoShieldReady) {
      if (this.lambo.autoShieldCooldown > 0) {
        this.lambo.autoShieldCooldown = Math.max(0, this.lambo.autoShieldCooldown - dt);
      }
      if (this.lambo.autoShieldCooldown <= 0 && this.getTotalShieldCount() < MAX_TOTAL_SHIELDS) {
        this.lambo.autoShieldReady = true;
        this.lambo.shieldVisualTimer = SHIELD_VISUAL_DURATION;
        arcadeAudio.playAutoShieldReady();
        this.spawnParticles(
          this.lambo.x + LAMBO_W / 2,
          this.lambo.y + LAMBO_H / 2,
          14,
          180,
          -140,
          140,
          0.4,
          '#8CE8FF'
        );
        this.addFloatingText(
          this.lambo.x + LAMBO_W / 2,
          this.lambo.y - 12,
          'SHIELD RECHARGED!',
          '#8CE8FF'
        );
        this.emitHud(true);
      }
    }

    const worldDt = this.lambo.slowmoTimer > 0 ? dt * 0.42 : dt;
    const ctrl = this.controls.getSnapshot();

    // Horizontal steering (single deterministic source from InputController)
    if (ctrl.horizontalDir < 0) {
      this.lambo.vx -= MOVE_ACCEL * dt;
      this.lambo.facingLeft = true;
    } else if (ctrl.horizontalDir > 0) {
      this.lambo.vx += MOVE_ACCEL * dt;
      this.lambo.facingLeft = false;
    } else {
      // When ONLY Down is held (no Left/Right), brake sideways drift sharply so Lambo charges straight down!
      const currentFriction = ctrl.down
        ? DOWN_BRAKE_FRICTION
        : this.lambo.iceSlideTimer > 0
        ? ICE_FRICTION
        : FRICTION;
      if (ctrl.down) {
        this.lambo.iceSlideTimer = 0;
      }
      this.lambo.vx *= Math.pow(currentFriction, dt * 60);
      if (Math.abs(this.lambo.vx) < 4) this.lambo.vx = 0;
    }

    this.lambo.vx = Math.max(-MAX_VX, Math.min(MAX_VX, this.lambo.vx));
    this.lambo.x += this.lambo.vx * dt;

    // Seamless horizontal wrap-around
    if (this.lambo.x + LAMBO_W < 0) this.lambo.x = SHAFT_W;
    else if (this.lambo.x > SHAFT_W) this.lambo.x = -LAMBO_W;

    // Vertical physics: Rocket vs Golden Helicopter vs Propeller vs Gravity + Straight-Down Fast Drop
    if (this.lambo.rocketTimer > 0) {
      this.lambo.isFastDropping = false;
      this.lambo.fastDropGraceTimer = 0;
      this.lambo.rocketTimer = Math.max(0, this.lambo.rocketTimer - dt);
      if (this.lambo.rocketTimer > 0.3) {
        this.lambo.vy = ROCKET_VEL;
      } else {
        this.lambo.vy += GRAVITY * 0.6 * dt;
      }
      const flameX = this.lambo.facingLeft ? this.lambo.x + LAMBO_W - 6 : this.lambo.x + 6;
      this.spawnParticles(flameX, this.lambo.y + LAMBO_H - 12, 2, 80, 150, 340, 0.24, '#F5D061');
    } else if (this.lambo.goldHeliTimer > 0) {
      this.lambo.isFastDropping = false;
      this.lambo.fastDropGraceTimer = 0;
      this.lambo.goldHeliTimer = Math.max(0, this.lambo.goldHeliTimer - dt);
      if (this.lambo.goldHeliTimer > GOLD_HELI_COAST_OFF) {
        this.lambo.vy = GOLD_HELI_VEL;
        if (Math.random() < 0.65) {
          this.spawnParticles(
            this.lambo.x + LAMBO_W / 2,
            this.lambo.y - 2,
            1,
            120,
            50,
            150,
            0.26,
            '#F5D061'
          );
        }
      } else {
        // Early detach BEFORE Lambo approaches the upper platforms he's coasting up to!
        if (!this.lambo.goldHeliDetached) {
          this.lambo.goldHeliDetached = true;
          const tossDir = this.lambo.facingLeft ? 1 : -1;
          this.detachedHeli = {
            x: this.lambo.x + LAMBO_W / 2,
            y: this.lambo.y - 6,
            vx: tossDir * 95,
            vy: -130,
            rot: 0,
            vRot: tossDir * 8.5,
            life: 1.5,
          };
          arcadeAudio.playGoldHeliDetach();
          this.spawnParticles(
            this.lambo.x + LAMBO_W / 2,
            this.lambo.y - 4,
            10,
            150,
            -80,
            90,
            0.32,
            '#F5D061'
          );
          this.addFloatingText(
            this.lambo.x + LAMBO_W / 2,
            this.lambo.y - 16,
            'CHOPPER OFF!',
            '#F5D061'
          );
          this.emitHud(true);
        }
        // Smooth coast-up gravity so Lambo lands cleanly on intact upper platforms
        this.lambo.vy = Math.max(this.lambo.vy, -380);
        this.lambo.vy += GRAVITY * 0.72 * dt;
      }
      if (this.lambo.goldHeliTimer <= 0) {
        this.lambo.goldHeliDetached = false;
      }
    } else if (this.lambo.propellerTimer > 0) {
      this.lambo.isFastDropping = false;
      this.lambo.fastDropGraceTimer = 0;
      this.lambo.propellerTimer = Math.max(0, this.lambo.propellerTimer - dt);
      if (this.lambo.propellerTimer > 0.35) {
        this.lambo.vy = PROPELLER_VEL;
      } else {
        this.lambo.vy += GRAVITY * 0.55 * dt;
      }
      if (Math.random() < 0.35) {
        this.spawnParticles(this.lambo.x + LAMBO_W / 2, this.lambo.y, 1, 90, 40, 120, 0.2, '#FFFFFF');
      }
    } else {
      this.lambo.vy += GRAVITY * dt;
      // Fast Drop / Slam Dive (protected right after a bounce so lingering presses don't clip apex)
      if (ctrl.down && this.lambo.slamAscentGuardTimer <= 0 && this.lambo.vy > -70) {
        this.lambo.vy = Math.max(this.lambo.vy, FAST_DROP_VEL);
        this.lambo.isFastDropping = true;
        this.lambo.fastDropGraceTimer = FAST_DROP_GRACE;
      } else if (!ctrl.down || this.lambo.vy < 0) {
        this.lambo.isFastDropping = false;
      }
    }

    const prevBottom = this.lambo.y + LAMBO_H;
    this.lambo.y += this.lambo.vy * dt;
    const currBottom = this.lambo.y + LAMBO_H;

    // Update platforms
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (p.kind === 'moving') {
        p.x += p.vx * worldDt;
        if (p.x < 10) {
          p.x = 10;
          p.vx = Math.abs(p.vx);
        } else if (p.x + p.w > SHAFT_W - 10) {
          p.x = SHAFT_W - 10 - p.w;
          p.vx = -Math.abs(p.vx);
        }
      }
      if (p.springAnim > 0) p.springAnim -= dt;
    }

    // Platform & Item collisions
    const footLeft = this.lambo.x + 8;
    const footRight = this.lambo.x + LAMBO_W - 8;
    const goldHeliSmashing =
      this.lambo.goldHeliTimer > GOLD_HELI_COAST_OFF && !this.lambo.goldHeliDetached;

    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (p.broken) continue;

      // Touch-collectible power-ups perched on platforms
      if (
        p.item &&
        !p.item.collected &&
        p.item.kind !== 'spring' &&
        p.item.kind !== 'trampoline'
      ) {
        const ix = p.x + p.item.offsetX;
        const iy = p.y - 28;
        if (
          this.lambo.x + LAMBO_W - 4 > ix &&
          this.lambo.x + 4 < ix + 24 &&
          this.lambo.y + LAMBO_H > iy &&
          this.lambo.y < iy + 30
        ) {
          p.item.collected = true;
          this.activatePowerUp(p.item.kind, ix + 12, iy);
        }
      }

      // Active Golden Helicopter shatters platforms on the way up and drops donuts!
      // Stops automatically once the chopper detaches before peak so landing platforms remain intact.
      if (
        goldHeliSmashing &&
        this.lambo.x + LAMBO_W > p.x &&
        this.lambo.x < p.x + p.w &&
        this.lambo.y - 6 < p.y + p.h &&
        this.lambo.y + LAMBO_H > p.y
      ) {
        p.broken = true;
        const breakCx = p.x + p.w / 2;
        const breakCy = p.y + p.h / 2;
        arcadeAudio.playGoldHeliSmash();
        this.triggerShake(2.5);
        this.spawnParticles(breakCx, breakCy, 14, 210, -140, 120, 0.42, '#F5D061');
        this.spawnParticles(breakCx, breakCy, 8, 160, -100, 100, 0.35, '#FFFFFF');
        // Drop a collectible donut right where the platform shattered!
        this.donuts.push({
          x: Math.max(18, Math.min(SHAFT_W - 38, breakCx - 10)),
          y: p.y - 14,
          w: 20,
          h: 20,
          kind: Math.random() < 0.25 ? 'golden' : 'donut',
          collected: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
        continue;
      }

      // Landing checks (falling and not actively rocketing/propelling/smashing)
      if (
        this.lambo.vy > 0 &&
        this.lambo.rocketTimer <= 0 &&
        this.lambo.propellerTimer <= 0 &&
        !goldHeliSmashing
      ) {
        // Spring bounce
        if (p.item && p.item.kind === 'spring') {
          const sx = p.x + p.item.offsetX;
          const sy = p.y - 14;
          if (
            footRight > sx - 4 &&
            footLeft < sx + 28 &&
            prevBottom <= p.y + 10 &&
            currBottom >= sy
          ) {
            const isSlamSpring = this.lambo.isFastDropping || this.lambo.fastDropGraceTimer > 0;
            this.lambo.y = sy - LAMBO_H;
            this.lambo.vy = isSlamSpring ? SPRING_VEL * SPRING_SLAM_MULT : SPRING_VEL;
            this.lambo.isFastDropping = false;
            this.lambo.fastDropGraceTimer = 0;
            this.lambo.slamAscentGuardTimer = SLAM_ASCENT_GUARD;
            this.lambo.squishTimer = isSlamSpring ? 0.16 : 0.14;
            this.lambo.stretchTimer = isSlamSpring ? 0.26 : 0.22;
            p.item.extended = true;
            p.springAnim = 0.45;
            this.triggerShake(isSlamSpring ? 4.8 : 4);
            if (isSlamSpring) {
              this.triggerSlamHaptic(18);
            }
            arcadeAudio.playSpring();
            this.spawnParticles(sx + 12, sy, 12, 160, -80, 90, 0.35, '#FFFFFF');
            if (isSlamSpring) {
              this.spawnParticles(sx + 12, sy, 10, 220, -100, 60, 0.38, '#F5D061');
              this.spawnParticles(sx + 12, sy, 8, 190, -70, 50, 0.34, '#8CE8FF');
              this.addFloatingText(sx + 12, sy - 10, 'SUPER BOING!', '#F5D061');
            } else {
              this.addFloatingText(sx + 12, sy - 10, 'BOING!', '#FFFFFF');
            }
            break;
          }
        }

        // Trampoline super-flip bounce
        if (p.item && p.item.kind === 'trampoline') {
          const tx = p.x + p.item.offsetX;
          const ty = p.y - 14;
          if (
            footRight > tx - 4 &&
            footLeft < tx + 40 &&
            prevBottom <= p.y + 10 &&
            currBottom >= ty
          ) {
            this.lambo.y = ty - LAMBO_H;
            this.lambo.vy = TRAMPOLINE_VEL;
            this.lambo.isFastDropping = false;
            this.lambo.fastDropGraceTimer = 0;
            this.lambo.slamAscentGuardTimer = SLAM_ASCENT_GUARD;
            this.lambo.spinTimer = 0.65;
            this.lambo.stretchTimer = 0.2;
            p.springAnim = 0.35;
            this.triggerShake(3.5);
            arcadeAudio.playTrampoline();
            this.spawnParticles(tx + 18, ty, 14, 180, -100, 70, 0.4, '#F5D061');
            this.addComboAction(75, tx + 18, ty - 12, 'FLIP', '#F5D061');
            break;
          }
        }

        // Standard platform landing (generous swept foot window + ~20% Slam Bounce boost!)
        if (
          this.isPhasePlatformSolid(p) &&
          footRight > p.x &&
          footLeft < p.x + p.w &&
          prevBottom <= p.y + 14 &&
          currBottom >= p.y
        ) {
          const isSlamBounce = this.lambo.isFastDropping || this.lambo.fastDropGraceTimer > 0;
          const hasMoonBoots = this.lambo.moonBootsTimer > 0;
          const jumpMult = hasMoonBoots
            ? isSlamBounce
              ? MOON_BOOTS_SLAM_MULT
              : MOON_BOOTS_JUMP_MULT
            : isSlamBounce
            ? SLAM_JUMP_MULT
            : 1;
          const landCx = this.lambo.x + LAMBO_W / 2;

          this.lambo.y = p.y - LAMBO_H;
          this.lambo.isFastDropping = false;
          this.lambo.fastDropGraceTimer = 0;
          this.lambo.slamAscentGuardTimer = isSlamBounce ? SLAM_ASCENT_GUARD : 0.08;
          this.lambo.squishTimer = isSlamBounce || hasMoonBoots ? 0.16 : 0.11;
          this.lambo.stretchTimer = isSlamBounce || hasMoonBoots ? 0.24 : 0.14;

          if (p.kind === 'fragile') {
            p.broken = true;
            this.lambo.vy = JUMP_VEL * jumpMult;
            if (hasMoonBoots) arcadeAudio.playMoonBootsJump(isSlamBounce);
            else if (isSlamBounce) arcadeAudio.playSlamJump(false);
            arcadeAudio.playBreak();
            this.spawnParticles(p.x + p.w / 2, p.y + 4, 14, 190, 20, 150, 0.42, '#FFFFFF');
          } else if (p.kind === 'ice') {
            this.lambo.vy = ICE_JUMP_VEL * jumpMult;
            this.lambo.iceSlideTimer = 0.9;
            if (hasMoonBoots) {
              arcadeAudio.playMoonBootsJump(isSlamBounce);
            } else if (isSlamBounce) {
              arcadeAudio.playSlamJump(true);
            } else {
              arcadeAudio.playIceJump();
            }
            this.spawnParticles(landCx, p.y, 10, 140, -50, 50, 0.32, '#8CE8FF');
          } else if (p.kind === 'conveyor') {
            this.lambo.vy = JUMP_VEL * jumpMult;
            this.lambo.vx = Math.max(-MAX_VX, Math.min(MAX_VX, this.lambo.vx + p.conveyorDir * 195));
            if (hasMoonBoots) {
              arcadeAudio.playMoonBootsJump(isSlamBounce);
            } else if (isSlamBounce) {
              arcadeAudio.playSlamJump(false);
            } else {
              arcadeAudio.playJump();
            }
            this.spawnParticles(landCx, p.y, 7, 120, -25, 40, 0.25, '#FFFFFF');
          } else {
            this.lambo.vy = JUMP_VEL * jumpMult;
            if (hasMoonBoots) {
              arcadeAudio.playMoonBootsJump(isSlamBounce);
            } else if (isSlamBounce) {
              arcadeAudio.playSlamJump(false);
            } else {
              arcadeAudio.playJump();
            }
            this.spawnParticles(landCx, p.y, 6, 95, -25, 45, 0.25, '#FFFFFF');
          }

          if (hasMoonBoots && !isSlamBounce) {
            // Crisp lunar hoof-spring puff on +25% Moon Boots bounces
            this.spawnParticles(landCx, p.y, 8, 175, -55, 25, 0.32, '#8CE8FF');
          }

          if (isSlamBounce) {
            this.triggerShake(hasMoonBoots ? 2.5 : 2.2);
            this.triggerSlamHaptic(18);
            // Crisp sideways & upward pixel impact puff for Slam Bounce feedback
            this.spawnParticles(landCx, p.y, 10, 240, -65, 25, 0.34, '#FFFFFF');
            this.spawnParticles(
              landCx,
              p.y,
              8,
              210,
              -90,
              30,
              0.38,
              hasMoonBoots || p.kind === 'ice' ? '#8CE8FF' : '#F5D061'
            );
            this.addFloatingText(
              landCx,
              p.y - 10,
              hasMoonBoots ? 'MOON SLAM!' : 'BOOST!',
              hasMoonBoots || p.kind === 'ice' ? '#8CE8FF' : '#F5D061'
            );
          }
          break;
        }
      }
    }

    // Donut Magnet attraction & collection
    const lamboCx = this.lambo.x + LAMBO_W / 2;
    const lamboCy = this.lambo.y + LAMBO_H / 2;

    for (let i = 0; i < this.donuts.length; i++) {
      const d = this.donuts[i];
      if (d.collected) continue;

      if (this.lambo.magnetTimer > 0) {
        const dx = lamboCx - (d.x + d.w / 2);
        const dy = lamboCy - (d.y + d.h / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 210 && dist > 1) {
          const pull = (1 - dist / 210) * 560 + 220;
          d.x += (dx / dist) * pull * dt;
          d.y += (dy / dist) * pull * dt;
        }
      }

      if (
        this.lambo.x + LAMBO_W - 2 > d.x &&
        this.lambo.x + 2 < d.x + d.w &&
        this.lambo.y + LAMBO_H - 2 > d.y &&
        this.lambo.y + 2 < d.y + d.h
      ) {
        d.collected = true;
        const cx = d.x + d.w / 2;
        const cy = d.y + d.h / 2;
        if (d.kind === 'french_cruller') {
          this.donutCount += 5;
          arcadeAudio.playFrenchCruller(this.combo);
          this.spawnParticles(cx, cy, 18, 190, -140, 120, 0.45, '#F5D061');
          this.spawnParticles(cx, cy, 10, 150, -110, 100, 0.4, '#FFFFFF');
          this.addComboAction(260, cx, d.y - 4, 'CRULLER +5', '#F5D061');
        } else if (d.kind === 'coffee_roll') {
          this.donutCount += 3;
          arcadeAudio.playCoffeeRoll(this.combo);
          this.spawnParticles(cx, cy, 16, 175, -120, 110, 0.42, '#F5D061');
          this.spawnParticles(cx, cy, 8, 140, -100, 90, 0.36, '#FFFFFF');
          this.addComboAction(180, cx, d.y - 4, 'COFFEE ROLL +3', '#F5D061');
        } else if (d.kind === 'golden') {
          this.donutCount += 2;
          arcadeAudio.playDonut(this.combo, true);
          this.spawnParticles(cx, cy, 14, 150, -100, 100, 0.36, '#F5D061');
          this.addComboAction(120, cx, d.y, 'GOLD', '#F5D061');
        } else {
          this.donutCount += 1;
          arcadeAudio.playDonut(this.combo, false);
          this.spawnParticles(cx, cy, 9, 150, -100, 100, 0.36, '#FFFFFF');
          const baseVal = this.lambo.magnetTimer > 0 ? 65 : 50;
          this.addComboAction(baseVal, cx, d.y, undefined, '#FFFFFF');
        }
      }
    }

    // Meteor Spawner above 700m
    if (this.maxAltitude >= 700 && this.lambo.rocketTimer <= 0 && !goldHeliSmashing) {
      this.meteorCooldown -= worldDt;
      if (this.meteorCooldown <= 0) {
        const freq = Math.max(3.0, 6.2 - (this.maxAltitude - 700) / 700);
        this.meteorCooldown = freq + Math.random() * 2.0;
        this.spawnMeteor();
      }
    }

    // Active Flamethrower directional stream particles & hitbox bounds (always ON while active!)
    let flameActiveBox: { x1: number; x2: number; y1: number; y2: number } | null = null;
    if (this.lambo.flamethrowerTimer > 0) {
      const nozzleX = this.lambo.facingLeft ? this.lambo.x - 6 : this.lambo.x + LAMBO_W + 6;
      const nozzleY = this.lambo.y + 24;
      const dir = this.lambo.facingLeft ? -1 : 1;
      flameActiveBox = {
        x1: this.lambo.facingLeft ? nozzleX - 114 : nozzleX,
        x2: this.lambo.facingLeft ? nozzleX : nozzleX + 114,
        y1: nozzleY - 18,
        y2: nozzleY + 18,
      };
      // Emit crisp directional flame sparks
      if (Math.random() < 0.85) {
        const sparkX = nozzleX + dir * (14 + Math.random() * 68);
        const sparkY = nozzleY + (Math.random() - 0.5) * 16;
        const sparkColor =
          Math.random() < 0.35 ? '#FFFFFF' : Math.random() < 0.65 ? '#F5D061' : '#FF6B6B';
        this.spawnParticles(sparkX, sparkY, 1, 55, -35, 35, 0.16, sparkColor);
      }
    }

    // Update & Collide Obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (obs.defeated) continue;

      if (obs.kind === 'bat') {
        obs.x += obs.vx * worldDt;
        if (obs.x < 12) {
          obs.x = 12;
          obs.vx = Math.abs(obs.vx);
        } else if (obs.x + obs.w > SHAFT_W - 12) {
          obs.x = SHAFT_W - 12 - obs.w;
          obs.vx = -Math.abs(obs.vx);
        }
        obs.y = obs.baseY + Math.sin(this.globalTime * 4.2 + obs.phase) * 14;
      } else if (obs.kind === 'storm_cloud') {
        obs.x += obs.vx * worldDt;
        if (obs.x < 16) {
          obs.x = 16;
          obs.vx = Math.abs(obs.vx);
        } else if (obs.x + obs.w > SHAFT_W - 16) {
          obs.x = SHAFT_W - 16 - obs.w;
          obs.vx = -Math.abs(obs.vx);
        }
        obs.boltTimer -= worldDt;
        if (obs.boltTimer <= 0) {
          if (obs.boltState === 'idle') {
            obs.boltState = 'charging';
            obs.boltTimer = 1.1; // Clear crackling telegraph!
          } else if (obs.boltState === 'charging') {
            obs.boltState = 'firing';
            obs.boltTimer = 0.55;
            if (obs.y > this.cameraY - 80 && obs.y < this.cameraY + SHAFT_H) {
              arcadeAudio.playLightning();
              this.triggerShake(2.5);
            }
          } else {
            obs.boltState = 'idle';
            obs.boltTimer = 2.0 + Math.random() * 1.1;
          }
        }
      } else if (obs.kind === 'ufo') {
        obs.x += obs.vx * worldDt;
        if (obs.x < 14) {
          obs.x = 14;
          obs.vx = Math.abs(obs.vx);
        } else if (obs.x + obs.w > SHAFT_W - 14) {
          obs.x = SHAFT_W - 14 - obs.w;
          obs.vx = -Math.abs(obs.vx);
        }
        obs.y = obs.baseY + Math.sin(this.globalTime * 2.5 + obs.phase) * 7;

        // Tractor beam pull zone below UFO
        const beamLeft = obs.x + 2;
        const beamRight = obs.x + obs.w - 2;
        const beamTop = obs.y + obs.h;
        const beamBottom = obs.y + obs.h + 110;
        if (
          this.lambo.rocketTimer <= 0 &&
          this.lambo.propellerTimer <= 0 &&
          !goldHeliSmashing &&
          this.lambo.flamethrowerTimer <= 0 &&
          lamboCx > beamLeft &&
          lamboCx < beamRight &&
          lamboCy > beamTop &&
          lamboCy < beamBottom
        ) {
          // Gentle tractor pull towards UFO center
          const pullX = (obs.x + obs.w / 2 - lamboCx) * 3.8;
          this.lambo.vx += pullX * dt;
          this.lambo.vy -= 620 * dt;
        }
      } else if (obs.kind === 'mine') {
        const angle = this.globalTime * (this.lambo.slowmoTimer > 0 ? 0.9 : 2.1) + obs.phase;
        obs.x = obs.baseX + Math.cos(angle) * obs.orbitR - obs.w / 2;
        obs.y = obs.baseY + Math.sin(angle) * (obs.orbitR * 0.65) - obs.h / 2;
      } else if (obs.kind === 'vortex') {
        const vx = obs.x + obs.w / 2;
        const vy = obs.y + obs.h / 2;
        const dx = vx - lamboCx;
        const dy = vy - lamboCy;
        const dist = Math.hypot(dx, dy);
        if (
          dist < 105 &&
          dist > 14 &&
          this.lambo.rocketTimer <= 0 &&
          this.lambo.propellerTimer <= 0 &&
          !goldHeliSmashing &&
          this.lambo.flamethrowerTimer <= 0
        ) {
          const strength = (1 - dist / 105) * 440;
          this.lambo.vx += (dx / dist) * strength * dt;
          this.lambo.vy += (dy / dist) * strength * dt;
        }
      } else if (obs.kind === 'meteor') {
        if (!obs.active) {
          obs.telegraphTimer -= worldDt;
          obs.y = this.cameraY - 34;
          if (obs.telegraphTimer <= 0) {
            obs.active = true;
          }
          continue;
        } else {
          obs.x += obs.vx * worldDt;
          obs.y += obs.vy * worldDt;
          if (Math.random() < 0.5) {
            this.spawnParticles(obs.x + obs.w / 2, obs.y, 1, 40, -80, -20, 0.22, '#FF6B6B');
          }
        }
      } else if (obs.kind === 'mr_fuzz') {
        // Doodle-faithful Mr. Fuzz: potted plant with tall wavy stem, TWO horizontal
        // swaying leafy tendrils, proximity-triggered biting jaws, and head-stomp weakness!
        const host = obs.anchorPlatform;
        if (!host || host.broken) {
          obs.defeated = true;
          continue;
        }
        const potX = host.x + (obs.anchorOffsetX ?? 0);
        const potY = host.y - 16;
        const potCenterX = potX + 16;
        obs.baseX = potX;
        obs.baseY = potY;

        // Horizontal swaying vine tendrils (upper-left & lower-right, matching doodle)
        obs.tendrilPhase = (obs.tendrilPhase ?? obs.phase) + worldDt * 2.5;
        const phase = obs.tendrilPhase;
        const leftReach = Math.round(46 + Math.sin(phase) * 18);
        const rightReach = Math.round(40 + Math.cos(phase * 0.92 + 1.1) * 16);
        obs.tendrilLeftReach = Math.min(leftReach, Math.max(20, potCenterX - 10));
        obs.tendrilRightReach = Math.min(rightReach, Math.max(20, SHAFT_W - 10 - potCenterX));

        const stemHeight = 48;
        const headW = 30;
        const headH = 28;
        const baseHeadX = potCenterX - headW / 2;
        const baseHeadY = potY - stemHeight - headH;

        // Proximity-based bite AI: only bites if Lambo gets too close!
        const headCx = baseHeadX + headW / 2;
        const headCy = baseHeadY + headH / 2;
        const distToHead = Math.hypot(lamboCx - headCx, lamboCy - headCy);
        const closeEnoughToBite = distToHead < 86 && lamboCy < potY + 20;

        let state = obs.fuzzState ?? 'idle';
        let timer = (obs.fuzzTimer ?? 0) - worldDt;

        if (state === 'idle') {
          obs.facingLeft = lamboCx < potCenterX;
          if (closeEnoughToBite) {
            state = 'alert';
            timer = 0.16;
          }
        } else if (state === 'alert') {
          obs.facingLeft = lamboCx < potCenterX;
          if (timer <= 0) {
            state = 'bite';
            timer = 0.42;
            if (potY > this.cameraY - 40 && potY < this.cameraY + SHAFT_H + 20) {
              arcadeAudio.playFuzzChomp();
            }
          }
        } else if (state === 'bite') {
          if (timer <= 0) {
            state = 'recover';
            timer = 0.65;
          }
        } else {
          // recover
          if (timer <= 0) {
            state = 'idle';
            timer = 0;
          }
        }

        obs.fuzzState = state;
        obs.fuzzTimer = timer;

        // Slight snap forward during active bite
        const snapShiftX = state === 'bite' ? (obs.facingLeft ? -4 : 4) : 0;
        obs.x = baseHeadX + snapShiftX;
        obs.y = baseHeadY;
        obs.w = headW;
        obs.h = headH + stemHeight;
      }

      // Skip collision if far offscreen
      if (obs.y < this.cameraY - 110 || obs.y > this.cameraY + SHAFT_H + 110) continue;

      // Flamethrower directional stream roast check!
      if (flameActiveBox && obs.active) {
        const hitMain =
          flameActiveBox.x2 > obs.x &&
          flameActiveBox.x1 < obs.x + obs.w &&
          flameActiveBox.y2 > obs.y &&
          flameActiveBox.y1 < obs.y + obs.h;
        let hitTendril = false;
        if (!hitMain && obs.kind === 'mr_fuzz') {
          const potCx = obs.baseX + 16;
          const leftR = obs.tendrilLeftReach ?? 48;
          const rightR = obs.tendrilRightReach ?? 44;
          const leftY = obs.baseY - 31;
          const rightY = obs.baseY - 15;
          hitTendril =
            (flameActiveBox.x2 > potCx - leftR &&
              flameActiveBox.x1 < potCx &&
              flameActiveBox.y2 > leftY - 8 &&
              flameActiveBox.y1 < leftY + 8) ||
            (flameActiveBox.x2 > potCx &&
              flameActiveBox.x1 < potCx + rightR &&
              flameActiveBox.y2 > rightY - 8 &&
              flameActiveBox.y1 < rightY + 8);
        }

        if (hitMain || hitTendril) {
          obs.defeated = true;
          this.stompCount++;
          this.triggerShake(3.5);
          arcadeAudio.playFlameRoast();
          const cx = obs.x + obs.w / 2;
          const cy = obs.y + obs.h / 2;
          this.spawnParticles(cx, cy, 18, 230, -150, 120, 0.46, '#FF6B6B');
          this.spawnParticles(cx, cy, 12, 180, -130, 90, 0.4, '#F5D061');
          const pts = obs.kind === 'mr_fuzz' ? 150 : 120;
          const tag = obs.kind === 'mr_fuzz' ? 'FUZZ TOASTED' : 'ROASTED';
          this.addComboAction(pts, cx, obs.y - 6, tag, '#FF6B6B');
          continue;
        }
      }

      // Storm Cloud lightning bolt hitbox
      if (obs.kind === 'storm_cloud' && obs.boltState === 'firing') {
        const boltX = obs.x + obs.w / 2 - 7;
        const boltW = 14;
        const boltTop = obs.y + obs.h;
        const boltBottom = obs.y + obs.h + 118;
        if (
          this.lambo.x + LAMBO_W - 8 > boltX &&
          this.lambo.x + 8 < boltX + boltW &&
          this.lambo.y + LAMBO_H - 6 > boltTop &&
          this.lambo.y + 8 < boltBottom
        ) {
          this.handleObstacleCollision(obs, this.pickObstacleCause(obs.kind));
          if (this.phase !== 'PLAYING') return;
          continue;
        }
      }

      // Hull collision check (forgiving inner hitboxes)
      const lx1 = this.lambo.x + 8;
      const lx2 = this.lambo.x + LAMBO_W - 8;
      const ly1 = this.lambo.y + 8;
      const ly2 = this.lambo.y + LAMBO_H - 4;

      // Special Mr. Fuzz collision: Head stomp kills him, proximity head & swaying tendrils hurt!
      if (obs.kind === 'mr_fuzz') {
        const headX1 = obs.x + 2;
        const headX2 = obs.x + obs.w - 2;
        const headY1 = obs.y + 2;
        const headY2 = obs.y + 28;
        const overlapsHead = lx2 > headX1 && lx1 < headX2 && ly2 > headY1 && ly1 < headY2;

        // Head stomp check (generous top-of-head stomp window!)
        if (
          overlapsHead &&
          this.lambo.vy > 0 &&
          this.lambo.rocketTimer <= 0 &&
          this.lambo.propellerTimer <= 0 &&
          !goldHeliSmashing &&
          prevBottom <= obs.y + 22
        ) {
          this.lambo.y = obs.y - LAMBO_H;
          this.lambo.vy = STOMP_VEL;
          this.lambo.squishTimer = 0.14;
          this.lambo.stretchTimer = 0.18;
          this.hitstopTimer = this.screenShakeEnabled ? 0.045 : 0;
          this.triggerShake(4.5);
          arcadeAudio.playStomp();
          obs.defeated = true;
          this.stompCount++;
          this.spawnParticles(obs.x + obs.w / 2, obs.y + 14, 18, 220, -150, 120, 0.44, '#F5D061');
          this.addComboAction(125, obs.x + obs.w / 2, obs.y - 8, 'FUZZ STOMP', '#F5D061');
          continue;
        }

        if (overlapsHead) {
          // Biting head contact
          obs.fuzzState = 'bite';
          obs.fuzzTimer = 0.4;
          this.handleObstacleCollision(obs, this.pickObstacleCause(obs.kind));
          if (this.phase !== 'PLAYING') return;
          continue;
        }

        // Swaying horizontal leafy vine tendrils hurt on contact!
        const potCx = obs.baseX + 16;
        const tPhase = obs.tendrilPhase ?? 0;
        const leftReach = obs.tendrilLeftReach ?? 48;
        const rightReach = obs.tendrilRightReach ?? 44;
        const leftAnchorY = obs.baseY - 31;
        const rightAnchorY = obs.baseY - 15;

        let hitTendril = false;
        // Sample 5 points along each wavy horizontal tendril for accurate vine hitboxes
        for (let s = 1; s <= 5; s++) {
          const frac = s / 5;
          const ltx = potCx - frac * leftReach;
          const lty = leftAnchorY + Math.sin(frac * Math.PI * 2 + tPhase) * 6;
          if (lx2 > ltx - 4 && lx1 < ltx + 4 && ly2 > lty - 4 && ly1 < lty + 4) {
            hitTendril = true;
            break;
          }
          const rtx = potCx + frac * rightReach;
          const rty = rightAnchorY + Math.sin(frac * Math.PI * 2 - tPhase * 0.9) * 5;
          if (lx2 > rtx - 4 && lx1 < rtx + 4 && ly2 > rty - 4 && ly1 < rty + 4) {
            hitTendril = true;
            break;
          }
        }

        if (hitTendril) {
          this.handleObstacleCollision(obs, this.pickObstacleCause(obs.kind));
          if (this.phase !== 'PLAYING') return;
        }
        continue;
      }

      const ox1 = obs.x + 3;
      const ox2 = obs.x + obs.w - 3;
      const oy1 = obs.y + 3;
      const oy2 = obs.y + obs.h - 3;

      const overlaps = lx2 > ox1 && lx1 < ox2 && ly2 > oy1 && ly1 < oy2;
      if (overlaps) {
        const isStompable =
          obs.kind === 'bat' ||
          obs.kind === 'ufo' ||
          (obs.kind === 'storm_cloud' && obs.boltState === 'idle');

        // Stomp from above!
        if (
          isStompable &&
          this.lambo.vy > 0 &&
          this.lambo.rocketTimer <= 0 &&
          this.lambo.propellerTimer <= 0 &&
          !goldHeliSmashing &&
          prevBottom <= obs.y + obs.h * 0.65
        ) {
          this.lambo.y = obs.y - LAMBO_H;
          this.lambo.vy = STOMP_VEL;
          this.lambo.squishTimer = 0.14;
          this.lambo.stretchTimer = 0.18;
          this.hitstopTimer = this.screenShakeEnabled ? 0.045 : 0;
          this.triggerShake(4.5);
          arcadeAudio.playStomp();

          if (obs.kind === 'storm_cloud') {
            // Safe top bounce off uncharged storm cloud
            this.spawnParticles(obs.x + obs.w / 2, obs.y, 10, 150, -60, 60, 0.32, '#FFFFFF');
            this.addComboAction(80, obs.x + obs.w / 2, obs.y - 10, 'CLOUD HOP', '#FFFFFF');
          } else {
            obs.defeated = true;
            this.stompCount++;
            this.spawnParticles(obs.x + obs.w / 2, obs.y + obs.h / 2, 16, 220, -140, 120, 0.42, '#F5D061');
            const pts = obs.kind === 'ufo' ? 150 : 100;
            const tag = obs.kind === 'ufo' ? 'UFO CRUSH' : 'STOMP';
            this.addComboAction(pts, obs.x + obs.w / 2, obs.y - 8, tag, '#F5D061');
          }
          continue;
        }

        // Otherwise lethal / shielded hit
        this.handleObstacleCollision(obs, this.pickObstacleCause(obs.kind));
        if (this.phase !== 'PLAYING') return;
      } else if (
        !obs.nearMissed &&
        (obs.kind === 'meteor' || obs.kind === 'mine') &&
        this.lambo.rocketTimer <= 0
      ) {
        // Near-Miss reward!
        const dist = Math.hypot(
          lamboCx - (obs.x + obs.w / 2),
          lamboCy - (obs.y + obs.h / 2)
        );
        if (dist < 46) {
          obs.nearMissed = true;
          this.bonusPoints += 35;
          this.updateScoreTracking();
          arcadeAudio.playNearMiss();
          this.addFloatingText(lamboCx, this.lambo.y - 10, 'CLOSE +35!', '#8CE8FF');
        }
      }
    }

    // Camera follows Lambo smoothly upward
    const targetCamY = this.lambo.y - SHAFT_H * 0.42;
    if (targetCamY < this.cameraY) {
      this.cameraY = targetCamY;
    }

    // Altitude, Zone Transitions, and Rival Passing
    const currentAlt = Math.max(0, Math.floor(-this.cameraY / 10));
    if (currentAlt > this.maxAltitude) {
      this.maxAltitude = currentAlt;

      // Check Altitude Zone milestones
      for (let z = this.currentZoneIndex + 1; z < ALTITUDE_ZONES.length; z++) {
        const zone = ALTITUDE_ZONES[z];
        if (this.maxAltitude >= zone.minAltitude) {
          this.currentZoneIndex = z;
          this.bonusPoints += zone.bonusPoints;
          if (zone.id === 'full_moon') {
            this.fullMoonReached = true;
          }
          this.bannerText = `${zone.name.toUpperCase()} REACHED! +${zone.bonusPoints}`;
          this.bannerTimer = 3.0;
          arcadeAudio.playMilestone();
          this.triggerShake(4);
        }
      }

      // Automatic Enemy Shield unlock at 750m (strictly Enemy Shield, 15s recharge!)
      if (!this.lambo.autoShieldUnlocked && this.maxAltitude >= AUTO_SHIELD_ALTITUDE) {
        this.lambo.autoShieldUnlocked = true;
        this.lambo.autoShieldCooldown = 0;
        if (this.getTotalShieldCount() < MAX_TOTAL_SHIELDS) {
          this.lambo.autoShieldReady = true;
          this.lambo.shieldVisualTimer = SHIELD_VISUAL_DURATION;
        }
        this.bannerText = '750M AUTO ENEMY SHIELD UNLOCKED!';
        this.bannerTimer = 3.2;
        arcadeAudio.playAutoShieldReady();
        this.spawnParticles(
          this.lambo.x + LAMBO_W / 2,
          this.lambo.y + LAMBO_H / 2,
          18,
          220,
          -160,
          160,
          0.45,
          '#8CE8FF'
        );
        this.emitHud(true);
      }

      // Check Rival Altitude Markers
      for (const m of this.rivalMarkers) {
        if (!m.passed && this.maxAltitude >= m.altitude) {
          m.passed = true;
          this.addFloatingText(SHAFT_W / 2, this.cameraY + 120, `PASSED ${m.name}!`, '#F5D061');
        }
      }

      this.updateScoreTracking();
    }

    // Generate ahead & periodically prune behind (avoids 3 array allocations per frame)
    this.generateWorldUpTo(this.cameraY - SHAFT_H * 1.25);
    this.pruneAccum += dt;
    if (this.pruneAccum >= 0.25) {
      this.pruneAccum = 0;
      const pruneY = this.cameraY + SHAFT_H + 140;
      this.platforms = this.platforms.filter((p) => !p.broken && p.y < pruneY);
      this.donuts = this.donuts.filter((d) => !d.collected && d.y < pruneY);
      this.obstacles = this.obstacles.filter((o) => !o.defeated && o.y < pruneY + 80);
    }

    // Update pooled particles
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) pt.active = false;
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 44 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Bottom boundary check — strictly Fall Shield rescues Lambo from bottom falls!
    if (this.lambo.y > this.cameraY + SHAFT_H + 12) {
      if (this.lambo.hasFallShield) {
        this.lambo.hasFallShield = false;
        this.lambo.invulnTimer = 1.0;
        this.lambo.y = this.cameraY + SHAFT_H - LAMBO_H - 6;
        this.lambo.vy = SHIELD_RESCUE_VEL;
        this.hitstopTimer = this.screenShakeEnabled ? 0.055 : 0;
        this.triggerShake(7);
        arcadeAudio.playShieldSave();
        this.spawnParticles(
          this.lambo.x + LAMBO_W / 2,
          this.lambo.y + LAMBO_H,
          24,
          280,
          -240,
          40,
          0.5,
          '#F5D061'
        );
        this.addFloatingText(
          this.lambo.x + LAMBO_W / 2,
          this.lambo.y - 10,
          'FALL SHIELD RESCUE!',
          '#F5D061'
        );
        this.emitHud(true);
      } else {
        this.endRun(this.nextFallMessage());
      }
    }

    // Throttled HUD emit (~12Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private activatePowerUp(kind: PlatformItemKind, x: number, y: number): void {
    if (kind === 'rocket') {
      this.lambo.rocketTimer = ROCKET_DURATION;
      this.lambo.propellerTimer = 0;
      this.lambo.goldHeliTimer = 0;
      this.lambo.goldHeliDetached = false;
      this.lambo.vy = ROCKET_VEL;
      this.triggerShake(5);
      arcadeAudio.playRocket();
      this.spawnRocketDonutTrail(this.lambo.x + LAMBO_W / 2, this.lambo.y - 60);
      this.addFloatingText(x, y, 'ROCKET BOOST!', '#F5D061');
    } else if (kind === 'propeller') {
      this.lambo.propellerTimer = PROPELLER_DURATION;
      this.lambo.rocketTimer = 0;
      this.lambo.goldHeliTimer = 0;
      this.lambo.goldHeliDetached = false;
      this.lambo.vy = PROPELLER_VEL;
      arcadeAudio.playPropeller();
      this.addFloatingText(x, y, 'PROPELLER!', '#F5D061');
    } else if (kind === 'gold_helicopter') {
      // Rare Golden Helicopter (750m+): 1.5x duration, smashes platforms & drops donuts,
      // then detaches early before Lambo approaches his final landing ledges!
      this.lambo.goldHeliTimer = GOLD_HELI_DURATION;
      this.lambo.goldHeliDetached = false;
      this.lambo.rocketTimer = 0;
      this.lambo.propellerTimer = 0;
      this.lambo.vy = GOLD_HELI_VEL;
      this.triggerShake(5);
      arcadeAudio.playGoldHelicopter();
      this.spawnParticles(x, y, 20, 220, -160, 140, 0.45, '#F5D061');
      this.addFloatingText(x, y, 'GOLD CHOPPER!', '#F5D061');
    } else if (kind === 'horns') {
      // Secondary shield-type power-up: separate from 3-shield stack, stays until broken!
      if (!this.lambo.hasHorns) {
        this.lambo.hasHorns = true;
        arcadeAudio.playHornsPickup();
        this.spawnParticles(x, y, 16, 190, -140, 140, 0.42, '#FFFFFF');
        this.spawnParticles(x, y, 10, 150, -120, 120, 0.36, '#F5D061');
        this.addFloatingText(x, y, 'LAMBO HORNS!', '#F5D061');
      } else {
        arcadeAudio.playHornsPickup();
        this.bonusPoints += 100;
        this.updateScoreTracking();
        this.spawnParticles(x, y, 12, 160, -120, 120, 0.35, '#F5D061');
        this.addFloatingText(x, y, 'HORNS +100', '#F5D061');
      }
    } else if (kind === 'shield') {
      // Enemy Shield pickup — stackable up to 3 total shields; close-up visual tucks to corner after 3s!
      if (this.getTotalShieldCount() < MAX_TOTAL_SHIELDS) {
        this.lambo.extraEnemyShields++;
        this.lambo.shieldVisualTimer = SHIELD_VISUAL_DURATION;
        const total = this.getTotalShieldCount();
        arcadeAudio.playShieldPickup();
        this.spawnParticles(x, y, 14, 180, -140, 140, 0.4, '#8CE8FF');
        const label =
          total === 3 ? 'TRIPLE SHIELD!' : total === 2 ? 'DOUBLE SHIELD!' : 'ENEMY SHIELD!';
        this.addFloatingText(x, y, label, '#8CE8FF');
      } else {
        arcadeAudio.playShieldPickup();
        this.bonusPoints += 100;
        this.updateScoreTracking();
        this.spawnParticles(x, y, 12, 160, -120, 120, 0.35, '#8CE8FF');
        this.addFloatingText(x, y, 'MAX SHIELD +100', '#8CE8FF');
      }
    } else if (kind === 'fall_shield') {
      // Fall Shield pickup — strictly max 1 Fall Shield held at once, within 3-shield total cap!
      if (!this.lambo.hasFallShield && this.getTotalShieldCount() < MAX_TOTAL_SHIELDS) {
        this.lambo.hasFallShield = true;
        this.lambo.shieldVisualTimer = SHIELD_VISUAL_DURATION;
        const total = this.getTotalShieldCount();
        arcadeAudio.playFallShieldPickup();
        this.spawnParticles(x, y, 16, 190, -150, 130, 0.42, '#F5D061');
        const label =
          total === 3
            ? 'TRIPLE · FALL SHIELD!'
            : total === 2
            ? 'DOUBLE · FALL SHIELD!'
            : 'FALL SHIELD!';
        this.addFloatingText(x, y, label, '#F5D061');
      } else {
        arcadeAudio.playFallShieldPickup();
        this.bonusPoints += 100;
        this.updateScoreTracking();
        this.spawnParticles(x, y, 12, 160, -120, 120, 0.35, '#F5D061');
        this.addFloatingText(x, y, 'FALL SHIELD +100', '#F5D061');
      }
    } else if (kind === 'magnet') {
      this.lambo.magnetTimer = MAGNET_DURATION;
      arcadeAudio.playMagnetPickup();
      this.spawnParticles(x, y, 12, 160, -120, 120, 0.38, '#F5D061');
      this.addFloatingText(x, y, 'DONUT MAGNET!', '#F5D061');
    } else if (kind === 'moon_boots') {
      this.lambo.moonBootsTimer = MOON_BOOTS_DURATION;
      arcadeAudio.playMoonBootsPickup();
      this.spawnParticles(x, y, 16, 190, -140, 120, 0.42, '#8CE8FF');
      this.spawnParticles(x, y, 10, 160, -110, 100, 0.36, '#FFFFFF');
      this.addFloatingText(x, y, 'MOON BOOTS!', '#8CE8FF');
    } else if (kind === 'slowmo') {
      this.lambo.slowmoTimer = SLOWMO_DURATION;
      arcadeAudio.playSlowMo();
      this.spawnParticles(x, y, 16, 180, -140, 140, 0.45, '#8CE8FF');
      this.addFloatingText(x, y, 'TIME SLOW 2X!', '#8CE8FF');
    } else if (kind === 'flamethrower') {
      this.lambo.flamethrowerTimer = FLAMETHROWER_DURATION;
      this.triggerShake(4);
      arcadeAudio.playFlamethrowerPickup();
      this.spawnParticles(x, y, 18, 220, -150, 140, 0.46, '#FF6B6B');
      this.spawnParticles(x, y, 12, 180, -120, 120, 0.4, '#F5D061');
      this.addFloatingText(x, y, 'FLAMETHROWER!', '#FF6B6B');
    }
    this.emitHud(true);
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'PLAYING') return;
    const activePowerUps: ActivePowerUpStatus[] = [];
    const enemyShields = this.getEnemyShieldCount();
    const totalShields = this.getTotalShieldCount();

    if (this.lambo.flamethrowerTimer > 0) {
      activePowerUps.push({
        kind: 'flamethrower',
        label: 'FLAMETHROWER',
        remaining: this.lambo.flamethrowerTimer,
        maxDuration: FLAMETHROWER_DURATION,
      });
    }
    if (this.lambo.rocketTimer > 0) {
      activePowerUps.push({
        kind: 'rocket',
        label: 'ROCKET',
        remaining: this.lambo.rocketTimer,
        maxDuration: ROCKET_DURATION,
      });
    }
    if (this.lambo.goldHeliTimer > GOLD_HELI_COAST_OFF && !this.lambo.goldHeliDetached) {
      activePowerUps.push({
        kind: 'gold_helicopter',
        label: 'GOLD CHOPPER',
        remaining: Math.max(0, this.lambo.goldHeliTimer - GOLD_HELI_COAST_OFF),
        maxDuration: GOLD_HELI_DURATION - GOLD_HELI_COAST_OFF,
      });
    }
    if (this.lambo.propellerTimer > 0) {
      activePowerUps.push({
        kind: 'propeller',
        label: 'PROPELLER',
        remaining: this.lambo.propellerTimer,
        maxDuration: PROPELLER_DURATION,
      });
    }
    if (this.lambo.moonBootsTimer > 0) {
      activePowerUps.push({
        kind: 'moon_boots',
        label: 'MOON BOOTS',
        remaining: this.lambo.moonBootsTimer,
        maxDuration: MOON_BOOTS_DURATION,
      });
    }
    if (this.lambo.magnetTimer > 0) {
      activePowerUps.push({
        kind: 'magnet',
        label: 'MAGNET',
        remaining: this.lambo.magnetTimer,
        maxDuration: MAGNET_DURATION,
      });
    }
    if (this.lambo.slowmoTimer > 0) {
      activePowerUps.push({
        kind: 'slowmo',
        label: '2X SLOW',
        remaining: this.lambo.slowmoTimer,
        maxDuration: SLOWMO_DURATION,
      });
    }

    const zone = this.getCurrentZone();
    this.onHudUpdate({
      phase: this.phase,
      score: this.totalScore,
      bestScore: this.bestScore,
      altitude: this.maxAltitude,
      donuts: this.donutCount,
      stomps: this.stompCount,
      combo: this.combo,
      comboTimerRatio: Math.max(0, Math.min(1, this.comboTimer / COMBO_WINDOW)),
      zoneName: zone.name,
      zoneId: zone.id,
      fullMoonReached: this.fullMoonReached,
      flamethrowerActive: this.lambo.flamethrowerTimer > 0,
      enemyShields,
      hasFallShield: this.lambo.hasFallShield,
      totalShields,
      hasHorns: this.lambo.hasHorns,
      shieldVisualActive: this.lambo.shieldVisualTimer > 0,
      autoShieldUnlocked: this.lambo.autoShieldUnlocked,
      autoShieldCooldown: this.lambo.autoShieldReady ? 0 : this.lambo.autoShieldCooldown,
      activePowerUps,
      bannerText: this.bannerText,
      runSummary: this.runSummary,
    });
  }

  // =========================================================================
  // RENDERING — FULL-VIEWPORT 1-BIT STARRY NIGHT COSMOS
  // =========================================================================
  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Pure deep-space ink background across entire viewport
    ctx.fillStyle = this.lambo.slowmoTimer > 0 ? '#060B12' : '#050608';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Full-viewport parallax starfield & shooting stars
    this.drawFullViewportCosmos(ctx);

    // Subtle shaft playfield backdrop & dotted wrap-around meridian lines
    const shaftPxW = SHAFT_W * this.shaftScale;
    const shaftPxH = SHAFT_H * this.shaftScale;

    ctx.fillStyle = this.lambo.slowmoTimer > 0 ? 'rgba(4, 12, 22, 0.72)' : 'rgba(0, 0, 0, 0.76)';
    ctx.fillRect(this.shaftOriginX, this.shaftOriginY, shaftPxW, shaftPxH);

    // Crisp 1-bit dotted wrap-around shaft edges
    ctx.fillStyle = this.lambo.slowmoTimer > 0 ? 'rgba(140, 232, 255, 0.35)' : 'rgba(255, 255, 255, 0.22)';
    const dashStep = 12;
    const dashScroll = Math.round((-this.cameraY * 0.45) % dashStep);
    for (let y = this.shaftOriginY + dashScroll; y < this.shaftOriginY + shaftPxH; y += dashStep) {
      if (y < this.shaftOriginY) continue;
      ctx.fillRect(this.shaftOriginX - 1, y, 2, 4);
      ctx.fillRect(this.shaftOriginX + shaftPxW - 1, y, 2, 4);
    }

    // Transform into logical shaft coordinates with optional decaying camera shake
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.shaftOriginX, this.shaftOriginY, shaftPxW, shaftPxH);
    ctx.clip();

    const shakeX =
      this.shakeIntensity > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY =
      this.shakeIntensity > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    ctx.translate(this.shaftOriginX + shakeX, this.shaftOriginY + shakeY);
    ctx.scale(this.shaftScale, this.shaftScale);

    // Pixel Moon inside the upper sky (evolves crescent -> full moon -> ringed cosmos)
    this.drawPixelMoon(ctx);

    if (this.phase === 'TITLE') {
      this.drawTitleLiveDemo(ctx);
      ctx.restore();
      ctx.restore();
      return;
    }

    // In-sky Rival Altitude Markers
    this.drawRivalMarkers(ctx);

    // Platforms
    for (let i = 0; i < this.platforms.length; i++) {
      if (!this.platforms[i].broken) {
        this.drawPlatform(ctx, this.platforms[i]);
      }
    }

    // Donuts & Oversized Bakery Pastries (Coffee Roll & 1500m+ French Cruller)
    for (let i = 0; i < this.donuts.length; i++) {
      const d = this.donuts[i];
      if (d.collected) continue;
      const bob = Math.round(Math.sin(this.globalTime * 4.5 + d.bobPhase) * 3);
      const dy = d.y - this.cameraY + bob;

      if (d.kind === 'coffee_roll' || d.kind === 'french_cruller') {
        // Subtle celebratory sparkle halo around rare oversized pastries
        const cx = d.x + d.w / 2;
        const cy = dy + d.h / 2;
        const pulseR = 16 + Math.sin(this.globalTime * 7 + d.bobPhase) * 2;
        ctx.strokeStyle =
          d.kind === 'french_cruller'
            ? 'rgba(255, 255, 255, 0.55)'
            : 'rgba(245, 208, 97, 0.45)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const sprite =
        d.kind === 'french_cruller'
          ? SPRITE_FRENCH_CRULLER
          : d.kind === 'coffee_roll'
          ? SPRITE_COFFEE_ROLL
          : d.kind === 'golden'
          ? SPRITE_GOLD_DONUT
          : SPRITE_DONUT;
      drawSpriteMatrix(ctx, sprite, d.x, dy, 2, false);
    }

    // Obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      if (!this.obstacles[i].defeated) {
        this.drawObstacle(ctx, this.obstacles[i]);
      }
    }

    // Pooled Particles
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0.15, pt.life / pt.maxLife);
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y - this.cameraY), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Tumbling detached Golden Helicopter prop falling away before peak landing
    if (this.detachedHeli) {
      ctx.save();
      ctx.translate(
        Math.round(this.detachedHeli.x),
        Math.round(this.detachedHeli.y - this.cameraY)
      );
      ctx.rotate(this.detachedHeli.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, this.detachedHeli.life / 0.5));
      drawSpriteMatrix(ctx, SPRITE_GOLD_HELI_HAT_A, -18, -7, 2, false);
      ctx.restore();
    }

    // Lambo Player
    this.drawLambo(ctx);

    // Floating Score / Action Popups
    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife + 0.15));
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y - this.cameraY) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y - this.cameraY));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle viewport-space bottom-quarter dive-zone horizon indicator during active play
    if (this.phase === 'PLAYING') {
      this.drawControlZoneOverlay(ctx);
    }

    ctx.restore();
  }

  private drawControlZoneOverlay(ctx: CanvasRenderingContext2D): void {
    const ctrl = this.controls.getSnapshot();
    const downLineY = Math.round(this.viewH * DOWN_ZONE_START_RATIO);

    // Subtle 1-bit dotted boundary at the slim bottom slam-zone threshold (just below launch ledge)
    ctx.fillStyle = ctrl.down
      ? 'rgba(140, 232, 255, 0.48)'
      : 'rgba(255, 255, 255, 0.14)';
    for (let x = 10; x < this.viewW - 10; x += 14) {
      ctx.fillRect(x, downLineY, 4, 1);
    }

    // Subtle glow tint across bottom slam strip only while actively pressing Down
    if (ctrl.down) {
      ctx.fillStyle = 'rgba(140, 232, 255, 0.08)';
      ctx.fillRect(0, downLineY, this.viewW, this.viewH - downLineY);
    }

    // Quiet bottom-center 1-bit dive label tucked cleanly inside the slim bottom strip
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ctrl.down
      ? 'rgba(140, 232, 255, 0.88)'
      : 'rgba(255, 255, 255, 0.3)';
    ctx.fillText(
      ctrl.down ? '▼ SLAM DIVE' : '▼ DOWN · SLAM JUMP',
      Math.round(this.viewW / 2),
      Math.round(downLineY + (this.viewH - downLineY) * 0.62)
    );
  }

  private drawFullViewportCosmos(ctx: CanvasRenderingContext2D): void {
    const scrollBase = this.phase === 'TITLE' ? -this.globalTime * 28 : this.cameraY;

    // Twinkling 1-bit pixel stars across the full screen
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const twinkle = Math.sin(this.globalTime * st.speed + st.phase);
      if (twinkle < -0.5) continue;
      const sx = Math.round(st.x * this.viewW);
      let sy = (st.y * this.viewH - scrollBase * st.parallax) % this.viewH;
      if (sy < 0) sy += this.viewH;
      ctx.fillStyle = twinkle > 0.72 ? '#FFFFFF' : 'rgba(255,255,255,0.62)';
      ctx.fillRect(sx, Math.round(sy), st.size, st.size);
    }

    // Crisp 1-bit shooting stars
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.5;
    for (const s of this.shootingStars) {
      ctx.globalAlpha = Math.max(0, s.life / 0.75);
      const speed = Math.hypot(s.vx, s.vy) || 1;
      const dx = (s.vx / speed) * s.length;
      const dy = (s.vy / speed) * s.length;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - dx, s.y - dy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Subtle distant ringed pixel planet in Deep Cosmos (or decorative on wide wings)
    if (this.viewW >= 780) {
      const wingX = Math.round(this.shaftOriginX * 0.48);
      const planetY = Math.round(
        ((this.viewH * 0.32 - scrollBase * 0.04) % (this.viewH + 140) + (this.viewH + 140)) %
          (this.viewH + 140) -
          70
      );
      if (wingX > 48) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        for (let py = -16; py <= 16; py += 4) {
          for (let px = -16; px <= 16; px += 4) {
            if (px * px + py * py <= 256) {
              ctx.fillRect(wingX + px, planetY + py, 4, 4);
            }
          }
        }
        // Pixel Saturn ring
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(wingX - 30, planetY - 2, 60, 4);
      }
    }
  }

  private drawLamboSprite(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    flipX: boolean,
    squished = false,
    tint?: string
  ): void {
    if (this.lamboSpriteReady && this.lamboSpriteImg && !tint) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const drawX = Math.round(x);
      const drawY = Math.round(y);
      if (flipX) {
        ctx.translate(drawX + w, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(this.lamboSpriteImg, 0, 0, w, h);
      } else {
        ctx.drawImage(this.lamboSpriteImg, drawX, drawY, w, h);
      }
      ctx.restore();
      return;
    }

    // Fallback while PNG is loading or during cyan shield-save hit flash
    const scale = w / 20;
    const frame = squished ? LAMBO_BOUNCE : LAMBO_NORMAL;
    drawSpriteMatrix(ctx, frame, x, y, scale, flipX, tint);
  }

  private drawPixelMoon(ctx: CanvasRenderingContext2D): void {
    // Classic v1.0 1-bit pixel crescent moon with Lambo's simple goofy smile!
    const cx = SHAFT_W - 64;
    const cy =
      this.phase === 'TITLE'
        ? 168
        : Math.round(118 + Math.min(1, this.maxAltitude / 1800) * 60);
    const r = 34;
    const px = 4;

    const moonFill = this.maxAltitude >= 2200 ? '#F5D061' : '#FFFFFF';
    ctx.fillStyle = moonFill;
    for (let y = -r; y <= r; y += px) {
      for (let x = -r; x <= r; x += px) {
        const sdx = x - 14;
        const sdy = y + 6;
        if (x * x + y * y <= r * r && sdx * sdx + sdy * sdy >= (r - 6) * (r - 6)) {
          ctx.fillRect(cx + x, cy + y, px, px);
        }
      }
    }

    // Classic v1.0 simple goofy Lambo eye & smile tucked right into the crescent!
    ctx.fillStyle = '#050608';
    ctx.fillRect(cx - 18, cy - 8, 4, 4);
    ctx.fillRect(cx - 12, cy + 12, 8, 4);
    ctx.fillRect(cx - 8, cy + 16, 4, 4);
  }

  private drawTitleLiveDemo(ctx: CanvasRenderingContext2D): void {
    const b = this.getTitleLamboBounds();
    const bounceWave = Math.abs(Math.sin(this.globalTime * 3.8));

    // Background drifting clouds
    const drift1 = ((this.globalTime * 18) % (SHAFT_W + 90)) - 45;
    const drift2 = SHAFT_W - (((this.globalTime * 14 + 140) % (SHAFT_W + 90)) - 45);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(Math.round(drift1), 336, 68, 8);
    ctx.fillRect(Math.round(drift2), 392, 56, 8);

    // Floating preview donut + bat silhouette in mid-sky
    const donutBob = Math.round(Math.sin(this.globalTime * 4) * 4);
    drawSpriteMatrix(ctx, SPRITE_GOLD_DONUT, 52, 268 + donutBob, 2, false);
    const batFrame = Math.floor(this.globalTime * 7) % 2 === 0 ? SPRITE_BAT_A : SPRITE_BAT_B;
    const batX = 36 + ((this.globalTime * 38) % (SHAFT_W - 140));
    drawSpriteMatrix(ctx, batFrame, batX, 314 + Math.sin(this.globalTime * 4) * 6, 2, false);

    // Center preview platform under Lambo
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(SHAFT_W / 2 - 50, 560, 100, 10);
    ctx.fillStyle = '#000000';
    ctx.fillRect(SHAFT_W / 2 - 40, 565, 80, 2);

    // Bouncing Lambo centerpiece using lambo-normal.png with cute baa wiggle!
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    if (this.titleBaaAnimTimer > 0) {
      const wobble = Math.sin(this.titleBaaAnimTimer * 36) * 0.14;
      ctx.rotate(wobble);
      ctx.scale(1.08, 0.94);
    } else if (bounceWave < 0.12) {
      ctx.scale(1.1, 0.9);
    }
    this.drawLamboSprite(ctx, -b.w / 2, -b.h / 2, b.w, b.h, false, bounceWave < 0.12);
    ctx.restore();

    // Cute floating "baa!" speech pop when clicked
    if (this.titleBaaTextTimer > 0) {
      const alpha = Math.min(1, this.titleBaaTextTimer / 0.35);
      const lift = (0.95 - this.titleBaaTextTimer) * 24;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 14px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText('baa!', Math.round(b.x + b.w / 2) + 1, Math.round(b.y - 12 - lift) + 1);
      ctx.fillStyle = '#F5D061';
      ctx.fillText('baa!', Math.round(b.x + b.w / 2), Math.round(b.y - 12 - lift));
      ctx.restore();
    }
  }

  private drawRivalMarkers(ctx: CanvasRenderingContext2D): void {
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    for (const m of this.rivalMarkers) {
      const worldY = -m.altitude * 10;
      const sy = Math.round(worldY - this.cameraY);
      if (sy < -20 || sy > SHAFT_H + 20) continue;

      ctx.fillStyle = m.passed ? 'rgba(245, 208, 97, 0.35)' : 'rgba(255, 255, 255, 0.25)';
      for (let x = 8; x < SHAFT_W - 8; x += 10) {
        ctx.fillRect(x, sy, 5, 1);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = m.passed ? '#F5D061' : 'rgba(255, 255, 255, 0.6)';
      ctx.fillText(`${m.name} · ${m.altitude}m`, SHAFT_W - 10, sy - 4);
    }
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
    const sy = Math.round(p.y - this.cameraY);
    const sx = Math.round(p.x);
    const pw = p.w;

    if (p.kind === 'fragile') {
      ctx.fillStyle = '#FFFFFF';
      for (let x = sx; x < sx + pw - 4; x += 10) {
        ctx.fillRect(x, sy + 2, 6, 3);
        ctx.fillRect(x + 2, sy + 7, 6, 3);
      }
      return;
    }

    if (p.kind === 'phase') {
      const solid = this.isPhasePlatformSolid(p);
      const warn = this.isPhasePlatformWarning(p);
      if (!solid) {
        // Ghost outline when phased out
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(sx + 1, sy + 2, pw - 2, 8);
        ctx.setLineDash([]);
        return;
      }
      if (warn && Math.floor(this.globalTime * 16) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx + 2, sy + 1, pw - 4, 9);
      ctx.fillStyle = '#000000';
      for (let x = sx + 6; x < sx + pw - 6; x += 6) {
        ctx.fillRect(x, sy + 4, 2, 3);
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (p.kind === 'ice') {
      ctx.fillStyle = '#8CE8FF';
      ctx.fillRect(sx + 2, sy, pw - 4, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx + 6, sy + 2, pw - 12, 2);
      // Pixel icicles underneath
      ctx.fillStyle = '#8CE8FF';
      for (let x = sx + 8; x < sx + pw - 8; x += 14) {
        ctx.fillRect(x, sy + 9, 4, 4);
        ctx.fillRect(x + 1, sy + 13, 2, 3);
      }
    } else if (p.kind === 'conveyor') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx + 2, sy, pw - 4, 11);
      ctx.fillStyle = '#000000';
      ctx.fillRect(sx + 4, sy + 2, pw - 8, 7);
      // Animated pixel chevrons showing wind/belt push direction
      ctx.fillStyle = '#F5D061';
      const offset = Math.floor(this.globalTime * 28) % 10;
      for (let x = sx + 8; x < sx + pw - 10; x += 10) {
        const cx = p.conveyorDir > 0 ? x + (offset % 6) - 2 : x - (offset % 6) + 2;
        if (cx > sx + 5 && cx < sx + pw - 7) {
          ctx.fillRect(cx, sy + 4, 3, 3);
          ctx.fillRect(cx - p.conveyorDir * 2, sy + 3, 2, 1);
          ctx.fillRect(cx - p.conveyorDir * 2, sy + 7, 2, 1);
        }
      }
    } else {
      // Classic 1-bit cloud ledge (static or moving)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx + 4, sy, pw - 8, 10);
      ctx.fillRect(sx + 2, sy + 2, pw - 4, 8);
      ctx.fillRect(sx, sy + 4, pw, 6);

      ctx.fillStyle = '#000000';
      if (p.kind === 'moving') {
        for (let x = sx + 6; x < sx + pw - 8; x += 8) {
          ctx.fillRect(x, sy + 4, 4, 2);
        }
      } else {
        ctx.fillRect(sx + 6, sy + 6, pw - 12, 2);
      }
    }

    // Draw perched platform item
    if (p.item && !p.item.collected) {
      const ix = sx + p.item.offsetX;
      const bob = Math.round(Math.sin(this.globalTime * 5.2) * 2);
      switch (p.item.kind) {
        case 'spring':
          if (p.item.extended || p.springAnim > 0) {
            drawSpriteMatrix(ctx, SPRITE_SPRING_EXTENDED, ix, sy - 26, 2, false);
          } else {
            drawSpriteMatrix(ctx, SPRITE_SPRING_COILED, ix, sy - 14, 2, false);
          }
          break;
        case 'trampoline':
          drawSpriteMatrix(ctx, SPRITE_TRAMPOLINE, ix, sy - 14 - (p.springAnim > 0 ? 3 : 0), 2, false);
          break;
        case 'rocket':
          drawSpriteMatrix(ctx, SPRITE_ROCKET, ix, sy - 30 + bob, 2, false);
          break;
        case 'shield':
          drawSpriteMatrix(ctx, SPRITE_SHIELD, ix, sy - 26 + bob, 2, false);
          break;
        case 'fall_shield':
          drawSpriteMatrix(ctx, SPRITE_FALL_SHIELD, ix, sy - 26 + bob, 2, false);
          break;
        case 'magnet':
          drawSpriteMatrix(ctx, SPRITE_MAGNET, ix, sy - 26 + bob, 2, false);
          break;
        case 'propeller':
          drawSpriteMatrix(ctx, SPRITE_PROPELLER, ix, sy - 22 + bob, 2, false);
          break;
        case 'gold_helicopter': {
          // Rare Golden Helicopter shimmer halo
          const heliGlowR = 16 + Math.sin(this.globalTime * 8) * 2.5;
          ctx.strokeStyle = 'rgba(245, 208, 97, 0.7)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(ix + 16, sy - 12 + bob, heliGlowR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          drawSpriteMatrix(ctx, SPRITE_GOLD_HELICOPTER, ix, sy - 23 + bob, 2, false);
          break;
        }
        case 'horns':
          drawSpriteMatrix(ctx, SPRITE_HORNS, ix, sy - 22 + bob, 2, false);
          break;
        case 'moon_boots':
          drawSpriteMatrix(ctx, SPRITE_MOON_BOOTS, ix, sy - 25 + bob, 2, false);
          break;
        case 'slowmo':
          drawSpriteMatrix(ctx, SPRITE_SLOWMO, ix, sy - 26 + bob, 2, false);
          break;
        case 'flamethrower': {
          // Subtle ember pulse aura around the rare Flamethrower Pack pickup
          const glowR = 16 + Math.sin(this.globalTime * 8) * 2.5;
          ctx.strokeStyle = 'rgba(255, 107, 107, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(ix + 14, sy - 14 + bob, glowR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          drawSpriteMatrix(ctx, SPRITE_FLAMETHROWER, ix, sy - 28 + bob, 2, false);
          break;
        }
      }
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
    const sx = Math.round(obs.x);
    const sy = Math.round(obs.y - this.cameraY);

    if (obs.kind === 'bat') {
      const frame = Math.floor(this.globalTime * 9 + obs.phase) % 2 === 0 ? SPRITE_BAT_A : SPRITE_BAT_B;
      drawSpriteMatrix(ctx, frame, sx, sy, 2, obs.vx < 0);
    } else if (obs.kind === 'storm_cloud') {
      const isCharged = obs.boltState === 'charging' || obs.boltState === 'firing';
      const flicker = obs.boltState === 'charging' && Math.floor(this.globalTime * 18) % 2 === 0;
      drawSpriteMatrix(
        ctx,
        isCharged && !flicker ? SPRITE_STORM_CLOUD_CHARGED : SPRITE_STORM_CLOUD,
        sx,
        sy,
        2,
        false
      );

      // Telegraph sparks beneath cloud during charging
      if (obs.boltState === 'charging') {
        ctx.fillStyle = '#F5D061';
        const sparkX = sx + obs.w / 2;
        ctx.fillRect(sparkX - 6 + Math.round(Math.sin(this.globalTime * 35) * 4), sy + 24, 3, 6);
        ctx.fillRect(sparkX + 4 + Math.round(Math.cos(this.globalTime * 35) * 4), sy + 28, 3, 6);
        // Subtle vertical warning lane
        ctx.fillStyle = 'rgba(245, 208, 97, 0.25)';
        for (let y = sy + 32; y < sy + 132; y += 12) {
          ctx.fillRect(sparkX - 1, y, 2, 6);
        }
      }

      // Active 1-bit jagged lightning bolt
      if (obs.boltState === 'firing') {
        const cx = sx + obs.w / 2;
        ctx.fillStyle = Math.floor(this.globalTime * 30) % 2 === 0 ? '#F5D061' : '#FFFFFF';
        let bx = cx;
        for (let step = 0; step < 11; step++) {
          const zig = step % 2 === 0 ? -5 : 5;
          ctx.fillRect(bx + zig - 3, sy + 22 + step * 10, 6, 12);
          bx = cx + zig * 0.4;
        }
      }
    } else if (obs.kind === 'ufo') {
      // Pulsing 1-bit dotted tractor beam cone underneath UFO
      const cx = sx + obs.w / 2;
      const pulse = 0.22 + (Math.sin(this.globalTime * 8) + 1) * 0.12;
      ctx.fillStyle = `rgba(140, 232, 255, ${pulse.toFixed(2)})`;
      for (let row = 0; row < 10; row++) {
        const halfW = 8 + row * 2.2;
        const ry = sy + 22 + row * 10;
        ctx.fillRect(Math.round(cx - halfW), ry, Math.round(halfW * 2), 3);
      }
      drawSpriteMatrix(ctx, SPRITE_UFO, sx, sy, 2, false);
    } else if (obs.kind === 'mine') {
      drawSpriteMatrix(ctx, SPRITE_MINE, sx, sy, 2, false);
    } else if (obs.kind === 'vortex') {
      // Dotted gravity pull radius
      const cx = sx + obs.w / 2;
      const cy = sy + obs.h / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, 56 + Math.sin(this.globalTime * 5) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(cx, cy);
      ctx.rotate(this.globalTime * 2.6);
      drawSpriteMatrix(ctx, SPRITE_VORTEX, -16, -16, 2, false);
      ctx.restore();
    } else if (obs.kind === 'meteor') {
      if (!obs.active) {
        // Flashing top-edge warning telegraph!
        const blink = Math.floor(this.globalTime * 16) % 2 === 0;
        const wx = Math.max(20, Math.min(SHAFT_W - 20, sx + obs.w / 2));
        ctx.fillStyle = blink ? '#FF6B6B' : '#FFFFFF';
        ctx.fillRect(wx - 12, 16, 24, 22);
        ctx.fillStyle = '#000000';
        ctx.font = '700 14px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', wx, 32);
        // Vertical dashed trajectory warning
        ctx.fillStyle = 'rgba(255, 107, 107, 0.35)';
        for (let y = 44; y < 148; y += 12) {
          ctx.fillRect(wx - 1, y, 2, 6);
        }
      } else {
        drawSpriteMatrix(ctx, SPRITE_METEOR, sx, sy, 2, false);
      }
    } else if (obs.kind === 'mr_fuzz') {
      // Doodle-faithful Mr. Fuzz: geometric trapezoid pot, tall wavy stem with teardrop leaves,
      // TWO swaying horizontal leafy tendrils, and D-snout head that only bites on proximity!
      const isAlert = obs.fuzzState === 'alert';
      const isBite = obs.fuzzState === 'bite';
      const shiver = isAlert ? (Math.floor(this.globalTime * 44) % 2 === 0 ? -1.5 : 1.5) : 0;

      const potX = Math.round(obs.baseX);
      const potY = Math.round(obs.baseY - this.cameraY);
      const potCenterX = potX + 16;
      const headX = Math.round(obs.x + shiver);
      const headY = Math.round(obs.y - this.cameraY);

      const tPhase = obs.tendrilPhase ?? 0;
      const leftReach = obs.tendrilLeftReach ?? 48;
      const rightReach = obs.tendrilRightReach ?? 44;

      // 1. Tall slender wavy main stem from pot up to head bottom (matching doodle!)
      const stemBottomY = potY + 1;
      const stemTopY = headY + 25;
      const stemSpan = Math.max(18, stemBottomY - stemTopY);
      const stemSteps = 20;

      const getStemX = (t: number) =>
        potCenterX + Math.sin(t * Math.PI * 1.85 + Math.sin(tPhase * 0.4) * 0.35) * 4.5 + shiver * t;

      ctx.fillStyle = '#FFFFFF';
      for (let step = 0; step <= stemSteps; step++) {
        const t = step / stemSteps;
        const py = stemBottomY - t * stemSpan;
        const pxPos = getStemX(t);
        ctx.fillRect(Math.round(pxPos - 1), Math.round(py - 1), 2, 3);
      }

      // Small teardrop leaves tucked along the vertical main stem (matching doodle!)
      const drawTeardropLeaf = (lx: number, ly: number, dirX: number, dirY: number) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(lx + dirX * 2 - 2), Math.round(ly + dirY * 2 - 2), 5, 4);
        ctx.fillRect(Math.round(lx + dirX * 4 - 1), Math.round(ly + dirY * 3 - 2), 3, 3);
        ctx.fillStyle = '#050608';
        ctx.fillRect(Math.round(lx + dirX * 2 - 1), Math.round(ly + dirY * 2 - 1), 2, 2);
      };
      drawTeardropLeaf(getStemX(0.45), stemBottomY - 0.45 * stemSpan, -1, -0.7);
      drawTeardropLeaf(getStemX(0.84), stemBottomY - 0.84 * stemSpan, 1, -0.6);

      // 2. Two long swaying horizontal leafy tendrils (upper-left & lower-right, matching doodle!)
      const drawHorizontalTendril = (
        anchorT: number,
        side: -1 | 1,
        reach: number,
        waveSign: number
      ) => {
        const startX = getStemX(anchorT);
        const startY = stemBottomY - anchorT * stemSpan;
        const steps = 18;
        ctx.fillStyle = '#FFFFFF';
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const vx = startX + side * frac * reach;
          const vy = startY + Math.sin(frac * Math.PI * 2 + waveSign * tPhase) * (4 + frac * 3);
          ctx.fillRect(Math.round(vx - 1), Math.round(vy - 1), 2, 2);

          // Tiny teardrop leaves along the swaying horizontal tendril (like the sketch!)
          if (i === 5 || i === 10 || i === 15) {
            const leafDirY = i === 10 ? 1 : -1;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(Math.round(vx - 2), Math.round(vy + leafDirY * 3 - 1), 4, 4);
            ctx.fillStyle = '#050608';
            ctx.fillRect(Math.round(vx - 1), Math.round(vy + leafDirY * 3), 2, 2);
            ctx.fillStyle = '#FFFFFF';
          }
        }
        // Subtle danger tip glint so players immediately read active vine reach
        const tipX = startX + side * reach;
        const tipY = startY + Math.sin(Math.PI * 2 + waveSign * tPhase) * 7;
        ctx.fillStyle = '#FF6B6B';
        ctx.fillRect(Math.round(tipX - 1), Math.round(tipY - 1), 2, 2);
      };

      drawHorizontalTendril(0.64, -1, leftReach, 1);
      drawHorizontalTendril(0.28, 1, rightReach, -0.9);

      // 3. Geometric trapezoid flower pot sitting flush on the platform
      drawSpriteMatrix(ctx, SPRITE_MR_FUZZ_POT, potX, potY, 2, false);

      // 4. Doodle-faithful head (closed tooth-line until Lambo gets close -> wide chomp!)
      const headSprite = isBite ? SPRITE_MR_FUZZ_HEAD_CHOMP : SPRITE_MR_FUZZ_HEAD;
      drawSpriteMatrix(ctx, headSprite, headX, headY, 2, !obs.facingLeft);

      // 5. Crisp reactive warning glint when Lambo triggers proximity bite
      if (isAlert) {
        ctx.fillStyle = '#FF6B6B';
        ctx.fillRect(headX + 14, headY - 11, 3, 6);
        ctx.fillRect(headX + 14, headY - 3, 3, 2);
      }
    }
  }

  private drawLambo(ctx: CanvasRenderingContext2D): void {
    const lx = Math.round(this.lambo.x);
    const ly = Math.round(this.lambo.y - this.cameraY);

    // Invulnerability blink
    if (this.lambo.invulnTimer > 0 && Math.floor(this.globalTime * 18) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Donut Magnet field aura rings
    if (this.lambo.magnetTimer > 0) {
      const pulseR = 34 + ((this.globalTime * 45) % 26);
      ctx.strokeStyle = 'rgba(245, 208, 97, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(lx + LAMBO_W / 2, ly + LAMBO_H / 2, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rocket strapped on Lambo's back
    if (this.lambo.rocketTimer > 0) {
      const rx = this.lambo.facingLeft ? lx + LAMBO_W - 14 : lx - 6;
      const ry = ly + 14;
      drawSpriteMatrix(ctx, SPRITE_ROCKET, rx, ry, 2, false);
      ctx.fillStyle = Math.floor(this.globalTime * 28) % 2 === 0 ? '#F5D061' : '#FFFFFF';
      const flameH = 12 + Math.floor(Math.random() * 16);
      ctx.fillRect(rx + 6, ry + 28, 8, flameH);
      ctx.fillRect(rx + 8, ry + 28 + flameH, 4, 6);
    }

    // Flamethrower Immunity Halo & Backpack Fuel Tank
    const hasFlamethrower = this.lambo.flamethrowerTimer > 0;
    if (hasFlamethrower) {
      const auraPulse = 36 + Math.sin(this.globalTime * 11) * 2;
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(lx + LAMBO_W / 2, ly + LAMBO_H / 2, auraPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pressurized fuel tank strapped on Lambo's back (opposite facing side)
      const tankX = this.lambo.facingLeft ? lx + LAMBO_W - 11 : lx - 5;
      const tankY = ly + 17;
      drawSpriteMatrix(ctx, SPRITE_FLAME_TANK, tankX, tankY, 2, this.lambo.facingLeft);
    }

    // Fast-drop straight-down speed streaks above Lambo while diving
    if (this.lambo.isFastDropping) {
      const streakOffset = Math.floor(this.globalTime * 42) % 8;
      ctx.fillStyle = '#8CE8FF';
      ctx.fillRect(lx + 8, ly - 16 - streakOffset, 2, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(lx + Math.round(LAMBO_W / 2) - 1, ly - 22 - streakOffset, 2, 16);
      ctx.fillStyle = '#8CE8FF';
      ctx.fillRect(lx + LAMBO_W - 10, ly - 14 - streakOffset, 2, 11);
    }

    // Squash & stretch / Trampoline somersault transform
    ctx.save();
    ctx.translate(lx + LAMBO_W / 2, ly + LAMBO_H / 2);

    if (this.lambo.spinTimer > 0) {
      const progress = 1 - this.lambo.spinTimer / 0.65;
      ctx.rotate(progress * Math.PI * 2 * (this.lambo.facingLeft ? -1 : 1));
    } else if (this.lambo.squishTimer > 0) {
      ctx.scale(1.16, 0.84);
    } else if (this.lambo.stretchTimer > 0 || this.lambo.isFastDropping) {
      ctx.scale(0.9, 1.12);
    }

    const tint = this.lambo.flashTimer > 0 ? '#8CE8FF' : undefined;
    this.drawLamboSprite(
      ctx,
      -LAMBO_W / 2,
      -LAMBO_H / 2,
      LAMBO_W,
      LAMBO_H,
      this.lambo.facingLeft,
      this.lambo.squishTimer > 0,
      tint
    );

    // Protective Flamethrower Goggles over Lambo's eyes!
    if (hasFlamethrower) {
      const gogglesX = this.lambo.facingLeft ? -14 : -10;
      const gogglesY = -20;
      drawSpriteMatrix(ctx, SPRITE_FLAME_GOGGLES, gogglesX, gogglesY, 2, this.lambo.facingLeft);
    }

    // Direction-aware head crown center so hats & horns sit snugly on Lambo's actual head
    const headCrownX = this.lambo.facingLeft ? 5 : -5;

    // Lambo Horns power-up worn on Lambo's head until broken!
    if (this.lambo.hasHorns) {
      drawSpriteMatrix(
        ctx,
        SPRITE_LAMBO_HORNS_WORN,
        headCrownX - 16,
        -LAMBO_H / 2 - 4,
        2,
        this.lambo.facingLeft
      );
    }

    // Spinning Golden Helicopter on Lambo's head (detaches early before peak landing!)
    if (this.lambo.goldHeliTimer > 0 && !this.lambo.goldHeliDetached) {
      const heliFrame =
        Math.floor(this.globalTime * 28) % 2 === 0
          ? SPRITE_GOLD_HELI_HAT_A
          : SPRITE_GOLD_HELI_HAT_B;
      drawSpriteMatrix(ctx, heliFrame, headCrownX - 18, -LAMBO_H / 2 - 8, 2, false);
    } else if (this.lambo.propellerTimer > 0) {
      // Spinning Propeller Hat fitted snugly onto Lambo's head crown!
      const propFrame =
        Math.floor(this.globalTime * 24) % 2 === 0
          ? SPRITE_PROPELLER_HAT_A
          : SPRITE_PROPELLER_HAT_B;
      drawSpriteMatrix(ctx, propFrame, headCrownX - 14, -LAMBO_H / 2 - 4, 2, false);
    }

    // Moon Boots: animated coiled springs attached directly to the ends of Lambo's hooves!
    if (this.lambo.moonBootsTimer > 0) {
      const springExtended =
        this.lambo.squishTimer <= 0 && (this.lambo.stretchTimer > 0 || this.lambo.vy < -180);
      const hoofSpring = springExtended ? SPRITE_HOOF_SPRING_EXTENDED : SPRITE_HOOF_SPRING_COILED;
      const springY = this.lambo.squishTimer > 0 ? LAMBO_H / 2 - 3 : LAMBO_H / 2 - 1;
      const hoof1X = this.lambo.facingLeft ? -3 : -17;
      const hoof2X = this.lambo.facingLeft ? 7 : -7;
      drawSpriteMatrix(ctx, hoofSpring, hoof1X, springY, 2, false);
      drawSpriteMatrix(ctx, hoofSpring, hoof2X, springY, 2, false);
    }

    ctx.restore();

    // Flamethrower Curved Hose, Front Nozzle & Directional Roaring Flame Stream!
    if (hasFlamethrower) {
      const dir = this.lambo.facingLeft ? -1 : 1;
      const tankBottomX = this.lambo.facingLeft ? lx + LAMBO_W - 4 : lx + 4;
      const tankBottomY = ly + 39;
      const nozzleX = this.lambo.facingLeft ? lx - 6 : lx + LAMBO_W + 6;
      const nozzleY = ly + 24;

      // Pixel-stepped hose looping cleanly from fuel canister around Lambo to the front nozzle
      const ctrlX = lx + LAMBO_W / 2 + dir * 4;
      const ctrlY = ly + 46;
      const hoseSteps = 14;
      for (let i = 0; i <= hoseSteps; i++) {
        const t = i / hoseSteps;
        const inv = 1 - t;
        const hx = inv * inv * tankBottomX + 2 * inv * t * ctrlX + t * t * nozzleX;
        const hy = inv * inv * tankBottomY + 2 * inv * t * ctrlY + t * t * nozzleY;
        ctx.fillStyle = '#050608';
        ctx.fillRect(Math.round(hx - 2), Math.round(hy - 2), 5, 5);
        ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F5D061';
        ctx.fillRect(Math.round(hx - 1), Math.round(hy - 1), 3, 3);
      }

      // Metallic front nozzle pointing in Lambo's facing direction
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(nozzleX - (dir > 0 ? 5 : 5)), nozzleY - 3, 10, 6);
      ctx.fillStyle = '#050608';
      ctx.fillRect(Math.round(nozzleX - (dir > 0 ? 2 : 3)), nozzleY - 1, 5, 2);
      ctx.fillStyle = '#FF6B6B';
      ctx.fillRect(Math.round(nozzleX + dir * 5 - (dir > 0 ? 1 : 2)), nozzleY - 2, 3, 4);

      // Layered directional roaring flame jet (~112px forward — always firing while active!)
      const baseX = nozzleX + dir * 6;
      const tWave = this.globalTime * 28;
      const segments = 14;
      for (let s = 0; s < segments; s++) {
        const frac = s / segments;
        const segDist = frac * 106;
        const wobbleY = Math.sin(tWave - s * 0.85) * (2 + frac * 7);
        const halfH = Math.max(3, Math.round((4 + frac * 13) * (1 - frac * 0.25)));
        const segW = 10;
        const drawX = dir > 0 ? baseX + segDist : baseX - segDist - segW;
        const drawY = nozzleY + wobbleY;

        // Outer coral-red flame tongue
        ctx.fillStyle = '#FF6B6B';
        ctx.fillRect(Math.round(drawX), Math.round(drawY - halfH), segW, halfH * 2);

        // Mid golden flame body
        if (frac < 0.78) {
          const midH = Math.max(2, Math.round(halfH * 0.68));
          ctx.fillStyle = '#F5D061';
          ctx.fillRect(Math.round(drawX), Math.round(drawY - midH), segW, midH * 2);
        }

        // Hot white ignition core near nozzle
        if (frac < 0.42) {
          const coreH = Math.max(2, Math.round(halfH * 0.36));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(Math.round(drawX), Math.round(drawY - coreH), segW, coreH * 2);
        }
      }
    }

    // Close-up Stacked Shield Visuals — shown around Lambo for 3 seconds after gaining/recharging
    // a shield, then smoothly fade away while remaining visible as compact corner HUD shield icons!
    if (this.lambo.shieldVisualTimer > 0) {
      const shieldAlpha =
        this.lambo.shieldVisualTimer < 0.5 ? this.lambo.shieldVisualTimer / 0.5 : 1;
      const enemyShields = this.getEnemyShieldCount();
      const lamboMidX = lx + LAMBO_W / 2;
      const lamboMidY = ly + LAMBO_H / 2;

      ctx.save();
      ctx.globalAlpha *= shieldAlpha;

      for (let s = 0; s < enemyShields; s++) {
        const ringR = 32 + s * 4.5 + Math.sin(this.globalTime * 6 + s) * 1.3;
        ctx.strokeStyle = s === 0 ? '#8CE8FF' : 'rgba(140, 232, 255, 0.72)';
        ctx.lineWidth = s === 0 ? 2 : 1.5;
        ctx.setLineDash(s === 0 ? [6, 4] : [3, 5]);
        ctx.beginPath();
        ctx.arc(lamboMidX, lamboMidY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Golden Fall Shield rescue arc underneath Lambo (distinct from cyan Enemy Shields!)
      if (this.lambo.hasFallShield) {
        const fallR = 33 + enemyShields * 4 + Math.sin(this.globalTime * 5.5) * 1.5;
        ctx.strokeStyle = '#F5D061';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(lamboMidX, lamboMidY, fallR, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
        // Crisp tiny wing glints on left & right of the golden fall rescue cradle
        ctx.fillStyle = '#F5D061';
        ctx.fillRect(Math.round(lamboMidX - fallR - 2), Math.round(lamboMidY + 12), 4, 2);
        ctx.fillRect(Math.round(lamboMidX + fallR - 2), Math.round(lamboMidY + 12), 4, 2);
      }

      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }
}
