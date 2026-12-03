import { useState } from 'react';
import type { GameSettings, MissionResult, TimeMode, WeatherMode } from '../types/game';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onClose: () => void;
  onSave: (next: GameSettings) => void;
}

export function SettingsModal({ open, settings, onClose, onSave }: SettingsModalProps) {
  const [draft, setDraft] = useState<GameSettings>(settings);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/80 p-gutter-md pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface p-gutter-lg max-w-md w-full shadow-2xl">
        <header className="flex items-start justify-between gap-gutter-md mb-gutter-md">
          <div>
            <h2 id="settings-title" className="font-headline text-headline-md text-dark-on-surface">
              Game Settings
            </h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Customize audio, weather, and day/night cycle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container-high text-dark-on-surface hover:border hover:border-dark-primary"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex flex-col gap-gutter-md mb-gutter-lg">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-dark-on-surface">Sound Effects</span>
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, sfx: !d.sfx }))}
              className={`px-gutter-md py-1.5 rounded-full font-label text-label-sm ${
                draft.sfx
                  ? 'bg-dark-primary text-dark-on-primary'
                  : 'bg-dark-surface-container-high text-dark-on-surface-variant'
              }`}
            >
              {draft.sfx ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-dark-on-surface">
              Background Music
            </span>
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, bgm: !d.bgm }))}
              className={`px-gutter-md py-1.5 rounded-full font-label text-label-sm ${
                draft.bgm
                  ? 'bg-dark-primary text-dark-on-primary'
                  : 'bg-dark-surface-container-high text-dark-on-surface-variant'
              }`}
            >
              {draft.bgm ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-gutter-md">
            <label htmlFor="set-weather" className="font-label text-label-lg text-dark-on-surface">
              Weather
            </label>
            <select
              id="set-weather"
              value={draft.weather}
              onChange={(e) =>
                setDraft((d) => ({ ...d, weather: e.target.value as WeatherMode }))
              }
              className="rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-body text-body-md px-3 py-1.5"
            >
              <option value="clear">Clear Sky</option>
              <option value="rain">Rainy</option>
              <option value="fog">Heavy Fog</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-gutter-md">
            <label htmlFor="set-time" className="font-label text-label-lg text-dark-on-surface">
              Day / Night
            </label>
            <select
              id="set-time"
              value={draft.time}
              onChange={(e) => setDraft((d) => ({ ...d, time: e.target.value as TimeMode }))}
              className="rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-body text-body-md px-3 py-1.5"
            >
              <option value="cycle">Dynamic Cycle</option>
              <option value="day">Bright Day</option>
              <option value="sunset">Golden Sunset</option>
              <option value="night">Night</option>
            </select>
          </div>
        </div>

        <footer className="flex justify-end">
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="px-gutter-lg py-2.5 rounded-md bg-dark-primary text-dark-on-primary font-label text-label-lg hover:brightness-110"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}

interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

export function PauseModal({ open, onResume, onRestart, onQuit }: PauseModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/80 p-gutter-md pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface p-gutter-lg max-w-sm w-full shadow-2xl">
        <h2 id="pause-title" className="font-headline text-headline-md text-dark-on-surface mb-gutter-xs">
          Game Paused
        </h2>
        <p className="font-body text-body-md text-dark-on-surface-variant mb-gutter-lg">
          Take a breather or adjust your route.
        </p>
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-md bg-dark-primary text-dark-on-primary font-label text-label-lg"
          >
            Resume Driving
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-lg"
          >
            Restart Mission
          </button>
          <button
            type="button"
            onClick={onQuit}
            className="w-full py-3 rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-dark-error font-label text-label-lg"
          >
            Exit to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface MissionResultModalProps {
  result: MissionResult | null;
  onMainMenu: () => void;
  onPlayAgain: () => void;
}

export function MissionResultModal({
  result,
  onMainMenu,
  onPlayAgain,
}: MissionResultModalProps) {
  if (!result) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/85 p-gutter-md pointer-events-auto"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="result-title"
    >
      <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface p-gutter-lg max-w-md w-full shadow-2xl">
        <div className="flex items-center gap-gutter-sm mb-gutter-sm">
          <span
            className={`material-symbols-outlined text-3xl ${
              result.success ? 'text-dark-tertiary' : 'text-dark-error'
            }`}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            {result.success ? 'emoji_events' : 'warning'}
          </span>
          <h2 id="result-title" className="font-headline text-headline-md text-dark-on-surface">
            {result.success ? 'Mission Complete!' : 'Game Over'}
          </h2>
        </div>

        <p className="font-body text-body-md text-dark-on-surface-variant mb-gutter-md">
          {result.reason}
        </p>

        <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md mb-gutter-lg flex flex-col gap-gutter-xs">
          {result.success ? (
            <>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Route Reward</span>
                <span className="text-dark-secondary">+{result.routeReward} Coins</span>
              </div>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Clean Driving Bonus</span>
                <span className="text-dark-tertiary">+{result.cleanBonus} Coins</span>
              </div>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Traffic Signal Bonus</span>
                <span className="text-dark-tertiary">+{result.signalBonus} Coins</span>
              </div>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Points Earned</span>
                <span className="text-dark-primary">+{result.pointsEarned} Pts</span>
              </div>
              <div className="flex justify-between font-headline text-headline-md pt-1 border-t border-dark-outline-variant tabular-nums">
                <span>Total Earned</span>
                <span className="text-dark-secondary">+{result.totalReward} Coins</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Stops Completed</span>
                <span>
                  {result.stopsCompleted} / {result.totalStops}
                </span>
              </div>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Accidents</span>
                <span className="text-dark-error">{result.accidents}</span>
              </div>
              <div className="flex justify-between font-mono text-mono-sm tabular-nums">
                <span>Points Earned</span>
                <span className="text-dark-primary">+{result.pointsEarned} Pts</span>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onMainMenu}
            className="px-gutter-md py-2.5 rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-lg"
          >
            Main Menu
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="px-gutter-lg py-2.5 rounded-md bg-dark-primary text-dark-on-primary font-label text-label-lg"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
