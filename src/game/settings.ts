import { FeedbackEntry, GameSettings, PlayStats, SlidesDeckMeta } from './types';
import { sanitizeCallsign } from './leaderboard';

const SETTINGS_KEY = 'lambo_moon_jump_settings_v1';
const PLAY_STATS_KEY = 'lambo_moon_jump_play_stats_v1';
const FEEDBACK_KEY = 'lambo_moon_jump_feedback_v1';
const SLIDES_META_KEY = 'lambo_moon_jump_slides_meta_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.75,
  sfxVolume: 0.85,
  levelTempo: 0.84,
  mysticalEchoEnabled: true,
  screenShakeEnabled: true,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? clamp(parsed.musicVolume, 0, 1)
          : DEFAULT_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? clamp(parsed.sfxVolume, 0, 1)
          : DEFAULT_SETTINGS.sfxVolume,
      levelTempo:
        typeof parsed.levelTempo === 'number'
          ? clamp(parsed.levelTempo, 0.72, 1.0)
          : DEFAULT_SETTINGS.levelTempo,
      mysticalEchoEnabled:
        typeof parsed.mysticalEchoEnabled === 'boolean'
          ? parsed.mysticalEchoEnabled
          : DEFAULT_SETTINGS.mysticalEchoEnabled,
      screenShakeEnabled:
        typeof parsed.screenShakeEnabled === 'boolean'
          ? parsed.screenShakeEnabled
          : DEFAULT_SETTINGS.screenShakeEnabled,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadPlayStats(): PlayStats {
  try {
    const raw = window.localStorage.getItem(PLAY_STATS_KEY);
    if (!raw) {
      return { totalPlays: 0, modernPlays: 0, classicPlays: 0, lastPlayedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<PlayStats>;
    const modernPlays = typeof parsed.modernPlays === 'number' ? Math.max(0, parsed.modernPlays) : 0;
    const classicPlays =
      typeof parsed.classicPlays === 'number' ? Math.max(0, parsed.classicPlays) : 0;
    const totalPlays =
      typeof parsed.totalPlays === 'number'
        ? Math.max(modernPlays + classicPlays, parsed.totalPlays)
        : modernPlays + classicPlays;
    return {
      totalPlays,
      modernPlays,
      classicPlays,
      lastPlayedAt: typeof parsed.lastPlayedAt === 'number' ? parsed.lastPlayedAt : null,
    };
  } catch {
    return { totalPlays: 0, modernPlays: 0, classicPlays: 0, lastPlayedAt: null };
  }
}

export function recordPlay(mode: 'modern' | 'classic'): PlayStats {
  const current = loadPlayStats();
  const next: PlayStats = {
    totalPlays: current.totalPlays + 1,
    modernPlays: current.modernPlays + (mode === 'modern' ? 1 : 0),
    classicPlays: current.classicPlays + (mode === 'classic' ? 1 : 0),
    lastPlayedAt: Date.now(),
  };
  try {
    window.localStorage.setItem(PLAY_STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function loadFeedback(): FeedbackEntry[] {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as FeedbackEntry[]).slice(0, 60);
  } catch {
    return [];
  }
}

export function addFeedbackEntry(params: {
  name: string;
  message: string;
  bestScoreSnapshot: number;
}): { entries: FeedbackEntry[]; created: FeedbackEntry } {
  const cleanMsg = params.message.trim().slice(0, 300);
  const cleanName = params.name.trim() ? sanitizeCallsign(params.name) : 'ANON';
  const created: FeedbackEntry = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    message: cleanMsg,
    createdAt: Date.now(),
    bestScoreSnapshot: Math.max(0, Math.round(params.bestScoreSnapshot)),
  };
  const current = loadFeedback();
  const entries = [created, ...current].slice(0, 60);
  try {
    window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(entries));
  } catch {
    // Ignore
  }
  return { entries, created };
}

export function deleteFeedbackEntry(id: string): FeedbackEntry[] {
  const next = loadFeedback().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function loadSlidesDeckMeta(): SlidesDeckMeta | null {
  try {
    const raw = window.localStorage.getItem(SLIDES_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SlidesDeckMeta>;
    if (!parsed.presentationId || !parsed.url) return null;
    return {
      presentationId: parsed.presentationId,
      title: parsed.title || 'Lambo Moon Jump Tracker',
      url: parsed.url,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveSlidesDeckMeta(meta: SlidesDeckMeta | null): void {
  try {
    if (!meta) {
      window.localStorage.removeItem(SLIDES_META_KEY);
    } else {
      window.localStorage.setItem(SLIDES_META_KEY, JSON.stringify(meta));
    }
  } catch {
    // Ignore
  }
}
