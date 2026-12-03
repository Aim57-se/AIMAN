import * as THREE from 'three';
import type { BusSpec } from '../types/game';

export interface BusWheelRig {
  pivot: THREE.Group;
  spinMesh: THREE.Group;
  isFront: boolean;
}

export interface BusUserData {
  wheels: BusWheelRig[];
  brakeMat: THREE.MeshBasicMaterial;
  headMat: THREE.MeshBasicMaterial;
  spotLight: THREE.SpotLight;
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBusMesh(busSpec: BusSpec, overrideColor: number | null): THREE.Group {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const bodyColor = overrideColor !== null ? overrideColor : busSpec.color;
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    })
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: busSpec.accent,
      roughness: 0.38,
      metalness: 0.35,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.8,
      metalness: 0.15,
    })
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
    })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.25,
      metalness: 0.85,
    })
  );

  const L = busSpec.length;
  const W = busSpec.width;
  const H = busSpec.height;

  // Soft contact shadow plane directly beneath bus
  const shadowTex = track(createContactShadowTexture());
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const shadowGeo = track(new THREE.PlaneGeometry(W * 1.45, L * 1.18));
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // Lower skirt & bumpers
  const bumperGeo = track(new THREE.BoxGeometry(W + 0.08, 0.32, 0.36));
  const frontBumper = new THREE.Mesh(bumperGeo, trimMat);
  frontBumper.position.set(0, 0.45, -L / 2 - 0.08);
  const rearBumper = new THREE.Mesh(bumperGeo, trimMat);
  rearBumper.position.set(0, 0.45, L / 2 + 0.08);
  group.add(frontBumper, rearBumper);

  // Main chassis body
  const chassisH = busSpec.doubleDecker ? H - 1.25 : H - 0.55;
  const chassisGeo = track(new THREE.BoxGeometry(W, chassisH, L));
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.y = 0.55 + chassisH / 2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Upper deck for double-decker bus
  if (busSpec.doubleDecker) {
    const upperGeo = track(new THREE.BoxGeometry(W - 0.06, 1.35, L - 0.3));
    const upperDeck = new THREE.Mesh(upperGeo, bodyMat);
    upperDeck.position.set(0, 0.55 + chassisH + 0.65, 0.05);
    upperDeck.castShadow = true;
    group.add(upperDeck);

    const upperWinGeo = track(new THREE.BoxGeometry(W - 0.02, 0.82, L * 0.84));
    const upperWin = new THREE.Mesh(upperWinGeo, glassMat);
    upperWin.position.set(0, 0.55 + chassisH + 0.68, 0.05);
    group.add(upperWin);
  }

  // Accent livery stripe
  const stripeGeo = track(new THREE.BoxGeometry(W + 0.04, 0.22, L + 0.02));
  const stripe = new THREE.Mesh(stripeGeo, accentMat);
  stripe.position.y = 1.25;
  group.add(stripe);

  // Roof cap & HVAC units
  const roofH = busSpec.doubleDecker ? H + 0.65 : H;
  const hvacGeo = track(new THREE.BoxGeometry(W * 0.52, 0.24, L * 0.22));
  const hvac = new THREE.Mesh(hvacGeo, accentMat);
  hvac.position.set(0, roofH + 0.1, -L * 0.15);
  group.add(hvac);

  // EV rooftop battery pod
  if (busSpec.id === 'electric') {
    const podGeo = track(new THREE.BoxGeometry(W * 0.7, 0.34, L * 0.5));
    const pod = new THREE.Mesh(podGeo, accentMat);
    pod.position.set(0, H + 0.15, 0.4);
    group.add(pod);
  }

  // Panoramic windshield
  const wsGeo = track(new THREE.BoxGeometry(W - 0.22, 1.15, 0.1));
  const windshield = new THREE.Mesh(wsGeo, glassMat);
  windshield.position.set(0, 2.0, -L / 2 - 0.02);
  group.add(windshield);

  // Side windows strip
  const sideWinGeo = track(new THREE.BoxGeometry(W + 0.03, 0.95, L * 0.78));
  const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
  sideWin.position.set(0, 2.1, 0.2);
  group.add(sideWin);

  // Side mirrors
  const mirrorArmGeo = track(new THREE.BoxGeometry(0.28, 0.06, 0.06));
  const mirrorHeadGeo = track(new THREE.BoxGeometry(0.14, 0.34, 0.18));
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(mirrorArmGeo, trimMat);
    arm.position.set(side * (W / 2 + 0.12), 2.15, -L / 2 + 0.2);
    const mirror = new THREE.Mesh(mirrorHeadGeo, trimMat);
    mirror.position.set(side * (W / 2 + 0.24), 2.02, -L / 2 + 0.2);
    group.add(arm, mirror);
  });

  // LED Route Sign
  const ledMat = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  const ledGeo = track(new THREE.BoxGeometry(W * 0.55, 0.22, 0.08));
  const ledSign = new THREE.Mesh(ledGeo, ledMat);
  ledSign.position.set(0, 2.75, -L / 2 - 0.03);
  group.add(ledSign);

  // Headlights & SpotLight
  const headMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const hlGeo = track(new THREE.BoxGeometry(0.36, 0.2, 0.08));
  const hlLeft = new THREE.Mesh(hlGeo, headMat);
  hlLeft.position.set(-W * 0.34, 0.85, -L / 2 - 0.03);
  const hlRight = new THREE.Mesh(hlGeo, headMat);
  hlRight.position.set(W * 0.34, 0.85, -L / 2 - 0.03);
  group.add(hlLeft, hlRight);

  const spotLight = new THREE.SpotLight(0xfef9c3, 2.2, 65, Math.PI / 4.8, 0.45, 1.1);
  spotLight.position.set(0, 1.25, -L / 2);
  spotLight.target.position.set(0, 0.2, -L / 2 - 24);
  group.add(spotLight);
  group.add(spotLight.target);

  // Brake Lights
  const brakeMat = track(new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
  const blGeo = track(new THREE.BoxGeometry(0.38, 0.22, 0.08));
  const blLeft = new THREE.Mesh(blGeo, brakeMat);
  blLeft.position.set(-W * 0.35, 0.95, L / 2 + 0.03);
  const blRight = new THREE.Mesh(blGeo, brakeMat);
  blRight.position.set(W * 0.35, 0.95, L / 2 + 0.03);
  group.add(blLeft, blRight);

  // 4 Multi-part Wheels
  const wheelGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 20));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.27, 0.27, 0.36, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.39, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const wheelPositions: Array<[number, number, number]> = [
    [-W / 2 - 0.02, 0.48, -L * 0.32],
    [W / 2 + 0.02, 0.48, -L * 0.32],
    [-W / 2 - 0.02, 0.48, L * 0.32],
    [W / 2 + 0.02, 0.48, L * 0.32],
  ];

  const wheels: BusWheelRig[] = [];
  wheelPositions.forEach((pos, idx) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(pos[0], pos[1], pos[2]);

    const spinMesh = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const hub = new THREE.Mesh(hubGeo, trimMat);
    spinMesh.add(tire, rim, hub);
    wPivot.add(spinMesh);
    group.add(wPivot);

    wheels.push({ pivot: wPivot, spinMesh, isFront: idx < 2 });
  });

  const userData: BusUserData = {
    wheels,
    brakeMat,
    headMat,
    spotLight,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
  group.userData = userData;

  return group;
}
