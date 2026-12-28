import { arcadeAudio } from './audio';
import {
  drawSpriteMatrix,
  LAMBO_BOUNCE,
  LAMBO_NORMAL,
  SPRITE_BAT_A,
  SPRITE_BAT_B,
  SPRITE_DONUT,
  SPRITE_GOLD_DONUT,
  SPRITE_MAGNET,
  SPRITE_METEOR,
  SPRITE_MINE,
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
const STOMP_VEL = -740;
const SHIELD_RESCUE_VEL = -1090;
const FAST_DROP_VEL = 580;

const MOVE_ACCEL = 2500;
const MAX_VX = 345;
const FRICTION = 0.85;
const ICE_FRICTION = 0.96;

const LAMBO_W = 40;
const LAMBO_H = 56;
const LAMBO_SPRITE_URL = '/assets/aistudio/lambo-normal_41f68b85.png';
const BAA_COOLDOWN_MS = 2000;
const FALL_MSG_INDEX_KEY = 'lambo_moon_jump_fall_msg_idx';
const FALL_MESSAGES = [
  'Lambo had a bad day',
  'Lambo flew too close to the sun',
  'Lambo did not make it to the moon',
] as const;

// Power-up durations (seconds)
const ROCKET_DURATION = 2.25;
const PROPELLER_DURATION = 3.3;
const MAGNET_DURATION = 8.5;
const SLOWMO_DURATION = 6.5;
const COMBO_WINDOW = 2.9;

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
  phaseTimer: number;
  phaseOffset: number;
  conveyorDir: number;
}

interface Donut {
  x: number;
  y: number;
  w: number;
  h: number;
  golden: boolean;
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
  magnetTimer: number;
  slowmoTimer: number;
  hasShield: boolean;
  invulnTimer: number;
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

  // Lambo PNG sprite + Title Screen interactive "baa!" state
  private lamboSpriteImg: HTMLImageElement | null = null;
  private lamboSpriteReady = false;
  private lastBaaTimestamp = -BAA_COOLDOWN_MS;
  private titleBaaAnimTimer = 0;
  private titleBaaTextTimer = 0;
  private fallMessageIndex = 0;

  // Inputs (held vs edge-triggered cleanly separated)
  private held = {
    left: false,
    right: false,
    down: false,
    touchSide: null as 'left' | 'right' | null,
  };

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
      magnetTimer: 0,
      slowmoTimer: 0,
      hasShield: false,
      invulnTimer: 0,
    };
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

    // Reserve minimal top breathing room on desktop, fill width cleanly on narrow mobile
    const isNarrow = this.viewW < 540;
    const availH = isNarrow ? this.viewH - 68 : this.viewH - 28;
    const availW = isNarrow ? this.viewW - 4 : this.viewW - 32;
    this.shaftScale = Math.min(availW / SHAFT_W, availH / SHAFT_H);
    this.shaftOriginX = Math.round((this.viewW - SHAFT_W * this.shaftScale) / 2);
    this.shaftOriginY = isNarrow
      ? Math.round((this.viewH - 64 - SHAFT_H * this.shaftScale) / 2)
      : Math.round((this.viewH - SHAFT_H * this.shaftScale) / 2);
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
    this.titleBaaAnimTimer = 0;
    this.titleBaaTextTimer = 0;
    this.resetWorld();
    this.phase = 'PLAYING';
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.clearHeldInputs();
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
      this.clearHeldInputs();
      arcadeAudio.pauseMusic();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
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
    const msg = FALL_MESSAGES[this.fallMessageIndex % FALL_MESSAGES.length];
    this.fallMessageIndex = (this.fallMessageIndex + 1) % FALL_MESSAGES.length;
    try {
      window.localStorage.setItem(FALL_MSG_INDEX_KEY, String(this.fallMessageIndex));
    } catch {
      // Ignore storage errors
    }
    return msg;
  }

  public setHeldInput(key: 'left' | 'right' | 'down', value: boolean): void {
    this.held[key] = value;
  }

  public setTouchSide(side: 'left' | 'right' | null): void {
    this.held.touchSide = side;
  }

  public clearHeldInputs(): void {
    this.held.left = false;
    this.held.right = false;
    this.held.down = false;
    this.held.touchSide = null;
  }

  public handleCanvasPointer(clientX: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    this.held.touchSide = relX < rect.width / 2 ? 'left' : 'right';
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
      phaseTimer: 0,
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
      phaseTimer: 0,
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
      phaseTimer: 0,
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
        if (altAtSpawn > 90 && itemRoll < 0.026) {
          item = { kind: 'rocket', collected: false, extended: false, offsetX: pw / 2 - 10 };
        } else if (altAtSpawn > 130 && itemRoll < 0.052) {
          item = { kind: 'propeller', collected: false, extended: false, offsetX: pw / 2 - 14 };
        } else if (altAtSpawn > 160 && itemRoll < 0.082) {
          item = { kind: 'shield', collected: false, extended: false, offsetX: pw / 2 - 12 };
        } else if (altAtSpawn > 120 && itemRoll < 0.112) {
          item = { kind: 'magnet', collected: false, extended: false, offsetX: pw / 2 - 12 };
        } else if (altAtSpawn > 280 && itemRoll < 0.134) {
          item = { kind: 'slowmo', collected: false, extended: false, offsetX: pw / 2 - 10 };
        } else if (altAtSpawn > 180 && itemRoll < 0.174) {
          item = { kind: 'trampoline', collected: false, extended: false, offsetX: pw / 2 - 18 };
        } else if (itemRoll < 0.265) {
          item = { kind: 'spring', collected: false, extended: false, offsetX: pw / 2 - 12 };
        }
      }

      this.platforms.push({
        x: px,
        y: nextY,
        w: pw,
        h: 12,
        kind,
        vx: kind === 'moving' ? speed : 0,
        broken: false,
        item,
        springAnim: 0,
        phaseTimer: 0,
        phaseOffset: Math.random() * 5.0,
        conveyorDir: Math.random() < 0.5 ? -1 : 1,
      });

      // Spawn Donut arcs above platforms without items
      if (!item && Math.random() < 0.34) {
        const count = Math.random() < 0.48 ? 3 : 1;
        const centerX = px + pw / 2;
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
            golden: Math.random() < goldenChance,
            collected: false,
            bobPhase: Math.random() * Math.PI * 2,
          });
        }
      }

      // Spawn Zone-Progressive Obstacles with safe clearance
      this.maybeSpawnObstacle(nextY - 26, altAtSpawn, difficulty, item !== null);

      this.highestPlatformY = nextY;
    }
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
        golden: i % 4 === 0,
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

    // Rocket or Propeller blasts straight through obstacles!
    if (this.lambo.rocketTimer > 0 || this.lambo.propellerTimer > 0) {
      obs.defeated = true;
      this.stompCount++;
      this.hitstopTimer = 0.04;
      this.triggerShake(5);
      arcadeAudio.playStomp();
      this.spawnParticles(obs.x + obs.w / 2, obs.y + obs.h / 2, 16, 220, -140, 140, 0.45, '#F5D061');
      this.addComboAction(120, obs.x + obs.w / 2, obs.y, 'SMASH', '#F5D061');
      return;
    }

    // Wool Bubble Shield absorbs the hit and rescues Lambo!
    if (this.lambo.hasShield) {
      this.lambo.hasShield = false;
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
      this.addFloatingText(this.lambo.x + LAMBO_W / 2, this.lambo.y - 12, 'SHIELD SAVE!', '#8CE8FF');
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
    this.clearHeldInputs();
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
    if (this.lambo.slowmoTimer > 0) this.lambo.slowmoTimer = Math.max(0, this.lambo.slowmoTimer - dt);
    if (this.lambo.invulnTimer > 0) this.lambo.invulnTimer = Math.max(0, this.lambo.invulnTimer - dt);
    if (this.lambo.squishTimer > 0) this.lambo.squishTimer = Math.max(0, this.lambo.squishTimer - dt);
    if (this.lambo.stretchTimer > 0) this.lambo.stretchTimer = Math.max(0, this.lambo.stretchTimer - dt);
    if (this.lambo.spinTimer > 0) this.lambo.spinTimer = Math.max(0, this.lambo.spinTimer - dt);
    if (this.lambo.flashTimer > 0) this.lambo.flashTimer = Math.max(0, this.lambo.flashTimer - dt);
    if (this.lambo.iceSlideTimer > 0) this.lambo.iceSlideTimer = Math.max(0, this.lambo.iceSlideTimer - dt);

    const worldDt = this.lambo.slowmoTimer > 0 ? dt * 0.42 : dt;

    // Horizontal steering
    const moveLeft = this.held.left || this.held.touchSide === 'left';
    const moveRight = this.held.right || this.held.touchSide === 'right';
    const currentFriction = this.lambo.iceSlideTimer > 0 ? ICE_FRICTION : FRICTION;

    if (moveLeft && !moveRight) {
      this.lambo.vx -= MOVE_ACCEL * dt;
      this.lambo.facingLeft = true;
    } else if (moveRight && !moveLeft) {
      this.lambo.vx += MOVE_ACCEL * dt;
      this.lambo.facingLeft = false;
    } else {
      this.lambo.vx *= Math.pow(currentFriction, dt * 60);
      if (Math.abs(this.lambo.vx) < 4) this.lambo.vx = 0;
    }

    this.lambo.vx = Math.max(-MAX_VX, Math.min(MAX_VX, this.lambo.vx));
    this.lambo.x += this.lambo.vx * dt;

    // Seamless horizontal wrap-around
    if (this.lambo.x + LAMBO_W < 0) this.lambo.x = SHAFT_W;
    else if (this.lambo.x > SHAFT_W) this.lambo.x = -LAMBO_W;

    // Vertical physics: Rocket vs Propeller vs Gravity + Fast Drop
    if (this.lambo.rocketTimer > 0) {
      this.lambo.rocketTimer = Math.max(0, this.lambo.rocketTimer - dt);
      if (this.lambo.rocketTimer > 0.3) {
        this.lambo.vy = ROCKET_VEL;
      } else {
        this.lambo.vy += GRAVITY * 0.6 * dt;
      }
      const flameX = this.lambo.facingLeft ? this.lambo.x + LAMBO_W - 6 : this.lambo.x + 6;
      this.spawnParticles(flameX, this.lambo.y + LAMBO_H - 12, 2, 80, 150, 340, 0.24, '#F5D061');
    } else if (this.lambo.propellerTimer > 0) {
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
      // Optional Fast Drop / Stomp Dive
      if (this.held.down && this.lambo.vy > -120) {
        this.lambo.vy = Math.max(this.lambo.vy, FAST_DROP_VEL);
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

      // Landing checks (falling and not actively rocketing/propelling)
      if (
        this.lambo.vy > 0 &&
        this.lambo.rocketTimer <= 0 &&
        this.lambo.propellerTimer <= 0
      ) {
        // Spring bounce
        if (p.item && p.item.kind === 'spring') {
          const sx = p.x + p.item.offsetX;
          const sy = p.y - 14;
          if (
            footRight > sx - 4 &&
            footLeft < sx + 28 &&
            prevBottom <= p.y + 8 &&
            currBottom >= sy
          ) {
            this.lambo.y = sy - LAMBO_H;
            this.lambo.vy = SPRING_VEL;
            this.lambo.squishTimer = 0.14;
            this.lambo.stretchTimer = 0.22;
            p.item.extended = true;
            p.springAnim = 0.45;
            this.triggerShake(4);
            arcadeAudio.playSpring();
            this.spawnParticles(sx + 12, sy, 12, 160, -80, 90, 0.35, '#FFFFFF');
            this.addFloatingText(sx + 12, sy - 10, 'BOING!', '#FFFFFF');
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
            prevBottom <= p.y + 8 &&
            currBottom >= ty
          ) {
            this.lambo.y = ty - LAMBO_H;
            this.lambo.vy = TRAMPOLINE_VEL;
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

        // Standard platform landing
        if (
          this.isPhasePlatformSolid(p) &&
          footRight > p.x &&
          footLeft < p.x + p.w &&
          prevBottom <= p.y + 12 &&
          currBottom >= p.y
        ) {
          this.lambo.y = p.y - LAMBO_H;
          this.lambo.squishTimer = 0.11;
          this.lambo.stretchTimer = 0.14;

          if (p.kind === 'fragile') {
            p.broken = true;
            this.lambo.vy = JUMP_VEL;
            arcadeAudio.playBreak();
            this.spawnParticles(p.x + p.w / 2, p.y + 4, 14, 190, 20, 150, 0.42, '#FFFFFF');
          } else if (p.kind === 'ice') {
            this.lambo.vy = ICE_JUMP_VEL;
            this.lambo.iceSlideTimer = 0.9;
            arcadeAudio.playIceJump();
            this.spawnParticles(this.lambo.x + LAMBO_W / 2, p.y, 10, 140, -50, 50, 0.32, '#8CE8FF');
          } else if (p.kind === 'conveyor') {
            this.lambo.vy = JUMP_VEL;
            this.lambo.vx = Math.max(-MAX_VX, Math.min(MAX_VX, this.lambo.vx + p.conveyorDir * 195));
            arcadeAudio.playJump();
            this.spawnParticles(this.lambo.x + LAMBO_W / 2, p.y, 7, 120, -25, 40, 0.25, '#FFFFFF');
          } else {
            this.lambo.vy = JUMP_VEL;
            arcadeAudio.playJump();
            this.spawnParticles(this.lambo.x + LAMBO_W / 2, p.y, 6, 95, -25, 45, 0.25, '#FFFFFF');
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
        this.donutCount += d.golden ? 2 : 1;
        arcadeAudio.playDonut(this.combo, d.golden);
        this.spawnParticles(
          d.x + 10,
          d.y + 10,
          d.golden ? 14 : 9,
          150,
          -100,
          100,
          0.36,
          d.golden ? '#F5D061' : '#FFFFFF'
        );
        const baseVal = d.golden ? 120 : this.lambo.magnetTimer > 0 ? 65 : 50;
        this.addComboAction(
          baseVal,
          d.x + 10,
          d.y,
          d.golden ? 'GOLD' : undefined,
          d.golden ? '#F5D061' : '#FFFFFF'
        );
      }
    }

    // Meteor Spawner above 700m
    if (this.maxAltitude >= 700 && this.lambo.rocketTimer <= 0) {
      this.meteorCooldown -= worldDt;
      if (this.meteorCooldown <= 0) {
        const freq = Math.max(3.0, 6.2 - (this.maxAltitude - 700) / 700);
        this.meteorCooldown = freq + Math.random() * 2.0;
        this.spawnMeteor();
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
          this.lambo.propellerTimer <= 0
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
      }

      // Skip collision if far offscreen
      if (obs.y < this.cameraY - 80 || obs.y > this.cameraY + SHAFT_H + 80) continue;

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
          this.handleObstacleCollision(obs, 'Zapped by a Storm Cloud');
          if (this.phase !== 'PLAYING') return;
          continue;
        }
      }

      // Hull collision check (forgiving inner hitboxes)
      const lx1 = this.lambo.x + 8;
      const lx2 = this.lambo.x + LAMBO_W - 8;
      const ly1 = this.lambo.y + 8;
      const ly2 = this.lambo.y + LAMBO_H - 4;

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
        const causeMap: Record<ObstacleKind, string> = {
          bat: 'Bumped a Night Bat',
          storm_cloud: 'Shocked by a Storm Cloud',
          ufo: 'Abducted by a Lunar UFO',
          meteor: 'Struck by a Falling Meteor',
          vortex: 'Pulled into a Void Vortex',
          mine: 'Hit a Spiked Lunar Mine',
        };
        this.handleObstacleCollision(obs, causeMap[obs.kind]);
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

    // Bottom boundary check — Shield grants 1 emergency save!
    if (this.lambo.y > this.cameraY + SHAFT_H + 12) {
      if (this.lambo.hasShield) {
        this.lambo.hasShield = false;
        this.lambo.invulnTimer = 1.0;
        this.lambo.y = this.cameraY + SHAFT_H - LAMBO_H - 6;
        this.lambo.vy = SHIELD_RESCUE_VEL;
        this.hitstopTimer = 0.055;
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
          '#8CE8FF'
        );
        this.addFloatingText(this.lambo.x + LAMBO_W / 2, this.lambo.y - 10, 'SHIELD RESCUE!', '#8CE8FF');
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
      this.lambo.vy = ROCKET_VEL;
      this.triggerShake(5);
      arcadeAudio.playRocket();
      this.spawnRocketDonutTrail(this.lambo.x + LAMBO_W / 2, this.lambo.y - 60);
      this.addFloatingText(x, y, 'ROCKET BOOST!', '#F5D061');
    } else if (kind === 'propeller') {
      this.lambo.propellerTimer = PROPELLER_DURATION;
      this.lambo.rocketTimer = 0;
      this.lambo.vy = PROPELLER_VEL;
      arcadeAudio.playPropeller();
      this.addFloatingText(x, y, 'PROPELLER!', '#F5D061');
    } else if (kind === 'shield') {
      this.lambo.hasShield = true;
      arcadeAudio.playShieldPickup();
      this.spawnParticles(x, y, 14, 180, -140, 140, 0.4, '#8CE8FF');
      this.addFloatingText(x, y, 'WOOL SHIELD!', '#8CE8FF');
    } else if (kind === 'magnet') {
      this.lambo.magnetTimer = MAGNET_DURATION;
      arcadeAudio.playMagnetPickup();
      this.spawnParticles(x, y, 12, 160, -120, 120, 0.38, '#F5D061');
      this.addFloatingText(x, y, 'DONUT MAGNET!', '#F5D061');
    } else if (kind === 'slowmo') {
      this.lambo.slowmoTimer = SLOWMO_DURATION;
      arcadeAudio.playSlowMo();
      this.spawnParticles(x, y, 16, 180, -140, 140, 0.45, '#8CE8FF');
      this.addFloatingText(x, y, 'TIME SLOW 2X!', '#8CE8FF');
    }
    this.emitHud(true);
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'PLAYING') return;
    const activePowerUps: ActivePowerUpStatus[] = [];
    if (this.lambo.hasShield) {
      activePowerUps.push({ kind: 'shield', label: 'SHIELD', remaining: 1, maxDuration: 1 });
    }
    if (this.lambo.rocketTimer > 0) {
      activePowerUps.push({
        kind: 'rocket',
        label: 'ROCKET',
        remaining: this.lambo.rocketTimer,
        maxDuration: ROCKET_DURATION,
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

    // Donuts
    for (let i = 0; i < this.donuts.length; i++) {
      const d = this.donuts[i];
      if (d.collected) continue;
      const bob = Math.round(Math.sin(this.globalTime * 4.5 + d.bobPhase) * 3);
      drawSpriteMatrix(
        ctx,
        d.golden ? SPRITE_GOLD_DONUT : SPRITE_DONUT,
        d.x,
        d.y - this.cameraY + bob,
        2,
        false
      );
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
    ctx.restore();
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
    // Expressive smiling moon that watches Lambo as he climbs,
    // and changes its view (shifting perspective & looking upward with a proud smile)
    // once Lambo moves past it!
    const progress =
      this.phase === 'TITLE' ? 0 : Math.min(1, this.maxAltitude / 1200);
    const pastMoon = this.phase !== 'TITLE' && this.maxAltitude >= 1200;
    const pastProgress = pastMoon ? Math.min(1, (this.maxAltitude - 1200) / 800) : 0;

    const cx = SHAFT_W - 64;
    // Gently drifts lower as Lambo climbs past it into Deep Cosmos
    const cy =
      this.phase === 'TITLE'
        ? 172
        : Math.round(122 + progress * 74 + pastProgress * 46);
    const r = 36;
    const px = 3;

    // Determine Lambo's live screen position so the moon watches him!
    let targetX = SHAFT_W / 2;
    let targetY = 480;
    if (this.phase === 'TITLE') {
      const b = this.getTitleLamboBounds();
      targetX = b.x + b.w / 2;
      targetY = b.y + b.h / 2;
    } else if (this.lambo) {
      targetX = this.lambo.x + LAMBO_W / 2;
      targetY = this.lambo.y - this.cameraY + LAMBO_H / 2;
    }

    const dxToLambo = targetX - cx;
    const dyToLambo = targetY - cy;
    const lamboAboveMoon = this.phase !== 'TITLE' && (dyToLambo < -12 || pastMoon);

    // Subtle gaze offset (snaps cleanly to 3px pixel grid)
    const lookX =
      dxToLambo < -45 ? -px : dxToLambo > 45 ? px : 0;
    const lookY = lamboAboveMoon
      ? -px
      : dyToLambo > 55
      ? px
      : 0;

    // Shadow carves a crisp sliver crescent initially, waxes to Full Moon by 1,200m,
    // then shifts to a subtle bottom-rim crescent perspective once Lambo climbs above it!
    const shadowShiftX = 14 + progress * (r * 2 + 10);
    const shadowR = 32;

    const isLit = (x: number, y: number): boolean => {
      if (x * x + y * y > r * r) return false;
      if (pastMoon) {
        // Subtle "viewed from above" lunar orbit rim once Lambo moves past the moon
        const orbitShadowY = y - (r * 2 - pastProgress * 18);
        const orbitShadowX = x + 6;
        return orbitShadowX * orbitShadowX + orbitShadowY * orbitShadowY >= (r - 2) * (r - 2);
      }
      const sdx = x - shadowShiftX;
      const sdy = y;
      return sdx * sdx + sdy * sdy >= shadowR * shadowR;
    };

    ctx.fillStyle = this.maxAltitude >= 2200 ? '#F5D061' : '#FFFFFF';
    for (let y = -r; y <= r; y += px) {
      for (let x = -r; x <= r; x += px) {
        if (isLit(x, y)) {
          ctx.fillRect(cx + x, cy + y, px, px);
        }
      }
    }

    const faceShiftX = Math.round(progress * 15);
    const putFacePx = (ox: number, oy: number, w = px, h = px) => {
      const fx = ox + faceShiftX;
      if (isLit(fx, oy)) {
        ctx.fillRect(cx + fx, cy + oy, w, h);
      }
    };

    ctx.fillStyle = '#000000';

    if (lamboAboveMoon && progress > 0.55) {
      // PAST-THE-MOON VIEW: Moon tilts its gaze upward, smiling warmly up at Lambo!
      const eyeY = -15 + lookY;
      // Two bright watching pixel eyes shifted toward Lambo
      putFacePx(-21 + lookX, eyeY, px, px);
      putFacePx(-6 + lookX, eyeY, px, px);
      // Tiny happy eyebrow / brow lift when looking way up
      putFacePx(-24 + lookX, eyeY - px, px, px);
      putFacePx(-3 + lookX, eyeY - px, px, px);

      // Big proud upturned smile watching Lambo soar overhead
      const smY = -3;
      putFacePx(-24, smY, px, px);
      putFacePx(-21, smY + px, px, px);
      putFacePx(-18, smY + px * 2, px, px);
      putFacePx(-15, smY + px * 2, px, px);
      putFacePx(-12, smY + px * 2, px, px);
      putFacePx(-9, smY + px, px, px);
      putFacePx(-6, smY, px, px);
      putFacePx(-3, smY - px, px, px);
    } else {
      // SLIVER / WAXING WATCHING VIEW:
      // Crisp pixel eye(s) tracking Lambo + warm, clearly readable curved smile!
      const eyeY = -12 + lookY;
      putFacePx(-27 + Math.min(0, lookX), eyeY, px, px);

      // Second matching watching eye appears once moon waxes past half-full
      if (progress > 0.52) {
        putFacePx(-9 + lookX, eyeY, px, px);
      }

      // Warm, unmistakable curved pixel smile with cheeky upturned corners
      putFacePx(-30, 0, px, px);
      putFacePx(-30, 3, px, px);
      putFacePx(-27, 6, px, px);
      putFacePx(-24, 9, px, px);
      putFacePx(-21, 9, px, px);
      putFacePx(-18, 6, px, px);
      putFacePx(-15, 3, px, px);

      // Wider cheerful grin as moon fills toward Full Moon
      if (progress > 0.62) {
        putFacePx(-15, 9, px, px);
        putFacePx(-12, 6, px, px);
        putFacePx(-9, 3, px, px);
        putFacePx(-6, 0, px, px);
      }
    }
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
        case 'magnet':
          drawSpriteMatrix(ctx, SPRITE_MAGNET, ix, sy - 26 + bob, 2, false);
          break;
        case 'propeller':
          drawSpriteMatrix(ctx, SPRITE_PROPELLER, ix, sy - 22 + bob, 2, false);
          break;
        case 'slowmo':
          drawSpriteMatrix(ctx, SPRITE_SLOWMO, ix, sy - 26 + bob, 2, false);
          break;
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

    // Squash & stretch / Trampoline somersault transform
    ctx.save();
    ctx.translate(lx + LAMBO_W / 2, ly + LAMBO_H / 2);

    if (this.lambo.spinTimer > 0) {
      const progress = 1 - this.lambo.spinTimer / 0.65;
      ctx.rotate(progress * Math.PI * 2 * (this.lambo.facingLeft ? -1 : 1));
    } else if (this.lambo.squishTimer > 0) {
      ctx.scale(1.14, 0.86);
    } else if (this.lambo.stretchTimer > 0) {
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

    // Spinning Propeller Hat on Lambo's head!
    if (this.lambo.propellerTimer > 0) {
      const propFrame =
        Math.floor(this.globalTime * 24) % 2 === 0
          ? SPRITE_PROPELLER_HAT_A
          : SPRITE_PROPELLER_HAT_B;
      drawSpriteMatrix(ctx, propFrame, -16, -LAMBO_H / 2 - 8, 2, false);
    }

    ctx.restore();

    // Wool Bubble Shield perimeter ring
    if (this.lambo.hasShield) {
      ctx.strokeStyle = '#8CE8FF';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(lx + LAMBO_W / 2, ly + LAMBO_H / 2, 34 + Math.sin(this.globalTime * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalAlpha = 1;
  }
}
