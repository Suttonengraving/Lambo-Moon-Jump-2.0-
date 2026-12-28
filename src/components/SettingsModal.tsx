import React from 'react';
import { X, Settings, RotateCcw, Sparkles, Volume2, Music, Zap, User } from 'lucide-react';
import { sanitizeCallsign } from '../game/leaderboard';
import { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  callsign: string;
  onChangeSettings: (next: GameSettings) => void;
  onChangeCallsign: (next: string) => void;
  onCommitCallsign: (next: string) => void;
  onResetSettings: () => void;
  onClose: () => void;
}

function getTempoFeelLabel(tempo: number): string {
  if (tempo <= 0.78) return 'Deep Cosmic';
  if (tempo <= 0.87) return 'Mystical Drift';
  if (tempo <= 0.94) return 'Dreamy Space';
  return 'Original Tempo';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  callsign,
  onChangeSettings,
  onChangeCallsign,
  onCommitCallsign,
  onResetSettings,
  onClose,
}) => {
  const update = (patch: Partial<GameSettings>) => {
    onChangeSettings({ ...settings, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050608]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="flex max-h-[88vh] w-full max-w-md flex-col border-2 border-white bg-[#080A0F] text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/20 px-5 py-4">
          <div className="flex items-center gap-3">
            <Settings className="h-5 w-5 text-[#8CE8FF]" aria-hidden="true" />
            <h2 className="font-display text-lg tracking-wide text-white">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-white/30 text-white/80 transition-colors hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="arcade-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5 font-mono text-xs">
          {/* Music Volume */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="settings-music-vol"
                className="flex items-center gap-2 font-semibold text-white"
              >
                <Music className="h-3.5 w-3.5 text-[#F5D061]" aria-hidden="true" />
                Music Volume
              </label>
              <span className="font-bold text-[#F5D061] tabular-nums">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              id="settings-music-vol"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) => update({ musicVolume: Number(e.target.value) / 100 })}
              className="h-2 w-full cursor-pointer appearance-none bg-white/20 accent-[#F5D061]"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="settings-sfx-vol"
                className="flex items-center gap-2 font-semibold text-white"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#8CE8FF]" aria-hidden="true" />
                Sound Effects Volume
              </label>
              <span className="font-bold text-[#8CE8FF] tabular-nums">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              id="settings-sfx-vol"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => update({ sfxVolume: Number(e.target.value) / 100 })}
              className="h-2 w-full cursor-pointer appearance-none bg-white/20 accent-[#8CE8FF]"
            />
          </div>

          {/* Level Music Tempo (Dreamy Key Shift) */}
          <div className="border-t border-white/15 pt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="settings-level-tempo"
                className="flex items-center gap-2 font-semibold text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F5D061]" aria-hidden="true" />
                Level Music Tempo
              </label>
              <span className="text-right tabular-nums">
                <span className="font-bold text-[#F5D061]">
                  {Math.round(settings.levelTempo * 100)}%
                </span>
                <span className="mx-1.5 text-white/35">·</span>
                <span className="text-white/65">{getTempoFeelLabel(settings.levelTempo)}</span>
              </span>
            </div>
            <input
              id="settings-level-tempo"
              type="range"
              min={72}
              max={100}
              step={1}
              value={Math.round(settings.levelTempo * 100)}
              onChange={(e) => update({ levelTempo: Number(e.target.value) / 100 })}
              className="h-2 w-full cursor-pointer appearance-none bg-white/20 accent-[#F5D061]"
            />
            <p className="mt-1.5 font-sans text-[11px] text-white/50">
              Slows and pitches the level soundtrack into a softer cosmic key without changing the
              melody.
            </p>
          </div>

          {/* Mystical Space Echo & Chimes Toggle */}
          <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-4">
            <div>
              <p className="font-semibold text-white">Space Echo &amp; Celestial Chimes</p>
              <p className="mt-0.5 font-sans text-[11px] text-white/50">
                Adds a dreamy stereo tail and sparse in-key star notes to level music.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.mysticalEchoEnabled}
              onClick={() => update({ mysticalEchoEnabled: !settings.mysticalEchoEnabled })}
              className={`shrink-0 border px-3.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                settings.mysticalEchoEnabled
                  ? 'border-[#F5D061] bg-[#F5D061] text-black'
                  : 'border-white/35 bg-black text-white/60 hover:border-white hover:text-white'
              }`}
            >
              {settings.mysticalEchoEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Screen Shake & Hit Flash Toggle */}
          <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-4">
            <div>
              <p className="flex items-center gap-1.5 font-semibold text-white">
                <Zap className="h-3.5 w-3.5 text-[#8CE8FF]" aria-hidden="true" />
                Screen Shake &amp; Hit Flash
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-white/50">
                Disable for a steady camera during impacts and rocket launches.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.screenShakeEnabled}
              onClick={() => update({ screenShakeEnabled: !settings.screenShakeEnabled })}
              className={`shrink-0 border px-3.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                settings.screenShakeEnabled
                  ? 'border-[#8CE8FF] bg-[#8CE8FF] text-black'
                  : 'border-white/35 bg-black text-white/60 hover:border-white hover:text-white'
              }`}
            >
              {settings.screenShakeEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Default Callsign */}
          <div className="border-t border-white/15 pt-4">
            <label
              htmlFor="settings-callsign"
              className="mb-2 flex items-center gap-2 font-semibold text-white"
            >
              <User className="h-3.5 w-3.5 text-white/75" aria-hidden="true" />
              Default Player Callsign
            </label>
            <input
              id="settings-callsign"
              type="text"
              maxLength={10}
              value={callsign}
              onChange={(e) => onChangeCallsign(e.target.value.toUpperCase())}
              onBlur={() => onCommitCallsign(sanitizeCallsign(callsign))}
              placeholder="LAMBO"
              className="w-full border border-white/40 bg-black px-3 py-2 font-mono text-xs font-bold tracking-wider text-white uppercase placeholder:text-white/35 focus:border-white focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-white/50">
              Pre-fills your name on High Scores and Feedback notes (up to 10 characters).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/20 px-5 py-3.5">
          <button
            type="button"
            onClick={onResetSettings}
            className="flex items-center gap-1.5 font-mono text-xs text-white/60 transition-colors hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={onClose}
            className="border-2 border-white bg-white px-5 py-2 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
