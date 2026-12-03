export type BusId = 'city' | 'school' | 'luxury' | 'double' | 'electric';
export type UpgradeKey = 'engine' | 'brakes' | 'fuel';
export type WeatherMode = 'clear' | 'rain' | 'fog';
export type TimeMode = 'cycle' | 'day' | 'sunset' | 'night';
export type ScreenId = 'menu' | 'routes' | 'buses' | 'garage' | 'hud';
export type GameMode = 'menu' | 'garage' | 'playing' | 'paused' | 'gameover';
export type CameraLabel = 'CHASE' | 'CLOSE' | 'COCKPIT' | 'ORBIT';

export interface BusSpec {
  id: BusId;
  name: string;
  subtitle: string;
  price: number;
  color: number;
  accent: number;
  length: number;
  width: number;
  height: number;
  doubleDecker: boolean;
  maxSpeed: number;
  accel: number;
  brakePower: number;
  handling: number;
  capacity: number;
  desc: string;
}

export interface PaintColor {
  name: string;
  hex: number | null;
  css: string;
}

export interface UpgradeSpec {
  key: UpgradeKey;
  label: string;
  cost: number;
}

export interface MapSpec {
  id: string;
  name: string;
  category: string;
  mission: string;
  stops: number;
  timeLimit: number;
  reward: number;
  pointsReward: number;
  theme: 'city' | 'village' | 'mountain' | 'highway' | 'airport' | 'night';
  skyDay: number;
  groundColor: number;
  roadWidth: number;
  trafficCount: number;
  pedCount: number;
  defaultNight: boolean;
  badge: string;
}

export interface GameSettings {
  sfx: boolean;
  bgm: boolean;
  weather: WeatherMode;
  time: TimeMode;
}

export interface SaveState {
  coins: number;
  points: number;
  unlockedBuses: BusId[];
  selectedBus: BusId;
  selectedRouteId: string;
  busColor: number | null;
  upgrades: Record<UpgradeKey, number>;
  missionsCompleted: number;
  settings: GameSettings;
}

export interface HudTelemetry {
  routeName: string;
  speedKmh: number;
  gear: 'D' | 'R' | 'P';
  cameraLabel: CameraLabel;
  passengers: number;
  capacity: number;
  fuel: number;
  health: number;
  stopsCompleted: number;
  totalStops: number;
  distanceLeft: number;
  timeRemaining: number;
  missionStatus: string;
  reverse: boolean;
  handbrake: boolean;
  headlightsOn: boolean;
}

export interface MissionResult {
  success: boolean;
  reason: string;
  mapName: string;
  routeReward: number;
  cleanBonus: number;
  signalBonus: number;
  totalReward: number;
  pointsEarned: number;
  stopsCompleted: number;
  totalStops: number;
  accidents: number;
}
