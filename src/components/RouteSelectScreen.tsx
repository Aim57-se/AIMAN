import { MAPS_CATALOG } from '../data/catalog';
import type { MapSpec } from '../types/game';

interface RouteSelectScreenProps {
  coins: number;
  selectedRouteId: string;
  onBack: () => void;
  onSelectMission: (map: MapSpec) => void;
}

export function RouteSelectScreen({
  coins,
  selectedRouteId,
  onBack,
  onSelectMission,
}: RouteSelectScreenProps) {
  return (
    <section
      id="screen-route-select"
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
            <h2 className="font-headline text-headline-lg text-dark-on-surface">
              Select Route &amp; Mission
            </h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Choose an environment and mission objective to begin driving.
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
          <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">{coins}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch max-w-6xl w-full mx-auto">
        {MAPS_CATALOG.map((m) => {
          const isCurrent = m.id === selectedRouteId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMission(m)}
              className={`text-left rounded-lg bg-dark-surface-container border ${
                isCurrent ? 'border-dark-primary' : 'border-dark-outline-variant'
              } p-gutter-md flex flex-col justify-between gap-gutter-md transition-transform duration-state-change hover:border-dark-primary active:scale-95`}
            >
              <div className="w-full">
                <div className="flex items-center justify-between gap-gutter-sm mb-gutter-xs">
                  <span className="font-label text-label-sm text-dark-tertiary">{m.category}</span>
                  <span className="font-label text-label-sm text-dark-secondary whitespace-nowrap">
                    {m.badge}
                  </span>
                </div>
                <h3 className="font-headline text-headline-md text-dark-on-surface mb-gutter-xs">
                  {m.name}
                </h3>
                <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                  {m.mission}
                </p>
              </div>

              <div className="w-full flex items-center justify-between pt-gutter-xs border-t border-dark-outline-variant/50">
                <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                  {Math.floor(m.timeLimit / 60)}m {m.timeLimit % 60}s · +{m.pointsReward} pts
                </span>
                <span className="inline-flex items-center gap-1 font-label text-label-lg text-dark-primary whitespace-nowrap">
                  Drive
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    arrow_forward
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
