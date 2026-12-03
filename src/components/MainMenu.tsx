import { BUS_CATALOG, MAPS_CATALOG } from '../data/catalog';
import type { SaveState } from '../types/game';

interface MainMenuProps {
  saveState: SaveState;
  onPlayQuick: () => void;
  onOpenMissions: () => void;
  onOpenBuses: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
}

export function MainMenu({
  saveState,
  onPlayQuick,
  onOpenMissions,
  onOpenBuses,
  onOpenGarage,
  onOpenSettings,
  onToggleSound,
}: MainMenuProps) {
  const activeBus = BUS_CATALOG.find((b) => b.id === saveState.selectedBus) ?? BUS_CATALOG[0];
  const activeRoute =
    MAPS_CATALOG.find((m) => m.id === saveState.selectedRouteId) ?? MAPS_CATALOG[0];
  const soundOn = saveState.settings.sfx || saveState.settings.bgm;

  return (
    <section
      id="screen-main-menu"
      className="pointer-events-auto min-h-screen w-full flex flex-col justify-between p-gutter-md md:p-gutter-lg bg-gradient-to-r from-dark-surface/95 via-dark-surface/85 to-dark-surface/35"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm px-gutter-md py-2 rounded-full bg-dark-surface-container/92 border border-dark-outline-variant">
          <span
            className="material-symbols-outlined text-dark-primary text-xl"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            directions_bus
          </span>
          <span className="font-label text-label-sm text-dark-on-surface-variant whitespace-nowrap">
            {activeBus.name} · {activeRoute.category}
          </span>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-dark-surface-container/92 border border-dark-outline-variant">
            <span
              className="material-symbols-outlined text-dark-secondary text-xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              monetization_on
            </span>
            <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
              {saveState.coins}
            </span>
          </div>

          <button
            id="btn-sound-toggle-menu"
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute Sound' : 'Unmute Sound'}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-surface-container/92 border border-dark-outline-variant text-dark-on-surface transition-transform duration-state-change hover:border-dark-primary active:scale-95"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              {soundOn ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      </header>

      {/* Hero & Menu Actions */}
      <div className="my-auto max-w-md flex flex-col gap-gutter-lg py-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-label text-label-sm text-dark-tertiary uppercase tracking-wider">
            3D Transit &amp; Highway Edition
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-dark-on-surface text-balance">
            Ultimate Bus Simulator 3D
          </h1>
          <p className="font-body text-body-md text-dark-on-surface text-pretty max-w-prose">
            Master realistic bus physics across 6 dynamic routes, pick up passengers, obey traffic
            signals, and expand your fleet.
          </p>
        </div>

        <nav className="flex flex-col gap-gutter-sm max-w-xs" aria-label="Main menu navigation">
          <button
            id="btn-play-game"
            type="button"
            onClick={onPlayQuick}
            className="inline-flex items-center justify-between px-gutter-lg py-3.5 rounded-md bg-dark-primary text-dark-on-primary font-label text-label-lg transition-transform duration-state-change hover:brightness-110 active:scale-95 whitespace-nowrap"
          >
            <span className="flex items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-2xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                play_arrow
              </span>
              <span>Play Game</span>
            </span>
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              id="btn-select-bus"
              type="button"
              onClick={onOpenBuses}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-dark-surface-container-high/92 border border-dark-outline-variant text-dark-on-surface font-label text-label-lg transition-transform duration-state-change hover:border-dark-primary active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-xl text-dark-primary" aria-hidden="true">
                directions_bus
              </span>
              <span>Select Bus</span>
            </button>

            <button
              id="btn-garage"
              type="button"
              onClick={onOpenGarage}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-dark-surface-container-high/92 border border-dark-outline-variant text-dark-on-surface font-label text-label-lg transition-transform duration-state-change hover:border-dark-secondary active:scale-95 whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-xl text-dark-secondary"
                aria-hidden="true"
              >
                build
              </span>
              <span>Garage</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              id="btn-missions"
              type="button"
              onClick={onOpenMissions}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-dark-surface-container-high/92 border border-dark-outline-variant text-dark-on-surface font-label text-label-lg transition-transform duration-state-change hover:border-dark-tertiary active:scale-95 whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-xl text-dark-tertiary"
                aria-hidden="true"
              >
                route
              </span>
              <span>Missions</span>
            </button>

            <button
              id="btn-settings"
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-dark-surface-container-high/92 border border-dark-outline-variant text-dark-on-surface font-label text-label-lg transition-transform duration-state-change hover:border-dark-primary active:scale-95 whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-xl text-dark-on-surface-variant"
                aria-hidden="true"
              >
                settings
              </span>
              <span>Settings</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Footer Controls Hint */}
      <footer className="flex flex-wrap items-center justify-between gap-gutter-sm text-dark-on-surface">
        <div className="flex flex-wrap items-center gap-gutter-md px-gutter-md py-2 rounded-md bg-dark-surface-container/90 border border-dark-outline-variant">
          <span className="font-label text-label-sm">Drive: W A S D / Arrows</span>
          <span className="font-label text-label-sm">Camera: C</span>
          <span className="font-label text-label-sm">Horn: H</span>
          <span className="font-label text-label-sm">Handbrake: Space</span>
        </div>
        <span className="px-gutter-md py-2 rounded-md bg-dark-surface-container/90 border border-dark-outline-variant font-mono text-mono-sm text-dark-on-surface tabular-nums">
          Missions Completed: {saveState.missionsCompleted} · Points: {saveState.points}
        </span>
      </footer>
    </section>
  );
}
