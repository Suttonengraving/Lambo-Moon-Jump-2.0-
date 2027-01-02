import { DonutChampion, LeaderboardEntry, LeaderboardTimeframe, RivalMarker } from './types';

const STORAGE_KEY = 'lambo_moon_jump_leaderboard_v2';
const LEGACY_STORAGE_KEY = 'lambo_moon_jump_leaderboard_v1';
const CALLSIGN_KEY = 'lambo_moon_jump_callsign_v1';
const MAX_STORED_ENTRIES = 80;

function createSeededRivals(): LeaderboardEntry[] {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  // Ensure seeded rivals span Today (Daily), This Month (Monthly), and older (All Time)
  const todayStart = new Date();
  todayStart.setHours(0, 15, 0, 0);
  const todayBase = Math.min(now - 5 * 60 * 1000, todayStart.getTime() + 2 * hour);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(10, 0, 0, 0);
  // Pick a timestamp earlier in the current month (or a few hours ago if it's the 1st)
  const earlierThisMonth =
    now - monthStart.getTime() > 3 * day ? now - 3 * day : Math.max(monthStart.getTime(), now - 6 * hour);
  const midThisMonth =
    now - monthStart.getTime() > 7 * day ? now - 7 * day : Math.max(monthStart.getTime(), now - 4 * hour);

  const olderAllTime1 = now - 48 * day;
  const olderAllTime2 = now - 65 * day;

  return [
    // All-Time legends (earlier than this month)
    {
      id: 'rival-astro',
      name: 'ASTRO',
      score: 5420,
      altitude: 2480,
      donuts: 32,
      stomps: 9,
      zoneName: 'Deep Cosmos',
      isPlayer: false,
      createdAt: olderAllTime1,
    },
    {
      id: 'rival-glaze',
      name: 'GLAZE',
      score: 4180,
      altitude: 1790,
      donuts: 41,
      stomps: 5,
      zoneName: 'Full Moon',
      isPlayer: false,
      createdAt: olderAllTime2,
    },
    // Monthly contenders (this month)
    {
      id: 'rival-luna',
      name: 'LUNA-9',
      score: 3640,
      altitude: 1680,
      donuts: 22,
      stomps: 6,
      zoneName: 'Full Moon',
      isPlayer: false,
      createdAt: earlierThisMonth,
    },
    {
      id: 'rival-woolz',
      name: 'WOOLZ',
      score: 2740,
      altitude: 1320,
      donuts: 27,
      stomps: 4,
      zoneName: 'Full Moon',
      isPlayer: false,
      createdAt: midThisMonth,
    },
    // Daily climbers (today)
    {
      id: 'rival-comet',
      name: 'COMET',
      score: 1820,
      altitude: 940,
      donuts: 12,
      stomps: 3,
      zoneName: 'Stratosphere',
      isPlayer: false,
      createdAt: Math.max(todayStart.getTime(), todayBase - 15 * 60 * 1000),
    },
    {
      id: 'rival-crater',
      name: 'CRATR',
      score: 1340,
      altitude: 680,
      donuts: 16,
      stomps: 2,
      zoneName: 'Stratosphere',
      isPlayer: false,
      createdAt: Math.max(todayStart.getTime(), todayBase - 30 * 60 * 1000),
    },
    {
      id: 'rival-orbit',
      name: 'ORBIT',
      score: 760,
      altitude: 420,
      donuts: 7,
      stomps: 1,
      zoneName: 'Starry Night',
      isPlayer: false,
      createdAt: Math.max(todayStart.getTime(), todayBase - 45 * 60 * 1000),
    },
    {
      id: 'rival-fluff',
      name: 'FLUFF',
      score: 410,
      altitude: 230,
      donuts: 4,
      stomps: 0,
      zoneName: 'Starry Night',
      isPlayer: false,
      createdAt: Math.max(todayStart.getTime(), todayBase - 60 * 60 * 1000),
    },
  ];
}

function sortByScoreDesc(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.altitude - a.altitude;
  });
}

export function isEntryInTimeframe(entry: LeaderboardEntry, timeframe: LeaderboardTimeframe): boolean {
  if (timeframe === 'all_time') return true;
  const now = new Date();
  const d = new Date(entry.createdAt);
  if (timeframe === 'daily') {
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }
  // monthly
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export function filterByTimeframe(
  entries: LeaderboardEntry[],
  timeframe: LeaderboardTimeframe
): LeaderboardEntry[] {
  return entries.filter((entry) => isEntryInTimeframe(entry, timeframe));
}

/**
 * Computes the Most Donuts Champion parameter for a given list of entries
 * (e.g. Daily, Monthly, or All Time). Ties break by highest score, then newest run.
 */
export function getDonutChampion(entries: LeaderboardEntry[]): DonutChampion | null {
  let champ: LeaderboardEntry | null = null;
  for (const entry of entries) {
    if (entry.donuts <= 0) continue;
    if (
      !champ ||
      entry.donuts > champ.donuts ||
      (entry.donuts === champ.donuts && entry.score > champ.score) ||
      (entry.donuts === champ.donuts &&
        entry.score === champ.score &&
        entry.createdAt > champ.createdAt)
    ) {
      champ = entry;
    }
  }
  if (!champ) return null;
  return {
    entryId: champ.id,
    name: champ.name,
    donuts: champ.donuts,
    score: champ.score,
    isPlayer: champ.isPlayer,
    createdAt: champ.createdAt,
  };
}

/**
 * Returns entries ranked by total donuts earned (descending), breaking ties by score then newest run.
 */
export function getAllTimeDonutLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .filter((entry) => entry.donuts > 0)
    .sort((a, b) => {
      if (b.donuts !== a.donuts) return b.donuts - a.donuts;
      if (b.score !== a.score) return b.score - a.score;
      return b.createdAt - a.createdAt;
    });
}

export function formatLeaderboardDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Preserve any existing player runs from v1 while refreshing relative-date rivals
      const seeded = createSeededRivals();
      let migratedPlayerRuns: LeaderboardEntry[] = [];
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          migratedPlayerRuns = (legacyParsed as LeaderboardEntry[]).filter((e) => e.isPlayer);
        }
      }
      const combined = sortByScoreDesc([...seeded, ...migratedPlayerRuns]);
      saveLeaderboard(combined);
      return combined;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = sortByScoreDesc(createSeededRivals());
      saveLeaderboard(seeded);
      return seeded;
    }
    return sortByScoreDesc(parsed as LeaderboardEntry[]);
  } catch {
    return sortByScoreDesc(createSeededRivals());
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    const sorted = sortByScoreDesc(entries).slice(0, MAX_STORED_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedCallsign(): string {
  try {
    const saved = window.localStorage.getItem(CALLSIGN_KEY);
    if (saved && saved.trim().length > 0) {
      return sanitizeCallsign(saved);
    }
  } catch {
    // Ignore
  }
  return 'LAMBO';
}

export function saveCallsign(name: string): string {
  const clean = sanitizeCallsign(name);
  try {
    window.localStorage.setItem(CALLSIGN_KEY, clean);
  } catch {
    // Ignore
  }
  return clean;
}

export function sanitizeCallsign(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^A-Z0-9\-_ ]/g, '')
    .trim()
    .slice(0, 10);
  return cleaned.length > 0 ? cleaned : 'LAMBO';
}

export function getBestPlayerScore(entries: LeaderboardEntry[]): number {
  let best = 0;
  for (const e of entries) {
    if (e.isPlayer && e.score > best) best = e.score;
  }
  return best;
}

export function submitLeaderboardScore(params: {
  name: string;
  score: number;
  altitude: number;
  donuts: number;
  stomps: number;
  zoneName: string;
}): {
  entries: LeaderboardEntry[];
  entry: LeaderboardEntry;
  rank: number;
  dailyRank: number;
  isDailyDonutChamp: boolean;
} {
  const cleanName = saveCallsign(params.name);
  const current = loadLeaderboard();

  const newEntry: LeaderboardEntry = {
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    score: Math.max(0, Math.round(params.score)),
    altitude: Math.max(0, Math.round(params.altitude)),
    donuts: Math.max(0, Math.round(params.donuts)),
    stomps: Math.max(0, Math.round(params.stomps)),
    zoneName: params.zoneName,
    isPlayer: true,
    createdAt: Date.now(),
  };

  const next = sortByScoreDesc([...current, newEntry]).slice(0, MAX_STORED_ENTRIES);
  saveLeaderboard(next);
  const rank = next.findIndex((item) => item.id === newEntry.id) + 1;
  const dailyList = sortByScoreDesc(filterByTimeframe(next, 'daily'));
  const dailyRank = dailyList.findIndex((item) => item.id === newEntry.id) + 1;
  const dailyChamp = getDonutChampion(dailyList);
  const isDailyDonutChamp = dailyChamp?.entryId === newEntry.id;

  return { entries: next, entry: newEntry, rank, dailyRank, isDailyDonutChamp };
}

export function clearPlayerScores(): LeaderboardEntry[] {
  const next = sortByScoreDesc(createSeededRivals());
  saveLeaderboard(next);
  return next;
}

export function getRivalAltitudeMarkers(entries: LeaderboardEntry[]): RivalMarker[] {
  const sorted = [...entries].sort((a, b) => a.altitude - b.altitude);
  const picked: RivalMarker[] = [];
  let lastAlt = 0;
  for (const item of sorted) {
    if (item.altitude < 180) continue;
    if (item.altitude - lastAlt >= 160) {
      picked.push({
        name: item.name,
        altitude: item.altitude,
        score: item.score,
        passed: false,
      });
      lastAlt = item.altitude;
    }
  }
  return picked;
}
