export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER';

export type PlatformKind =
  | 'static'
  | 'moving'
  | 'fragile'
  | 'phase'
  | 'ice'
  | 'conveyor';

export type PlatformItemKind =
  | 'spring'
  | 'trampoline'
  | 'rocket'
  | 'shield'
  | 'fall_shield'
  | 'magnet'
  | 'propeller'
  | 'gold_helicopter'
  | 'horns'
  | 'moon_boots'
  | 'pogo_stick'
  | 'slowmo'
  | 'flamethrower';

export type PastryKind = 'donut' | 'golden' | 'coffee_roll' | 'french_cruller';

export type ObstacleKind =
  | 'bat'
  | 'storm_cloud'
  | 'ufo'
  | 'meteor'
  | 'vortex'
  | 'mine'
  | 'mr_fuzz';

export type AltitudeZoneId = 'starry_night' | 'upper_atmo' | 'full_moon' | 'deep_cosmos';

export interface AltitudeZone {
  id: AltitudeZoneId;
  name: string;
  minAltitude: number;
  bonusPoints: number;
}

export const ALTITUDE_ZONES: AltitudeZone[] = [
  { id: 'starry_night', name: 'Starry Night', minAltitude: 0, bonusPoints: 0 },
  { id: 'upper_atmo', name: 'Stratosphere', minAltitude: 600, bonusPoints: 250 },
  { id: 'full_moon', name: 'Full Moon', minAltitude: 1200, bonusPoints: 500 },
  { id: 'deep_cosmos', name: 'Deep Cosmos', minAltitude: 2200, bonusPoints: 1000 },
];

export interface ActivePowerUpStatus {
  kind:
    | 'rocket'
    | 'propeller'
    | 'gold_helicopter'
    | 'horns'
    | 'moon_boots'
    | 'pogo_stick'
    | 'shield'
    | 'fall_shield'
    | 'magnet'
    | 'slowmo'
    | 'flamethrower';
  label: string;
  remaining: number; // seconds, meters (for pogo_stick), or charge count for shields
  maxDuration: number;
  unit?: 's' | 'm';
}

export interface RunSummary {
  score: number;
  altitude: number;
  donuts: number;
  stomps: number;
  maxCombo: number;
  zoneName: string;
  fullMoonReached: boolean;
  causeOfFall: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  altitude: number;
  donuts: number;
  stomps: number;
  combo: number;
  comboTimerRatio: number; // 0..1
  zoneName: string;
  zoneId: AltitudeZoneId;
  fullMoonReached: boolean;
  flamethrowerActive: boolean;
  enemyShields: number;
  hasFallShield: boolean;
  totalShields: number;
  hasHorns: boolean;
  shieldVisualActive: boolean;
  autoShieldUnlocked: boolean;
  autoShieldCooldown: number; // 0 when ready, else seconds left out of 15
  activePowerUps: ActivePowerUpStatus[];
  bannerText: string | null;
  runSummary: RunSummary | null;
}

export type LeaderboardTimeframe = 'daily' | 'monthly' | 'all_time';

export interface DonutChampion {
  entryId: string;
  name: string;
  donuts: number;
  score: number;
  isPlayer: boolean;
  createdAt: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  altitude: number;
  donuts: number;
  stomps: number;
  zoneName: string;
  isPlayer: boolean;
  createdAt: number;
}

export interface RivalMarker {
  name: string;
  altitude: number;
  score: number;
  passed: boolean;
}

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  levelTempo: number; // 0.72..1.0 (default 0.84)
  mysticalEchoEnabled: boolean;
  screenShakeEnabled: boolean;
}

export interface PlayStats {
  totalPlays: number;
  modernPlays: number;
  classicPlays: number;
  lastPlayedAt: number | null;
}

export interface FeedbackEntry {
  id: string;
  name: string;
  message: string;
  createdAt: number;
  bestScoreSnapshot: number;
}
