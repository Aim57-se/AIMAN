import { BUS_CATALOG } from '../data/catalog';
import type { BusSpec, SaveState } from '../types/game';

interface BusSelectScreenProps {
  saveState: SaveState;
  onBack: () => void;
  onSelectOrUnlockBus: (bus: BusSpec) => void;
}

export function BusSelectScreen({
  saveState,
  onBack,
  onSelectOrUnlockBus,
}: BusSelectScreenProps) {
  return (
    <section
      id="screen-bus-select"
      className="pointer-events-auto min-h-screen w-full flex flex-col p-gutter-md md:p-gutter-lg bg-dark-surface/90 overflow-y-auto"
    >
      <header className="flex items-center justify-between gap-gutter-md mb-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Main Menu"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary active:scale-95"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div>
            <h2 className="font-headline text-headline-lg text-dark-on-surface">Select Bus Fleet</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Unlock new buses using coins earned from completed missions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-dark-surface-container border border-dark-outline-variant">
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
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch max-w-6xl w-full mx-auto">
        {BUS_CATALOG.map((b) => {
          const unlocked = saveState.unlockedBuses.includes(b.id);
          const selected = saveState.selectedBus === b.id;
          const canAfford = saveState.coins >= b.price;
          const hexCss = `#${b.color.toString(16).padStart(6, '0')}`;

          return (
            <article
              key={b.id}
              className={`rounded-lg bg-dark-surface-container border ${
                selected ? 'border-dark-primary' : 'border-dark-outline-variant'
              } p-gutter-md flex flex-col justify-between gap-gutter-md`}
            >
              <div>
                <div className="flex items-center justify-between gap-gutter-sm mb-gutter-xs">
                  <h3 className="font-headline text-headline-md text-dark-on-surface">{b.name}</h3>
                  <span
                    className="w-4 h-4 rounded-full border border-dark-outline-variant shrink-0"
                    style={{ backgroundColor: hexCss }}
                  />
                </div>
                <p className="font-label text-label-sm text-dark-tertiary mb-gutter-xs">
                  {b.subtitle}
                </p>
                <p className="font-body text-body-md text-dark-on-surface-variant mb-gutter-sm">
                  {b.desc}
                </p>
                <div className="grid grid-cols-2 gap-gutter-xs font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                  <span>Top Speed: {b.maxSpeed} km/h</span>
                  <span>Handling: {Math.round(b.handling * 10)}</span>
                </div>
              </div>

              <footer>
                <button
                  type="button"
                  disabled={!unlocked && !canAfford}
                  onClick={() => onSelectOrUnlockBus(b)}
                  className={`w-full py-2.5 px-gutter-md rounded-md font-label text-label-lg transition-transform active:scale-95 whitespace-nowrap ${
                    selected
                      ? 'bg-dark-tertiary text-dark-on-tertiary'
                      : unlocked
                        ? 'bg-dark-primary text-dark-on-primary'
                        : canAfford
                          ? 'bg-dark-secondary text-dark-on-secondary'
                          : 'bg-dark-surface-container-high text-dark-on-surface-variant opacity-60 cursor-not-allowed'
                  }`}
                >
                  {selected
                    ? 'Selected'
                    : unlocked
                      ? 'Select Bus'
                      : `Unlock · ${b.price} Coins`}
                </button>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
