import React, { useMemo, useState } from 'react';
import {
  X,
  Trophy,
  RotateCcw,
  MessageSquare,
  Presentation,
  Send,
  Trash2,
  ExternalLink,
  RefreshCw,
  LogOut,
  Check,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { filterByTimeframe, getDonutChampion, sanitizeCallsign } from '../game/leaderboard';
import { SPRITE_GOLD_DONUT } from '../game/sprites';
import {
  FeedbackEntry,
  LeaderboardEntry,
  LeaderboardTimeframe,
  PlayStats,
  SlidesDeckMeta,
} from '../game/types';
import { PixelSpriteIcon } from './PixelSpriteIcon';

type ModalTab = 'scores' | 'feedback' | 'slides';
type ScopeFilter = 'all' | 'player';
type SortMetric = 'score' | 'altitude' | 'donuts';

const TIMEFRAME_LABELS: Array<{ id: LeaderboardTimeframe; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'all_time', label: 'All Time' },
];

const GoogleGIcon: React.FC = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  playStats: PlayStats;
  feedback: FeedbackEntry[];
  defaultCallsign: string;
  highlightId?: string | null;
  slidesUser: { email: string | null; displayName: string | null } | null;
  slidesConnected: boolean;
  slidesBusy: boolean;
  slidesStatus: { kind: 'success' | 'error'; message: string } | null;
  slidesDeckMeta: SlidesDeckMeta | null;
  onClose: () => void;
  onClearPlayerScores: () => void;
  onSubmitFeedback: (name: string, message: string) => void;
  onDeleteFeedback: (id: string) => void;
  onSignInSlides: () => void;
  onSignOutSlides: () => void;
  onCreateSlidesDeck: () => void;
  onUpdateSlidesDeck: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  playStats,
  feedback,
  defaultCallsign,
  highlightId,
  slidesUser,
  slidesConnected,
  slidesBusy,
  slidesStatus,
  slidesDeckMeta,
  onClose,
  onClearPlayerScores,
  onSubmitFeedback,
  onDeleteFeedback,
  onSignInSlides,
  onSignOutSlides,
  onCreateSlidesDeck,
  onUpdateSlidesDeck,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('scores');
  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>('daily');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [sortBy, setSortBy] = useState<SortMetric>('score');
  const [confirmReset, setConfirmReset] = useState(false);

  // Feedback form state
  const [fbName, setFbName] = useState<string>(defaultCallsign);
  const [fbMessage, setFbMessage] = useState<string>('');
  const [fbSavedFlash, setFbSavedFlash] = useState(false);

  // Explicit confirmation before modifying an existing Google Slides deck
  const [confirmDeckUpdate, setConfirmDeckUpdate] = useState(false);

  const timeframeEntries = useMemo(
    () => filterByTimeframe(entries, timeframe),
    [entries, timeframe]
  );

  const donutChampion = useMemo(
    () => getDonutChampion(timeframeEntries),
    [timeframeEntries]
  );

  const totalPlayerCount = useMemo(
    () => entries.filter((item) => item.isPlayer).length,
    [entries]
  );

  const timeframePlayerCount = useMemo(
    () => timeframeEntries.filter((item) => item.isPlayer).length,
    [timeframeEntries]
  );

  const displayed = useMemo(() => {
    const filtered =
      scope === 'player'
        ? timeframeEntries.filter((e) => e.isPlayer)
        : timeframeEntries;
    return [...filtered].sort((a, b) => {
      if (b[sortBy] !== a[sortBy]) return b[sortBy] - a[sortBy];
      return b.score - a.score;
    });
  }, [timeframeEntries, scope, sortBy]);

  const activeTimeframeLabel =
    TIMEFRAME_LABELS.find((t) => t.id === timeframe)?.label ?? 'All Time';

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fbMessage.trim();
    if (!trimmed) return;
    onSubmitFeedback(fbName.trim() ? sanitizeCallsign(fbName) : 'ANON', trimmed);
    setFbMessage('');
    setFbSavedFlash(true);
    window.setTimeout(() => setFbSavedFlash(false), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050608]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="High Scores, Feedback, and Google Slides Tracker"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col border-2 border-white bg-[#080A0F] text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/20 px-5 py-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-[#F5D061]" aria-hidden="true" />
            <h2 className="font-display text-lg tracking-wide text-white">
              Moon Leaderboard
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-white/30 text-white/80 transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label="Close leaderboard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Top-Level Section Tabs: Scores | Feedback | Google Slides */}
        <div className="grid grid-cols-3 border-b border-white/20 font-mono text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('scores')}
            className={`flex items-center justify-center gap-1.5 py-2.5 font-bold transition-colors ${
              activeTab === 'scores'
                ? 'bg-white text-black'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            Scores
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center justify-center gap-1.5 border-x border-white/20 py-2.5 font-bold transition-colors ${
              activeTab === 'feedback'
                ? 'bg-white text-black'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Feedback</span>
            {feedback.length > 0 && (
              <span className="tabular-nums opacity-70">({feedback.length})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('slides')}
            className={`flex items-center justify-center gap-1.5 py-2.5 font-bold transition-colors ${
              activeTab === 'slides'
                ? 'bg-white text-black'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Slides</span>
          </button>
        </div>

        {/* Play Count Telemetry Strip (clean unboxed metadata) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-white/[0.03] px-5 py-2 font-mono text-[11px] text-white/70 tabular-nums">
          <span>
            Total Plays:{' '}
            <strong className="text-white">{playStats.totalPlays.toLocaleString()}</strong>
          </span>
          <div className="flex items-center gap-2 text-white/55">
            <span>Modern {playStats.modernPlays.toLocaleString()}</span>
            <span aria-hidden="true" className="text-white/30">
              ·
            </span>
            <span>Classic v1.0 {playStats.classicPlays.toLocaleString()}</span>
          </div>
        </div>

        {/* TAB 1: SCORES */}
        {activeTab === 'scores' && (
          <>
            {/* Timeframe Tabs: Daily / Monthly / All Time */}
            <div className="flex items-center gap-1 border-b border-white/15 px-5 py-3">
              {TIMEFRAME_LABELS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimeframe(tab.id)}
                  className={`flex-1 px-3 py-2 font-mono text-xs font-bold whitespace-nowrap transition-colors ${
                    timeframe === tab.id
                      ? 'bg-white text-black'
                      : 'border border-white/20 text-white/70 hover:border-white/60 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Dedicated Most Donuts Champion Callout Strip */}
            <div className="flex items-center justify-between gap-3 border-b border-white/15 bg-[#F5D061]/[0.07] px-5 py-2.5 font-mono text-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <PixelSpriteIcon matrix={SPRITE_GOLD_DONUT} size={18} label="Golden Donut" />
                <span className="whitespace-nowrap text-white/65">
                  {activeTimeframeLabel} Donut Champ
                </span>
              </div>
              {donutChampion ? (
                <div className="flex items-center gap-2 truncate text-[#F5D061]">
                  <span className="font-bold text-white">{donutChampion.name}</span>
                  {donutChampion.isPlayer && (
                    <span className="text-[10px] font-normal text-[#8CE8FF]">You</span>
                  )}
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span className="font-bold tabular-nums">
                    {donutChampion.donuts} {donutChampion.donuts === 1 ? 'donut' : 'donuts'}
                  </span>
                </div>
              ) : (
                <span className="text-white/45">No donuts collected yet</span>
              )}
            </div>

            {/* Scope & Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-5 py-2.5">
              <div className="flex items-center gap-1 border border-white/25 p-0.5">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-3 py-1 font-mono text-xs font-semibold whitespace-nowrap transition-colors ${
                    scope === 'all'
                      ? 'bg-white text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  All Climbers ({timeframeEntries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('player')}
                  className={`px-3 py-1 font-mono text-xs font-semibold whitespace-nowrap transition-colors ${
                    scope === 'player'
                      ? 'bg-white text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  My Runs ({timeframePlayerCount})
                </button>
              </div>

              <div className="flex items-center gap-1 font-mono text-xs">
                <span className="mr-1 text-white/50">Sort:</span>
                {(['score', 'altitude', 'donuts'] as SortMetric[]).map((metric) => (
                  <button
                    key={metric}
                    type="button"
                    onClick={() => setSortBy(metric)}
                    className={`px-2.5 py-1 capitalize whitespace-nowrap transition-colors ${
                      sortBy === metric
                        ? 'bg-white/15 text-white underline underline-offset-4'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {metric}
                  </button>
                ))}
              </div>
            </div>

            {/* Score Table */}
            <div className="arcade-scroll flex-1 overflow-y-auto px-5 py-2">
              {displayed.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="font-mono text-sm text-white/75">
                    No {scope === 'player' ? 'personal ' : ''}runs recorded for{' '}
                    {activeTimeframeLabel.toLowerCase()} yet.
                  </p>
                  <p className="mt-1 font-sans text-xs text-white/50">
                    Complete a jump run and save your callsign to claim the top spot.
                  </p>
                </div>
              ) : (
                <table className="w-full border-collapse text-left font-mono text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/20 text-[11px] text-white/55">
                      <th className="py-2.5 pr-2 font-medium">#</th>
                      <th className="py-2.5 pr-3 font-medium">Climber</th>
                      <th className="py-2.5 px-2 text-right font-medium">Score</th>
                      <th className="py-2.5 px-2 text-right font-medium">Altitude</th>
                      <th className="py-2.5 px-2 text-right font-medium">Donuts</th>
                      <th className="hidden py-2.5 pl-3 text-right font-medium md:table-cell">
                        Zone
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayed.map((entry, idx) => {
                      const isHighlighted = highlightId === entry.id;
                      const isDonutChampRow = donutChampion?.entryId === entry.id;
                      const rank = idx + 1;
                      return (
                        <tr
                          key={entry.id}
                          className={`border-b border-white/10 transition-colors ${
                            isHighlighted
                              ? 'bg-[#8CE8FF]/15 text-[#8CE8FF]'
                              : isDonutChampRow
                              ? 'bg-[#F5D061]/[0.11] text-[#F5D061]'
                              : entry.isPlayer
                              ? 'bg-white/[0.06] text-white'
                              : 'text-white/80'
                          }`}
                        >
                          <td className="py-2.5 pr-2 tabular-nums text-white/55">
                            {String(rank).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold">
                            <div className="flex items-center gap-1.5">
                              <span className={isDonutChampRow ? 'text-[#F5D061]' : undefined}>
                                {entry.name}
                              </span>
                              {entry.isPlayer && (
                                <span className="text-[10px] font-normal text-[#8CE8FF]">
                                  You
                                </span>
                              )}
                              {isDonutChampRow && (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-normal text-[#F5D061]"
                                  title={`${activeTimeframeLabel} Most Donuts`}
                                >
                                  <PixelSpriteIcon matrix={SPRITE_GOLD_DONUT} size={12} />
                                  <span className="hidden sm:inline">Donut Champ</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                            {entry.score.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-white/80">
                            {entry.altitude.toLocaleString()}m
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right tabular-nums ${
                              isDonutChampRow ? 'font-bold text-[#F5D061]' : 'text-white/75'
                            }`}
                          >
                            {entry.donuts}
                          </td>
                          <td className="hidden py-2.5 pl-3 text-right text-xs text-white/60 md:table-cell">
                            {entry.zoneName}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {/* TAB 2: FEEDBACK */}
        {activeTab === 'feedback' && (
          <div className="arcade-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            <form onSubmit={handleFeedbackSubmit} className="space-y-3 border-b border-white/15 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="feedback-message"
                  className="font-mono text-xs font-bold text-white"
                >
                  Leave Feedback or Ideas
                </label>
                <span className="font-mono text-[11px] text-white/50 tabular-nums">
                  {fbMessage.length}/300
                </span>
              </div>

              <div className="flex gap-2">
                <label htmlFor="feedback-name" className="sr-only">
                  Callsign
                </label>
                <input
                  id="feedback-name"
                  type="text"
                  maxLength={10}
                  value={fbName}
                  onChange={(e) => setFbName(e.target.value.toUpperCase())}
                  placeholder="CALLSIGN"
                  className="w-32 border border-white/35 bg-black px-2.5 py-2 font-mono text-xs font-bold tracking-wider text-white uppercase placeholder:text-white/35 focus:border-white focus:outline-none"
                />
                <span className="flex items-center font-sans text-xs text-white/50">
                  Notes sync to your Google Slides tracker too.
                </span>
              </div>

              <textarea
                id="feedback-message"
                rows={3}
                maxLength={300}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder="Share bug notes, power-up ideas, or balance suggestions..."
                className="w-full resize-none border border-white/35 bg-black px-3 py-2 font-sans text-xs text-white placeholder:text-white/35 focus:border-white focus:outline-none"
              />

              <div className="flex items-center justify-between gap-3">
                {fbSavedFlash ? (
                  <span className="flex items-center gap-1.5 font-mono text-xs text-[#8CE8FF]">
                    <Check className="h-3.5 w-3.5" />
                    Feedback saved
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-white/45">
                    Stored locally until synced to Slides
                  </span>
                )}
                <button
                  type="submit"
                  disabled={fbMessage.trim().length === 0}
                  className="flex items-center gap-1.5 border border-white bg-white px-4 py-1.5 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit
                </button>
              </div>
            </form>

            {/* Saved Feedback Log */}
            {feedback.length === 0 ? (
              <div className="py-8 text-center">
                <p className="font-mono text-xs text-white/70">No feedback notes yet.</p>
                <p className="mt-1 font-sans text-xs text-white/45">
                  Add a note above to keep track of ideas, bugs, or playtester thoughts.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {feedback.map((item) => (
                  <li
                    key={item.id}
                    className="border border-white/15 bg-white/[0.03] px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <div className="flex items-center gap-2 text-white/70">
                        <span className="font-bold text-[#F5D061]">{item.name}</span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        {item.bestScoreSnapshot > 0 && (
                          <>
                            <span aria-hidden="true" className="text-white/30">
                              ·
                            </span>
                            <span className="tabular-nums text-white/50">
                              Best {item.bestScoreSnapshot.toLocaleString()}
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteFeedback(item.id)}
                        className="text-white/40 transition-colors hover:text-[#FF6B6B]"
                        aria-label={`Delete feedback from ${item.name}`}
                        title="Delete note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-white/90">
                      {item.message}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* TAB 3: GOOGLE SLIDES TRACKER */}
        {activeTab === 'slides' && (
          <div className="arcade-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
            {!slidesConnected ? (
              <div className="flex flex-col items-center py-6 text-center">
                <Presentation className="h-9 w-9 text-[#F5D061]" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base tracking-wide text-white">
                  Google Slides Tracker Deck
                </h3>
                <p className="mt-2 max-w-sm font-sans text-xs leading-relaxed text-white/70">
                  Connect Google Slides to create and update a 3-slide tracker presentation with
                  your Play Counts, High Scores &amp; Donut Champions, and Player Feedback Log.
                </p>

                <button
                  type="button"
                  onClick={onSignInSlides}
                  disabled={slidesBusy}
                  className="mt-5 flex items-center gap-3 border border-white bg-white px-5 py-2.5 font-sans text-sm font-semibold text-[#1F1F1F] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <GoogleGIcon />
                  <span>{slidesBusy ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>

                <p className="mt-3 font-mono text-[11px] text-white/45">
                  Uses Google Slides permission only · Local game stays playable offline
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Connected Account Row */}
                <div className="flex items-center justify-between gap-3 border border-white/20 bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#8CE8FF]">
                      {slidesUser?.displayName || 'Google Account Connected'}
                    </p>
                    {slidesUser?.email && (
                      <p className="truncate text-[11px] text-white/55">{slidesUser.email}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeckUpdate(false);
                      onSignOutSlides();
                    }}
                    className="flex shrink-0 items-center gap-1.5 border border-white/30 px-2.5 py-1 text-[11px] text-white/75 transition-colors hover:border-white hover:text-white"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign Out
                  </button>
                </div>

                {/* Live Snapshot of Data Ready to Export */}
                <div className="border border-white/15 px-4 py-3 font-mono text-xs">
                  <p className="text-[11px] text-white/55">3-Slide Tracker Contents</p>
                  <div className="mt-2 space-y-1 text-white/85 tabular-nums">
                    <p>
                      <span className="text-[#F5D061]">Slide 1</span> · Overview &amp; Play Counts (
                      {playStats.totalPlays} total · {playStats.modernPlays} modern ·{' '}
                      {playStats.classicPlays} classic)
                    </p>
                    <p>
                      <span className="text-[#F5D061]">Slide 2</span> · High Scores &amp; Donut
                      Champions ({entries.length} entries)
                    </p>
                    <p>
                      <span className="text-[#F5D061]">Slide 3</span> · Player Feedback Log (
                      {feedback.length} {feedback.length === 1 ? 'note' : 'notes'})
                    </p>
                  </div>
                </div>

                {/* Active Deck Info + Actions */}
                {slidesDeckMeta ? (
                  <div className="space-y-3 border border-[#F5D061]/50 bg-[#F5D061]/[0.06] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-white">
                          {slidesDeckMeta.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-white/55">
                          Last synced {new Date(slidesDeckMeta.lastSyncedAt).toLocaleString()}
                        </p>
                      </div>
                      <a
                        href={slidesDeckMeta.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex shrink-0 items-center gap-1.5 border border-[#F5D061] bg-[#F5D061] px-3 py-1.5 font-mono text-xs font-bold text-black transition-colors hover:border-white hover:bg-white"
                      >
                        Open Deck
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    {/* Explicit Confirmation Panel Before Updating Existing Presentation */}
                    {confirmDeckUpdate ? (
                      <div className="border border-[#8CE8FF]/60 bg-[#050608] p-3 font-mono text-xs">
                        <p className="text-white">
                          Replace the 3 tracker slides in{' '}
                          <strong className="text-[#F5D061]">{slidesDeckMeta.title}</strong> with{' '}
                          {playStats.totalPlays} plays, {entries.length} scores, and{' '}
                          {feedback.length} feedback notes?
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={slidesBusy}
                            onClick={() => {
                              setConfirmDeckUpdate(false);
                              onUpdateSlidesDeck();
                            }}
                            className="border border-[#8CE8FF] bg-[#8CE8FF] px-3.5 py-1.5 font-bold text-black transition-colors hover:border-white hover:bg-white disabled:opacity-50"
                          >
                            {slidesBusy ? 'Updating...' : 'Confirm Update'}
                          </button>
                          <button
                            type="button"
                            disabled={slidesBusy}
                            onClick={() => setConfirmDeckUpdate(false)}
                            className="border border-white/30 px-3 py-1.5 text-white/75 hover:border-white hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={slidesBusy}
                          onClick={() => setConfirmDeckUpdate(true)}
                          className="flex items-center gap-1.5 border border-white bg-white px-3.5 py-2 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${slidesBusy ? 'animate-spin' : ''}`} />
                          {slidesBusy ? 'Syncing...' : 'Update Slides Deck'}
                        </button>
                        <button
                          type="button"
                          disabled={slidesBusy}
                          onClick={onCreateSlidesDeck}
                          className="flex items-center gap-1.5 border border-white/35 px-3 py-2 font-mono text-xs text-white/80 transition-colors hover:border-white hover:text-white disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create New Deck
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={slidesBusy}
                    onClick={onCreateSlidesDeck}
                    className="flex w-full items-center justify-center gap-2 border-2 border-white bg-white py-3 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    {slidesBusy ? 'Creating Google Slides Deck...' : 'Create Google Slides Tracker'}
                  </button>
                )}
              </div>
            )}

            {/* Inline Status Feedback */}
            {slidesStatus && (
              <div
                className={`flex items-start gap-2 border px-3.5 py-2.5 font-mono text-xs ${
                  slidesStatus.kind === 'error'
                    ? 'border-[#FF6B6B]/60 bg-[#FF6B6B]/10 text-[#FF6B6B]'
                    : 'border-[#8CE8FF]/60 bg-[#8CE8FF]/10 text-[#8CE8FF]'
                }`}
              >
                {slidesStatus.kind === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{slidesStatus.message}</span>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-white/20 px-5 py-3.5">
          {activeTab === 'scores' && totalPlayerCount > 0 ? (
            confirmReset ? (
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="text-[#FF6B6B]">Clear your runs?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearPlayerScores();
                    setConfirmReset(false);
                  }}
                  className="border border-[#FF6B6B] bg-[#FF6B6B] px-2.5 py-1 font-semibold text-black hover:border-white hover:bg-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-white/70 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 font-mono text-xs text-white/55 transition-colors hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset My Scores
              </button>
            )
          ) : (
            <span className="font-mono text-xs text-white/45">
              {activeTab === 'slides'
                ? 'Syncs on demand via Google Slides API'
                : 'Saved locally on this device'}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="border-2 border-white bg-white px-5 py-2 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
