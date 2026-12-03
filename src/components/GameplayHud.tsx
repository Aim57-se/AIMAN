import type { PointerEvent } from 'react';
import type { HudTelemetry } from '../types/game';

interface GameplayHudProps {
  telemetry: HudTelemetry;
  coins: number;
  soundOn: boolean;
  toastMessage: string | null;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onCycleCamera: () => void;
  onToggleHeadlights: () => void;
  onToggleSound: () => void;
  onPause: () => void;
  onHorn: () => void;
  onToggleReverse: () => void;
  onToggleHandbrake: () => void;
  onTouchInput: (control: 'left' | 'right' | 'gas' | 'brake', pressed: boolean) => void;
}

export function GameplayHud({
  telemetry,
  coins,
  soundOn,
  toastMessage,
  minimapCanvasRef,
  onCycleCamera,
  onToggleHeadlights,
  onToggleSound,
  onPause,
  onHorn,
  onToggleReverse,
  onToggleHandbrake,
  onTouchInput,
}: GameplayHudProps) {
  const mins = Math.floor(telemetry.timeRemaining / 60);
  const secs = Math.floor(telemetry.timeRemaining % 60);
  const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progressPct =
    telemetry.totalStops > 0 ? (telemetry.stopsCompleted / telemetry.totalStops) * 100 : 0;

  const bindHold = (control: 'left' | 'right' | 'gas' | 'brake') => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.classList.add('active-press');
      onTouchInput(control, true);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.classList.remove('active-press');
      onTouchInput(control, false);
    },
    onPointerLeave: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.classList.remove('active-press');
      onTouchInput(control, false);
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.classList.remove('active-press');
      onTouchInput(control, false);
    },
  });

  return (
    <section
      id="screen-hud"
      className="pointer-events-none min-h-screen w-full flex flex-col justify-between p-gutter-sm md:p-gutter-md"
    >
      {/* Top HUD Row */}
      <div className="flex items-start justify-between gap-gutter-sm pointer-events-none">
        {/* Top-Left: Mission Progress, Passengers, Fuel, Integrity */}
        <div className="pointer-events-auto flex flex-col gap-gutter-xs max-w-xs w-full">
          <div className="rounded-md bg-dark-surface-container/90 border border-dark-outline-variant p-gutter-sm flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-dark-primary truncate">
                {telemetry.routeName}
              </span>
              <span className="font-mono text-mono-sm text-dark-warning tabular-nums">
                {timerStr}
              </span>
            </div>
            <p className="font-body text-body-md text-dark-on-surface text-pretty">
              {telemetry.missionStatus}
            </p>
            <div className="w-full h-2 rounded-full bg-dark-surface-container-high overflow-hidden">
              <div
                className="h-full bg-dark-tertiary transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-dark-on-surface-variant">
              <span className="font-mono text-mono-sm tabular-nums">
                Stops: {telemetry.stopsCompleted}/{telemetry.totalStops}
              </span>
              <span className="font-mono text-mono-sm tabular-nums">
                {telemetry.distanceLeft}m
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-gutter-xs">
            <div className="rounded-md bg-dark-surface-container/90 border border-dark-outline-variant px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base text-dark-tertiary" aria-hidden="true">
                group
              </span>
              <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
                {telemetry.passengers}/{telemetry.capacity}
              </span>
            </div>
            <div className="rounded-md bg-dark-surface-container/90 border border-dark-outline-variant px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base text-dark-warning" aria-hidden="true">
                local_gas_station
              </span>
              <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
                {telemetry.fuel}%
              </span>
            </div>
            <div className="rounded-md bg-dark-surface-container/90 border border-dark-outline-variant px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base text-dark-error" aria-hidden="true">
                shield
              </span>
              <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
                {telemetry.health}%
              </span>
            </div>
          </div>
        </div>

        {/* Top-Center: Dynamic Alert Toast */}
        {toastMessage && (
          <div className="px-gutter-md py-2 rounded-full bg-dark-surface-container/95 border border-dark-primary text-dark-on-surface shadow-lg">
            <span className="font-label text-label-lg whitespace-nowrap">{toastMessage}</span>
          </div>
        )}

        {/* Top-Right: Coins, Quick Actions, Minimap */}
        <div className="pointer-events-auto flex flex-col items-end gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <div className="flex items-center gap-1 px-gutter-sm py-1.5 rounded-full bg-dark-surface-container/90 border border-dark-outline-variant">
              <span
                className="material-symbols-outlined text-base text-dark-secondary"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                monetization_on
              </span>
              <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
                {coins}
              </span>
            </div>

            <button
              type="button"
              onClick={onCycleCamera}
              aria-label="Change Camera"
              title="Camera (C)"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container/90 border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary active:scale-95"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                videocam
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleHeadlights}
              aria-label="Toggle Headlights"
              title="Headlights (L)"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container/90 border ${
                telemetry.headlightsOn
                  ? 'border-dark-warning text-dark-warning'
                  : 'border-dark-outline-variant text-dark-on-surface-variant'
              } hover:border-dark-primary active:scale-95`}
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                light_mode
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle Sound"
              title="Sound"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container/90 border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary active:scale-95"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {soundOn ? 'volume_up' : 'volume_off'}
              </span>
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause Game"
              title="Pause"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container/90 border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary active:scale-95"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                pause
              </span>
            </button>
          </div>

          <div className="rounded-md bg-dark-surface-container/90 border border-dark-outline-variant p-1.5">
            <canvas
              ref={minimapCanvasRef}
              width={136}
              height={136}
              className="rounded-sm block"
            />
          </div>
        </div>
      </div>

      {/* Bottom HUD Row: Touch Steering + Speedometer + Pedals */}
      <div className="flex items-end justify-between gap-gutter-sm pointer-events-none pb-gutter-xs">
        <div className="pointer-events-auto flex items-end gap-gutter-sm">
          <button
            type="button"
            aria-label="Turn Left"
            {...bindHold('left')}
            className="touch-btn inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-xl bg-dark-surface-container/90 border border-dark-outline-variant text-dark-on-surface transition-transform duration-state-change"
          >
            <span className="material-symbols-outlined text-3xl" aria-hidden="true">
              arrow_back
            </span>
          </button>

          <button
            type="button"
            aria-label="Turn Right"
            {...bindHold('right')}
            className="touch-btn inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-xl bg-dark-surface-container/90 border border-dark-outline-variant text-dark-on-surface transition-transform duration-state-change"
          >
            <span className="material-symbols-outlined text-3xl" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={onHorn}
            aria-label="Bus Horn"
            className="touch-btn inline-flex items-center justify-center w-12 h-12 rounded-full bg-dark-surface-container/90 border border-dark-outline-variant text-dark-secondary transition-transform duration-state-change active:scale-95"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">
              campaign
            </span>
          </button>
        </div>

        {/* Center Speedometer & Gear */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-gutter-md px-gutter-lg py-2.5 rounded-xl bg-dark-surface-container/90 border border-dark-outline-variant">
          <div className="flex flex-col items-center">
            <span className="font-mono text-mono-lg text-dark-on-surface tabular-nums leading-none">
              {telemetry.speedKmh}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">KM/H</span>
          </div>
          <div className="h-8 w-px bg-dark-outline-variant" />
          <div className="flex flex-col items-center">
            <span className="font-mono text-mono-sm text-dark-tertiary">{telemetry.gear}</span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {telemetry.cameraLabel}
            </span>
          </div>
        </div>

        {/* Right Controls: Handbrake, Reverse, Brake, Accelerator */}
        <div className="pointer-events-auto flex items-end gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={onToggleReverse}
              aria-label="Reverse Gear"
              className={`touch-btn inline-flex items-center justify-center w-12 h-10 rounded-md border font-mono text-mono-sm ${
                telemetry.reverse
                  ? 'bg-dark-secondary text-dark-on-secondary border-dark-secondary'
                  : 'bg-dark-surface-container/90 border-dark-outline-variant text-dark-on-surface'
              }`}
            >
              R
            </button>
            <button
              type="button"
              onClick={onToggleHandbrake}
              aria-label="Handbrake"
              className={`touch-btn inline-flex items-center justify-center w-12 h-10 rounded-md border font-mono text-mono-sm ${
                telemetry.handbrake
                  ? 'bg-dark-error text-dark-on-error border-dark-error'
                  : 'bg-dark-surface-container/90 border-dark-outline-variant text-dark-error'
              }`}
            >
              P
            </button>
          </div>

          <button
            type="button"
            aria-label="Brake"
            {...bindHold('brake')}
            className="touch-btn inline-flex flex-col items-center justify-center w-16 h-20 md:w-20 md:h-24 rounded-xl bg-dark-error-container/90 border border-dark-error text-dark-on-error-container transition-transform duration-state-change"
          >
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">
              pan_tool
            </span>
            <span className="font-label text-label-sm">BRAKE</span>
          </button>

          <button
            type="button"
            aria-label="Accelerate"
            {...bindHold('gas')}
            className="touch-btn inline-flex flex-col items-center justify-center w-16 h-24 md:w-20 md:h-28 rounded-xl bg-dark-primary/95 border border-dark-primary-container text-dark-on-primary transition-transform duration-state-change"
          >
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">
              speed
            </span>
            <span className="font-label text-label-sm">GAS</span>
          </button>
        </div>
      </div>
    </section>
  );
}
