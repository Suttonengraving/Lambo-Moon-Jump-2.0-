import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Trophy,
  Play,
  RotateCcw,
  Check,
  Settings,
  Download,
  History,
  AlertCircle,
} from 'lucide-react';
import { ClassicModeOverlay } from './components/ClassicModeOverlay';
import { FieldGuideModal } from './components/FieldGuideModal';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { SettingsModal } from './components/SettingsModal';
import { arcadeAudio } from './game/audio';
import { downloadClassicHtmlWithIcon } from './game/classicExport';
import { LamboGameEngine } from './game/engine';
import {
  clearPlayerScores,
  getBestPlayerScore,
  getRivalAltitudeMarkers,
  loadLeaderboard,
  loadSavedCallsign,
  sanitizeCallsign,
  saveCallsign,
  submitLeaderboardScore,
} from './game/leaderboard';
import {
  addFeedbackEntry,
  DEFAULT_SETTINGS,
  deleteFeedbackEntry,
  loadFeedback,
  loadPlayStats,
  loadSettings,
  loadSlidesDeckMeta,
  recordPlay,
  saveSettings,
  saveSlidesDeckMeta,
} from './game/settings';
import {
  FeedbackEntry,
  GameSettings,
  HudSnapshot,
  LeaderboardEntry,
  PlayStats,
  SlidesDeckMeta,
} from './game/types';
import {
  createTrackerPresentation,
  getCachedSlidesToken,
  initGoogleSlidesAuth,
  signInForGoogleSlides,
  signOutGoogleSlides,
  updateTrackerPresentation,
} from './services/googleSlides';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  score: 0,
  bestScore: 0,
  altitude: 0,
  donuts: 0,
  stomps: 0,
  combo: 1,
  comboTimerRatio: 0,
  zoneName: 'Starry Night',
  zoneId: 'starry_night',
  fullMoonReached: false,
  activePowerUps: [],
  bannerText: null,
  runSummary: null,
};

/**
 * Bespoke inline SVG title lockup positioned cleanly above the upper-right smiling sliver moon.
 */
const TitleLockupSvg: React.FC = () => (
  <svg
    viewBox="0 0 360 92"
    className="w-full max-w-[300px] select-none sm:max-w-[330px]"
    role="img"
    aria-label="Lambo Moon Jump"
  >
    {/* Subtle star glints around lockup */}
    <rect x="20" y="10" width="4" height="4" fill="#FFFFFF" opacity="0.7" />
    <rect x="336" y="12" width="4" height="4" fill="#F5D061" opacity="0.9" />
    <rect x="344" y="8" width="2" height="2" fill="#FFFFFF" opacity="0.6" />
    <rect x="36" y="76" width="3" height="3" fill="#8CE8FF" opacity="0.7" />

    {/* Primary pixel-block wordmark: LAMBO */}
    <text
      x="180"
      y="54"
      textAnchor="middle"
      fill="#FFFFFF"
      fontFamily="'Silkscreen', 'Courier New', monospace"
      fontWeight="700"
      fontSize="54"
      letterSpacing="4"
    >
      LAMBO
    </text>

    {/* Crisp hairline rules flanking MOON JUMP */}
    <line x1="36" y1="78" x2="104" y2="78" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
    <text
      x="180"
      y="83"
      textAnchor="middle"
      fill="#F5D061"
      fontFamily="'IBM Plex Mono', monospace"
      fontWeight="700"
      fontSize="14"
      letterSpacing="5"
    >
      MOON JUMP
    </text>
    <line x1="256" y1="78" x2="324" y2="78" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
  </svg>
);

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LamboGameEngine | null>(null);

  const [entries, setEntries] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [playStats, setPlayStats] = useState<PlayStats>(() => loadPlayStats());
  const [feedback, setFeedback] = useState<FeedbackEntry[]>(() => loadFeedback());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: getBestPlayerScore(loadLeaderboard()),
  }));
  const [isMusicMuted, setIsMusicMuted] = useState<boolean>(() => arcadeAudio.isMusicMuted());
  const [isSfxMuted, setIsSfxMuted] = useState<boolean>(() => arcadeAudio.isSfxMuted());

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showFieldGuide, setShowFieldGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showClassicMode, setShowClassicMode] = useState(false);
  const [titleExportState, setTitleExportState] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [hoveringTitleLambo, setHoveringTitleLambo] = useState(false);
  const [callsign, setCallsign] = useState<string>(() => loadSavedCallsign());
  const [savedRunInfo, setSavedRunInfo] = useState<{
    entryId: string;
    rank: number;
    dailyRank: number;
    isDailyDonutChamp: boolean;
  } | null>(null);

  // Google Slides OAuth & Deck State (token stays strictly in memory inside googleSlides.ts)
  const [slidesUser, setSlidesUser] = useState<{
    email: string | null;
    displayName: string | null;
  } | null>(null);
  const [slidesConnected, setSlidesConnected] = useState(false);
  const [slidesBusy, setSlidesBusy] = useState(false);
  const [slidesStatus, setSlidesStatus] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [slidesDeckMeta, setSlidesDeckMeta] = useState<SlidesDeckMeta | null>(() =>
    loadSlidesDeckMeta()
  );

  const anyModalOpen = showLeaderboard || showFieldGuide || showSettings || showClassicMode;

  // Apply persisted settings to audio engine & canvas engine whenever settings change
  useEffect(() => {
    saveSettings(settings);
    arcadeAudio.applySettings(settings);
    engineRef.current?.setScreenShakeEnabled(settings.screenShakeEnabled);
  }, [settings]);

  // Sync updated leaderboard rivals into running engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setRivalMarkers(getRivalAltitudeMarkers(entries));
    engine.setBestScore(getBestPlayerScore(entries));
  }, [entries]);

  // Subscribe to Firebase Auth state for Google Slides tracker
  useEffect(() => {
    const unsubscribe = initGoogleSlidesAuth(
      (user) => {
        setSlidesUser({
          email: user.email,
          displayName: user.displayName,
        });
        setSlidesConnected(true);
      },
      () => {
        setSlidesUser(null);
        setSlidesConnected(false);
      }
    );
    return unsubscribe;
  }, []);

  // Mount 60fps canvas engine once in isolated ref & arm intro soundtrack
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialEntries = loadLeaderboard();
    const initialBest = getBestPlayerScore(initialEntries);
    const initialSettings = loadSettings();
    arcadeAudio.applySettings(initialSettings);

    const engine = new LamboGameEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      initialBest,
      getRivalAltitudeMarkers(initialEntries)
    );
    engine.setScreenShakeEnabled(initialSettings.screenShakeEnabled);
    engineRef.current = engine;
    engine.start();

    // Queue intro music so it starts smoothly on first user gesture (autoplay safe)
    arcadeAudio.playIntroMusic(false);

    const unlockIntroOnFirstGesture = () => {
      arcadeAudio.unlock();
      if (engineRef.current?.getPhase() === 'TITLE') {
        arcadeAudio.playIntroMusic(false);
      }
      window.removeEventListener('pointerdown', unlockIntroOnFirstGesture);
      window.removeEventListener('keydown', unlockIntroOnFirstGesture);
    };

    window.addEventListener('pointerdown', unlockIntroOnFirstGesture);
    window.addEventListener('keydown', unlockIntroOnFirstGesture);

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerdown', unlockIntroOnFirstGesture);
      window.removeEventListener('keydown', unlockIntroOnFirstGesture);
      arcadeAudio.stopAllMusic();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStartRun = useCallback(() => {
    setSavedRunInfo(null);
    setShowLeaderboard(false);
    setShowFieldGuide(false);
    setShowSettings(false);
    setShowClassicMode(false);
    setHoveringTitleLambo(false);
    setPlayStats(recordPlay('modern'));
    engineRef.current?.startNewRun();
  }, []);

  const handleLaunchClassic = useCallback(() => {
    // Do NOT change or restart music when entering Classic v1.0
    arcadeAudio.unlock();
    setHoveringTitleLambo(false);
    setShowLeaderboard(false);
    setShowFieldGuide(false);
    setShowSettings(false);
    setPlayStats(recordPlay('classic'));
    setShowClassicMode(true);
  }, []);

  const handleSaveClassicHtml = useCallback(async () => {
    if (titleExportState === 'saving') return;
    setTitleExportState('saving');
    try {
      await downloadClassicHtmlWithIcon();
      setTitleExportState('saved');
      window.setTimeout(() => {
        setTitleExportState((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 2800);
    } catch {
      setTitleExportState('error');
      window.setTimeout(() => {
        setTitleExportState((prev) => (prev === 'error' ? 'idle' : prev));
      }, 3200);
    }
  }, [titleExportState]);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleOpenSettings = useCallback(() => {
    const engine = engineRef.current;
    if (engine && engine.getPhase() === 'PLAYING') {
      engine.pauseIfPlaying();
    }
    setShowSettings(true);
  }, []);

  const handleToggleMusicMute = useCallback(() => {
    const next = arcadeAudio.toggleMusicMute();
    setIsMusicMuted(next);
  }, []);

  const handleToggleSfxMute = useCallback(() => {
    const next = arcadeAudio.toggleSfxMute();
    setIsSfxMuted(next);
  }, []);

  const handleSteerPress = useCallback((dir: 'left' | 'right' | 'down', active: boolean) => {
    arcadeAudio.unlock();
    engineRef.current?.setHeldInput(dir, active);
  }, []);

  const handleCommitCallsign = useCallback((nextName: string) => {
    const saved = saveCallsign(nextName);
    setCallsign(saved);
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  const handleSaveScore = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!hud.runSummary || savedRunInfo) return;
      const result = submitLeaderboardScore({
        name: callsign,
        score: hud.runSummary.score,
        altitude: hud.runSummary.altitude,
        donuts: hud.runSummary.donuts,
        stomps: hud.runSummary.stomps,
        zoneName: hud.runSummary.zoneName,
      });
      setCallsign(result.entry.name);
      setEntries(result.entries);
      setSavedRunInfo({
        entryId: result.entry.id,
        rank: result.rank,
        dailyRank: result.dailyRank,
        isDailyDonutChamp: result.isDailyDonutChamp,
      });
      arcadeAudio.playMilestone();
    },
    [callsign, hud.runSummary, savedRunInfo]
  );

  const handleClearPlayerScores = useCallback(() => {
    const reset = clearPlayerScores();
    setEntries(reset);
    setSavedRunInfo(null);
  }, []);

  const handleSubmitFeedback = useCallback(
    (name: string, message: string) => {
      const { entries: nextFeedback } = addFeedbackEntry({
        name,
        message,
        bestScoreSnapshot: getBestPlayerScore(entries),
      });
      setFeedback(nextFeedback);
    },
    [entries]
  );

  const handleDeleteFeedback = useCallback((id: string) => {
    setFeedback(deleteFeedbackEntry(id));
  }, []);

  // Google Slides handlers
  const handleSignInSlides = useCallback(async () => {
    setSlidesBusy(true);
    setSlidesStatus(null);
    try {
      const { user } = await signInForGoogleSlides();
      setSlidesUser({
        email: user.email,
        displayName: user.displayName,
      });
      setSlidesConnected(true);
      setSlidesStatus({
        kind: 'success',
        message: 'Connected to Google Slides. Ready to create or update your tracker deck.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setSlidesStatus({ kind: 'error', message: msg });
    } finally {
      setSlidesBusy(false);
    }
  }, []);

  const handleSignOutSlides = useCallback(async () => {
    setSlidesBusy(true);
    setSlidesStatus(null);
    try {
      await signOutGoogleSlides();
      setSlidesUser(null);
      setSlidesConnected(false);
    } finally {
      setSlidesBusy(false);
    }
  }, []);

  const handleCreateSlidesDeck = useCallback(async () => {
    const token = getCachedSlidesToken();
    if (!token) {
      setSlidesConnected(false);
      setSlidesStatus({
        kind: 'error',
        message: 'Your Google session expired. Please sign in again.',
      });
      return;
    }
    setSlidesBusy(true);
    setSlidesStatus(null);
    try {
      const meta = await createTrackerPresentation(token, {
        entries,
        feedback,
        playStats,
        callsign,
      });
      saveSlidesDeckMeta(meta);
      setSlidesDeckMeta(meta);
      setSlidesStatus({
        kind: 'success',
        message: `Created "${meta.title}" with 3 tracker slides.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create Google Slides deck.';
      if (msg === 'AUTH_EXPIRED') {
        await signOutGoogleSlides().catch(() => {});
        setSlidesConnected(false);
        setSlidesUser(null);
        setSlidesStatus({
          kind: 'error',
          message: 'Google access token expired. Please sign in again to continue.',
        });
      } else {
        setSlidesStatus({ kind: 'error', message: msg });
      }
    } finally {
      setSlidesBusy(false);
    }
  }, [entries, feedback, playStats, callsign]);

  const handleUpdateSlidesDeck = useCallback(async () => {
    if (!slidesDeckMeta) return;
    const token = getCachedSlidesToken();
    if (!token) {
      setSlidesConnected(false);
      setSlidesStatus({
        kind: 'error',
        message: 'Your Google session expired. Please sign in again.',
      });
      return;
    }
    setSlidesBusy(true);
    setSlidesStatus(null);
    try {
      const updated = await updateTrackerPresentation(token, slidesDeckMeta.presentationId, {
        entries,
        feedback,
        playStats,
        callsign,
      });
      saveSlidesDeckMeta(updated);
      setSlidesDeckMeta(updated);
      setSlidesStatus({
        kind: 'success',
        message: `Updated "${updated.title}" with the latest scores, play counts, and feedback.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update Google Slides deck.';
      if (msg === 'AUTH_EXPIRED') {
        await signOutGoogleSlides().catch(() => {});
        setSlidesConnected(false);
        setSlidesUser(null);
        setSlidesStatus({
          kind: 'error',
          message: 'Google access token expired. Please sign in again to continue.',
        });
      } else if (msg === 'DECK_NOT_FOUND') {
        saveSlidesDeckMeta(null);
        setSlidesDeckMeta(null);
        setSlidesStatus({
          kind: 'error',
          message: 'Previous tracker deck was deleted or moved. Click "Create Google Slides Tracker" to make a fresh one.',
        });
      } else {
        setSlidesStatus({ kind: 'error', message: msg });
      }
    } finally {
      setSlidesBusy(false);
    }
  }, [slidesDeckMeta, entries, feedback, playStats, callsign]);

  // Keyboard controls & window blur hygiene
  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;

      const engine = engineRef.current;
      if (!engine) return;

      // Let Escape close whichever modal or Classic v1.0 overlay is open
      if (e.key === 'Escape') {
        if (e.repeat) return;
        if (showClassicMode) {
          setShowClassicMode(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else if (showLeaderboard) {
          setShowLeaderboard(false);
        } else if (showFieldGuide) {
          setShowFieldGuide(false);
        } else if (engine.getPhase() === 'PLAYING' || engine.getPhase() === 'PAUSED') {
          engine.togglePause();
        }
        return;
      }

      // When Classic v1.0 or a modal is open, keep game keyboard shortcuts disabled
      if (anyModalOpen) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engine.setHeldInput('left', true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engine.setHeldInput('right', true);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        engine.setHeldInput('down', true);
      } else if (e.key === 'n' || e.key === 'N') {
        if (!e.repeat) handleToggleMusicMute();
      } else if (e.key === 'm' || e.key === 'M') {
        if (!e.repeat) handleToggleSfxMute();
      } else if (e.key === 'p' || e.key === 'P') {
        if (!e.repeat) engine.togglePause();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (e.repeat) return;
        const phase = engine.getPhase();
        if (phase === 'TITLE') {
          e.preventDefault();
          handleStartRun();
        } else if (phase === 'GAMEOVER') {
          // Guard against accidental instant restart during frantic enemy-hit collisions
          if (engine.canRestartFromGameOver()) {
            e.preventDefault();
            handleStartRun();
          }
        } else if (phase === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engine.setHeldInput('left', false);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engine.setHeldInput('right', false);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        engine.setHeldInput('down', false);
      }
    };

    const onBlur = () => {
      engineRef.current?.clearHeldInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        engineRef.current?.pauseIfPlaying();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    anyModalOpen,
    handleStartRun,
    handleToggleMusicMute,
    handleToggleSfxMute,
    showClassicMode,
    showFieldGuide,
    showLeaderboard,
    showSettings,
  ]);

  // Title Screen Lambo poke ("baa!" with 2s cooldown) & active-play touch steering
  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (hud.phase !== 'TITLE' || anyModalOpen) {
      if (hoveringTitleLambo) setHoveringTitleLambo(false);
      return;
    }
    const over = engineRef.current?.isPointOnTitleLambo(e.clientX, e.clientY) ?? false;
    if (over !== hoveringTitleLambo) {
      setHoveringTitleLambo(over);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (hud.phase === 'TITLE' && !anyModalOpen) {
      arcadeAudio.unlock();
      engineRef.current?.pokeTitleLambo(e.clientX, e.clientY);
    }
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    arcadeAudio.unlock();
    if (hud.phase === 'TITLE' && !anyModalOpen) {
      if (e.touches.length > 0) {
        engineRef.current?.pokeTitleLambo(e.touches[0].clientX, e.touches[0].clientY);
      }
      return;
    }
    if (hud.phase !== 'PLAYING' || anyModalOpen) return;
    if (e.touches.length > 0) {
      engineRef.current?.handleCanvasPointer(e.touches[0].clientX);
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (hud.phase !== 'PLAYING' || anyModalOpen) return;
    if (e.touches.length > 0) {
      engineRef.current?.handleCanvasPointer(e.touches[0].clientX);
    }
  };

  const handleCanvasTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 0) {
      engineRef.current?.setTouchSide(null);
    } else if (hud.phase === 'PLAYING' && !anyModalOpen) {
      engineRef.current?.handleCanvasPointer(e.touches[0].clientX);
    }
  };

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#050608] text-white">
      {/* Isolated Full-Viewport 60fps Starry Night Canvas */}
      <canvas
        ref={canvasRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        onTouchStart={handleCanvasTouchStart}
        onTouchMove={handleCanvasTouchMove}
        onTouchEnd={handleCanvasTouchEnd}
        onTouchCancel={() => engineRef.current?.setTouchSide(null)}
        className={`pixel-canvas fixed inset-0 h-full w-full touch-none ${
          hoveringTitleLambo && hud.phase === 'TITLE' && !anyModalOpen
            ? 'cursor-pointer'
            : 'cursor-default'
        }`}
      />

      {/* Perimeter Low-Occlusion HUD */}
      <GameHud
        hud={hud}
        isMusicMuted={isMusicMuted}
        isSfxMuted={isSfxMuted}
        onToggleMusicMute={handleToggleMusicMute}
        onToggleSfxMute={handleToggleSfxMute}
        onTogglePause={handleTogglePause}
        onOpenSettings={handleOpenSettings}
        onSteerPress={handleSteerPress}
      />

      {/* TITLE SCREEN OVERLAY — Title lockup sits cleanly ABOVE the upper-right smiling sliver moon */}
      {hud.phase === 'TITLE' && !showClassicMode && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-4 pt-11 pb-6 sm:pt-4 sm:pb-8">
          <div className="flex flex-col items-center text-center">
            <div className="pointer-events-auto">
              <TitleLockupSvg />
            </div>

            {/* Spacer keeps the upper-right smiling sliver moon completely unobstructed below the title */}
            <div className="pointer-events-auto mt-16 flex flex-col items-center gap-2.5 sm:mt-20">
              <button
                type="button"
                onClick={handleStartRun}
                className="flex items-center justify-center gap-2.5 border-2 border-white bg-white px-9 py-3.5 font-display text-base font-bold tracking-wider text-black transition-colors hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                START GAME
              </button>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="flex items-center gap-2 border border-white/35 bg-[#050608]/90 px-4 py-2 font-mono text-xs font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-black whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#F5D061]" />
                  High Scores
                </button>
                <button
                  type="button"
                  onClick={() => setShowFieldGuide(true)}
                  className="flex items-center gap-2 border border-white/35 bg-[#050608]/90 px-4 py-2 font-mono text-xs font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-black whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#8CE8FF]" />
                  Field Guide
                </button>
              </div>

              {/* Classic v1.0 Launcher & Standalone HTML Export with Lambo Icon */}
              <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleLaunchClassic}
                  className="flex items-center gap-1.5 border border-[#F5D061]/45 bg-[#050608]/90 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#F5D061] transition-colors hover:border-[#F5D061] hover:bg-[#F5D061] hover:text-black whitespace-nowrap"
                >
                  <History className="h-3.5 w-3.5" />
                  Classic v1.0
                </button>
                <button
                  type="button"
                  onClick={handleSaveClassicHtml}
                  disabled={titleExportState === 'saving'}
                  className={`flex items-center gap-1.5 border bg-[#050608]/90 px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    titleExportState === 'saved'
                      ? 'border-[#8CE8FF] text-[#8CE8FF]'
                      : titleExportState === 'error'
                      ? 'border-[#FF6B6B] text-[#FF6B6B]'
                      : 'border-white/25 text-white/75 hover:border-white hover:text-white'
                  }`}
                  title="Download standalone Classic v1.0 HTML file with LAMBO.png icon"
                >
                  {titleExportState === 'saved' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Saved HTML
                    </>
                  ) : titleExportState === 'error' ? (
                    <>
                      <AlertCircle className="h-3.5 w-3.5" />
                      Save Failed
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      {titleExportState === 'saving' ? 'Saving...' : 'Save Classic HTML'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Single Flat Control-Hint Line */}
          <p className="font-mono text-[11px] tracking-wide text-white/65 sm:text-xs">
            A / D or &larr; &rarr; Steer · &darr; Fast Drop · P Pause · N Music · M SFX
          </p>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && !anyModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#050608]/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="w-full max-w-xs border-2 border-white bg-[#080A0F] p-6 text-center">
            <h2 className="font-display text-2xl tracking-wider text-white">PAUSED</h2>
            <p className="mt-1.5 font-mono text-xs text-white/60 tabular-nums">
              {hud.score.toLocaleString()} pts · {hud.altitude.toLocaleString()}m · {hud.zoneName}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex w-full items-center justify-center gap-2 border-2 border-white bg-white py-3 font-mono text-sm font-bold text-black transition-colors hover:bg-black hover:text-white"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={handleStartRun}
                className="flex w-full items-center justify-center gap-2 border border-white/35 py-2.5 font-mono text-xs font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-black"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart Run
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowFieldGuide(true)}
                  className="border border-white/30 py-2 font-mono text-xs text-white/80 transition-colors hover:border-white hover:text-white"
                >
                  Field Guide
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="border border-white/30 py-2 font-mono text-xs text-white/80 transition-colors hover:border-white hover:text-white"
                >
                  High Scores
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="flex w-full items-center justify-center gap-1.5 border border-white/30 py-2 font-mono text-xs text-white/80 transition-colors hover:border-white hover:text-white"
              >
                <Settings className="h-3.5 w-3.5 text-[#8CE8FF]" />
                Settings
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="mt-1 py-1.5 font-mono text-xs text-white/55 transition-colors hover:text-white"
              >
                Back to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL WITH INLINE LEADERBOARD SUBMISSION */}
      {hud.phase === 'GAMEOVER' && hud.runSummary && !anyModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#050608]/88 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Over"
        >
          <div className="w-full max-w-sm border-2 border-white bg-[#080A0F] p-6">
            <div className="text-center">
              <h2 className="font-display text-2xl tracking-wider text-white sm:text-3xl">
                GAME OVER
              </h2>
              <p className="mt-1 font-mono text-xs text-white/65">
                {hud.runSummary.fullMoonReached ? 'Full Moon reached · ' : ''}
                {hud.runSummary.causeOfFall}
              </p>
            </div>

            {/* Crisp Unboxed Stat Breakdown */}
            <div className="mt-5 border-y border-white/20 py-4 font-mono text-sm">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-white/60">Final Score</span>
                <span className="text-2xl font-bold text-[#F5D061] tabular-nums">
                  {hud.runSummary.score.toLocaleString()}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/55">Altitude</span>
                  <span className="font-semibold tabular-nums">
                    {hud.runSummary.altitude.toLocaleString()}m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Donuts</span>
                  <span className="font-semibold tabular-nums">{hud.runSummary.donuts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Stomps</span>
                  <span className="font-semibold tabular-nums">{hud.runSummary.stomps}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Max Streak</span>
                  <span className="font-semibold tabular-nums">x{hud.runSummary.maxCombo}</span>
                </div>
              </div>

              <div className="mt-2.5 flex justify-between border-t border-white/10 pt-2.5 text-xs">
                <span className="text-white/55">Highest Zone</span>
                <span className="font-semibold text-white">{hud.runSummary.zoneName}</span>
              </div>
            </div>

            {/* Save Score to Leaderboard */}
            <div className="mt-4">
              {savedRunInfo ? (
                <div className="flex items-center justify-between border border-[#8CE8FF]/50 bg-[#8CE8FF]/10 px-3 py-2.5 font-mono text-xs">
                  <span className="flex items-center gap-2 text-[#8CE8FF]">
                    <Check className="h-4 w-4 shrink-0" />
                    <span>
                      Saved #{savedRunInfo.dailyRank} Today
                      {savedRunInfo.isDailyDonutChamp ? ' · Donut Champ!' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(true)}
                    className="font-bold text-white underline underline-offset-4 hover:text-[#F5D061] whitespace-nowrap"
                  >
                    View Board
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveScore} className="flex gap-2">
                  <label htmlFor="callsign-input" className="sr-only">
                    Arcade Callsign
                  </label>
                  <input
                    id="callsign-input"
                    type="text"
                    maxLength={10}
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                    onBlur={() => handleCommitCallsign(sanitizeCallsign(callsign))}
                    placeholder="CALLSIGN"
                    className="min-w-0 flex-1 border border-white/40 bg-black px-3 py-2 font-mono text-xs font-bold tracking-wider text-white uppercase placeholder:text-white/35 focus:border-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="border border-white/80 bg-black px-3.5 py-2 font-mono text-xs font-bold text-white transition-colors hover:bg-white hover:text-black whitespace-nowrap"
                  >
                    Save Score
                  </button>
                </form>
              )}
            </div>

            {/* Primary Restart & Secondary Actions */}
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleStartRun}
                className="flex w-full items-center justify-center gap-2 border-2 border-white bg-white py-3 font-display text-sm font-bold tracking-wider text-black transition-colors hover:bg-black hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
                PLAY AGAIN
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="flex items-center justify-center gap-1.5 border border-white/30 py-2 font-mono text-xs text-white/85 transition-colors hover:border-white hover:text-white"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#F5D061]" />
                  High Scores
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="border border-white/30 py-2 font-mono text-xs text-white/75 transition-colors hover:border-white hover:text-white"
                >
                  Title Screen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LEADERBOARD + FEEDBACK + GOOGLE SLIDES MODAL */}
      {showLeaderboard && (
        <LeaderboardModal
          entries={entries}
          playStats={playStats}
          feedback={feedback}
          defaultCallsign={callsign}
          highlightId={savedRunInfo?.entryId}
          slidesUser={slidesUser}
          slidesConnected={slidesConnected}
          slidesBusy={slidesBusy}
          slidesStatus={slidesStatus}
          slidesDeckMeta={slidesDeckMeta}
          onClose={() => setShowLeaderboard(false)}
          onClearPlayerScores={handleClearPlayerScores}
          onSubmitFeedback={handleSubmitFeedback}
          onDeleteFeedback={handleDeleteFeedback}
          onSignInSlides={handleSignInSlides}
          onSignOutSlides={handleSignOutSlides}
          onCreateSlidesDeck={handleCreateSlidesDeck}
          onUpdateSlidesDeck={handleUpdateSlidesDeck}
        />
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          callsign={callsign}
          onChangeSettings={setSettings}
          onChangeCallsign={setCallsign}
          onCommitCallsign={handleCommitCallsign}
          onResetSettings={handleResetSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* FIELD GUIDE MODAL */}
      {showFieldGuide && <FieldGuideModal onClose={() => setShowFieldGuide(false)} />}

      {/* FULLSCREEN CLASSIC v1.0 OVERLAY (music keeps playing unchanged) */}
      {showClassicMode && <ClassicModeOverlay onClose={() => setShowClassicMode(false)} />}
    </main>
  );
}
