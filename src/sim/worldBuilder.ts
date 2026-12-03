import * as THREE from 'three';
import type { MapSpec } from '../types/game';

export interface BusStopNode {
  x: number;
  z: number;
  label: string;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  paxGroup: THREE.Group;
  completed: boolean;
}

export interface TrafficLightNode {
  x: number;
  z: number;
  bulb: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  state: 'green' | 'red';
  timer: number;
  penalized: boolean;
}

export interface AiVehicleNode {
  mesh: THREE.Group;
  leg: number;
  speed: number;
  w: number;
  l: number;
}

export interface PedestrianNode {
  mesh: THREE.Group;
  dir: number;
  baseZ: number;
}

export interface BoxCollider {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export interface BuiltWorld {
  worldGroup: THREE.Group;
  busStops: BusStopNode[];
  trafficLights: TrafficLightNode[];
  aiVehicles: AiVehicleNode[];
  pedestrians: PedestrianNode[];
  colliders: BoxCollider[];
  dispose: () => void;
}

function createRoadAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 22 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 6},${v + 16})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Edge shoulder lines
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.fillRect(6, 0, 4, 256);
    ctx.fillRect(246, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTrafficCarMesh(
  spec: { type: string; w: number; h: number; l: number; color: number },
  track: <T extends { dispose: () => void }>(item: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = track(new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.35, metalness: 0.35 }));
  const cabMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));

  const chassisH = spec.h * 0.55;
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, chassisH, spec.l)), bodyMat);
  chassis.position.y = 0.25 + chassisH / 2;
  chassis.castShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(
    track(new THREE.BoxGeometry(spec.w * 0.85, spec.h * 0.42, spec.l * 0.52)),
    spec.type === 'truck' ? bodyMat : cabMat
  );
  cabin.position.set(0, 0.25 + chassisH + spec.h * 0.2, spec.type === 'truck' ? -spec.l * 0.18 : 0.1);
  cabin.castShadow = true;
  g.add(cabin);

  // Wheels
  const wGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10));
  wGeo.rotateZ(Math.PI / 2);
  const wx = spec.w * 0.48;
  const wz = spec.l * 0.3;
  const wheelOffsets: Array<[number, number]> =
    spec.type === 'moto'
      ? [
          [0, -wz],
          [0, wz],
        ]
      : [
          [-wx, -wz],
          [wx, -wz],
          [-wx, wz],
          [wx, wz],
        ];
  wheelOffsets.forEach(([ox, oz]) => {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(ox, 0.28, oz);
    g.add(w);
  });

  // Headlights
  const hlMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const hlGeo = track(new THREE.BoxGeometry(0.22, 0.12, 0.05));
  const hl = new THREE.Mesh(hlGeo, hlMat);
  hl.position.set(0, 0.5, -spec.l / 2 - 0.02);
  g.add(hl);

  return g;
}

export function buildEnvironment(mapSpec: MapSpec, maxAnisotropy: number): BuiltWorld {
  const worldGroup = new THREE.Group();
  const busStops: BusStopNode[] = [];
  const trafficLights: TrafficLightNode[] = [];
  const aiVehicles: AiVehicleNode[] = [];
  const pedestrians: PedestrianNode[] = [];
  const colliders: BoxCollider[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Extended Ground Plane so open world blends into horizon fog
  const groundMat = track(new THREE.MeshStandardMaterial({ color: mapSpec.groundColor, roughness: 0.95 }));
  const groundGeo = track(new THREE.PlaneGeometry(1400, 1400));
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(110, -0.05, -110);
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Road Asphalt + Markings
  const roadTex = track(createRoadAsphaltTexture(maxAnisotropy));
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const sidewalkMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));
  const lineMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const rw = mapSpec.roadWidth;

  function addRoadSegment(x1: number, z1: number, x2: number, z2: number) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) + rw;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const angle = Math.atan2(dx, dz);

    // Raised Sidewalks flanking road
    const swGeo = track(new THREE.BoxGeometry(rw + 5.0, 0.14, len + 2.0));
    const sidewalk = new THREE.Mesh(swGeo, sidewalkMat);
    sidewalk.position.set(cx, -0.03, cz);
    sidewalk.rotation.y = angle;
    sidewalk.receiveShadow = true;
    worldGroup.add(sidewalk);

    // Asphalt road surface
    const roadGeo = track(new THREE.PlaneGeometry(rw, len));
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = angle;
    road.position.set(cx, 0.045, cz);
    road.receiveShadow = true;
    worldGroup.add(road);

    // Dashed center lines
    const dashGeo = track(new THREE.PlaneGeometry(0.28, 4.2));
    const dashCount = Math.floor(len / 10);
    for (let i = 0; i < dashCount; i++) {
      const t = (i + 0.5) / dashCount - 0.5;
      const dash = new THREE.Mesh(dashGeo, lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = angle;
      dash.position.set(cx + Math.sin(angle) * t * len, 0.055, cz + Math.cos(angle) * t * len);
      worldGroup.add(dash);
    }
  }

  addRoadSegment(0, 0, 0, -220);
  addRoadSegment(0, -220, 220, -220);
  addRoadSegment(220, -220, 220, 0);
  addRoadSegment(220, 0, 0, 0);

  // Scenic Overpass Bridge spanning West Avenue (at z = -155)
  const bridgeMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.5 }));
  const bridgeDeck = new THREE.Mesh(track(new THREE.BoxGeometry(38, 1.1, 8.5)), bridgeMat);
  bridgeDeck.position.set(0, 6.8, -155);
  bridgeDeck.castShadow = true;
  worldGroup.add(bridgeDeck);
  [-13, 13].forEach((px) => {
    const pier = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 6.8, 6.5)), bridgeMat);
    pier.position.set(px, 3.4, -155);
    pier.castShadow = true;
    worldGroup.add(pier);
    colliders.push({ x: px, z: -155, hw: 1.1, hd: 3.25 });
  });
  [-4.0, 4.0].forEach((rz) => {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(38, 0.9, 0.3)), railMat);
    rail.position.set(0, 7.8, -155 + rz);
    worldGroup.add(rail);
  });

  // Lit Tunnel on East Avenue (x = 220, z = -150 to -185)
  const tunnelMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
  const tunnelLen = 36;
  const tunnelZ = -165;
  const tunnelSpan = rw + 3.2;
  const wallLeft = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 6.5, tunnelLen)), tunnelMat);
  wallLeft.position.set(220 - tunnelSpan / 2, 3.25, tunnelZ);
  const wallRight = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 6.5, tunnelLen)), tunnelMat);
  wallRight.position.set(220 + tunnelSpan / 2, 3.25, tunnelZ);
  const tunnelRoof = new THREE.Mesh(track(new THREE.BoxGeometry(tunnelSpan + 1.4, 1.2, tunnelLen)), tunnelMat);
  tunnelRoof.position.set(220, 6.8, tunnelZ);
  tunnelRoof.castShadow = true;
  worldGroup.add(wallLeft, wallRight, tunnelRoof);

  const stripMat = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  for (let lz = -152; lz >= -178; lz -= 8) {
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(3.5, 0.14, 0.6)), stripMat);
    strip.position.set(220, 6.1, lz);
    worldGroup.add(strip);
  }

  // Bus Stops along the loop
  const stopCoords = [
    { x: 5.5, z: -110, label: 'Central Mall Stop' },
    { x: 110, z: -214.5, label: 'North Park Station' },
    { x: 214.5, z: -110, label: 'East Tunnel Terminal' },
    { x: 110, z: -5.5, label: 'Grand Metro Depot' },
  ].slice(0, mapSpec.stops);

  const shelterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35, transparent: true, opacity: 0.72 })
  );
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 }));
  const signFaceMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

  stopCoords.forEach((sc) => {
    const stopGroup = new THREE.Group();
    stopGroup.position.set(sc.x, 0, sc.z);

    // Glowing pickup ring
    const ringGeo = track(new THREE.RingGeometry(3.2, 4.1, 28));
    const ringMat = track(
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    stopGroup.add(ring);

    // Shelter canopy + back glass + sign post
    const shelter = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 2.7, 1.6)), shelterMat);
    shelter.position.set(0, 1.35, 4.5);
    stopGroup.add(shelter);

    const signPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8)), poleMat);
    signPost.position.set(-2.6, 1.6, 3.8);
    const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 0.7, 0.12)), signFaceMat);
    signBoard.position.set(-2.6, 3.1, 3.8);
    stopGroup.add(signPost, signBoard);

    // Waiting 3D composite passengers (torso + head)
    const paxGroup = new THREE.Group();
    const paxColors = [0xfbbf24, 0xf472b6, 0x38bdf8];
    const headMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }));
    for (let p = 0; p < 3; p++) {
      const fig = new THREE.Group();
      const body = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.24, 0.26, 1.15, 8)),
        track(new THREE.MeshStandardMaterial({ color: paxColors[p], roughness: 0.7 }))
      );
      body.position.y = 0.58;
      const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 10, 10)), headMat);
      head.position.y = 1.35;
      fig.add(body, head);
      fig.position.set(-1.2 + p * 1.1, 0, 3.2);
      paxGroup.add(fig);
    }
    stopGroup.add(paxGroup);

    worldGroup.add(stopGroup);
    busStops.push({
      x: sc.x,
      z: sc.z,
      label: sc.label,
      ring,
      paxGroup,
      completed: false,
    });
  });

  // Traffic Lights at 2 intersections
  const tlPositions = [
    { x: 8, z: -210 },
    { x: 210, z: -10 },
  ];
  const tlPostMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 }));
  const tlBoxMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));

  tlPositions.forEach((tlp, idx) => {
    const pole = new THREE.Group();
    pole.position.set(tlp.x, 0, tlp.z);
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.18, 5.5, 8)), tlPostMat);
    post.position.y = 2.75;
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 1.8, 0.6)), tlBoxMat);
    box.position.y = 5.2;
    const bulbMat = track(new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x22c55e : 0xef4444 }));
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.25, 10, 10)), bulbMat);
    bulb.position.set(0, 5.2, 0.34);
    pole.add(post, box, bulb);
    worldGroup.add(pole);

    trafficLights.push({
      x: tlp.x,
      z: tlp.z,
      bulb,
      state: idx === 0 ? 'green' : 'red',
      timer: idx * 7,
      penalized: false,
    });
  });

  // Road Signs along avenues
  const roadSignMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  [
    { x: -8.5, z: -60 },
    { x: -8.5, z: -195 },
    { x: 160, z: -228.5 },
    { x: 228.5, z: -60 },
  ].forEach((rs) => {
    const sg = new THREE.Group();
    sg.position.set(rs.x, 0, rs.z);
    const p = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6)), poleMat);
    p.position.y = 1.4;
    const face = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8)), roadSignMat);
    face.rotation.x = Math.PI / 2;
    face.position.y = 2.7;
    sg.add(p, face);
    worldGroup.add(sg);
  });

  // Theme Scenery (Buildings, Shopping Mall, Trees, Parks, Mountains, Airport, Streetlights)
  const treeTrunkMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  const treeLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }));

  function addTree(tx: number, tz: number, scale = 1) {
    const g = new THREE.Group();
    g.position.set(tx, 0, tz);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.42, 2.2, 7)), treeTrunkMat);
    trunk.position.y = 1.1;
    const crownLower = new THREE.Mesh(track(new THREE.ConeGeometry(2.1, 3.6, 8)), treeLeafMat);
    crownLower.position.y = 3.5;
    crownLower.castShadow = true;
    const crownUpper = new THREE.Mesh(track(new THREE.ConeGeometry(1.4, 2.6, 8)), treeLeafMat);
    crownUpper.position.y = 5.1;
    crownUpper.castShadow = true;
    g.add(trunk, crownLower, crownUpper);
    worldGroup.add(g);
  }

  function addBuilding(bx: number, bz: number, bw: number, bh: number, bd: number, color: number, isMall = false) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    const mat = track(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.55,
        metalness: 0.15,
        emissive: mapSpec.defaultNight ? color : 0x000000,
        emissiveIntensity: mapSpec.defaultNight ? 0.22 : 0,
      })
    );
    const b = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), mat);
    b.position.y = bh / 2;
    b.castShadow = true;
    b.receiveShadow = true;
    bGroup.add(b);

    // Rooftop crown / AC block
    const crown = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw * 0.65, 1.4, bd * 0.65)),
      track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }))
    );
    crown.position.y = bh + 0.7;
    bGroup.add(crown);

    if (isMall) {
      const canopy = new THREE.Mesh(
        track(new THREE.BoxGeometry(bw * 0.7, 0.5, 4.5)),
        track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
      );
      canopy.position.set(0, 4.2, bd / 2 + 2.2);
      bGroup.add(canopy);
    }

    worldGroup.add(bGroup);
    colliders.push({ x: bx, z: bz, hw: bw / 2, hd: bd / 2 });
  }

  // City Park Lawn inside the central block
  const parkLawn = new THREE.Mesh(
    track(new THREE.PlaneGeometry(46, 46)),
    track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.95 }))
  );
  parkLawn.rotation.x = -Math.PI / 2;
  parkLawn.position.set(110, 0.02, -160);
  worldGroup.add(parkLawn);
  addTree(95, -148, 1.15);
  addTree(125, -148, 1.05);
  addTree(95, -172, 1.1);
  addTree(125, -172, 1.2);

  // Shopping Mall near Central Mall Stop
  if (mapSpec.theme === 'city' || mapSpec.theme === 'night' || mapSpec.theme === 'airport') {
    addBuilding(46, -110, 28, 16, 22, 0x1d4ed8, true);
  }

  // Deterministic pseudo-random helper for consistent worlds
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 24; i++) {
    const rx = 28 + nextRand() * 162;
    const rz = -28 - nextRand() * 162;
    // Keep clear of central park
    if (Math.abs(rx - 110) < 28 && Math.abs(rz + 160) < 28) continue;
    // Keep clear of shopping mall
    if (Math.abs(rx - 46) < 22 && Math.abs(rz + 110) < 20) continue;

    if (mapSpec.theme === 'city' || mapSpec.theme === 'night') {
      const colors = [0x334155, 0x1e293b, 0x475569, 0x1d4ed8, 0x0f766e];
      addBuilding(rx, rz, 12 + nextRand() * 9, 14 + nextRand() * 32, 12 + nextRand() * 9, colors[i % colors.length]);
    } else if (mapSpec.theme === 'village') {
      if (i % 2 === 0) addBuilding(rx, rz, 8, 5.5, 7, 0xd97706);
      else addTree(rx, rz, 0.9 + nextRand() * 0.3);
    } else if (mapSpec.theme === 'mountain') {
      if (i % 3 === 0) {
        const peak = new THREE.Mesh(
          track(new THREE.ConeGeometry(16 + nextRand() * 12, 28 + nextRand() * 22, 6)),
          track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }))
        );
        peak.position.set(rx, 13, rz);
        worldGroup.add(peak);
      } else {
        addTree(rx, rz, 0.9 + nextRand() * 0.35);
      }
    } else if (mapSpec.theme === 'airport') {
      if (i < 3) {
        addBuilding(65 + i * 38, -80, 26, 12, 16, 0x94a3b8);
      } else if (i === 4) {
        addBuilding(110, -55, 8, 38, 8, 0xe2e8f0);
      } else {
        addTree(rx, rz, 0.95);
      }
    } else {
      addTree(rx, rz, 1.0);
    }
  }

  // Outer perimeter trees & streetlights
  const lampPostMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.5 }));
  const lampBulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  for (let s = 0; s <= 220; s += 35) {
    addTree(-20, -s, 1.1);
    addTree(240, -s, 1.1);
    const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.15, 6, 6)), lampPostMat);
    lamp.position.set(-9.5, 3, -s);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 8)), lampBulbMat);
    bulb.position.set(-9.5, 6.1, -s);
    worldGroup.add(lamp, bulb);
  }

  // AI Traffic Vehicles
  const trafficTypes = [
    { type: 'car', w: 1.9, h: 1.4, l: 4.2, color: 0xef4444, speed: 12 },
    { type: 'truck', w: 2.4, h: 2.9, l: 7.0, color: 0x3b82f6, speed: 9.5 },
    { type: 'moto', w: 0.85, h: 1.2, l: 2.1, color: 0x10b981, speed: 15 },
  ];
  for (let i = 0; i < mapSpec.trafficCount; i++) {
    const spec = trafficTypes[i % trafficTypes.length];
    const vMesh = createTrafficCarMesh(spec, track);
    const leg = i % 4;
    const pos = nextRand() * 200;
    let vx = 0;
    let vz = 0;
    let rot = 0;
    if (leg === 0) {
      vx = 3.2;
      vz = -pos;
      rot = 0;
    } else if (leg === 1) {
      vx = pos;
      vz = -216.8;
      rot = -Math.PI / 2;
    } else if (leg === 2) {
      vx = 216.8;
      vz = -220 + pos;
      rot = Math.PI;
    } else {
      vx = 220 - pos;
      vz = -3.2;
      rot = Math.PI / 2;
    }
    vMesh.position.set(vx, 0, vz);
    vMesh.rotation.y = rot;
    worldGroup.add(vMesh);
    aiVehicles.push({ mesh: vMesh, leg, speed: spec.speed, w: spec.w, l: spec.l });
  }

  // Pedestrians walking on sidewalks
  const pedBodyMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.7 }));
  const pedHeadMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }));
  for (let i = 0; i < mapSpec.pedCount; i++) {
    const ped = new THREE.Group();
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.25, 1.15, 8)), pedBodyMat);
    torso.position.y = 0.58;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 8, 8)), pedHeadMat);
    head.position.y = 1.35;
    ped.add(torso, head);
    const px = -9.5 + nextRand() * 1.5;
    const pz = -nextRand() * 210;
    ped.position.set(px, 0, pz);
    worldGroup.add(ped);
    pedestrians.push({ mesh: ped, dir: nextRand() > 0.5 ? 1 : -1, baseZ: pz });
  }

  return {
    worldGroup,
    busStops,
    trafficLights,
    aiVehicles,
    pedestrians,
    colliders,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
