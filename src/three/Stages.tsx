// Smaller 3D stages: welcome island, character preview, reward chest.
import { useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { CharacterSettings } from '../types';
import { Character, type CharAction, type StepHandler } from './Character';
import { FootFX, spawnStep, type FootFXApi } from './FootFX';
import { LANDMARKS_BY_NAME as LANDMARKS, Pine, SugarPalm, Tree } from './landmarks/Landmarks';
import { surface } from './surface';
import { PRESETS, defaultCharacter } from '../game/characters';
import { BlueCloud, Box, Coin, MountainRange, ScreenSun, Sway, useWaterMaterial } from './parts';

/** Soft sky and bounce light so faces and cloth read as round and real. Generated here, nothing downloaded. */
export function SoftSky({ intensity = 0.45 }: { intensity?: number }) {
  return (
    <Environment resolution={64} frames={1} environmentIntensity={intensity}>
      <color attach="background" args={['#BFD9E8']} />
      <Lightformer form="rect" intensity={3} color="#FFF1DC" position={[4, 5, 5]} scale={[6, 6, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#CFE6FF" position={[-5, 3, 2]} scale={[5, 5, 1]} />
      <Lightformer form="rect" intensity={0.7} color="#B9D79A" position={[0, -5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 12, 1]} />
    </Environment>
  );
}

function Lights({ shadows = true }: { shadows?: boolean }) {
  return (
    <>
      <SoftSky intensity={0.6} />
      <hemisphereLight args={['#FFF5DF', '#8FB57C', 0.45]} />
      <directionalLight position={[-4, 5, -6]} intensity={0.9} color="#CFE3FF" />
      <directionalLight position={[4, 7, 7]} intensity={2.1} color="#FFEFD8" shadow-bias={-0.0004} shadow-normalBias={0.02} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
    </>
  );
}

function FloatingIsland({ children, r = 6 }: { children?: ReactNode; r?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.12;
  });
  return (
    <group ref={ref}>
      <mesh position={[0, -0.3, 0]} receiveShadow>
        <cylinderGeometry args={[r, r - 0.2, 0.6, 40]} />
        <primitive object={surface('grass', '#8FB05A')} attach="material" />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <cylinderGeometry args={[r - 0.2, r * 0.35, 2.2, 40]} />
        <primitive object={surface('soil', '#9A6A42')} attach="material" />
      </mesh>
      <mesh position={[0, -3.1, 0]}>
        <coneGeometry args={[r * 0.35, 1.6, 20]} />
        <primitive object={surface('stone', '#7A583D')} attach="material" />
      </mesh>
      {children}
    </group>
  );
}

/** Golden-hour gradient sky dome. */
export function SkyDome({ day = false }: { day?: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { day: { value: day ? 1 : 0 } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float day; varying vec3 vP; void main(){
          float h = vP.y;
          vec3 top = vec3(0.36,0.66,0.92);
          vec3 mid = vec3(0.70,0.87,0.97);
          vec3 hor = vec3(1.0,0.86,0.66);
          vec3 low = vec3(0.98,0.74,0.62);
          mid = mix(mid, vec3(0.62,0.80,0.92), day); hor = mix(hor, vec3(0.90,0.94,0.93), day); low = mix(low, vec3(0.72,0.85,0.90), day);
          vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25,0.9,h)) : h > -0.05 ? mix(hor, mid, smoothstep(-0.05,0.25,h)) : mix(low, hor, smoothstep(-0.6,-0.05,h));
          gl_FragColor = vec4(c,1.0);
        }`,
      }),
    [day],
  );
  return (
    <mesh material={mat} scale={220}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
}

function CloudPuff({ position, s = 1, speed = 0.15 }: { position: [number, number, number]; s?: number; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.x = position[0] + Math.sin(clock.elapsedTime * speed + position[2]) * 1.5;
  });
  return (
    <group ref={ref} position={position} scale={s}>
      <BlueCloud />
    </group>
  );
}

function MiniIsland({ position, phase = 0 }: { position: [number, number, number]; phase?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = position[1] + Math.sin(clock.elapsedTime * 0.9 + phase) * 0.25;
  });
  return (
    <group ref={ref} position={position}>
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[0.9, 0.85, 0.25, 18]} />
        <primitive object={surface('grass', '#8FB05A')} attach="material" />
      </mesh>
      <mesh position={[0, -0.7, 0]}>
        <coneGeometry args={[0.85, 1.1, 14]} />
        <primitive object={surface('soil', '#9A6A42')} attach="material" />
      </mesh>
      <Coin position={[0, 0.6, 0]} size={0.3} />
    </group>
  );
}

function IslandWaterfall() {
  const fall = useWaterMaterial('fall');
  const stream = useWaterMaterial('river');
  // sits on the island rim, local +Z pointing outward
  const a = 0.95;
  const r = 9.45;
  return (
    <group position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[0, Math.atan2(Math.cos(a), Math.sin(a)), 0]}>
      <mesh position={[0, 0.03, -1.1]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={stream}>
        <planeGeometry args={[2.2, 0.55]} />
      </mesh>
      <mesh position={[0, -1.75, 0.22]} material={fall}>
        <planeGeometry args={[0.55, 3.5]} />
      </mesh>
      <Sparkles count={18} scale={[0.9, 0.8, 0.5]} position={[0, -3.4, 0.35]} size={4} color="#ffffff" speed={2} />
    </group>
  );
}

const LOOP_R = 5.2;
/** Shared walking pace on the cover loop (units/s). */
const WALK_PACE = 1.05;

/** A person walking the loop path; contacts spawn into the shared FootFX pool. */
function LoopWalker({ settings, fx, start = Math.PI / 2, dir = -1, speed, scale = 0.78 }: { settings: CharacterSettings; fx: MutableRefObject<FootFXApi | null>; start?: number; dir?: 1 | -1; speed?: number; scale?: number }) {
  const group = useRef<THREE.Group>(null);
  const pos = useRef(new THREE.Vector3());
  const heading = useRef(0);
  const angle = useRef(start);
  const v = speed ?? (settings.device === 'walker' ? 0.75 : settings.device === 'independent' ? 1.4 : settings.device === 'wheelchair' ? 1.3 : 0.95);
  useFrame((_, dt) => {
    angle.current += (dir * v * Math.min(dt, 0.05)) / LOOP_R;
    const a = angle.current;
    pos.current.set(Math.cos(a) * LOOP_R, 0, Math.sin(a) * LOOP_R);
    // direction of travel = dir * (-sin a, cos a)
    heading.current = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
    if (group.current) {
      group.current.position.copy(pos.current);
      group.current.rotation.y = heading.current;
    }
  });
  const onStep: StepHandler = (side, kind, run) => spawnStep(fx.current, side, kind, run, pos.current, heading.current, scale);
  return (
    <group ref={group}>
      <Character settings={settings} action="walk" speed={v / scale} scale={scale} onStep={onStep} />
    </group>
  );
}

const base = (o: Partial<CharacterSettings>): CharacterSettings => ({ ...defaultCharacter(), pet: false, cape: false, backpack: false, glasses: false, mustache: false, ...o });
const PRESET = (id: string) => PRESETS.find((p) => p.id === id)!.settings;

/** The townsfolk of Na Kae – patients using different walking aids, a monk, a nurse, farmers… */
const PEOPLE = {
  grandmaWalker: base({ ...PRESET('grandma'), device: 'walker', pet: false, cape: false }),
  uncleCane: base({ ...PRESET('middleMan'), device: 'cane', hairStyle: 'short' }),
  auntieWheel: base({ ...PRESET('workingWoman'), device: 'wheelchair', backpack: false }),
  grandpaQuad: base({ ...PRESET('grandpa'), device: 'quadCane', cape: false, shirtColor: '#6FB6DB' }),
  monk: base({ gender: 'male', hairStyle: 'none', hairColor: '#E0AC85', skinTone: '#E0AC85', shirtColor: '#F08C1E', pantsColor: '#E07A10', outfit: 'monk' }),
  nurse: base({ gender: 'female', hairStyle: 'bun', hairColor: '#2B2320', skinTone: '#F0C4A0', shirtColor: '#FFFFFF', pantsColor: '#F4F4F4', outfit: 'nurse' }),
  farmerWoman: base({ gender: 'female', hairStyle: 'conehat', hairColor: '#2B2320', skinTone: '#D9A77E', shirtColor: '#2E4A7D', pantsColor: '#3B2A25', outfit: 'villager' }),
  farmerMan: base({ gender: 'male', hairStyle: 'short', hairColor: '#2B2320', skinTone: '#C98E66', shirtColor: '#2E4A7D', pantsColor: '#2B2320', outfit: 'villager' }),
  traveler: base({ ...PRESET('traveler'), cape: true, backpack: true }),
};

/**
 * Ethnic groups of Nakhon Phanom walking unaided. Costume colours are stylised
 * (dark indigo/black cloth with woven trim, shoulder cloths, headbands) – not exact replicas.
 */
const TRIBES: { group: string; s: CharacterSettings }[] = [
  { group: 'ผู้ไท', s: base({ gender: 'female', hairStyle: 'bun', hairColor: '#2B2320', skinTone: '#E8B48C', shirtColor: '#1E1E2C', pantsColor: '#1E1E2C', outfit: 'tribal', trim: '#C8102E', sash: '#C8102E', headband: '#FFFFFF' }) },
  { group: 'ผู้ไท', s: base({ gender: 'male', hairStyle: 'short', hairColor: '#2B2320', skinTone: '#D9A77E', shirtColor: '#1E1E2C', pantsColor: '#1E1E2C', outfit: 'tribal', trim: '#C8102E', sash: '#C8442E' }) },
  { group: 'ไทญ้อ', s: base({ gender: 'female', hairStyle: 'long', hairColor: '#2B2320', skinTone: '#F0C4A0', shirtColor: '#2E4A7D', pantsColor: '#7A2E2A', outfit: 'tribal', trim: '#F2E6C8', sash: '#E8A0BF' }) },
  { group: 'ไทแสก', s: base({ gender: 'male', hairStyle: 'short', hairColor: '#2B2320', skinTone: '#C98E66', shirtColor: '#2B2B3A', pantsColor: '#B3262E', outfit: 'tribal', trim: '#FFC857', headband: '#C8102E' }) },
  { group: 'ไทโส้', s: base({ gender: 'female', hairStyle: 'ponytail', hairColor: '#2B2320', skinTone: '#D9A77E', shirtColor: '#23395B', pantsColor: '#2B2320', outfit: 'tribal', trim: '#E8A0BF', sash: '#FFFFFF' }) },
  { group: 'ไทกะเลิง', s: base({ gender: 'male', hairStyle: 'conehat', hairColor: '#2B2320', skinTone: '#C98E66', shirtColor: '#2E4A7D', pantsColor: '#2B2320', outfit: 'tribal', trim: '#C8102E' }) },
];

/** Landmark placed around the plaza, facing the centre, with a floating Thai name label. */
function Place({ angle, r, scale, label, labelY, children, face = true }: { angle: number; r: number; scale: number; label: string; labelY: number; children: ReactNode; face?: boolean }) {
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;
  return (
    <group position={[x, 0, z]}>
      <group scale={scale} rotation={[0, face ? Math.atan2(-x, -z) : 0, 0]}>
        {children}
      </group>
      <Html position={[0, labelY, 0]} center distanceFactor={13} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="cover-label">{label}</div>
      </Html>
    </group>
  );
}

const deg = (d: number) => (d * Math.PI) / 180;

export function WelcomeStage({ settings }: { settings: CharacterSettings }) {
  const fx = useRef<FootFXApi | null>(null);
  const L = LANDMARKS;
  return (
    <>
      <SkyDome />
      <fog attach="fog" args={['#FFE3B8', 28, 105]} />
      {/* distant mountain ranges (Phu Phan) – far layer bluer, near layer greener; peaks sit on the horizon */}
      <MountainRange radius={80} count={36} yBase={-17} minH={11} maxH={17} color="#8FB4C8" peak="#A9C8D8" seed={11} />
      <MountainRange radius={62} count={30} yBase={-15} minH={8} maxH={13} color="#7BA98F" peak="#96BFA2" seed={5} />
      <MountainRange radius={48} count={24} yBase={-13} minH={6} maxH={9.5} color="#6A9E7C" peak="#86B48F" seed={23} />
      <SoftSky intensity={0.4} />
      <hemisphereLight args={['#FFF1DA', '#8FB57C', 0.6]} />
      <directionalLight position={[-9, 14, 8]} intensity={2.1} color="#FFE2B5" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-bias={-0.0005} />
      <group position={[0, -1.3, 0]}>
        <FloatingIsland r={9.6}>
          {/* loop path around the central plaza */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
            <ringGeometry args={[LOOP_R - 0.62, LOOP_R + 0.62, 80]} />
            <primitive object={surface('soil', '#B08E62')} attach="material" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
            <ringGeometry args={[LOOP_R - 0.48, LOOP_R + 0.48, 80]} />
            <primitive object={surface('soil', '#D9BC8A')} attach="material" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
            <circleGeometry args={[2.9, 48]} />
            <primitive object={surface('stone', '#D8CBB0')} attach="material" />
          </mesh>

          {/* heart of Na Kae: Phra That Si Khun */}
          <group position={[0, 0, -0.3]} scale={0.62}>
            <L.GoldenChedi />
          </group>
          <Html position={[0, 0.25, 1.75]} center distanceFactor={13} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div className="cover-label is-main">วัดพระธาตุศรีคุณ</div>
          </Html>

          {/* landmarks around the plaza */}
          <Place angle={deg(-90)} r={7.6} scale={0.5} label="โรงพยาบาลนาแก" labelY={2.4}><L.Hospital /></Place>
          <Place angle={deg(-138)} r={7.5} scale={0.4} label="วัดป่าเทพนิมิตฯ" labelY={3.6}><L.FinalChedi /></Place>
          <Place angle={deg(-42)} r={7.4} scale={0.55} label="ศาลหลักเมืองนาแก" labelY={3.0}><L.CityPillar /></Place>
          <Place angle={deg(180)} r={7.5} scale={0.5} label="ที่ว่าการอำเภอนาแก" labelY={2.3}><L.DistrictOffice /></Place>
          <Place angle={deg(0)} r={7.6} scale={0.48} label="วัดส้างพระอินทร์" labelY={2.6}><L.IsanTemple /></Place>
          <Place angle={deg(148)} r={7.4} scale={0.55} label="ตลาดสดนาแก" labelY={1.7}><L.Market /></Place>
          <Place angle={deg(-112)} r={9.3} scale={0.55} label="ภูแฮ้ง" labelY={3.2} face={false}><L.PhuHaeng /></Place>

          {/* trees & flowers between places */}
          {[[-20, 8.4, 0], [-66, 8.6, 1], [-160, 8.6, 2], [20, 8.5, 1], [60, 8.4, 0], [110, 8.6, 2], [125, 6.9, 1], [72, 6.9, 0], [-15, 6.6, 2], [-165, 6.7, 0]].map(([a, r, k], i) => {
            const p: [number, number, number] = [Math.cos(deg(a)) * r, 0, Math.sin(deg(a)) * r];
            return k === 0 ? <SugarPalm key={i} position={p} s={0.85} /> : k === 1 ? <Tree key={i} position={p} s={0.9} color={i % 2 ? '#4FAF5B' : '#3E9E52'} /> : <Pine key={i} position={p} s={0.85} />;
          })}
          {[[95, 7.2], [80, 8.6], [105, 8.4], [40, 7.0], [140, 8.8], [-30, 3.6], [210, 3.6], [90, 3.5]].map(([a, r], i) => (
            <Sway key={`f${i}`} position={[Math.cos(deg(a)) * r, 0, Math.sin(deg(a)) * r]} amount={0.15} speed={2} phase={i}>
              {[0, 1, 2, 3].map((k) => (
                <mesh key={k} position={[Math.cos(k * 1.7) * 0.18, 0.18, Math.sin(k * 1.7) * 0.18]}>
                  <sphereGeometry args={[0.07, 8, 6]} />
                  <meshStandardMaterial color={['#F29CB7', '#FFC857', '#FFFFFF', '#E8A0BF'][(i + k) % 4]} />
                </mesh>
              ))}
            </Sway>
          ))}
          <IslandWaterfall />

          {/* the hero and the people of Na Kae */}
          {/* everyone walks the same way at the same pace, evenly spaced, so nobody bumps into each other */}
          {[settings, PEOPLE.grandmaWalker, ...TRIBES.slice(0, 2).map((t) => t.s), PEOPLE.uncleCane, ...TRIBES.slice(2, 4).map((t) => t.s), PEOPLE.auntieWheel, ...TRIBES.slice(4).map((t) => t.s), PEOPLE.grandpaQuad].map((p, i, all) => (
            <LoopWalker key={i} settings={p} fx={fx} start={deg(90) + (i * Math.PI * 2) / all.length} speed={WALK_PACE} scale={i === 0 ? 0.92 : 0.78} />
          ))}
          <Character settings={PEOPLE.monk} action="idle" position={[1.55, 0, 1.5]} rotationY={-0.35} scale={0.78} />
          <Character settings={PEOPLE.nurse} action="wave" position={[1.5, 0, -6.4]} rotationY={-0.3} scale={0.75} />
          <Character settings={PEOPLE.farmerWoman} action="happy" position={[-5.0, 0, 3.2]} rotationY={0.6} scale={0.75} />
          <Character settings={PEOPLE.farmerMan} action="idle" position={[-6.0, 0, 2.3]} rotationY={0.9} scale={0.75} />
          <Character settings={PEOPLE.traveler} action="rest" position={[6.1, 0, 3.9]} rotationY={-0.8} scale={0.75} />
          <FootFX api={fx} />

          <Sparkles count={70} scale={[18, 6, 18]} position={[0, 3, 0]} size={4} color="#FFE08A" speed={0.35} />
        </FloatingIsland>
      </group>
      <MiniIsland position={[-11.5, 2.2, -4]} phase={0} />
      <MiniIsland position={[11.8, 3.2, -5]} phase={1.7} />
      <MiniIsland position={[-10.5, -2.8, 4.5]} phase={3.1} />
      <ScreenSun ndc={[0.7, 0.22]} distance={50} size={3.2} />
      <CloudPuff position={[-13, -5.5, -6]} s={2} />
      <CloudPuff position={[12, -6, -3]} s={2.3} speed={0.12} />
      <CloudPuff position={[2, -8, 8]} s={1.8} speed={0.2} />
      <CloudPuff position={[-24, 9, -32]} s={2.4} speed={0.06} />
      <CloudPuff position={[20, 11, -34]} s={2.6} speed={0.07} />
      <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.3} maxPolarAngle={Math.PI / 2.15} minPolarAngle={Math.PI / 3.8} target={[0, 0.2, 0]} />
    </>
  );
}

export function PreviewStage({ settings, action }: { settings: CharacterSettings; action: CharAction }) {
  const fx = useRef<FootFXApi | null>(null);
  const moving = action === 'walk' || action === 'run';
  const v = action === 'run' && settings.device === 'independent' ? 3 : settings.device === 'walker' ? 0.7 : 1.2;
  const origin = useMemo(() => new THREE.Vector3(), []);
  const onStep: StepHandler = (side, kind, run) => spawnStep(fx.current, side, kind, run, origin, 0);
  return (
    <>
      <Lights />
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <cylinderGeometry args={[1.6, 1.75, 0.3, 40]} />
        <primitive object={surface('stone', '#B9AD98')} attach="material" />
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.55, 40]} />
        <primitive object={surface('grass', '#8FB05A')} attach="material" />
      </mesh>
      <Character settings={settings} action={action} speed={v} onStep={onStep} />
      <FootFX api={fx} scroll={moving ? v : 0} />
      <OrbitControls enablePan={false} minDistance={2.5} maxDistance={7} target={[0, 0.9, 0]} maxPolarAngle={Math.PI / 1.9} />
    </>
  );
}

export function RewardStage({ open }: { open: boolean }) {
  const lid = useRef<THREE.Group>(null);
  const coin = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!open) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current;
    if (lid.current) lid.current.rotation.x = -Math.min(1, Math.max(0, (t - 0.3) / 0.6)) * 1.9;
    if (coin.current) {
      const k = Math.min(1, Math.max(0, (t - 0.6) / 0.8));
      coin.current.position.y = 0.6 + k * 0.75 + Math.sin(t * 3) * 0.05 * k;
      coin.current.scale.setScalar(0.3 + k * 0.9);
      coin.current.rotation.y = t * 5;
    }
  });
  return (
    <>
      <Lights shadows={false} />
      <group position={[0, -0.6, 0]} rotation={[0.15, -0.5, 0]}>
        <Box args={[1.6, 0.8, 1.0]} color="#A66B3F" position={[0, 0.4, 0]} />
        <Box args={[1.65, 0.1, 1.05]} color="#FFC857" position={[0, 0.78, 0]} metalness={0.6} />
        {[-0.6, 0.6].map((x) => (
          <Box key={x} args={[0.12, 0.82, 1.05]} color="#E0A325" position={[x, 0.41, 0]} metalness={0.6} />
        ))}
        <group ref={lid} position={[0, 0.8, -0.5]}>
          <mesh position={[0, 0.18, 0.5]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.5, 0.5, 1.6, 20, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#8B5A33" side={THREE.DoubleSide} />
          </mesh>
          <Box args={[0.25, 0.25, 0.08]} color="#FFC857" position={[0, 0.1, 1.0]} metalness={0.7} />
        </group>
        <pointLight position={[0, 1.2, 0]} color="#FFD27A" intensity={open ? 4 : 0} distance={4} />
      </group>
      <group ref={coin} position={[0, 0.6, 0]}>
        <Coin size={0.45} speed={0} />
      </group>
      {open && <Sparkles count={60} scale={[3, 3, 3]} position={[0, 0.8, 0]} size={6} color="#FFE08A" speed={1.5} />}
    </>
  );
}
