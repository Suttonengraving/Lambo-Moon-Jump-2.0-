import React from 'react';
import { Pause, Play, Volume2, VolumeX, Music, ArrowDown, Settings, Flame } from 'lucide-react';
import {
  SPRITE_DONUT,
  SPRITE_FLAMETHROWER,
  SPRITE_MAGNET,
  SPRITE_PROPELLER,
  SPRITE_ROCKET,
  SPRITE_SHIELD,
  SPRITE_SLOWMO,
  SpriteMatrix,
} from '../game/sprites';
import { ActivePowerUpStatus, HudSnapshot } from '../game/types';
import { PixelSpriteIcon } from './PixelSpriteIcon';

interface GameHudProps {
  hud: HudSnapshot;
  isMusicMuted: boolean;
  isSfxMuted: boolean;
  onToggleMusicMute: () => void;
  onToggleSfxMute: () => void;
  onTogglePause: () => void;
  onOpenSettings: () => void;
  onSteerPress: (dir: 'left' | 'right' | 'down', active: boolean) => void;
  onToggleFlamethrower: () => void;
}

const POWERUP_SPRITES: Record<ActivePowerUpStatus['kind'], SpriteMatrix> = {
  shield: SPRITE_SHIELD,
  rocket: SPRITE_ROCKET,
  propeller: SPRITE_PROPELLER,
  magnet: SPRITE_MAGNET,
  slowmo: SPRITE_SLOWMO,
  flamethrower: SPRITE_FLAMETHROWER,
};

const POWERUP_COLORS: Record<ActivePowerUpStatus['kind'], string> = {
  shield: '#8CE8FF',
  rocket: '#F5D061',
  propeller: '#F5D061',
  magnet: '#F5D061',
  slowmo: '#8CE8FF',
  flamethrower: '#FF6B6B',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isMusicMuted,
  isSfxMuted,
  onToggleMusicMute,
  onToggleSfxMute,
  onTogglePause,
  onOpenSettings,
  onSteerPress,
  onToggleFlamethrower,
}) => {
  const showPlayHud = hud.phase === 'PLAYING' || hud.phase === 'PAUSED';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Bar — low occlusion, pointer-events-none wrapper */}
      <div className="flex items-start justify-between gap-4">
        {showPlayHud ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-3 font-mono">
              <span className="text-2xl font-bold leading-none tracking-tight text-white tabular-nums sm:text-3xl">
                {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="text-xs font-bold text-[#F5D061] tabular-nums">
                  x{hud.combo} STREAK
                </span>
              )}
            </div>

            {hud.combo > 1 && hud.comboTimerRatio > 0 && (
              <div className="h-1 w-28 bg-white/15">
                <div
                  className="h-full origin-left bg-[#F5D061] transition-transform duration-75"
                  style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-white/75 tabular-nums">
              <span>{hud.altitude.toLocaleString()}m</span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className={hud.fullMoonReached ? 'text-[#F5D061]' : 'text-white/75'}>
                {hud.zoneName}
              </span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <PixelSpriteIcon matrix={SPRITE_DONUT} size={13} />
                {hud.donuts}
              </span>
            </div>

            {/* Active Power-Up Timers */}
            {hud.activePowerUps.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5">
                {hud.activePowerUps.map((item) => {
                  const pct =
                    item.kind === 'shield'
                      ? 1
                      : Math.max(0, Math.min(1, item.remaining / item.maxDuration));
                  return (
                    <div
                      key={item.kind}
                      className="flex items-center gap-2 font-mono text-[11px]"
                    >
                      <PixelSpriteIcon matrix={POWERUP_SPRITES[item.kind]} size={16} />
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2 leading-none">
                          <span style={{ color: POWERUP_COLORS[item.kind] }}>
                            {item.label}
                          </span>
                          <span className="text-white/60 tabular-nums">
                            {item.kind === 'shield' ? 'READY' : `${item.remaining.toFixed(1)}s`}
                          </span>
                        </div>
                        <div className="h-1 w-24 bg-white/15">
                          <div
                            className="h-full origin-left"
                            style={{
                              backgroundColor: POWERUP_COLORS[item.kind],
                              transform: `scaleX(${pct})`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="font-mono text-xs text-white/60 tabular-nums">
            Best {hud.bestScore.toLocaleString()}
          </div>
        )}

        {/* Top-Right Cluster: Best + Pause + Separate Music & SFX Toggles */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {showPlayHud && (
            <div className="mr-1 hidden text-right font-mono text-xs text-white/60 tabular-nums sm:block">
              Best {hud.bestScore.toLocaleString()}
            </div>
          )}

          {showPlayHud && (
            <button
              type="button"
              onClick={onTogglePause}
              className="flex h-10 w-10 items-center justify-center border border-white/35 bg-[#050608] text-white transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
              title="Pause (P)"
            >
              {hud.phase === 'PAUSED' ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMusicMute}
            className={`relative flex h-10 items-center justify-center gap-1.5 border bg-[#050608] px-2.5 font-mono text-[11px] font-semibold transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap ${
              isMusicMuted
                ? 'border-white/25 text-white/45'
                : 'border-white/40 text-white'
            }`}
            aria-label={isMusicMuted ? 'Unmute music' : 'Mute music'}
            aria-pressed={!isMusicMuted}
            title="Toggle Music (N)"
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isMusicMuted ? 'OFF' : 'BGM'}</span>
            {isMusicMuted && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1.5 top-1/2 h-[1.5px] -rotate-45 bg-current sm:hidden"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSfxMute}
            className={`flex h-10 items-center justify-center gap-1.5 border bg-[#050608] px-2.5 font-mono text-[11px] font-semibold transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap ${
              isSfxMuted
                ? 'border-white/25 text-white/45'
                : 'border-white/40 text-white'
            }`}
            aria-label={isSfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            aria-pressed={!isSfxMuted}
            title="Toggle SFX (M)"
          >
            {isSfxMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isSfxMuted ? 'OFF' : 'SFX'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-10 w-10 items-center justify-center border border-white/40 bg-[#050608] text-white transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Zone Milestone Banner */}
      {hud.phase === 'PLAYING' && hud.bannerText && (
        <div className="mx-auto my-auto -translate-y-28 border-2 border-[#F5D061] bg-[#050608] px-5 py-2.5 text-center">
          <p className="font-display text-sm tracking-wider text-[#F5D061] sm:text-base">
            {hud.bannerText}
          </p>
        </div>
      )}

      {/* Active-Play Bottom Controls (Flamethrower Tap Toggle + Mobile Steer Bar) */}
      {hud.phase === 'PLAYING' && (
        <div className="flex flex-col items-center gap-2">
          {/* Flamethrower Tap Toggle (Desktop & Mobile) — visible only while equipped */}
          {hud.flamethrowerActive && (
            <button
              type="button"
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                onToggleFlamethrower();
              }}
              aria-pressed={hud.flamethrowerFiring}
              aria-label={hud.flamethrowerFiring ? 'Turn flamethrower off' : 'Turn flamethrower on'}
              className={`pointer-events-auto flex items-center justify-center gap-2 border-2 px-5 py-2 font-mono text-xs font-bold tracking-wider transition-colors whitespace-nowrap ${
                hud.flamethrowerFiring
                  ? 'border-[#FF6B6B] bg-[#FF6B6B] text-black'
                  : 'border-[#F5D061] bg-[#050608]/95 text-[#F5D061] hover:bg-[#F5D061] hover:text-black'
              }`}
            >
              <Flame className="h-4 w-4" />
              <span>{hud.flamethrowerFiring ? 'FLAME: ON' : 'FLAME: OFF'}</span>
              <span className="hidden text-[10px] opacity-80 sm:inline">[SPACE]</span>
            </button>
          )}

          {/* Mobile / Touch Bottom Steer Controls */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center gap-2 sm:hidden">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onSteerPress('left', true);
              }}
              onPointerUp={() => onSteerPress('left', false)}
              onPointerLeave={() => onSteerPress('left', false)}
              onPointerCancel={() => onSteerPress('left', false)}
              className="flex h-12 flex-1 items-center justify-center border-2 border-white/80 bg-[#050608] font-mono text-sm font-bold text-white active:bg-white active:text-black"
            >
              &larr; LEFT
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onSteerPress('down', true);
              }}
              onPointerUp={() => onSteerPress('down', false)}
              onPointerLeave={() => onSteerPress('down', false)}
              onPointerCancel={() => onSteerPress('down', false)}
              className="flex h-12 w-14 items-center justify-center border-2 border-white/60 bg-[#050608] text-white active:bg-white active:text-black"
              aria-label="Fast drop"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onSteerPress('right', true);
              }}
              onPointerUp={() => onSteerPress('right', false)}
              onPointerLeave={() => onSteerPress('right', false)}
              onPointerCancel={() => onSteerPress('right', false)}
              className="flex h-12 flex-1 items-center justify-center border-2 border-white/80 bg-[#050608] font-mono text-sm font-bold text-white active:bg-white active:text-black"
            >
              RIGHT &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
