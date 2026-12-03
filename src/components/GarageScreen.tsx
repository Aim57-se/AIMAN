import { BUS_CATALOG, PAINT_COLORS, UPGRADES_CATALOG } from '../data/catalog';
import type { SaveState, UpgradeKey } from '../types/game';

interface GarageScreenProps {
  saveState: SaveState;
  onBack: () => void;
  onSelectColor: (hex: number | null) => void;
  onBuyUpgrade: (key: UpgradeKey, price: number) => void;
}

export function GarageScreen({
  saveState,
  onBack,
  onSelectColor,
  onBuyUpgrade,
}: GarageScreenProps) {
  const activeBus = BUS_CATALOG.find((b) => b.id === saveState.selectedBus) ?? BUS_CATALOG[0];

  return (
    <section
      id="screen-garage"
      className="pointer-events-auto min-h-screen w-full flex flex-col justify-between p-gutter-md md:p-gutter-lg bg-gradient-to-t from-dark-surface/95 via-dark-surface/25 to-dark-surface/80"
    >
      <header className="flex items-center justify-between gap-gutter-md">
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
            <h2 className="font-headline text-headline-lg text-dark-on-surface">Bus Garage</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              {activeBus.name} — Custom Paint &amp; Performance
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md max-w-4xl w-full mx-auto mt-auto">
        <article className="rounded-lg bg-dark-surface-container/92 border border-dark-outline-variant p-gutter-md">
          <h3 className="font-title text-title-md text-dark-on-surface mb-gutter-xs">
            Fleet Paint Livery
          </h3>
          <p className="font-body text-body-md text-dark-on-surface-variant mb-gutter-md">
            Apply a custom body color to your active bus.
          </p>
          <div className="flex flex-wrap gap-gutter-sm">
            {PAINT_COLORS.map((pc) => {
              const isCurrent = saveState.busColor === pc.hex;
              return (
                <button
                  key={pc.name}
                  type="button"
                  onClick={() => onSelectColor(pc.hex)}
                  className={`px-3 py-2 rounded-md border ${
                    isCurrent
                      ? 'border-dark-primary bg-dark-surface-container-high'
                      : 'border-dark-outline-variant bg-dark-surface-container-low'
                  } flex items-center gap-2 font-label text-label-sm text-dark-on-surface`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-dark-outline shrink-0"
                    style={{ background: pc.css }}
                  />
                  {pc.name}
                </button>
              );
            })}
          </div>
        </article>

        <article className="rounded-lg bg-dark-surface-container/92 border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-dark-on-surface">Mechanical Upgrades</h3>
          <div className="flex flex-col gap-gutter-sm">
            {UPGRADES_CATALOG.map((u) => {
              const lvl = saveState.upgrades[u.key] || 0;
              const price = u.cost * (lvl + 1);
              const disabled = lvl >= 3 || saveState.coins < price;
              return (
                <div key={u.key} className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <div className="font-label text-label-lg text-dark-on-surface">{u.label}</div>
                    <div className="font-mono text-mono-sm text-dark-tertiary tabular-nums">
                      Level {lvl} / 3
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onBuyUpgrade(u.key, price)}
                    className="px-3 py-1.5 rounded-md bg-dark-secondary text-dark-on-secondary font-label text-label-sm disabled:opacity-40 whitespace-nowrap"
                  >
                    {lvl >= 3 ? 'MAX' : `${price} Coins`}
                  </button>
                </div>
              );
            })}
          </div>
        </article>
      </div>
    </section>
  );
}
