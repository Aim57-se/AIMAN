import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio/AudioEngine';
import { BusSelectScreen } from './components/BusSelectScreen';
import { GameplayHud } from './components/GameplayHud';
import { GarageScreen } from './components/GarageScreen';
import { MainMenu } from './components/MainMenu';
import { MissionResultModal, PauseModal, SettingsModal } from './components/Modals';
import { RouteSelectScreen } from './components/RouteSelectScreen';
import { BUS_CATALOG, loadSaveState, MAPS_CATALOG, persistSaveState } from './data/catalog';
import { BusSimulatorCanvas, type BusSimulatorHandle } from './sim/BusSimulatorCanvas';
import type {
  BusSpec,
  GameSettings,
  HudTelemetry,
  MapSpec,
  MissionResult,
  SaveState,
  ScreenId,
  UpgradeKey,
} from './types/game';

const INITIAL_TELEMETRY: HudTelemetry = {
  routeName: 'City Passenger Transport',
  speedKmh: 0,
  gear: 'D',
  cameraLabel: 'CHASE',
  passengers: 0,
  capacity: 40,
  fuel: 100,
  health: 100,
  stopsCompleted: 0,
  totalStops: 4,
  distanceLeft: 100,
  timeRemaining: 180,
  missionStatus: 'Drive to Stop 1',
  reverse: false,
  handbrake: false,
  headlightsOn: true,
};

export default function App() {
  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);

  const simRef = useRef<BusSimulatorHandle | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const activeMapRef = useRef<MapSpec>(
    MAPS_CATALOG.find((m) => m.id === saveState.selectedRouteId) ?? MAPS_CATALOG[0]
  );

  // Sync audio preferences and persist save state on change
  useEffect(() => {
    AudioEngine.setPreferences(saveState.settings.sfx, saveState.settings.bgm);
    persistSaveState(saveState);
  }, [saveState]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
      AudioEngine.dispose();
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const handleToggleSound = useCallback(() => {
    AudioEngine.resume();
    setSaveState((prev) => {
      const nextOn = !(prev.settings.sfx || prev.settings.bgm);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          sfx: nextOn,
          bgm: nextOn,
        },
      };
    });
  }, []);

  const startMission = useCallback((mapSpec: MapSpec) => {
    AudioEngine.resume();
    activeMapRef.current = mapSpec;
    setSaveState((prev) =>
      prev.selectedRouteId === mapSpec.id ? prev : { ...prev, selectedRouteId: mapSpec.id }
    );
    setPauseOpen(false);
    setMissionResult(null);
    setScreen('hud');
    simRef.current?.startMission(mapSpec);
  }, []);

  const handlePlayQuick = useCallback(() => {
    const chosen =
      MAPS_CATALOG.find((m) => m.id === saveState.selectedRouteId) ?? MAPS_CATALOG[0];
    startMission(chosen);
  }, [saveState.selectedRouteId, startMission]);

  const handleSelectOrUnlockBus = useCallback((bus: BusSpec) => {
    AudioEngine.resume();
    setSaveState((prev) => {
      const unlocked = prev.unlockedBuses.includes(bus.id);
      if (unlocked) {
        return { ...prev, selectedBus: bus.id, busColor: null };
      }
      if (prev.coins >= bus.price) {
        AudioEngine.playPassengerChime();
        return {
          ...prev,
          coins: prev.coins - bus.price,
          unlockedBuses: [...prev.unlockedBuses, bus.id],
          selectedBus: bus.id,
          busColor: null,
        };
      }
      return prev;
    });
    window.setTimeout(() => simRef.current?.refreshBusModel(), 0);
  }, []);

  const handleSelectColor = useCallback((hex: number | null) => {
    setSaveState((prev) => ({ ...prev, busColor: hex }));
    window.setTimeout(() => simRef.current?.refreshBusModel(), 0);
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey, price: number) => {
    AudioEngine.resume();
    setSaveState((prev) => {
      const currentLvl = prev.upgrades[key] || 0;
      if (currentLvl >= 3 || prev.coins < price) return prev;
      AudioEngine.playPassengerChime();
      return {
        ...prev,
        coins: prev.coins - price,
        upgrades: {
          ...prev.upgrades,
          [key]: currentLvl + 1,
        },
      };
    });
  }, []);

  const handleSaveSettings = useCallback((nextSettings: GameSettings) => {
    setSaveState((prev) => ({ ...prev, settings: nextSettings }));
    setSettingsOpen(false);
    window.setTimeout(() => simRef.current?.applyAtmosphere(), 0);
  }, []);

  const handleRedLightPenalty = useCallback((amount: number) => {
    setSaveState((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - amount),
    }));
  }, []);

  const handleMissionEnd = useCallback((result: MissionResult) => {
    setMissionResult(result);
    if (result.success) {
      AudioEngine.playPassengerChime();
      setSaveState((prev) => ({
        ...prev,
        coins: prev.coins + result.totalReward,
        points: prev.points + result.pointsEarned,
        missionsCompleted: prev.missionsCompleted + 1,
      }));
    } else if (result.pointsEarned > 0) {
      setSaveState((prev) => ({
        ...prev,
        points: prev.points + result.pointsEarned,
      }));
    }
  }, []);

  const handlePause = useCallback(() => {
    simRef.current?.setMode('paused');
    setPauseOpen(true);
  }, []);

  const handleResume = useCallback(() => {
    setPauseOpen(false);
    simRef.current?.setMode('playing');
  }, []);

  const handleQuitToMenu = useCallback(() => {
    setPauseOpen(false);
    setMissionResult(null);
    simRef.current?.setMode('menu');
    setScreen('menu');
  }, []);

  const soundOn = saveState.settings.sfx || saveState.settings.bgm;
  const activeBusCapacity =
    (BUS_CATALOG.find((b) => b.id === saveState.selectedBus) ?? BUS_CATALOG[0]).capacity;

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* 3D WebGL Viewport */}
      <BusSimulatorCanvas
        ref={simRef}
        saveState={saveState}
        minimapCanvasRef={minimapCanvasRef}
        onTelemetry={setTelemetry}
        onToast={showToast}
        onRedLightPenalty={handleRedLightPenalty}
        onMissionEnd={handleMissionEnd}
        onRequestPause={handlePause}
      />

      {/* Semantic DOM UI Overlay */}
      <div className="relative z-10 min-h-screen w-full pointer-events-none flex flex-col justify-between">
        {screen === 'menu' && (
          <MainMenu
            saveState={saveState}
            onPlayQuick={handlePlayQuick}
            onOpenMissions={() => {
              AudioEngine.resume();
              setScreen('routes');
            }}
            onOpenBuses={() => {
              AudioEngine.resume();
              setScreen('buses');
            }}
            onOpenGarage={() => {
              AudioEngine.resume();
              simRef.current?.setMode('garage');
              setScreen('garage');
            }}
            onOpenSettings={() => {
              AudioEngine.resume();
              setSettingsOpen(true);
            }}
            onToggleSound={handleToggleSound}
          />
        )}

        {screen === 'routes' && (
          <RouteSelectScreen
            coins={saveState.coins}
            selectedRouteId={saveState.selectedRouteId}
            onBack={() => setScreen('menu')}
            onSelectMission={startMission}
          />
        )}

        {screen === 'buses' && (
          <BusSelectScreen
            saveState={saveState}
            onBack={() => setScreen('menu')}
            onSelectOrUnlockBus={handleSelectOrUnlockBus}
          />
        )}

        {screen === 'garage' && (
          <GarageScreen
            saveState={saveState}
            onBack={() => {
              simRef.current?.setMode('menu');
              setScreen('menu');
            }}
            onSelectColor={handleSelectColor}
            onBuyUpgrade={handleBuyUpgrade}
          />
        )}

        {screen === 'hud' && (
          <GameplayHud
            telemetry={{ ...telemetry, capacity: activeBusCapacity }}
            coins={saveState.coins}
            soundOn={soundOn}
            toastMessage={toastMessage}
            minimapCanvasRef={minimapCanvasRef}
            onCycleCamera={() => simRef.current?.cycleCamera()}
            onToggleHeadlights={() => simRef.current?.toggleHeadlights()}
            onToggleSound={handleToggleSound}
            onPause={handlePause}
            onHorn={() => AudioEngine.playHorn()}
            onToggleReverse={() => simRef.current?.toggleReverse()}
            onToggleHandbrake={() => simRef.current?.toggleHandbrake()}
            onTouchInput={(ctrl, pressed) => {
              if (pressed) AudioEngine.resume();
              simRef.current?.setTouchInput(ctrl, pressed);
            }}
          />
        )}
      </div>

      {/* Modals */}
      <SettingsModal
        key={settingsOpen ? 'settings-open' : 'settings-closed'}
        open={settingsOpen}
        settings={saveState.settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <PauseModal
        open={pauseOpen}
        onResume={handleResume}
        onRestart={() => startMission(activeMapRef.current)}
        onQuit={handleQuitToMenu}
      />

      <MissionResultModal
        result={missionResult}
        onMainMenu={handleQuitToMenu}
        onPlayAgain={() => startMission(activeMapRef.current)}
      />
    </div>
  );
}
