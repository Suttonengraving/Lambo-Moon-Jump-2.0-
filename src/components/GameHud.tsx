import React from 'react';
import { Pause, Play, Volume2, VolumeX, Music, Settings, Flame } from 'lucide-react';
import {
  SPRITE_DONUT,
  SPRITE_FALL_SHIELD,
  SPRITE_FLAMETHROWER,
  SPRITE_GOLD_HELICOPTER,
  SPRITE_HORNS,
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
  onToggleFlamethrower: () => void;
}

const POWERUP_SPRITES: Record<ActivePowerUpStatus['kind'], SpriteMatrix> = {
  shield: SPRITE_SHIELD,
  fall_shield: SPRITE_FALL_SHIELD,
  horns: SPRITE_HORNS,
  rocket: SPRITE_ROCKET,
  propeller: SPRITE_PROPELLER,
  gold_helicopter: SPRITE_GOLD_HELICOPTER,
  magnet: SPRITE_MAGNET,
  slowmo: SPRITE_SLOWMO,
  flamethrower: SPRITE_FLAMETHROWER,
};

const POWERUP_COLORS: Record<ActivePowerUpStatus['kind'], string> = {
  shield: '#8CE8FF',
  fall_shield: '#F5D061',
  horns: '#FFFFFF',
  rocket: '#F5D061',
  propeller: '#F5D061',
  gold_helicopter: '#F5D061',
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
  onToggleFlamethrower,
}) => {
  const showPlayHud = hud.phase === 'PLAYING' || hud.phase === 'PAUSED';
  const showShieldHud = hud.totalShields > 0 || hud.autoShieldUnlocked || hud.hasHorns;
  const autoRechargePct =
    hud.autoShieldUnlocked && hud.autoShieldCooldown > 0
      ? Math.max(0, Math.min(1, (15 - hud.autoShieldCooldown) / 15))
      : 1;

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

            {/* Compact Corner Shields (3-Shield Stack + Separate Lambo Horns Slot) */}
            {showShieldHud && (
              <div className="mt-1.5 flex flex-col gap-1 font-mono text-[11px]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {(hud.totalShields > 0 || hud.autoShieldUnlocked) && (
                    <span
                      className="inline-flex items-center gap-1.5"
                      title={`Shields ${hud.totalShields}/3`}
                    >
                      <span className="flex items-center gap-0.5">
                        {Array.from({ length: hud.enemyShields }).map((_, idx) => (
                          <span
                            key={`e-${idx}`}
                            className="inline-flex h-5 w-5 items-center justify-center border border-[#8CE8FF]/55 bg-[#050608]/90"
                            aria-label="Enemy shield"
                          >
                            <PixelSpriteIcon matrix={SPRITE_SHIELD} size={13} />
                          </span>
                        ))}
                        {hud.hasFallShield && (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center border border-[#F5D061]/65 bg-[#050608]/90"
                            aria-label="Fall shield"
                          >
                            <PixelSpriteIcon matrix={SPRITE_FALL_SHIELD} size={13} />
                          </span>
                        )}
                      </span>
                      <span className="font-bold tracking-wide text-white/80 tabular-nums">
                        {hud.totalShields}/3
                      </span>
                    </span>
                  )}

                  {hud.hasHorns && (
                    <span
                      className="inline-flex items-center gap-1 border border-white/55 bg-[#050608]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#F5D061]"
                      title="Lambo Horns ready: ram 1 enemy from below"
                    >
                      <PixelSpriteIcon matrix={SPRITE_HORNS} size={13} />
                      <span>HORNS</span>
                    </span>
                  )}
                </div>

                {hud.autoShieldUnlocked && hud.autoShieldCooldown > 0 && (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex w-32 items-center justify-between leading-none">
                      <span className="text-[#8CE8FF]/80">AUTO SHIELD</span>
                      <span className="text-white/65 tabular-nums">
                        {hud.autoShieldCooldown.toFixed(1)}s
                      </span>
                    </div>
                    <div className="h-1 w-32 bg-white/15">
                      <div
                        className="h-full origin-left bg-[#8CE8FF]"
                        style={{ transform: `scaleX(${autoRechargePct})` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Active Power-Up Timers */}
            {hud.activePowerUps.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5">
                {hud.activePowerUps.map((item) => {
                  const pct =
                    item.kind === 'shield' || item.kind === 'fall_shield'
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
                            {item.kind === 'shield' || item.kind === 'fall_shield'
                              ? 'READY'
                              : `${item.remaining.toFixed(1)}s`}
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
        <div
          className="pointer-events-auto flex items-center gap-1.5 sm:gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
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

      {/* Active-Play Flamethrower Tap Toggle — sits cleanly ABOVE the slim bottom slam strip */}
      {hud.phase === 'PLAYING' && hud.flamethrowerActive && (
        <div className="mb-[10dvh] flex flex-col items-center">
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
        </div>
      )}
    </div>
  );
};
