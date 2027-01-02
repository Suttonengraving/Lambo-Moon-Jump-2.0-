import React, { useMemo, useState } from 'react';
import {
  X,
  Trophy,
  RotateCcw,
  MessageSquare,
  Send,
  Trash2,
  Check,
  Award,
} from 'lucide-react';
import {
  filterByTimeframe,
  formatLeaderboardDate,
  getAllTimeDonutLeaderboard,
  getDonutChampion,
  sanitizeCallsign,
} from '../game/leaderboard';
import { SPRITE_GOLD_DONUT } from '../game/sprites';
import {
  DonutChampion,
  FeedbackEntry,
  LeaderboardEntry,
  LeaderboardTimeframe,
  PlayStats,
} from '../game/types';
import { PixelSpriteIcon } from './PixelSpriteIcon';

type ModalTab = 'scores' | 'donuts' | 'feedback';
type ScopeFilter = 'all' | 'player';
type SortMetric = 'score' | 'altitude' | 'donuts';

const TIMEFRAME_LABELS: Array<{ id: LeaderboardTimeframe; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'all_time', label: 'All Time' },
];

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  playStats: PlayStats;
  feedback: FeedbackEntry[];
  defaultCallsign: string;
  highlightId?: string | null;
  onClose: () => void;
  onClearPlayerScores: () => void;
  onSubmitFeedback: (name: string, message: string) => void;
  onDeleteFeedback: (id: string) => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  playStats,
  feedback,
  defaultCallsign,
  highlightId,
  onClose,
  onClearPlayerScores,
  onSubmitFeedback,
  onDeleteFeedback,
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

  const dailyEntries = useMemo(() => filterByTimeframe(entries, 'daily'), [entries]);
  const monthlyEntries = useMemo(() => filterByTimeframe(entries, 'monthly'), [entries]);

  const categoryChamps = useMemo<
    Array<{ id: LeaderboardTimeframe; label: string; champ: DonutChampion | null }>
  >(
    () => [
      { id: 'daily', label: 'Daily', champ: getDonutChampion(dailyEntries) },
      { id: 'monthly', label: 'Monthly', champ: getDonutChampion(monthlyEntries) },
      { id: 'all_time', label: 'All Time', champ: getDonutChampion(entries) },
    ],
    [dailyEntries, monthlyEntries, entries]
  );

  const timeframeEntries = useMemo(
    () => filterByTimeframe(entries, timeframe),
    [entries, timeframe]
  );

  const activeTimeframeDonutChamp = useMemo(
    () => getDonutChampion(timeframeEntries),
    [timeframeEntries]
  );

  const allTimeDonutChamp = categoryChamps[2].champ;

  const allTimeDonutEntries = useMemo(
    () => getAllTimeDonutLeaderboard(entries),
    [entries]
  );

  const displayedDonutEntries = useMemo(
    () =>
      scope === 'player'
        ? allTimeDonutEntries.filter((e) => e.isPlayer)
        : allTimeDonutEntries,
    [allTimeDonutEntries, scope]
  );

  const totalPlayerCount = useMemo(
    () => entries.filter((item) => item.isPlayer).length,
    [entries]
  );

  const totalPlayerDonutRuns = useMemo(
    () => allTimeDonutEntries.filter((item) => item.isPlayer).length,
    [allTimeDonutEntries]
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
      aria-label="Moon Leaderboard and Feedback"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border-2 border-white bg-[#080A0F] text-white">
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

        {/* Top-Level Section Tabs: Scores | Donut Board | Feedback */}
        <div className="grid grid-cols-3 border-b border-white/20 font-mono text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('scores')}
            className={`flex items-center justify-center gap-1.5 py-2.5 font-bold whitespace-nowrap transition-colors ${
              activeTab === 'scores'
                ? 'bg-white text-black'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Scores</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('donuts')}
            className={`flex items-center justify-center gap-1.5 border-l border-white/20 py-2.5 font-bold whitespace-nowrap transition-colors ${
              activeTab === 'donuts'
                ? 'bg-[#F5D061] text-black'
                : 'text-[#F5D061]/85 hover:bg-white/10 hover:text-[#F5D061]'
            }`}
          >
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Donut Board</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center justify-center gap-1.5 border-l border-white/20 py-2.5 font-bold whitespace-nowrap transition-colors ${
              activeTab === 'feedback'
                ? 'bg-white text-black'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Feedback</span>
            {feedback.length > 0 && (
              <span className="tabular-nums opacity-70">({feedback.length})</span>
            )}
          </button>
        </div>

        {/* Play Count Telemetry Strip */}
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

        {/* Category Donut Champs Strip — Daily, Monthly & All Time at the top */}
        {(activeTab === 'scores' || activeTab === 'donuts') && (
          <div className="border-b border-white/20 bg-[#F5D061]/[0.06] px-5 py-2.5">
            <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] font-bold tracking-wider text-[#F5D061] uppercase">
              <PixelSpriteIcon matrix={SPRITE_GOLD_DONUT} size={14} label="Golden Donut" />
              <span>Donut Champs by Category</span>
            </div>
            <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {categoryChamps.map(({ id, label, champ }, idx) => (
                <div
                  key={id}
                  className={`flex items-baseline justify-between gap-2 py-1 font-mono text-xs sm:flex-col sm:gap-0.5 sm:py-0 ${
                    idx === 0 ? 'sm:pr-3' : idx === 1 ? 'sm:px-3' : 'sm:pl-3'
                  }`}
                >
                  <span className="text-[10px] tracking-wide text-white/55 uppercase">
                    {label}
                  </span>
                  {champ ? (
                    <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs">
                      <span className="font-bold text-white">{champ.name}</span>
                      {champ.isPlayer && (
                        <span className="text-[10px] text-[#8CE8FF]">You</span>
                      )}
                      <span className="font-bold text-[#F5D061] tabular-nums">
                        {champ.donuts}d
                      </span>
                      <span className="text-[10px] text-white/45 tabular-nums">
                        {formatLeaderboardDate(champ.createdAt)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-white/40">No runs yet</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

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
                      const isDonutChampRow = activeTimeframeDonutChamp?.entryId === entry.id;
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

        {/* TAB 2: ALL-TIME DONUT LEADERBOARD */}
        {activeTab === 'donuts' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-5 py-2.5">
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
                  All Climbers ({allTimeDonutEntries.length})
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
                  My Runs ({totalPlayerDonutRuns})
                </button>
              </div>
              <span className="font-mono text-[11px] text-white/55">
                Donut +1 · Gold +2 · Roll +3 · Cruller +5
              </span>
            </div>

            <div className="arcade-scroll flex-1 overflow-y-auto px-5 py-2">
              {displayedDonutEntries.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="font-mono text-sm text-white/75">
                    No {scope === 'player' ? 'personal ' : ''}donut runs recorded yet.
                  </p>
                  <p className="mt-1 font-sans text-xs text-white/50">
                    Grab donuts, Cinnamon Coffee Rolls, and French Crullers during a run to rank on the All-Time Donut Board.
                  </p>
                </div>
              ) : (
                <table className="w-full border-collapse text-left font-mono text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/20 text-[11px] text-white/55">
                      <th className="py-2.5 pr-2 font-medium">#</th>
                      <th className="py-2.5 pr-3 font-medium">Climber</th>
                      <th className="py-2.5 px-2 text-right font-medium text-[#F5D061]">
                        Donuts
                      </th>
                      <th className="py-2.5 px-2 text-right font-medium">Date</th>
                      <th className="py-2.5 px-2 text-right font-medium">Score</th>
                      <th className="hidden py-2.5 pl-3 text-right font-medium md:table-cell">
                        Zone
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedDonutEntries.map((entry, idx) => {
                      const isHighlighted = highlightId === entry.id;
                      const isAllTimeChamp = allTimeDonutChamp?.entryId === entry.id;
                      const rank = idx + 1;
                      return (
                        <tr
                          key={entry.id}
                          className={`border-b border-white/10 transition-colors ${
                            isHighlighted
                              ? 'bg-[#8CE8FF]/15 text-[#8CE8FF]'
                              : isAllTimeChamp
                              ? 'bg-[#F5D061]/[0.12] text-[#F5D061]'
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
                              <span className={isAllTimeChamp ? 'text-[#F5D061]' : undefined}>
                                {entry.name}
                              </span>
                              {entry.isPlayer && (
                                <span className="text-[10px] font-normal text-[#8CE8FF]">
                                  You
                                </span>
                              )}
                              {isAllTimeChamp && (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-normal text-[#F5D061]"
                                  title="All-Time Donut Champ"
                                >
                                  <PixelSpriteIcon matrix={SPRITE_GOLD_DONUT} size={12} />
                                  <span className="hidden sm:inline">All-Time Champ</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-[#F5D061] tabular-nums">
                            {entry.donuts.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs whitespace-nowrap text-white/70 tabular-nums">
                            {formatLeaderboardDate(entry.createdAt)}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-white/80">
                            {entry.score.toLocaleString()}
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

        {/* TAB 3: FEEDBACK */}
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
                  Saved locally on this device.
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
                    Works offline · stored locally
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

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-white/20 px-5 py-3.5">
          {(activeTab === 'scores' || activeTab === 'donuts') && totalPlayerCount > 0 ? (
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
              Saved locally on this device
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
