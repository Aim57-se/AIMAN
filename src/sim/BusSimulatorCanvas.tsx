import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioEngine } from '../audio/AudioEngine';
import { BUS_CATALOG, MAPS_CATALOG } from '../data/catalog';
import type {
  CameraLabel,
  GameMode,
  HudTelemetry,
  MapSpec,
  MissionResult,
  SaveState,
} from '../types/game';
import { createBusMesh, type BusUserData } from './busBuilder';
import { buildEnvironment, type BuiltWorld } from './worldBuilder';

const CAM_LABELS: CameraLabel[] = ['CHASE', 'CLOSE', 'COCKPIT', 'ORBIT'];

// Pre-allocated math helpers outside render loop (zero GC)
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _skyTargetColor = new THREE.Color();

export interface BusSimulatorHandle {
  startMission: (mapSpec: MapSpec) => void;
  setMode: (mode: GameMode) => void;
  cycleCamera: () => void;
  toggleReverse: () => void;
  toggleHandbrake: () => void;
  toggleHeadlights: () => void;
  setTouchInput: (control: 'left' | 'right' | 'gas' | 'brake', pressed: boolean) => void;
  refreshBusModel: () => void;
  applyAtmosphere: () => void;
}

interface BusSimulatorCanvasProps {
  saveState: SaveState;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTelemetry: (telemetry: HudTelemetry) => void;
  onToast: (message: string) => void;
  onRedLightPenalty: (amount: number) => void;
  onMissionEnd: (result: MissionResult) => void;
  onRequestPause: () => void;
}

export const BusSimulatorCanvas = forwardRef<BusSimulatorHandle, BusSimulatorCanvasProps>(
  function BusSimulatorCanvas(
    {
      saveState,
      minimapCanvasRef,
      onTelemetry,
      onToast,
      onRedLightPenalty,
      onMissionEnd,
      onRequestPause,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Keep latest props & saveState in refs so WebGL effect mounts strictly once
    const saveRef = useRef(saveState);
    saveRef.current = saveState;

    const callbacksRef = useRef({
      onTelemetry,
      onToast,
      onRedLightPenalty,
      onMissionEnd,
      onRequestPause,
    });
    callbacksRef.current = {
      onTelemetry,
      onToast,
      onRedLightPenalty,
      onMissionEnd,
      onRequestPause,
    };

    const simRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      dirLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rainSystem: THREE.Points;
      rainCount: number;
      playerBus: THREE.Group | null;
      world: BuiltWorld | null;
      maxAnisotropy: number;
      mode: GameMode;
      map: MapSpec;
      x: number;
      z: number;
      heading: number;
      speed: number;
      steerAngle: number;
      reverse: boolean;
      handbrake: boolean;
      headlightsOn: boolean;
      cameraMode: number;
      fuel: number;
      health: number;
      passengers: number;
      currentStopIdx: number;
      stopsCompleted: number;
      timeRemaining: number;
      accidents: number;
      signalViolations: number;
      boardingTimer: number;
      missionStatus: string;
      dayTime: number;
      keys: Record<string, boolean>;
      touch: { left: boolean; right: boolean; gas: boolean; brake: boolean };
    } | null>(null);

    const spawnBusInternal = () => {
      const sim = simRef.current;
      if (!sim) return;
      if (sim.playerBus) {
        sim.scene.remove(sim.playerBus);
        const ud = sim.playerBus.userData as BusUserData | undefined;
        ud?.dispose?.();
      }
      const s = saveRef.current;
      const spec = BUS_CATALOG.find((b) => b.id === s.selectedBus) ?? BUS_CATALOG[0];
      const bus = createBusMesh(spec, s.busColor);
      bus.position.set(sim.x, 0, sim.z);
      bus.rotation.y = sim.heading;
      const ud = bus.userData as BusUserData;
      ud.spotLight.intensity = sim.headlightsOn ? 2.2 : 0;
      sim.scene.add(bus);
      sim.playerBus = bus;
    };

    const applyAtmosphereInternal = () => {
      const sim = simRef.current;
      if (!sim) return;
      const w = saveRef.current.settings.weather;
      sim.rainSystem.visible = w === 'rain';
      const fogDensity = w === 'fog' ? 0.017 : w === 'rain' ? 0.008 : 0.0036;
      if (sim.scene.fog instanceof THREE.FogExp2) {
        sim.scene.fog.density = fogDensity;
      }
    };

    const emitTelemetryNow = (distToStop: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const busSpec =
        BUS_CATALOG.find((b) => b.id === saveRef.current.selectedBus) ?? BUS_CATALOG[0];
      const gear: 'D' | 'R' | 'P' = sim.handbrake ? 'P' : sim.reverse ? 'R' : 'D';
      callbacksRef.current.onTelemetry({
        routeName: sim.map.name,
        speedKmh: Math.round(Math.abs(sim.speed) * 3.6),
        gear,
        cameraLabel: CAM_LABELS[sim.cameraMode],
        passengers: sim.passengers,
        capacity: busSpec.capacity,
        fuel: Math.ceil(sim.fuel),
        health: Math.ceil(sim.health),
        stopsCompleted: sim.stopsCompleted,
        totalStops: sim.world?.busStops.length ?? sim.map.stops,
        distanceLeft: Math.round(distToStop),
        timeRemaining: sim.timeRemaining,
        missionStatus: sim.missionStatus,
        reverse: sim.reverse,
        handbrake: sim.handbrake,
        headlightsOn: sim.headlightsOn,
      });
    };

    useImperativeHandle(ref, () => ({
      startMission(mapSpec: MapSpec) {
        const sim = simRef.current;
        if (!sim) return;
        AudioEngine.resume();

        if (sim.world) {
          sim.scene.remove(sim.world.worldGroup);
          sim.world.dispose();
        }
        sim.world = buildEnvironment(mapSpec, sim.maxAnisotropy);
        sim.scene.add(sim.world.worldGroup);

        sim.map = mapSpec;
        sim.mode = 'playing';
        sim.x = 3.2;
        sim.z = -12;
        sim.heading = 0;
        sim.speed = 0;
        sim.steerAngle = 0;
        sim.reverse = false;
        sim.handbrake = false;
        sim.fuel = 100;
        sim.health = 100;
        sim.passengers = 0;
        sim.currentStopIdx = 0;
        sim.stopsCompleted = 0;
        sim.timeRemaining = mapSpec.timeLimit;
        sim.accidents = 0;
        sim.signalViolations = 0;
        sim.boardingTimer = 0;

        const firstStop = sim.world.busStops[0];
        sim.missionStatus = firstStop ? `Drive to ${firstStop.label}` : 'Follow Route';

        spawnBusInternal();
        applyAtmosphereInternal();

        const dist = firstStop ? Math.hypot(sim.x - firstStop.x, sim.z - firstStop.z) : 0;
        emitTelemetryNow(dist);
        callbacksRef.current.onToast(`Mission Started: ${mapSpec.name}`);
      },

      setMode(mode: GameMode) {
        const sim = simRef.current;
        if (!sim) return;
        sim.mode = mode;
        if (mode !== 'playing') {
          AudioEngine.updateEngine(0, false, 0);
        }
        if (mode === 'menu' || mode === 'garage') {
          sim.x = 3.2;
          sim.z = -12;
          sim.heading = 0;
          if (sim.playerBus) {
            sim.playerBus.position.set(sim.x, 0, sim.z);
            sim.playerBus.rotation.y = sim.heading;
          }
        }
      },

      cycleCamera() {
        const sim = simRef.current;
        if (!sim) return;
        sim.cameraMode = (sim.cameraMode + 1) % 4;
        emitTelemetryNow(0);
      },

      toggleReverse() {
        const sim = simRef.current;
        if (!sim) return;
        sim.reverse = !sim.reverse;
        emitTelemetryNow(0);
      },

      toggleHandbrake() {
        const sim = simRef.current;
        if (!sim) return;
        sim.handbrake = !sim.handbrake;
        emitTelemetryNow(0);
      },

      toggleHeadlights() {
        const sim = simRef.current;
        if (!sim) return;
        sim.headlightsOn = !sim.headlightsOn;
        if (sim.playerBus) {
          const ud = sim.playerBus.userData as BusUserData;
          ud.spotLight.intensity = sim.headlightsOn ? 2.2 : 0;
          ud.headMat.color.setHex(sim.headlightsOn ? 0xfef08a : 0x475569);
        }
        emitTelemetryNow(0);
      },

      setTouchInput(control, pressed) {
        const sim = simRef.current;
        if (!sim) return;
        sim.touch[control] = pressed;
      },

      refreshBusModel() {
        spawnBusInternal();
      },

      applyAtmosphere() {
        applyAtmosphereInternal();
      },
    }));

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      // Software WebGL probe
      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement('canvas').getContext('webgl2');
          if (!probe) return true;
          const ext = probe.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
          const gpu = String(probe.getParameter(param));
          probe.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return false;
        }
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.setAttribute('aria-label', '3D Bus Simulator Viewport');

      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1536);
      scene.fog = new THREE.FogExp2(0x0b1536, 0.004);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 500);
      camera.position.set(0, 6, 14);

      // Warm/Cool Lighting Rig
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.88);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
      dirLight.position.set(40, 70, 30);
      dirLight.castShadow = !isSoftwareGl;
      dirLight.shadow.mapSize.width = 1024;
      dirLight.shadow.mapSize.height = 1024;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 180;
      const d = 55;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
      dirLight.shadow.normalBias = 0.02;
      scene.add(dirLight);
      scene.add(dirLight.target);

      // Rain Particles
      const rainCount = 850;
      const rainGeo = new THREE.BufferGeometry();
      const rainPositions = new Float32Array(rainCount * 3);
      for (let i = 0; i < rainCount; i++) {
        rainPositions[i * 3] = (Math.random() - 0.5) * 90;
        rainPositions[i * 3 + 1] = Math.random() * 40;
        rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      }
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.22,
        transparent: true,
        opacity: 0.65,
      });
      const rainSystem = new THREE.Points(rainGeo, rainMat);
      rainSystem.visible = false;
      scene.add(rainSystem);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const initialMap =
        MAPS_CATALOG.find((m) => m.id === saveRef.current.selectedRouteId) ?? MAPS_CATALOG[0];
      const initialWorld = buildEnvironment(initialMap, maxAnisotropy);
      scene.add(initialWorld.worldGroup);

      simRef.current = {
        scene,
        camera,
        renderer,
        dirLight,
        hemiLight,
        rainSystem,
        rainCount,
        playerBus: null,
        world: initialWorld,
        maxAnisotropy,
        mode: 'menu',
        map: initialMap,
        x: 3.2,
        z: -12,
        heading: 0,
        speed: 0,
        steerAngle: 0,
        reverse: false,
        handbrake: false,
        headlightsOn: true,
        cameraMode: 0,
        fuel: 100,
        health: 100,
        passengers: 0,
        currentStopIdx: 0,
        stopsCompleted: 0,
        timeRemaining: initialMap.timeLimit,
        accidents: 0,
        signalViolations: 0,
        boardingTimer: 0,
        missionStatus: 'Ready',
        dayTime: 0.25,
        keys: {},
        touch: { left: false, right: false, gas: false, brake: false },
      };

      spawnBusInternal();
      applyAtmosphereInternal();

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Keyboard Listeners
      const handleKeyDown = (e: KeyboardEvent) => {
        const sim = simRef.current;
        if (!sim) return;
        sim.keys[e.code] = true;
        if (sim.mode === 'playing') {
          if (e.code === 'KeyC') {
            sim.cameraMode = (sim.cameraMode + 1) % 4;
            emitTelemetryNow(0);
          } else if (e.code === 'KeyH') {
            AudioEngine.playHorn();
          } else if (e.code === 'KeyR') {
            sim.reverse = !sim.reverse;
            emitTelemetryNow(0);
          } else if (e.code === 'KeyL') {
            sim.headlightsOn = !sim.headlightsOn;
            if (sim.playerBus) {
              const ud = sim.playerBus.userData as BusUserData;
              ud.spotLight.intensity = sim.headlightsOn ? 2.2 : 0;
              ud.headMat.color.setHex(sim.headlightsOn ? 0xfef08a : 0x475569);
            }
            emitTelemetryNow(0);
          } else if (e.code === 'Space') {
            e.preventDefault();
            sim.handbrake = !sim.handbrake;
            emitTelemetryNow(0);
          } else if (e.code === 'Escape') {
            callbacksRef.current.onRequestPause();
          }
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        const sim = simRef.current;
        if (sim) sim.keys[e.code] = false;
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);

      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };
      window.addEventListener('resize', handleResize);

      // Minimap draw helper
      const drawMinimap = () => {
        const mmCanvas = minimapCanvasRef.current;
        const sim = simRef.current;
        if (!mmCanvas || !sim || !sim.world) return;
        const mmCtx = mmCanvas.getContext('2d');
        if (!mmCtx) return;

        const w = mmCanvas.width;
        const h = mmCanvas.height;
        mmCtx.fillStyle = '#08092F';
        mmCtx.fillRect(0, 0, w, h);

        const toMM = (wx: number, wz: number) => ({
          x: ((wx + 30) / 280) * w,
          y: ((wz + 250) / 280) * h,
        });

        // Road loop
        mmCtx.strokeStyle = '#475569';
        mmCtx.lineWidth = 6;
        mmCtx.beginPath();
        const p0 = toMM(0, 0);
        const p1 = toMM(0, -220);
        const p2 = toMM(220, -220);
        const p3 = toMM(220, 0);
        mmCtx.moveTo(p0.x, p0.y);
        mmCtx.lineTo(p1.x, p1.y);
        mmCtx.lineTo(p2.x, p2.y);
        mmCtx.lineTo(p3.x, p3.y);
        mmCtx.closePath();
        mmCtx.stroke();

        // Traffic lights indicators
        sim.world.trafficLights.forEach((tl) => {
          const tp = toMM(tl.x, tl.z);
          mmCtx.fillStyle = tl.state === 'green' ? '#22c55e' : '#ef4444';
          mmCtx.fillRect(tp.x - 2, tp.y - 2, 4, 4);
        });

        // Bus stops
        sim.world.busStops.forEach((s, idx) => {
          const sp = toMM(s.x, s.z);
          mmCtx.fillStyle = s.completed
            ? '#64748b'
            : idx === sim.currentStopIdx
              ? '#10b981'
              : '#fbbf24';
          mmCtx.beginPath();
          mmCtx.arc(sp.x, sp.y, idx === sim.currentStopIdx ? 5 : 3.5, 0, Math.PI * 2);
          mmCtx.fill();
        });

        // Player bus
        const bp = toMM(sim.x, sim.z);
        mmCtx.save();
        mmCtx.translate(bp.x, bp.y);
        mmCtx.rotate(-sim.heading);
        mmCtx.fillStyle = '#94AAFF';
        mmCtx.fillRect(-3.5, -5.5, 7, 11);
        mmCtx.restore();
      };

      const finishMission = (success: boolean, reason: string) => {
        const sim = simRef.current;
        if (!sim || !sim.world) return;
        sim.mode = 'gameover';
        AudioEngine.updateEngine(0, false, 0);

        const cleanBonus = success && sim.accidents === 0 ? 100 : 0;
        const signalBonus = success && sim.signalViolations === 0 ? 60 : 0;
        const totalReward = success ? sim.map.reward + cleanBonus + signalBonus : 0;
        const pointsEarned = success
          ? sim.map.pointsReward + (sim.accidents === 0 ? 200 : 0) + (sim.signalViolations === 0 ? 120 : 0)
          : sim.stopsCompleted * 50;

        callbacksRef.current.onMissionEnd({
          success,
          reason,
          mapName: sim.map.name,
          routeReward: sim.map.reward,
          cleanBonus,
          signalBonus,
          totalReward,
          pointsEarned,
          stopsCompleted: sim.stopsCompleted,
          totalStops: sim.world.busStops.length,
          accidents: sim.accidents,
        });
      };

      // Animation Loop with Software-WebGL afterDraw Pacing
      let frameId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let lastHudPush = 0;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const updateDayNight = (dt: number) => {
        const sim = simRef.current;
        if (!sim) return;
        const settingsTime = saveRef.current.settings.time;
        let t = sim.dayTime;
        if (sim.map.defaultNight || settingsTime === 'night') {
          t = 0.92;
        } else if (settingsTime === 'day') {
          t = 0.25;
        } else if (settingsTime === 'sunset') {
          t = 0.55;
        } else {
          sim.dayTime = (sim.dayTime + dt * 0.006) % 1;
          t = sim.dayTime;
        }

        const isNight = t > 0.65 || t < 0.1;
        const hex = isNight ? 0x070b22 : t > 0.48 ? 0xf97316 : sim.map.skyDay || 0x60a5fa;
        _skyTargetColor.setHex(hex);
        if (sim.scene.background instanceof THREE.Color) {
          sim.scene.background.lerp(_skyTargetColor, 0.05);
          if (sim.scene.fog instanceof THREE.FogExp2) {
            sim.scene.fog.color.copy(sim.scene.background);
          }
        }
        sim.hemiLight.intensity = isNight ? 0.38 : 0.9;
        sim.dirLight.intensity = isNight ? 0.28 : 1.15;
      };

      const updateGameplay = (dt: number, now: number) => {
        const sim = simRef.current;
        if (!sim || !sim.world || !sim.playerBus) return;

        const s = saveRef.current;
        const busSpec = BUS_CATALOG.find((b) => b.id === s.selectedBus) ?? BUS_CATALOG[0];
        const engineBoost = 1 + (s.upgrades.engine || 0) * 0.1;
        const brakeBoost = 1 + (s.upgrades.brakes || 0) * 0.12;
        const fuelEco = 1 - (s.upgrades.fuel || 0) * 0.15;

        const gasPressed = Boolean(sim.keys['KeyW'] || sim.keys['ArrowUp'] || sim.touch.gas);
        const brakePressed = Boolean(sim.keys['KeyS'] || sim.keys['ArrowDown'] || sim.touch.brake);
        const leftPressed = Boolean(sim.keys['KeyA'] || sim.keys['ArrowLeft'] || sim.touch.left);
        const rightPressed = Boolean(sim.keys['KeyD'] || sim.keys['ArrowRight'] || sim.touch.right);

        const maxSpeedMs = (busSpec.maxSpeed * engineBoost) / 3.6;

        // Acceleration & Braking
        if (sim.handbrake) {
          if (Math.abs(sim.speed) > 2.5) {
            AudioEngine.playBrakeHiss(Math.abs(sim.speed) / maxSpeedMs);
          }
          sim.speed *= Math.max(0, 1 - 6 * dt);
        } else if (gasPressed) {
          const dir = sim.reverse ? -1 : 1;
          sim.speed += dir * busSpec.accel * engineBoost * 0.55 * dt;
          sim.fuel = Math.max(0, sim.fuel - 0.55 * fuelEco * dt);
        } else if (brakePressed) {
          if (Math.abs(sim.speed) > 0.3) {
            if (Math.abs(sim.speed) > 3.5) {
              AudioEngine.playBrakeHiss(Math.abs(sim.speed) / maxSpeedMs);
            }
            sim.speed -= Math.sign(sim.speed) * busSpec.brakePower * brakeBoost * 0.65 * dt;
          } else {
            sim.speed = 0;
          }
        } else {
          sim.speed *= Math.max(0, 1 - 1.15 * dt);
        }

        sim.speed = Math.max(-maxSpeedMs * 0.35, Math.min(maxSpeedMs, sim.speed));

        const busUd = sim.playerBus.userData as BusUserData;
        busUd.brakeMat.color.setHex(brakePressed || sim.handbrake ? 0xff1e1e : 0x7f1d1d);

        // Steering
        const targetSteer = (leftPressed ? 1 : 0) - (rightPressed ? 1 : 0);
        sim.steerAngle += (targetSteer * 0.55 - sim.steerAngle) * Math.min(1, 10 * dt);
        if (Math.abs(sim.speed) > 0.2) {
          const turnFactor = (sim.speed / 12) * busSpec.handling * 0.65;
          sim.heading += sim.steerAngle * turnFactor * dt;
        }

        // Position Integration
        const prevX = sim.x;
        const prevZ = sim.z;
        sim.x -= Math.sin(sim.heading) * sim.speed * dt;
        sim.z -= Math.cos(sim.heading) * sim.speed * dt;

        // World bounds
        if (sim.x < -30 || sim.x > 250 || sim.z > 30 || sim.z < -250) {
          sim.x = prevX;
          sim.z = prevZ;
          sim.speed *= -0.3;
        }

        // Building & pier collisions
        const cols = sim.world.colliders;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (Math.abs(sim.x - c.x) < c.hw + 1.5 && Math.abs(sim.z - c.z) < c.hd + 1.5) {
            sim.x = prevX;
            sim.z = prevZ;
            if (Math.abs(sim.speed) > 3) {
              sim.health = Math.max(0, sim.health - 12);
              sim.accidents += 1;
              AudioEngine.playCrash();
              callbacksRef.current.onToast('Collision! Watch out for buildings.');
            }
            sim.speed *= -0.25;
            break;
          }
        }

        // Apply Bus Transform & Wheels
        sim.playerBus.position.set(sim.x, 0, sim.z);
        sim.playerBus.rotation.y = sim.heading;
        busUd.wheels.forEach((w) => {
          w.spinMesh.rotation.x -= sim.speed * dt * 1.4;
          if (w.isFront) w.pivot.rotation.y = sim.steerAngle * 0.65;
        });

        // Directional shadow anchor
        sim.dirLight.position.set(sim.x + 40, 70, sim.z + 30);
        sim.dirLight.target.position.set(sim.x, 0, sim.z);

        // Smooth Camera Choreography (zero GC)
        const sinH = Math.sin(sim.heading);
        const cosH = Math.cos(sim.heading);
        if (sim.cameraMode === 0) {
          _camTarget.set(sim.x + sinH * 14, 5.8, sim.z + cosH * 14);
          sim.camera.position.lerp(_camTarget, Math.min(1, 8 * dt));
          _camLook.set(sim.x - sinH * 6, 1.8, sim.z - cosH * 6);
          sim.camera.lookAt(_camLook);
        } else if (sim.cameraMode === 1) {
          _camTarget.set(sim.x + sinH * 9.5, 4.0, sim.z + cosH * 9.5);
          sim.camera.position.lerp(_camTarget, Math.min(1, 10 * dt));
          _camLook.set(sim.x - sinH * 8, 1.6, sim.z - cosH * 8);
          sim.camera.lookAt(_camLook);
        } else if (sim.cameraMode === 2) {
          sim.camera.position.set(sim.x - sinH * 3.8, 2.35, sim.z - cosH * 3.8);
          _camLook.set(sim.x - sinH * 24, 1.9, sim.z - cosH * 24);
          sim.camera.lookAt(_camLook);
        } else {
          const oa = now * 0.0005;
          sim.camera.position.set(sim.x + Math.sin(oa) * 16, 8.5, sim.z + Math.cos(oa) * 16);
          _camLook.set(sim.x, 1.5, sim.z);
          sim.camera.lookAt(_camLook);
        }

        // Dynamic FOV widening with speed
        const speedRatio = Math.min(1, Math.abs(sim.speed) / Math.max(1, maxSpeedMs));
        const targetFov = 60 + speedRatio * 7;
        if (Math.abs(sim.camera.fov - targetFov) > 0.05) {
          sim.camera.fov = THREE.MathUtils.lerp(sim.camera.fov, targetFov, Math.min(1, 5 * dt));
          sim.camera.updateProjectionMatrix();
        }

        // AI Traffic & Nearby Traffic Ambience
        let closestTraffic = 999;
        sim.world.aiVehicles.forEach((v) => {
          const stepDist = v.speed * dt;
          if (v.leg === 0) {
            v.mesh.position.z -= stepDist;
            if (v.mesh.position.z < -220) v.mesh.position.z = 0;
          } else if (v.leg === 1) {
            v.mesh.position.x += stepDist;
            if (v.mesh.position.x > 220) v.mesh.position.x = 0;
          } else if (v.leg === 2) {
            v.mesh.position.z += stepDist;
            if (v.mesh.position.z > 0) v.mesh.position.z = -220;
          } else {
            v.mesh.position.x -= stepDist;
            if (v.mesh.position.x < 0) v.mesh.position.x = 220;
          }

          const dist = Math.hypot(sim.x - v.mesh.position.x, sim.z - v.mesh.position.z);
          if (dist < closestTraffic) closestTraffic = dist;
          if (dist < 3.4) {
            if (Math.abs(sim.speed) > 2.5) {
              sim.health = Math.max(0, sim.health - 15);
              sim.accidents += 1;
              AudioEngine.playCrash();
              callbacksRef.current.onToast('Traffic Collision! -15% Integrity');
            }
            sim.speed *= -0.3;
          }
        });

        const trafficFactor = closestTraffic < 30 ? 1 - closestTraffic / 30 : 0;
        AudioEngine.updateEngine(sim.speed / maxSpeedMs, true, trafficFactor);

        // Pedestrians
        sim.world.pedestrians.forEach((p) => {
          p.mesh.position.z += p.dir * 1.4 * dt;
          if (Math.abs(p.mesh.position.z - p.baseZ) > 12) p.dir *= -1;
        });

        // Traffic Lights Cycle & Red Light Check
        sim.world.trafficLights.forEach((tl) => {
          tl.timer += dt;
          if (tl.timer > 8) {
            tl.timer = 0;
            tl.state = tl.state === 'green' ? 'red' : 'green';
            tl.bulb.material.color.setHex(tl.state === 'green' ? 0x22c55e : 0xef4444);
            tl.penalized = false;
          }
          const dtl = Math.hypot(sim.x - tl.x, sim.z - tl.z);
          if (dtl < 8 && tl.state === 'red' && Math.abs(sim.speed) > 4 && !tl.penalized) {
            tl.penalized = true;
            sim.signalViolations += 1;
            callbacksRef.current.onRedLightPenalty(25);
            callbacksRef.current.onToast('Red Light Violation! -25 Coins');
          }
        });

        // Passenger Pickup & Drop-off at Active Bus Stop
        const stops = sim.world.busStops;
        const activeStop = stops[sim.currentStopIdx];
        let distToStop = 0;
        if (activeStop) {
          distToStop = Math.hypot(sim.x - activeStop.x, sim.z - activeStop.z);
          activeStop.ring.rotation.z += dt * 1.5;

          const isFinalStop = sim.currentStopIdx === stops.length - 1;
          if (distToStop < 5.5 && Math.abs(sim.speed) < 2.2) {
            sim.boardingTimer += dt;
            sim.missionStatus = isFinalStop
              ? `Dropping off at ${activeStop.label}...`
              : `Boarding at ${activeStop.label}...`;
            if (sim.boardingTimer >= 1.2) {
              activeStop.completed = true;
              activeStop.ring.material.color.setHex(0x64748b);
              activeStop.paxGroup.visible = false;
              sim.stopsCompleted += 1;
              sim.currentStopIdx += 1;
              sim.boardingTimer = 0;
              if (isFinalStop) {
                sim.passengers = 0;
              } else {
                sim.passengers = Math.min(busSpec.capacity, sim.passengers + 9);
              }
              sim.fuel = Math.min(100, sim.fuel + 15);
              AudioEngine.playPassengerChime();

              if (sim.stopsCompleted >= stops.length) {
                emitTelemetryNow(0);
                finishMission(
                  true,
                  `Delivered all passengers safely across ${stops.length} stops on ${sim.map.name}!`
                );
                return;
              } else {
                const nextStop = stops[sim.currentStopIdx];
                callbacksRef.current.onToast(`Passengers Boarded! Next: ${nextStop.label}`);
              }
            }
          } else {
            sim.boardingTimer = 0;
            sim.missionStatus = isFinalStop
              ? `Drop off passengers at ${activeStop.label}`
              : `Drive to ${activeStop.label}`;
          }
        }

        // Timer & Fail Conditions
        sim.timeRemaining = Math.max(0, sim.timeRemaining - dt);
        if (sim.health <= 0) {
          emitTelemetryNow(distToStop);
          finishMission(false, 'Your bus sustained too much damage.');
          return;
        }
        if (sim.fuel <= 0) {
          emitTelemetryNow(distToStop);
          finishMission(false, 'Your bus ran out of fuel before reaching the terminal.');
          return;
        }
        if (sim.timeRemaining <= 0) {
          emitTelemetryNow(distToStop);
          finishMission(false, 'Time expired before completing all route stops.');
          return;
        }

        if (now - lastHudPush > 66) {
          lastHudPush = now;
          emitTelemetryNow(distToStop);
        }
        drawMinimap();
      };

      const tick = () => {
        if (disposed) return;
        const sim = simRef.current;
        if (!sim) return;

        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        updateDayNight(dt);

        // Animate Rain
        if (sim.rainSystem.visible) {
          const posAttr = sim.rainSystem.geometry.attributes.position as THREE.BufferAttribute;
          const pos = posAttr.array as Float32Array;
          for (let i = 0; i < sim.rainCount; i++) {
            pos[i * 3 + 1] -= 28 * dt;
            if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 40;
          }
          posAttr.needsUpdate = true;
          sim.rainSystem.position.set(sim.x, 0, sim.z);
        }

        if (sim.mode === 'menu' || sim.mode === 'garage') {
          const angle = now * 0.00035;
          const dist = sim.mode === 'garage' ? 11.5 : 13.5;
          if (sim.playerBus) {
            sim.camera.position.set(
              sim.playerBus.position.x + Math.sin(angle) * dist,
              4.2,
              sim.playerBus.position.z + Math.cos(angle) * dist
            );
            _camLook.set(sim.playerBus.position.x, 1.6, sim.playerBus.position.z);
            sim.camera.lookAt(_camLook);
          }
        } else if (sim.mode === 'playing') {
          updateGameplay(dt, now);
        }

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        if (simRef.current?.playerBus) {
          const ud = simRef.current.playerBus.userData as BusUserData | undefined;
          ud?.dispose?.();
        }
        simRef.current?.world?.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        envTex.dispose();
        renderer.dispose();
      };
    }, [minimapCanvasRef]);

    return (
      <div className="fixed inset-0 w-full h-full z-0">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/95 text-dark-on-surface p-6">
            <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-6 max-w-sm text-center">
              <p className="font-headline text-headline-md mb-2">Restoring 3D Graphics</p>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Your WebGL context was interrupted and is recovering automatically.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
