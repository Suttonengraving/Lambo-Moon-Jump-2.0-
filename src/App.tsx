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
  recordPlay,
  saveSettings,
} from './game/settings';
import {
  FeedbackEntry,
  GameSettings,
  HudSnapshot,
  LeaderboardEntry,
  PlayStats,
} from './game/types';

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
  enemyShields: 0,
  hasFallShield: false,
  totalShields: 0,
  hasHorns: false,
  shieldVisualActive: false,
  autoShieldUnlocked: false,
  autoShieldCooldown: 0,
  activePowerUps: [],
  flamethrowerActive: false,
  flamethrowerFiring: false,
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

  const handleToggleFlamethrower = useCallback(() => {
    arcadeAudio.unlock();
    engineRef.current?.toggleFlamethrower();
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

  // Immediately clear all held inputs whenever any modal or Classic overlay opens
  useEffect(() => {
    if (anyModalOpen) {
      engineRef.current?.clearInputs();
    }
  }, [anyModalOpen]);

  // Keep latest UI flags & callbacks in a ref so window listeners stay mounted cleanly
  // without tearing down mid-keypress when modals or state flags toggle.
  const controlCtxRef = useRef({
    anyModalOpen,
    showClassicMode,
    showSettings,
    showLeaderboard,
    showFieldGuide,
    handleStartRun,
    handleToggleMusicMute,
    handleToggleSfxMute,
  });
  controlCtxRef.current = {
    anyModalOpen,
    showClassicMode,
    showSettings,
    showLeaderboard,
    showFieldGuide,
    handleStartRun,
    handleToggleMusicMute,
    handleToggleSfxMute,
  };

  // Unified Keyboard & Global Anti-Stick Lifecycle Listeners (mounted once)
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
      const ctx = controlCtxRef.current;

      // Let Escape close whichever modal or Classic v1.0 overlay is open
      if (e.key === 'Escape') {
        if (e.repeat) return;
        if (ctx.showClassicMode) {
          setShowClassicMode(false);
        } else if (ctx.showSettings) {
          setShowSettings(false);
        } else if (ctx.showLeaderboard) {
          setShowLeaderboard(false);
        } else if (ctx.showFieldGuide) {
          setShowFieldGuide(false);
        } else if (engine.getPhase() === 'PLAYING' || engine.getPhase() === 'PAUSED') {
          engine.togglePause();
        }
        return;
      }

      // When Classic v1.0 or a modal is open, keep game keyboard shortcuts disabled
      if (ctx.anyModalOpen) return;

      // Physical-code directional & dive controls (prevents Shift/CapsLock/key-alias stick)
      if (engine.handleKeyDown(e.code, e.key)) {
        if (
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowUp'
        ) {
          e.preventDefault();
        }
        return;
      }

      if (e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
        if (!e.repeat) ctx.handleToggleMusicMute();
      } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
        if (!e.repeat) ctx.handleToggleSfxMute();
      } else if (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
        if (!e.repeat) engine.togglePause();
      } else if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        if (e.repeat) return;
        const phase = engine.getPhase();
        if (phase === 'TITLE') {
          e.preventDefault();
          ctx.handleStartRun();
        } else if (phase === 'GAMEOVER') {
          // Guard against accidental instant restart during frantic enemy-hit collisions
          if (engine.canRestartFromGameOver()) {
            e.preventDefault();
            ctx.handleStartRun();
          }
        } else if (phase === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        } else if (phase === 'PLAYING' && (e.code === 'Space' || e.key === ' ')) {
          e.preventDefault();
          engine.toggleFlamethrower();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      // Always process key releases regardless of focus/modal so held keys never latch
      engineRef.current?.handleKeyUp(e.code, e.key);
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      const engine = engineRef.current;
      if (!engine || controlCtxRef.current.anyModalOpen || engine.getPhase() !== 'PLAYING') return;
      const isPrimaryHeld = e.pointerType === 'mouse' ? (e.buttons & 1) === 1 : true;
      engine.handlePointerMove(e.pointerId, e.clientX, e.clientY, isPrimaryHeld);
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      // Catch releases even if a finger or mouse leaves the canvas/window
      engineRef.current?.handlePointerUp(e.pointerId);
    };

    const onWindowContextMenu = (e: MouseEvent) => {
      // Suppress browser long-press/right-click menu during play WITHOUT wiping active steering holds!
      const engine = engineRef.current;
      if (engine && engine.getPhase() === 'PLAYING' && !controlCtxRef.current.anyModalOpen) {
        e.preventDefault();
      }
    };

    const onHardResetInputs = () => {
      engineRef.current?.clearInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        engineRef.current?.clearInputs();
        engineRef.current?.pauseIfPlaying();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    window.addEventListener('contextmenu', onWindowContextMenu);
    window.addEventListener('blur', onHardResetInputs);
    window.addEventListener('pagehide', onHardResetInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Native non-passive touch guards on canvas (mirrors Classic v1.0) so mobile OS
    // long-press callouts, scroll, and pull-to-refresh never interrupt sustained holds
    const canvas = canvasRef.current;
    const onNativeTouchGuard = (e: TouchEvent) => {
      const engine = engineRef.current;
      if (engine && engine.getPhase() === 'PLAYING' && !controlCtxRef.current.anyModalOpen) {
        e.preventDefault();
      }
    };
    const onNativeTouchReconcile = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        engineRef.current?.clearTouchPointers();
      }
    };

    const onNativeGestureSuppress = (e: Event) => {
      const engine = engineRef.current;
      if (engine && engine.getPhase() === 'PLAYING' && !controlCtxRef.current.anyModalOpen) {
        e.preventDefault();
      }
    };

    if (canvas) {
      canvas.addEventListener('touchstart', onNativeTouchGuard, { passive: false });
      canvas.addEventListener('touchmove', onNativeTouchGuard, { passive: false });
      canvas.addEventListener('touchend', onNativeTouchReconcile);
      canvas.addEventListener('touchcancel', onNativeTouchReconcile);
      canvas.addEventListener('selectstart', onNativeGestureSuppress);
      canvas.addEventListener('dragstart', onNativeGestureSuppress);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      window.removeEventListener('contextmenu', onWindowContextMenu);
      window.removeEventListener('blur', onHardResetInputs);
      window.removeEventListener('pagehide', onHardResetInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (canvas) {
        canvas.removeEventListener('touchstart', onNativeTouchGuard);
        canvas.removeEventListener('touchmove', onNativeTouchGuard);
        canvas.removeEventListener('touchend', onNativeTouchReconcile);
        canvas.removeEventListener('touchcancel', onNativeTouchReconcile);
        canvas.removeEventListener('selectstart', onNativeGestureSuppress);
        canvas.removeEventListener('dragstart', onNativeGestureSuppress);
      }
    };
  }, []);

  // Unified Canvas Pointer Handlers (Touch + Mouse Drag screen zones + Title Lambo "baa!" poke)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arcadeAudio.unlock();

    if (hud.phase === 'TITLE' && !anyModalOpen) {
      engineRef.current?.pokeTitleLambo(e.clientX, e.clientY);
      return;
    }

    if (hud.phase !== 'PLAYING' || anyModalOpen) return;
    e.preventDefault();
    // Capture mouse drags only; touch pointers track reliably via window listeners
    // without risking spurious mid-hold `lostpointercapture` cancels on mobile/iframes
    if (e.pointerType === 'mouse') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }
    }
    engineRef.current?.handlePointerDown(e.pointerId, e.clientX, e.clientY, e.pointerType);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (hud.phase === 'TITLE' && !anyModalOpen) {
      const over = engineRef.current?.isPointOnTitleLambo(e.clientX, e.clientY) ?? false;
      if (over !== hoveringTitleLambo) {
        setHoveringTitleLambo(over);
      }
      return;
    }

    if (hoveringTitleLambo) {
      setHoveringTitleLambo(false);
    }

    if (hud.phase !== 'PLAYING' || anyModalOpen) return;
    const isPrimaryHeld = e.pointerType === 'mouse' ? (e.buttons & 1) === 1 : true;
    engineRef.current?.handlePointerMove(e.pointerId, e.clientX, e.clientY, isPrimaryHeld);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    engineRef.current?.handlePointerUp(e.pointerId);
    if (e.pointerType === 'mouse') {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }
  };

  const handleCanvasLostPointerCapture = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') {
      engineRef.current?.handlePointerUp(e.pointerId);
    }
  };

  return (
    <main
      className={`relative h-dvh w-screen overflow-hidden bg-[#050608] text-white select-none ${
        hud.phase === 'PLAYING' && !anyModalOpen ? 'touch-none' : ''
      }`}
    >
      {/* Isolated Full-Viewport 60fps Starry Night Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onLostPointerCapture={handleCanvasLostPointerCapture}
        onContextMenu={(e) => e.preventDefault()}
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
        onToggleFlamethrower={handleToggleFlamethrower}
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
          <p className="text-center font-mono text-[11px] tracking-wide text-white/65 sm:text-xs">
            A/D, &larr;&rarr;, or Touch/Drag Steer · &darr;/S or Bottom Strip Slam Jump (+20%) · Space Flame · P Pause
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

      {/* LEADERBOARD + FEEDBACK MODAL */}
      {showLeaderboard && (
        <LeaderboardModal
          entries={entries}
          playStats={playStats}
          feedback={feedback}
          defaultCallsign={callsign}
          highlightId={savedRunInfo?.entryId}
          onClose={() => setShowLeaderboard(false)}
          onClearPlayerScores={handleClearPlayerScores}
          onSubmitFeedback={handleSubmitFeedback}
          onDeleteFeedback={handleDeleteFeedback}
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
