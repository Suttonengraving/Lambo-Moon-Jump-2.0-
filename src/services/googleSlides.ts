import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { filterByTimeframe, getDonutChampion } from '../game/leaderboard';
import {
  FeedbackEntry,
  LeaderboardEntry,
  PlayStats,
  SlidesDeckMeta,
} from '../game/types';

// Least-privilege scope strictly for Google Slides presentation creation & updates
export const SCOPES = ['https://www.googleapis.com/auth/presentations'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// Access token kept strictly in memory (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleSlidesAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthSignedOut?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthSignedOut?.();
    }
  });
}

export async function signInForGoogleSlides(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Slides access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleSlides(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getCachedSlidesToken(): string | null {
  return cachedAccessToken;
}

export interface TrackerSyncPayload {
  entries: LeaderboardEntry[];
  feedback: FeedbackEntry[];
  playStats: PlayStats;
  callsign: string;
}

interface SlidesBatchRequest {
  [key: string]: unknown;
}

function buildTextBoxRequests(params: {
  pageId: string;
  boxId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fontSize: number;
  bold?: boolean;
  color: { red: number; green: number; blue: number };
  fontFamily?: string;
}): SlidesBatchRequest[] {
  const { pageId, boxId, x, y, w, h, text, fontSize, bold = false, color, fontFamily = 'Roboto Mono' } = params;
  return [
    {
      createShape: {
        objectId: boxId,
        shapeType: 'TEXT_BOX',
        elementProperties: {
          pageObjectId: pageId,
          size: {
            width: { magnitude: w, unit: 'PT' },
            height: { magnitude: h, unit: 'PT' },
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: x,
            translateY: y,
            unit: 'PT',
          },
        },
      },
    },
    {
      insertText: {
        objectId: boxId,
        insertionIndex: 0,
        text,
      },
    },
    {
      updateTextStyle: {
        objectId: boxId,
        textRange: { type: 'ALL' },
        style: {
          bold,
          fontFamily,
          fontSize: { magnitude: fontSize, unit: 'PT' },
          foregroundColor: { opaqueColor: { rgbColor: color } },
        },
        fields: 'bold,fontFamily,fontSize,foregroundColor',
      },
    },
  ];
}

function buildDeckUpdateRequests(
  payload: TrackerSyncPayload,
  existingSlideIds: string[]
): SlidesBatchRequest[] {
  const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const slide1Id = `lambo_s1_${tag}`;
  const slide2Id = `lambo_s2_${tag}`;
  const slide3Id = `lambo_s3_${tag}`;

  const white = { red: 1, green: 1, blue: 1 };
  const gold = { red: 0.96, green: 0.82, blue: 0.38 };
  const cyan = { red: 0.55, green: 0.91, blue: 1 };
  const muted = { red: 0.72, green: 0.75, blue: 0.82 };
  const spaceBg = { red: 0.03, green: 0.04, blue: 0.06 };

  const sortedAll = [...payload.entries].sort((a, b) => b.score - a.score);
  const topScore = sortedAll[0]?.score ?? 0;
  const highestAlt = sortedAll.reduce((max, e) => Math.max(max, e.altitude), 0);
  const totalDonutsRecorded = sortedAll.reduce((sum, e) => sum + e.donuts, 0);

  const dailyChamp = getDonutChampion(filterByTimeframe(payload.entries, 'daily'));
  const monthlyChamp = getDonutChampion(filterByTimeframe(payload.entries, 'monthly'));
  const allTimeChamp = getDonutChampion(payload.entries);

  const syncedDate = new Date().toLocaleString();

  // Slide 1 Body: Overview & Play Counts
  const overviewLines = [
    `TOTAL PLAYS:     ${payload.playStats.totalPlays}`,
    `MODERN PLAYS:    ${payload.playStats.modernPlays}`,
    `CLASSIC v1.0:    ${payload.playStats.classicPlays}`,
    ``,
    `TOP SCORE:       ${topScore.toLocaleString()} pts`,
    `PEAK ALTITUDE:   ${highestAlt.toLocaleString()} m`,
    `DONUTS LOGGED:   ${totalDonutsRecorded.toLocaleString()}`,
    `FEEDBACK NOTES:  ${payload.feedback.length}`,
    `ACTIVE CALLSIGN: ${payload.callsign}`,
  ].join('\n');

  // Slide 2 Body: Donut Champions & Top 10 High Scores
  const champSummary = [
    `DAILY DONUT CHAMP:    ${dailyChamp ? `${dailyChamp.name} (${dailyChamp.donuts})` : 'None yet'}`,
    `MONTHLY DONUT CHAMP:  ${monthlyChamp ? `${monthlyChamp.name} (${monthlyChamp.donuts})` : 'None yet'}`,
    `ALL-TIME DONUT CHAMP: ${allTimeChamp ? `${allTimeChamp.name} (${allTimeChamp.donuts})` : 'None yet'}`,
  ].join('\n');

  const top10Lines =
    sortedAll.length === 0
      ? 'No high scores recorded yet.'
      : sortedAll
          .slice(0, 10)
          .map((e, idx) => {
            const rank = String(idx + 1).padStart(2, '0');
            const name = e.name.padEnd(10, ' ');
            const score = String(e.score).padStart(6, ' ');
            const alt = `${e.altitude}m`.padStart(6, ' ');
            const donuts = `${e.donuts}d`.padStart(4, ' ');
            return `#${rank}  ${name}  ${score} pts  ${alt}  ${donuts}  (${e.zoneName})`;
          })
          .join('\n');

  // Slide 3 Body: Player Feedback
  const feedbackLines =
    payload.feedback.length === 0
      ? 'No player feedback notes submitted yet.\nOpen High Scores -> Feedback in Lambo Moon Jump to add notes.'
      : payload.feedback
          .slice(0, 8)
          .map((f, idx) => {
            const dateStr = new Date(f.createdAt).toLocaleDateString();
            const safeMsg = f.message.replace(/\s+/g, ' ').slice(0, 110);
            return `${idx + 1}. [${dateStr}] ${f.name}: "${safeMsg}"`;
          })
          .join('\n\n');

  const requests: SlidesBatchRequest[] = [
    // Create the 3 fresh slides first so deck is never empty
    {
      createSlide: {
        objectId: slide1Id,
        insertionIndex: 0,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    },
    {
      createSlide: {
        objectId: slide2Id,
        insertionIndex: 1,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    },
    {
      createSlide: {
        objectId: slide3Id,
        insertionIndex: 2,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    },
    // Apply cosmic dark background to all 3 slides
    ...[slide1Id, slide2Id, slide3Id].map((pageObjectId) => ({
      updatePageProperties: {
        objectId: pageObjectId,
        pageProperties: {
          pageBackgroundFill: {
            solidFill: { color: { rgbColor: spaceBg } },
          },
        },
        fields: 'pageBackgroundFill.solidFill.color',
      },
    })),

    // SLIDE 1: Overview & Play Counts
    ...buildTextBoxRequests({
      pageId: slide1Id,
      boxId: `s1_title_${tag}`,
      x: 42,
      y: 34,
      w: 636,
      h: 48,
      text: 'LAMBO MOON JUMP — ARCADE TRACKER',
      fontSize: 22,
      bold: true,
      color: gold,
    }),
    ...buildTextBoxRequests({
      pageId: slide1Id,
      boxId: `s1_sub_${tag}`,
      x: 42,
      y: 82,
      w: 636,
      h: 26,
      text: `Overview & Play Counts  ·  Synced ${syncedDate}`,
      fontSize: 11,
      color: muted,
    }),
    ...buildTextBoxRequests({
      pageId: slide1Id,
      boxId: `s1_body_${tag}`,
      x: 42,
      y: 126,
      w: 636,
      h: 240,
      text: overviewLines,
      fontSize: 15,
      color: white,
    }),

    // SLIDE 2: High Scores & Donut Champions
    ...buildTextBoxRequests({
      pageId: slide2Id,
      boxId: `s2_title_${tag}`,
      x: 42,
      y: 26,
      w: 636,
      h: 40,
      text: 'HIGH SCORES & DONUT CHAMPIONS',
      fontSize: 20,
      bold: true,
      color: gold,
    }),
    ...buildTextBoxRequests({
      pageId: slide2Id,
      boxId: `s2_champs_${tag}`,
      x: 42,
      y: 70,
      w: 636,
      h: 66,
      text: champSummary,
      fontSize: 11,
      bold: true,
      color: cyan,
    }),
    ...buildTextBoxRequests({
      pageId: slide2Id,
      boxId: `s2_board_${tag}`,
      x: 42,
      y: 146,
      w: 636,
      h: 235,
      text: top10Lines,
      fontSize: 11,
      color: white,
    }),

    // SLIDE 3: Player Feedback Log
    ...buildTextBoxRequests({
      pageId: slide3Id,
      boxId: `s3_title_${tag}`,
      x: 42,
      y: 26,
      w: 636,
      h: 40,
      text: 'PLAYER FEEDBACK LOG',
      fontSize: 20,
      bold: true,
      color: gold,
    }),
    ...buildTextBoxRequests({
      pageId: slide3Id,
      boxId: `s3_sub_${tag}`,
      x: 42,
      y: 68,
      w: 636,
      h: 24,
      text: `${payload.feedback.length} total feedback ${payload.feedback.length === 1 ? 'note' : 'notes'} recorded`,
      fontSize: 11,
      color: muted,
    }),
    ...buildTextBoxRequests({
      pageId: slide3Id,
      boxId: `s3_body_${tag}`,
      x: 42,
      y: 104,
      w: 636,
      h: 275,
      text: feedbackLines,
      fontSize: 11,
      color: white,
    }),

    // Remove previous slides now that the 3 new slides are safely in place
    ...existingSlideIds.map((oldId) => ({
      deleteObject: { objectId: oldId },
    })),
  ];

  return requests;
}

export async function createTrackerPresentation(
  accessToken: string,
  payload: TrackerSyncPayload
): Promise<SlidesDeckMeta> {
  const title = 'Lambo Moon Jump — Arcade Tracker';
  const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (createRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Could not create Google Slides deck (${createRes.status}): ${errText.slice(0, 120)}`);
  }

  const created = (await createRes.json()) as {
    presentationId: string;
    title?: string;
    slides?: Array<{ objectId: string }>;
  };

  const existingSlideIds = (created.slides ?? []).map((s) => s.objectId);
  const requests = buildDeckUpdateRequests(payload, existingSlideIds);

  const batchRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(created.presentationId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (batchRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!batchRes.ok) {
    const errText = await batchRes.text().catch(() => '');
    throw new Error(`Created deck, but slide population failed (${batchRes.status}): ${errText.slice(0, 120)}`);
  }

  return {
    presentationId: created.presentationId,
    title: created.title || title,
    url: `https://docs.google.com/presentation/d/${created.presentationId}/edit`,
    lastSyncedAt: Date.now(),
  };
}

export async function updateTrackerPresentation(
  accessToken: string,
  presentationId: string,
  payload: TrackerSyncPayload
): Promise<SlidesDeckMeta> {
  const getRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}?fields=presentationId,title,slides.objectId`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (getRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (getRes.status === 404) {
    throw new Error('DECK_NOT_FOUND');
  }
  if (!getRes.ok) {
    throw new Error(`Could not read existing presentation (${getRes.status}).`);
  }

  const existing = (await getRes.json()) as {
    presentationId: string;
    title?: string;
    slides?: Array<{ objectId: string }>;
  };
  const existingSlideIds = (existing.slides ?? []).map((s) => s.objectId);
  const requests = buildDeckUpdateRequests(payload, existingSlideIds);

  const batchRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (batchRes.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!batchRes.ok) {
    const errText = await batchRes.text().catch(() => '');
    throw new Error(`Failed to update presentation (${batchRes.status}): ${errText.slice(0, 120)}`);
  }

  return {
    presentationId,
    title: existing.title || 'Lambo Moon Jump — Arcade Tracker',
    url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    lastSyncedAt: Date.now(),
  };
}
