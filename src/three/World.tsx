// Miniature diorama of อำเภอนาแก: terrain, winding 21-station road, river, lakes,
// scenery with wind/water/cloud/bird animation, station markers and the travelling player.
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { LAKES, MAP_SIZE, RIVER_POINTS, STATIONS } from '../game/stations';
import type { CharacterSettings } from '../types';
import { Character, type CharAction, type StepHandler } from './Character';
import { FootFX, spawnStep, type FootFXApi } from './FootFX';
import { LANDMARKS, Mountain, Pine, SugarPalm, Tree } from './landmarks/Landmarks';
import { Ball, BlueCloud, Coin, ScreenSun, Sway, rng, useWaterMaterial } from './parts';

export type Quality = 'high' | 'low';

// --- Shared geometry ------------------------------------------------------------
export const PATH_CURVE = new THREE.CatmullRomCurve3(
  STATIONS.map((s) => new THREE.Vector3(s.pos[0], 0, s.pos[1])),
  false,
  'catmullrom',
  0.5,
);
const RIVER_CURVE = new THREE.CatmullRomCurve3(RIVER_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const BRIDGE_POS = new THREE.Vector3(STATIONS[14].pos[0], 0, STATIONS[14].pos[1]);
const BRIDGE_HALF = 1.8;

export const stationT = (i: number) => i / (STATIONS.length - 1);

/** Ground height along the road (raised over the bridge). */
function roadHeight(p: THREE.Vector3) {
  const d = Math.hypot(p.x - BRIDGE_POS.x, p.z - BRIDGE_POS.z);
  return d < BRIDGE_HALF ? Math.cos((d / BRIDGE_HALF) * (Math.PI / 2)) * 0.45 + 0.2 : 0.02;
}

function ribbon(curve: THREE.Curve<THREE.Vector3>, width: number, samples: number, y: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const nx = -tan.z;
    const nz = tan.x;
    const l = Math.hypot(nx, nz) || 1;
    pos.push(p.x + (nx / l) * width * 0.5, y, p.z + (nz / l) * width * 0.5);
    pos.push(p.x - (nx / l) * width * 0.5, y, p.z - (nz / l) * width * 0.5);
    uv.push(t, 0, t, 1);
    if (i < samples) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // normals must face up
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

const PATH_SAMPLES = Array.from({ length: 240 }, (_, i) => PATH_CURVE.getPoint(i / 239));
const RIVER_SAMPLES = Array.from({ length: 120 }, (_, i) => RIVER_CURVE.getPoint(i / 119));

function landmarkCenter(i: number): [number, number] {
  const s = STATIONS[i];
  return [s.pos[0] + s.offset[0], s.pos[1] + s.offset[1]];
}

function isFree(x: number, z: number) {
  if (Math.abs(x) > MAP_SIZE.w / 2 - 1.2 || Math.abs(z) > MAP_SIZE.d / 2 - 1.2) return false;
  for (const p of PATH_SAMPLES) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 2.2 ** 2) return false;
  for (const p of RIVER_SAMPLES) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 1.7 ** 2) return false;
  for (let i = 0; i < STATIONS.length; i++) {
    const [lx, lz] = landmarkCenter(i);
    if ((lx - x) ** 2 + (lz - z) ** 2 < 3.4 ** 2) return false;
  }
  for (const l of Object.values(LAKES)) if ((l.x - x) ** 2 + (l.z - z) ** 2 < (l.r + 1) ** 2) return false;
  for (const [mx, mz, r] of BACK_MOUNTAINS) if ((mx - x) ** 2 + (mz - z) ** 2 < (r + 0.6) ** 2) return false;
  return true;
}

const BACK_MOUNTAINS: [number, number, number, number, string][] = [
  [-21, -18, 2.6, 4.2, '#5DAA68'],
  [-13, -19, 2.2, 3.6, '#4E9E5E'],
  [-0.5, -19.2, 2.0, 3.2, '#62B36D'],
  [5, -19, 1.8, 3.0, '#56A564'],
  [11.5, -19, 2.4, 4.0, '#4C9F5C'],
  [21.5, 0.5, 1.8, 3.0, '#5BAA68'],
  [-22, 15.5, 2.0, 3.2, '#62B36D'],
  [21, 17.5, 2.1, 3.4, '#56A564'],
];

// --- Terrain -------------------------------------------------------------------
function Terrain() {
  const { w, d } = MAP_SIZE;
  const patches = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 16 }, () => ({ x: (r() - 0.5) * (w - 6), z: (r() - 0.5) * (d - 6), s: 1.5 + r() * 2.5, c: r() > 0.5 ? '#A4DE91' : '#86CC74' }));
  }, [w, d]);
  return (
    <group>
      <RoundedBox args={[w, 1.2, d]} radius={0.55} smoothness={3} position={[0, -0.6, 0]} receiveShadow>
        <meshStandardMaterial color="#94D47F" roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[w - 0.4, 2.6, d - 0.4]} radius={0.6} smoothness={3} position={[0, -2.2, 0]}>
        <meshStandardMaterial color="#A66B3F" roughness={1} />
      </RoundedBox>
      <RoundedBox args={[w - 1.2, 1.2, d - 1.2]} radius={0.5} smoothness={2} position={[0, -3.8, 0]}>
        <meshStandardMaterial color="#7D4D2A" roughness={1} />
      </RoundedBox>
      {[[-10, -6, 4], [8, -4, 5], [0, -5, 3], [14, 6, 3.5], [-14, 7, 3]].map(([x, y, r], i) => (
        <mesh key={i} position={[x * 1.2, -4.2 + y * 0.2, (i - 2) * 6]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[r, 3.5, 7]} />
          <meshStandardMaterial color="#6B4226" roughness={1} />
        </mesh>
      ))}
      {patches.map((p, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.005, p.z]} receiveShadow>
          <circleGeometry args={[p.s, 20]} />
          <meshStandardMaterial color={p.c} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Road() {
  const edge = useMemo(() => ribbon(PATH_CURVE, 1.75, 400, 0.025), []);
  const top = useMemo(() => ribbon(PATH_CURVE, 1.35, 400, 0.04), []);
  const dashes = useMemo(() => {
    const out: { p: THREE.Vector3; a: number }[] = [];
    for (let i = 0; i < 160; i++) {
      const t = (i + 0.5) / 160;
      const p = PATH_CURVE.getPoint(t);
      if (p.distanceTo(BRIDGE_POS) < BRIDGE_HALF + 0.2) continue;
      const tan = PATH_CURVE.getTangent(t);
      out.push({ p, a: Math.atan2(tan.x, tan.z) });
    }
    return out;
  }, []);
  return (
    <group>
      <mesh geometry={edge} receiveShadow>
        <meshStandardMaterial color="#C9A06B" roughness={1} />
      </mesh>
      <mesh geometry={top} receiveShadow>
        <meshStandardMaterial color="#F1D9A6" roughness={1} />
      </mesh>
      {dashes.map((d, i) => (
        <mesh key={i} position={[d.p.x, 0.05, d.p.z]} rotation={[-Math.PI / 2, 0, -d.a]}>
          <planeGeometry args={[0.12, 0.35]} />
          <meshBasicMaterial color="#FFF5DF" />
        </mesh>
      ))}
    </group>
  );
}

function River() {
  const mat = useWaterMaterial('river');
  const bank = useMemo(() => ribbon(RIVER_CURVE, 2.3, 200, 0.012), []);
  const water = useMemo(() => ribbon(RIVER_CURVE, 1.7, 200, 0.03), []);
  return (
    <group>
      <mesh geometry={bank} receiveShadow>
        <meshStandardMaterial color="#D9C38F" roughness={1} />
      </mesh>
      <mesh geometry={water} material={mat} />
    </group>
  );
}

function Waterfall() {
  const fall = useWaterMaterial('fall');
  const pond = useWaterMaterial('lake');
  const { x, z, r } = LAKES.waterfallPond;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0.3, 2.2, -2.4]} castShadow>
        <boxGeometry args={[3.4, 4.4, 1.6]} />
        <meshStandardMaterial color="#9C8E7A" roughness={1} />
      </mesh>
      <mesh position={[0.3, 4.5, -2.4]}>
        <boxGeometry args={[3.6, 0.3, 1.8]} />
        <meshStandardMaterial color="#5BAA68" />
      </mesh>
      <mesh position={[0.3, 2.2, -1.58]} material={fall}>
        <planeGeometry args={[0.9, 4.4]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} material={pond}>
        <circleGeometry args={[r, 32]} />
      </mesh>
      <Sparkles count={20} scale={[1.4, 0.6, 0.6]} position={[0.3, 0.3, -1.2]} size={3} color="#ffffff" speed={2} />
    </group>
  );
}

function Scenery({ quality }: { quality: Quality }) {
  const items = useMemo(() => {
    const r = rng(42);
    const trees: { x: number; z: number; s: number; kind: number }[] = [];
    const want = quality === 'high' ? 110 : 45;
    let guard = 0;
    while (trees.length < want && guard++ < 6000) {
      const x = (r() - 0.5) * MAP_SIZE.w;
      const z = (r() - 0.5) * MAP_SIZE.d;
      if (!isFree(x, z)) continue;
      if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 1.3)) continue;
      const k = r();
      trees.push({ x, z, s: 0.7 + r() * 0.6, kind: k < 0.55 ? 0 : k < 0.85 ? 1 : 2 });
    }
    const flowers: { x: number; z: number; c: string }[] = [];
    const cols = ['#F29CB7', '#FFC857', '#FFFFFF', '#E8A0BF', '#F08C3C'];
    guard = 0;
    while (flowers.length < (quality === 'high' ? 40 : 14) && guard++ < 4000) {
      const x = (r() - 0.5) * MAP_SIZE.w;
      const z = (r() - 0.5) * MAP_SIZE.d;
      if (isFree(x, z)) flowers.push({ x, z, c: cols[Math.floor(r() * cols.length)] });
    }
    return { trees, flowers };
  }, [quality]);
  const greens = ['#4FAF5B', '#5DBB64', '#3E9E52', '#6CC070'];
  return (
    <group>
      {items.trees.map((t, i) =>
        t.kind === 0 ? (
          <Tree key={i} position={[t.x, 0, t.z]} s={t.s} color={greens[i % greens.length]} />
        ) : t.kind === 1 ? (
          <Pine key={i} position={[t.x, 0, t.z]} s={t.s} />
        ) : (
          <SugarPalm key={i} position={[t.x, 0, t.z]} s={t.s * 0.8} />
        ),
      )}
      {items.flowers.map((f, i) => (
        <Sway key={i} position={[f.x, 0, f.z]} amount={0.18} speed={2.2} phase={i}>
          {[0, 1, 2, 3].map((k) => (
            <group key={k} position={[Math.cos(k * 1.7) * 0.22, 0, Math.sin(k * 1.7) * 0.22]}>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.24, 4]} />
                <meshStandardMaterial color="#3E9E52" />
              </mesh>
              <Ball r={0.06} color={f.c} position={[0, 0.26, 0]} shadow={false} />
            </group>
          ))}
        </Sway>
      ))}
      {BACK_MOUNTAINS.map(([x, z, r, h, c], i) => (
        <Mountain key={i} position={[x, 0, z]} r={r} h={h} color={c} />
      ))}
    </group>
  );
}

function Clouds({ count }: { count: number }) {
  const ref = useRef<THREE.Group>(null);
  // clouds drift slowly around the rim of the diorama so they never hide the board
  const data = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: count }, (_, i) => ({ a: (i / count) * Math.PI * 2 + r() * 0.4, rad: 33 + r() * 9, y: 4 + r() * 9, s: 1.4 + r() * 1.2, v: 0.012 + r() * 0.01 }));
  }, [count]);
  useFrame((_, dt) => {
    ref.current?.children.forEach((c, i) => {
      const d = data[i];
      d.a += d.v * dt;
      c.position.set(Math.cos(d.a) * d.rad, d.y, Math.sin(d.a) * d.rad * 0.85);
    });
  });
  return (
    <group ref={ref}>
      {data.map((c, i) => (
        <group key={i} position={[Math.cos(c.a) * c.rad, c.y, Math.sin(c.a) * c.rad * 0.85]}>
          <BlueCloud scale={c.s} />
        </group>
      ))}
    </group>
  );
}

function Birds() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ref.current?.children.forEach((b, i) => {
      const a = t * 0.18 + (i * Math.PI * 2) / 4;
      const r = 13 + i * 1.5;
      b.position.set(Math.cos(a) * r, 8 + Math.sin(t + i) * 0.6, Math.sin(a) * r * 0.75);
      b.rotation.y = -a;
      const flap = Math.sin(t * 10 + i) * 0.6;
      (b.children[1] as THREE.Object3D).rotation.x = flap;
      (b.children[2] as THREE.Object3D).rotation.x = -flap;
    });
  });
  return (
    <group ref={ref}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i}>
          <mesh>
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial color="#4A4A4A" />
          </mesh>
          <group>
            <mesh position={[0, 0, 0.25]}>
              <boxGeometry args={[0.14, 0.02, 0.45]} />
              <meshStandardMaterial color="#555" />
            </mesh>
          </group>
          <group>
            <mesh position={[0, 0, -0.25]}>
              <boxGeometry args={[0.14, 0.02, 0.45]} />
              <meshStandardMaterial color="#555" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

// --- Stations ------------------------------------------------------------------
export interface StationState {
  current: number | null;
  maxReached: number | null;
}

function StationMarker({ i, state, selected, showLabel, onSelect }: { i: number; state: StationState; selected: boolean; showLabel: boolean; onSelect: (i: number) => void }) {
  const s = STATIONS[i];
  const isCurrent = state.current === i;
  const reached = state.maxReached !== null && i <= state.maxReached;
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  useFrame(({ clock }) => {
    if (ring.current) {
      const k = 1 + ((clock.elapsedTime * 0.8) % 1) * 0.8;
      ring.current.scale.set(k, k, k);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.8 - ((clock.elapsedTime * 0.8) % 1) * 0.8;
    }
  });
  const color = isCurrent ? '#FFC857' : reached ? '#2F855A' : '#B9B9B9';
  const y = i === 14 ? 0.65 : 0;
  return (
    <group position={[s.pos[0], y, s.pos[1]]}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect(i);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      >
        <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.85, 0.95, 0.2, 28]} />
          <meshStandardMaterial color={color} roughness={0.5} emissive={isCurrent ? '#FFB000' : '#000'} emissiveIntensity={isCurrent ? 0.35 : 0} />
        </mesh>
        <mesh position={[0, 0.21, 0]}>
          <cylinderGeometry args={[0.65, 0.65, 0.04, 28]} />
          <meshStandardMaterial color={reached || isCurrent ? '#FFF5DF' : '#E6E6E6'} />
        </mesh>
        {(selected || hover) && (
          <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.95, 1.12, 32]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        )}
      </group>
      <Coin position={[1.0, 1.0, 0.6]} size={0.2} dim={!reached && !isCurrent} speed={1.6} />
      {isCurrent && (
        <>
          <mesh ref={ring} position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.9, 1.05, 36]} />
            <meshBasicMaterial color="#FFC857" transparent />
          </mesh>
          <mesh position={[0, 3, 0]}>
            <cylinderGeometry args={[0.55, 0.9, 6, 24, 1, true]} />
            <meshBasicMaterial color="#FFE08A" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <Sparkles count={25} scale={[2.2, 4, 2.2]} position={[0, 2, 0]} size={4} color="#FFE08A" speed={0.6} />
        </>
      )}
      <Html position={[0, isCurrent ? 3.6 : 2.25, 0]} center distanceFactor={22} zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
        <div className="flex flex-col items-center select-none" style={{ transform: 'translateY(-4px)' }}>
          <div
            className={`station-badge ${isCurrent ? 'is-current' : reached ? 'is-reached' : 'is-locked'}`}
          >
            {!reached && !isCurrent ? '🔒' : ''}
            {i}
          </div>
          {(showLabel || isCurrent || selected || hover) && (
            <div className={`station-name ${isCurrent ? 'is-current' : ''}`}>{s.name}</div>
          )}
        </div>
      </Html>
    </group>
  );
}

function Landmark({ i, onSelect }: { i: number; onSelect: (i: number) => void }) {
  const s = STATIONS[i];
  const Comp = LANDMARKS[i];
  let rotY = s.rot ?? 0;
  if (i === 14) {
    const tan = PATH_CURVE.getTangent(stationT(14));
    rotY = -Math.atan2(tan.z, tan.x);
  }
  return (
    <group
      position={[s.pos[0] + s.offset[0], 0, s.pos[1] + s.offset[1]]}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(i);
      }}
    >
      <Comp />
    </group>
  );
}

// --- Player on the path ----------------------------------------------------------
interface TravelProps {
  settings: CharacterSettings;
  target: number;
  idleAction: CharAction;
  charPos: MutableRefObject<THREE.Vector3>;
  travelling: MutableRefObject<boolean>;
  onArrive: () => void;
  nameplate?: { level: number; name: string };
  fx: MutableRefObject<FootFXApi | null>;
}

function deviceSpeed(s: CharacterSettings, run: boolean) {
  switch (s.device) {
    case 'wheelchair':
      return 2.6;
    case 'walker':
      return 1.5;
    case 'cane':
    case 'quadCane':
      return 1.9;
    default:
      return run ? 4.6 : 1.9;
  }
}

function TravellingCharacter({ settings, target, idleAction, charPos, travelling, onArrive, nameplate, fx }: TravelProps) {
  const group = useRef<THREE.Group>(null);
  const tRef = useRef(stationT(target));
  const goal = useRef(stationT(target));
  const [moving, setMoving] = useState<null | 'walk' | 'run'>(null);
  const heading = useRef(0);
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;
  const onStep: StepHandler = (side, kind, run) => spawnStep(fx.current, side, kind, run, charPos.current, heading.current);

  useEffect(() => {
    const g = stationT(target);
    if (Math.abs(g - tRef.current) < 1e-4) return;
    goal.current = g;
    const stations = Math.abs(g - tRef.current) * (STATIONS.length - 1);
    const run = settings.device === 'independent' && stations > 3;
    setMoving(run ? 'run' : 'walk');
    travelling.current = true;
  }, [target, settings.device, travelling]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    let t = tRef.current;
    if (moving) {
      const dir = Math.sign(goal.current - t);
      const eps = 0.002;
      const p0 = PATH_CURVE.getPoint(Math.min(1, Math.max(0, t)));
      const p1 = PATH_CURVE.getPoint(Math.min(1, Math.max(0, t + eps * dir)));
      const unitsPerT = p0.distanceTo(p1) / eps || 1;
      const step = (deviceSpeed(settings, moving === 'run') * Math.min(dt, 0.05)) / unitsPerT;
      t += step * dir;
      if ((dir > 0 && t >= goal.current) || (dir < 0 && t <= goal.current) || dir === 0) {
        t = goal.current;
        setMoving(null);
        travelling.current = false;
        onArriveRef.current();
      }
      const tan = PATH_CURVE.getTangent(t);
      const want = Math.atan2(tan.x * dir, tan.z * dir);
      let diff = want - heading.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      heading.current += diff * Math.min(1, dt * 8);
      tRef.current = t;
    } else {
      // face the camera-ish direction when idle
      let diff = 0.6 - heading.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      heading.current += diff * Math.min(1, dt * 3);
    }
    const p = PATH_CURVE.getPoint(t);
    p.y = roadHeight(p);
    g.position.copy(p);
    g.rotation.y = heading.current;
    charPos.current.copy(p);
  });

  return (
    <group ref={group}>
      <Character settings={settings} action={moving ?? idleAction} speed={deviceSpeed(settings, moving === 'run')} onStep={onStep} />
      {nameplate && (
        <Html position={[0, 2.25, 0]} center distanceFactor={14} zIndexRange={[35, 31]} style={{ pointerEvents: 'none' }}>
          <div className="hero-plate">
            <span className="hero-lv">Lv.{nameplate.level}</span>
            {nameplate.name}
          </div>
        </Html>
      )}
    </group>
  );
}

// --- Camera rig ---------------------------------------------------------------------
export interface CameraApi {
  zoom: (factor: number) => void;
  rotate: (angle: number) => void;
  reset: () => void;
  focus: (station: number) => void;
}

const DEFAULT_CAM = new THREE.Vector3(26, 30, 30);

function CameraRig({ api, follow, charPos, travelling, startStation }: { api: MutableRefObject<CameraApi | null>; follow: boolean; charPos: MutableRefObject<THREE.Vector3>; travelling: MutableRefObject<boolean>; startStation: number }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const goalTarget = useRef<THREE.Vector3 | null>(null);
  const goalDist = useRef<number | null>(null);

  useEffect(() => {
    const s = STATIONS[startStation];
    const target = new THREE.Vector3(s.pos[0], 0, s.pos[1]);
    camera.position.copy(target.clone().add(DEFAULT_CAM.clone().multiplyScalar(0.9)));
    controls.current?.target.copy(target);
    controls.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.current = {
      zoom: (f) => {
        const c = controls.current;
        if (!c) return;
        const d = camera.position.distanceTo(c.target);
        goalDist.current = THREE.MathUtils.clamp(d * f, c.minDistance, c.maxDistance);
      },
      rotate: (a) => {
        const c = controls.current;
        if (!c) return;
        const off = camera.position.clone().sub(c.target);
        off.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
        camera.position.copy(c.target).add(off);
        c.update();
      },
      reset: () => {
        const c = controls.current;
        if (!c) return;
        camera.position.copy(DEFAULT_CAM);
        c.target.set(0, 0, 0);
        goalTarget.current = null;
        goalDist.current = null;
        c.update();
      },
      focus: (i) => {
        const s = STATIONS[i];
        goalTarget.current = new THREE.Vector3(s.pos[0] + s.offset[0] * 0.4, 0, s.pos[1] + s.offset[1] * 0.4);
        goalDist.current = 20;
      },
    };
  }, [api, camera]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const k = Math.min(1, dt * 3);
    let desired: THREE.Vector3 | null = goalTarget.current;
    if (follow && travelling.current) desired = charPos.current;
    if (desired) {
      const delta = desired.clone().sub(c.target).multiplyScalar(k);
      delta.y = 0;
      c.target.add(delta);
      camera.position.add(delta);
      if (goalTarget.current && goalTarget.current.distanceTo(c.target) < 0.05) goalTarget.current = null;
    }
    if (goalDist.current !== null) {
      const off = camera.position.clone().sub(c.target);
      const d = off.length();
      const nd = d + (goalDist.current - d) * k;
      camera.position.copy(c.target).add(off.setLength(nd));
      if (Math.abs(nd - goalDist.current) < 0.05) goalDist.current = null;
    }
    c.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={8}
      maxDistance={70}
      maxPolarAngle={Math.PI / 2.25}
      minPolarAngle={0.25}
      screenSpacePanning={false}
      onStart={() => {
        goalTarget.current = null;
      }}
    />
  );
}

// --- Public scene -------------------------------------------------------------------
export interface MapSceneProps {
  quality: Quality;
  settings: CharacterSettings | null;
  state: StationState;
  target: number;
  idleAction: CharAction;
  selected: number | null;
  showAllLabels: boolean;
  follow: boolean;
  onSelect: (i: number | null) => void;
  onArrive: () => void;
  api: MutableRefObject<CameraApi | null>;
  nameplate?: { level: number; name: string };
}

export function MapScene(p: MapSceneProps) {
  const charPos = useRef(new THREE.Vector3());
  const travelling = useRef(false);
  const fx = useRef<FootFXApi | null>(null);
  const high = p.quality === 'high';
  return (
    <>
      <color attach="background" args={['#BFE6F7']} />
      <fog attach="fog" args={['#CFEFFA', 55, 120]} />
      <hemisphereLight args={['#FFF5DF', '#7CC96E', 0.75]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[22, 32, 14]}
        intensity={1.9}
        color="#FFF2D6"
        castShadow={high}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0006}
      />
      <group onPointerMissed={() => p.onSelect(null)}>
        <Terrain />
        <Road />
        <River />
        <Waterfall />
        <Scenery quality={p.quality} />
        {STATIONS.map((s) => (
          <Landmark key={s.id} i={s.id} onSelect={p.onSelect} />
        ))}
        {STATIONS.map((s) => (
          <StationMarker key={s.id} i={s.id} state={p.state} selected={p.selected === s.id} showLabel={p.showAllLabels} onSelect={p.onSelect} />
        ))}
        {p.settings && (
          <TravellingCharacter settings={p.settings} target={p.target} idleAction={p.idleAction} charPos={charPos} travelling={travelling} onArrive={p.onArrive} nameplate={p.nameplate} fx={fx} />
        )}
        {p.settings && (
          <FootFX api={fx} />
        )}
      </group>
      <ScreenSun ndc={[0.38, 0.8]} distance={40} size={2.2} overlay />
      <Clouds count={high ? 9 : 5} />
      <Birds />
      <CameraRig api={p.api} follow={p.follow} charPos={charPos} travelling={travelling} startStation={p.target} />
    </>
  );
}
