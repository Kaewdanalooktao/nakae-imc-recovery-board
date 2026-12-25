// Procedural storybook-realistic character (sculpted in human.ts) with joint-based animation and assistive devices.
// Animations are driven in useFrame from the `action` prop – no external assets needed.
import { useMemo, useRef, type ReactNode } from 'react';
import type React from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { CharacterSettings } from '../types';
import { Coin, shade } from './parts';
import {
  HEAD_R, bandGeometry, bodyPoint, capeGeometry, cuff, faceLine, facePoint, forearm, hairGeometry, headGeometry, headPoint, hipsGeometry, irisMat, lensMat, longHairGeometry, longSleeve,
  mat, plaidMat, rod, scleraMat, shin as shinGeo, shoe, sinMat, skirt, sleeve, strapGeometry, thigh as thighGeo, torsoGeometry, trouser, upperArm, vestGeometry, type Finish,
} from './human';

export type CharAction = 'idle' | 'walk' | 'run' | 'happy' | 'wave' | 'coin' | 'levelUp' | 'rest';
export type Expression = 'smile' | 'excited' | 'happy' | 'sleepy';
/** Ground contact events used for dust puffs / footprints / tyre tracks. */
export type StepKind = 'foot' | 'wheel' | 'walker';
export type StepHandler = (side: -1 | 1, kind: StepKind, run: boolean) => void;

export const ACTION_LABELS: Record<CharAction, string> = {
  idle: 'ยืนพัก (Idle)',
  walk: 'เดิน / เคลื่อนที่',
  run: 'วิ่ง',
  happy: 'ดีใจ',
  wave: 'โบกมือ',
  coin: 'เก็บเหรียญ',
  levelUp: 'เลเวลอัป',
  rest: 'นั่งพัก',
};

const EXPRESSION_FOR: Record<CharAction, Expression> = {
  idle: 'smile', walk: 'smile', run: 'excited', happy: 'happy', wave: 'excited', coin: 'excited', levelUp: 'happy', rest: 'sleepy',
};

interface Props {
  settings: CharacterSettings;
  action: CharAction;
  /** Forward speed in units/s (drives wheel rotation). */
  speed?: number;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  onStep?: StepHandler;
}

const LEATHER = '#8A5A34';
const LEATHER_DARK = '#4E301C';
const BOOT = '#5A3823';
const BRASS = '#D9A441';

type V3 = [number, number, number];

/** Softly lit mesh with inline geometry (props, hats, the elephant). */
function P({ children, position, rotation, scale, color, kind = 'plain' }: { children: ReactNode; position?: V3; rotation?: V3; scale?: V3 | number; color: string; kind?: Finish; outline?: boolean; t?: number }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} material={mat(kind, color)} castShadow>
      {children}
    </mesh>
  );
}
/** Mesh from a shared sculpted geometry. */
function G({ geo, m, shadow = true, ...p }: { geo: THREE.BufferGeometry; m: THREE.Material; shadow?: boolean; position?: V3; rotation?: V3; scale?: V3 | number }) {
  return <mesh geometry={geo} material={m} castShadow={shadow} {...p} />;
}

const HIP = 0.8;
const EYE_X = 0.35;
const EYE_Y = 0.045;
const EYE_R = 0.05;


export function Character({ settings, action, speed = 0, position = [0, 0, 0], rotationY = 0, scale = 1, onStep }: Props) {
  const s = settings;
  const device = s.device;
  const seated = device === 'wheelchair';
  const expr = EXPRESSION_FOR[action];

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const thighL = useRef<THREE.Group>(null);
  const thighR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const walker = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const wheelAngle = useRef(0);
  const actionStart = useRef({ action, t: 0 });
  const cape = useRef<THREE.Group>(null);
  const scarf = useRef<THREE.Group>(null);
  const pony = useRef<THREE.Group>(null);
  const feather = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const gait = useRef(0);
  const lastCos = useRef(0);
  const lastWalk = useRef(0);
  const wheelDist = useRef(0);
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (actionStart.current.action !== action) actionStart.current = { action, t };
    const at = t - actionStart.current.t;
    if (!body.current || !armL.current || !armR.current || !thighL.current || !thighR.current || !shinL.current || !shinR.current || !head.current || !torso.current) return;

    // reset pose
    let by = HIP, bRotX = 0, bRotY = 0, headX = 0, headZ = 0, torsoX = 0;
    let aLx = 0.05, aLz = 0.12, aRx = 0.05, aRz = -0.12;
    let tLx = 0, tRx = 0, sLx = 0, sRx = 0;
    let eL = -0.12, eR = -0.12, bRotZ = 0, torsoY = 0, headY = 0;
    const step = Math.min(dt, 0.05);

    const moving = action === 'walk' || action === 'run';
    const slowDevice = device === 'walker' || device === 'quadCane' || device === 'cane';

    if (seated) {
      by = 0.63;
      tLx = tRx = -1.5;
      sLx = sRx = 1.45;
    }

    switch (action) {
      case 'idle': {
        by += Math.sin(t * 2) * 0.012;
        headZ = Math.sin(t * 0.7) * 0.05;
        aLz += Math.sin(t * 2) * 0.03;
        aRz -= Math.sin(t * 2) * 0.03;
        if (seated) {
          aLx = aRx = -0.35;
          eL = eR = -0.95;
        }
        break;
      }
      case 'walk':
      case 'run': {
        const run = action === 'run' && !seated && !slowDevice;
        if (seated) {
          // wheelchair push: both arms cycle on the hand rims
          const c = t * 4;
          aLx = aRx = -0.15 + Math.sin(c) * 0.4;
          eL = eR = -0.65 - Math.cos(c) * 0.3;
          aLz = 0.35;
          aRz = -0.35;
          torsoX = 0.12 + Math.sin(c) * 0.06;
          wheelDist.current += (speed || 1.2) * step;
          if (wheelDist.current > 0.32) {
            wheelDist.current = 0;
            onStepRef.current?.(-1, 'wheel', false);
            onStepRef.current?.(1, 'wheel', false);
          }
        } else if (device === 'walker') {
          const c = (t * 1.6) % 1; // gait cycle: lift walker → step L → step R
          const stepL = c > 0.3 && c < 0.65 ? Math.sin(((c - 0.3) / 0.35) * Math.PI) : 0;
          const stepR = c > 0.65 ? Math.sin(((c - 0.65) / 0.35) * Math.PI) : 0;
          tLx = -stepL * 0.55;
          sLx = stepL * 0.6;
          tRx = -stepR * 0.55;
          sRx = stepR * 0.6;
          aLx = aRx = -0.42;
          eL = eR = -0.4;
          aLz = 0.1;
          aRz = -0.1;
          torsoX = 0.18;
          by += (stepL + stepR) * 0.02;
          const prevC = lastWalk.current;
          lastWalk.current = c;
          if (prevC < 0.3 && c >= 0.3) onStepRef.current?.(1, 'walker', false);
          if (prevC < 0.65 && c >= 0.65) onStepRef.current?.(-1, 'foot', false);
          if (prevC > c) onStepRef.current?.(1, 'foot', false);
          if (walker.current) {
            const lift = c < 0.3 ? Math.sin((c / 0.3) * Math.PI) : 0;
            walker.current.position.y = lift * 0.07;
            walker.current.position.z = 0.3 + (c < 0.3 ? c / 0.3 : 1 - (c - 0.3) / 0.7) * 0.12;
          }
        } else {
          // Gait phase advances with distance travelled, so feet never slide:
          // one step (half a cycle = π) per stride length.
          const stride = run ? 1.1 : slowDevice ? 0.46 : 0.7;
          const v = speed > 0 ? speed : run ? 3 : 1.2;
          gait.current += (Math.PI * v * step) / stride;
          const sn = Math.sin(gait.current);
          const cs = Math.cos(gait.current);
          const amp = run ? 0.85 : slowDevice ? 0.32 : 0.48;
          // left thigh forward when sn > 0 (negative x = forward)
          tLx = -sn * amp;
          tRx = sn * amp;
          // knee flexes while the leg swings through, straight in stance (heel strike → push off)
          const flex = run ? 1.9 : 1.45;
          sLx = Math.max(0, cs) ** 1.4 * amp * flex + 0.04;
          sRx = Math.max(0, -cs) ** 1.4 * amp * flex + 0.04;
          // arms counter-swing; elbows bend more on the forward swing
          aLx = sn * amp * 0.8;
          aRx = -sn * amp * 0.8;
          eL = run ? -1.35 : -(0.22 + Math.max(0, -sn) * 0.5);
          eR = run ? -1.35 : -(0.22 + Math.max(0, sn) * 0.5);
          if (device === 'cane' || device === 'quadCane') {
            // cane is planted together with the opposite (left) leg
            aRx = -0.12 - sn * 0.32;
            aRz = -0.05;
            eR = 0;
          }
          if (run) {
            aLz = 0.22;
            aRz = -0.22;
            torsoX = 0.24;
          } else torsoX = 0.05;
          // body is lowest at heel strike (legs spread), highest at mid-stance
          by += (1 - Math.abs(sn)) * (run ? 0.1 : 0.035) - (run ? 0.1 : slowDevice ? 0.03 : 0.065);
          bRotZ = cs * (run ? 0.025 : 0.03); // weight shift over the stance leg
          torsoY = sn * (run ? 0.2 : 0.13); // shoulders counter-rotate against hips
          headY = -torsoY * 0.8;
          headZ = -bRotZ * 0.7;
          // heel strike when a leg reaches its front-most point
          const prev = lastCos.current;
          lastCos.current = cs;
          if (prev > 0 && cs <= 0) onStepRef.current?.(-1, 'foot', run);
          else if (prev < 0 && cs >= 0) onStepRef.current?.(1, 'foot', run);
        }
        break;
      }
      case 'happy': {
        eL = eR = -0.2;
        const j = Math.abs(Math.sin(at * 6));
        if (!seated) by += j * 0.32;
        aLz = 2.5 + Math.sin(at * 12) * 0.25;
        aRz = -2.5 - Math.sin(at * 12) * 0.25;
        headX = -0.15;
        if (!seated) {
          tLx = tRx = -j * 0.4;
          sLx = sRx = j * 0.7;
        }
        break;
      }
      case 'wave': {
        aRz = -2.5;
        aRx = -0.2;
        eR = -0.35 + Math.sin(at * 9) * 0.45;
        headZ = 0.12;
        by += Math.sin(t * 2) * 0.01;
        break;
      }
      case 'coin': {
        const j = Math.max(0, Math.sin(Math.min(at, 0.9) * Math.PI / 0.9));
        if (!seated) by += j * 0.45;
        aLz = 2.8;
        aRz = -2.8;
        headX = -0.35;
        break;
      }
      case 'levelUp': {
        bRotY = at * 7;
        if (!seated) by += Math.abs(Math.sin(at * 5)) * 0.4;
        aLz = 2.6;
        aRz = -2.6;
        break;
      }
      case 'rest': {
        if (!seated) {
          by = 0.12;
          tLx = tRx = -1.45;
          sLx = sRx = 0.25;
        }
        headX = 0.25 + Math.sin(t * 1.2) * 0.04;
        torsoX = 0.05 + Math.sin(t * 1.2) * 0.02;
        aLx = aRx = -0.6;
        eL = eR = -0.9;
        aLz = 0.35;
        aRz = -0.35;
        break;
      }
    }

    // Walker idle pose keeps hands on the frame
    if (device === 'walker' && !moving && action !== 'happy' && action !== 'wave' && action !== 'coin' && action !== 'levelUp' && action !== 'rest') {
      aLx = aRx = -0.42;
      eL = eR = -0.4;
      aLz = 0.1;
      aRz = -0.1;
      torsoX = 0.12;
    }
    if (walker.current && !moving) {
      walker.current.position.y = 0;
      walker.current.position.z = 0.33;
    }
    // Cane idle pose: hold cane vertical
    if ((device === 'cane' || device === 'quadCane') && !moving && (action === 'idle' || action === 'rest')) {
      aRx = action === 'rest' ? -0.6 : -0.12;
      aRz = -0.05;
      eR = 0;
    }
    if (!moving) lastCos.current = 0;

    const k = Math.min(1, dt * 14);
    const lerp = (o: THREE.Object3D, axis: 'x' | 'y' | 'z', v: number) => (o.rotation[axis] += (v - o.rotation[axis]) * k);
    body.current.position.y += (by - body.current.position.y) * k;
    lerp(body.current, 'x', bRotX);
    lerp(body.current, 'z', bRotZ);
    lerp(torso.current, 'y', torsoY);
    lerp(head.current, 'y', headY);
    if (foreL.current) lerp(foreL.current, 'x', eL);
    if (foreR.current) lerp(foreR.current, 'x', eR);
    if (action === 'levelUp') body.current.rotation.y = bRotY;
    else body.current.rotation.y += (0 - body.current.rotation.y) * k;
    lerp(torso.current, 'x', torsoX);
    lerp(head.current, 'x', headX);
    lerp(head.current, 'z', headZ);
    lerp(armL.current, 'x', aLx);
    // aLz / aRz are authored as "outward" angles; mirror them onto each shoulder.
    lerp(armL.current, 'z', -aLz);
    lerp(armR.current, 'x', aRx);
    lerp(armR.current, 'z', -aRz);
    lerp(thighL.current, 'x', tLx);
    lerp(thighR.current, 'x', tRx);
    lerp(shinL.current, 'x', sLx);
    lerp(shinR.current, 'x', sRx);

    // eyelids: blink, sleepy, and a soft squint when excited
    if (eyes.current) {
      const shut = expr === 'sleepy' ? 0.8 : t % 3.9 < 0.13 ? 1 : 0;
      for (const lid of eyes.current.children) {
        const target = lid.userData.up ? -0.66 + shut * 1.36 : 0.62 - shut * 0.2;
        lid.rotation.x += (target - lid.rotation.x) * Math.min(1, dt * 30);
      }
    }
    // wheelchair wheels
    if (seated) {
      const v = moving ? (speed || 1.2) : 0;
      wheelAngle.current += (v * dt) / 0.32;
      wheels.current.forEach((w) => w && (w.rotation.x = wheelAngle.current));
    }
  });

  // Accessories that follow motion (cape, scarf tail, ponytail, feather)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const moving = action === 'walk' || action === 'run';
    const energy = action === 'run' ? 1.6 : moving ? 1 : action === 'happy' || action === 'levelUp' || action === 'coin' ? 1.2 : 0.35;
    if (cape.current) cape.current.rotation.x = 0.12 + energy * 0.28 + Math.sin(t * (moving ? 9 : 2.2)) * 0.06 * energy;
    if (scarf.current) scarf.current.rotation.z = 0.25 + Math.sin(t * 5) * 0.12 * energy;
    if (pony.current) pony.current.rotation.x = 0.55 + Math.sin(t * (moving ? 8 : 2.5)) * 0.15 * energy;
    if (feather.current) feather.current.rotation.z = -0.55 + Math.sin(t * 4) * 0.08 * (energy + 0.4);
  });

  const skin = s.skinTone;
  const female = s.gender === 'female';
  const sex = female ? 'f' : 'm';
  const outfit = s.outfit ?? 'adventurer';
  const adv = outfit === 'adventurer';
  const monk = outfit === 'monk';
  const elder = ['#ECECEC', '#E3E3E3', '#B9B9B9'].includes(s.hairColor);
  // Leather jerkin, unless the tunic itself is brown – then a forest-green jerkin.
  const vest = ['#A66B3F', '#7D6A4F', '#C9B79C'].includes(s.shirtColor) ? '#2F855A' : LEATHER;
  const scarfColor = s.shirtColor === '#FFC857' ? '#C8443A' : '#E3A93A';
  const trim = s.trim ?? '#B3262E';
  const cloth = mat('cloth', s.shirtColor);
  const skinM = mat('skin', skin);
  const longArms = outfit === 'tribal' || outfit === 'villager';
  const wearsSkirt = female && !seated;
  const waist = female ? 0.115 : 0.07;

  const hair = useMemo(() => {
    const m = mat('hair', s.hairColor);
    const back = (
      <G geo={hairGeometry('tied')} m={m} />
    );
    switch (s.hairStyle) {
      case 'none':
        return null;
      case 'bald':
        return <G geo={hairGeometry('balding')} m={m} />;
      case 'short':
        return <G geo={hairGeometry('crop')} m={m} />;
      case 'bun':
        return (
          <group>
            {back}
            <mesh position={[0, 0.235, -0.175]} rotation={[-0.7, 0, 0]} scale={[1, 0.82, 1]} material={m} castShadow>
              <torusKnotGeometry args={[0.052, 0.04, 80, 12, 1, 2]} />
            </mesh>
            <mesh position={[0, 0.235, -0.175]} material={m} castShadow>
              <sphereGeometry args={[0.08, 24, 18]} />
            </mesh>
            <P position={[0, 0.25, -0.19]} rotation={[0, 0, 1.15]} color={BRASS} kind="metal">
              <cylinderGeometry args={[0.005, 0.005, 0.24, 8]} />
            </P>
            <group position={[0.15, 0.2, -0.1]} rotation={[0, 0.9, 0]}>
              {[0, 1, 2, 3, 4].map((k) => (
                <P key={k} position={[Math.cos((k * Math.PI * 2) / 5) * 0.026, Math.sin((k * Math.PI * 2) / 5) * 0.026, 0]} rotation={[0, 0, (k * Math.PI * 2) / 5]} scale={[1.3, 0.8, 0.4]} color="#FBF3E4">
                  <sphereGeometry args={[0.021, 12, 8]} />
                </P>
              ))}
              <P position={[0, 0, 0.006]} color="#F0B43C">
                <sphereGeometry args={[0.012, 10, 8]} />
              </P>
            </group>
          </group>
        );
      case 'long':
        return (
          <group>
            <G geo={hairGeometry('fringe')} m={m} />
            <G geo={longHairGeometry()} m={m} />
          </group>
        );
      case 'ponytail':
        return (
          <group>
            <G geo={hairGeometry('fringe')} m={m} />
            <P position={[0, 0.115, -0.3]} rotation={[0.5, 0, 0]} color="#B8322B" kind="cloth">
              <torusGeometry args={[0.036, 0.014, 10, 24]} />
            </P>
            <group ref={pony} position={[0, 0.115, -0.3]}>
              <mesh position={[0, -0.19, -0.02]} material={m} castShadow>
                <latheGeometry args={[[[0.004, -0.2], [0.03, -0.13], [0.052, -0.02], [0.056, 0.08], [0.04, 0.15], [0.026, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 20]} />
              </mesh>
            </group>
          </group>
        );
      case 'conehat':
        // Isan farmer's woven hat (ngob)
        return (
          <group>
            <G geo={hairGeometry('crop')} m={m} />
            <group position={[0, 0.2, -0.01]} rotation={[-0.06, 0, 0]}>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <P key={k} position={[0, 0.03 + k * 0.034, 0]} color={k % 2 ? '#D3B06A' : '#E0C07E'} kind="cloth">
                  <cylinderGeometry args={[0.43 - (k + 1) * 0.07, 0.43 - k * 0.07, 0.036, 48, 1, k < 5]} />
                </P>
              ))}
              <P position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} color="#B08A45">
                <torusGeometry args={[0.43, 0.009, 8, 56]} />
              </P>
            </group>
          </group>
        );
      case 'hat':
        return (
          <group>
            <G geo={hairGeometry('crop')} m={m} />
            <group position={[0, 0.165, -0.015]} rotation={[-0.1, 0, 0.05]}>
              <P color="#A97C48" kind="cloth">
                <latheGeometry args={[[[0.24, 0.02], [0.32, 0.0], [0.4, 0.012], [0.45, 0.045], [0.45, 0.055], [0.4, 0.024], [0.32, 0.013], [0.268, 0.03], [0.262, 0.1], [0.24, 0.18], [0.16, 0.222], [0.002, 0.205]].map(([x, y]) => new THREE.Vector2(x, y)), 56]} />
              </P>
              <P position={[0, 0.05, 0]} color="#2F6B4C" kind="cloth">
                <cylinderGeometry args={[0.27, 0.274, 0.045, 48, 1, true]} />
              </P>
              <group ref={feather} position={[0.265, 0.06, -0.04]}>
                <P position={[0, 0.12, 0]} scale={[0.28, 1, 0.07]} color="#B8322B">
                  <sphereGeometry args={[0.12, 16, 14]} />
                </P>
              </group>
            </group>
          </group>
        );
    }
  }, [s.hairStyle, s.hairColor]);

  const leg = (side: number, thighRef: React.RefObject<THREE.Group>, shinRef: React.RefObject<THREE.Group>) => {
    const bare = wearsSkirt;
    const pants = mat('cloth', s.pantsColor);
    return (
      <group key={side} ref={thighRef} position={[side * 0.092, 0, 0]}>
        <G geo={thighGeo()} m={bare ? skinM : pants} />
        <group ref={shinRef} position={[0, -0.37, 0]}>
          <G geo={shinGeo()} m={skinM} />
          {!bare && <G geo={trouser()} m={pants} scale={adv ? [0.93, 0.6, 0.93] : 1} />}
          {adv && (
            <P position={[0, -0.27, 0]} color={BOOT} kind="leather">
              <cylinderGeometry args={[0.076, 0.06, 0.17, 24]} />
            </P>
          )}
          {adv && (
            <P position={[0, -0.188, 0]} rotation={[Math.PI / 2, 0, 0]} color={LEATHER} kind="leather">
              <torusGeometry args={[0.073, 0.011, 8, 28]} />
            </P>
          )}
          <G geo={shoe()} m={monk ? skinM : mat('leather', outfit === 'nurse' ? '#F4F2EE' : adv ? BOOT : '#3B2A22')} position={[0, -0.385, 0]} />
          <G geo={shoe()} m={mat('plain', outfit === 'nurse' ? '#C9C9C9' : '#241812')} position={[0, -0.402, 0]} scale={[1.06, 0.4, 1.04]} />
        </group>
      </group>
    );
  };

  const cane = (device === 'cane' || device === 'quadCane') && (
    <group position={[0, -0.285, 0.012]}>
      <mesh position={[0, -0.33, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.012, 0.68, 14]} />
        <meshStandardMaterial color={device === 'cane' ? '#7D4D2A' : '#9AA3AD'} metalness={device === 'cane' ? 0 : 0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.012, 0.012]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.018, 0.11, 8, 14]} />
        <meshStandardMaterial color="#3A3A3A" />
      </mesh>
      {device === 'quadCane' ? (
        <group position={[0, -0.64, 0]}>
          <mesh>
            <boxGeometry args={[0.14, 0.03, 0.14]} />
            <meshStandardMaterial color="#9AA3AD" metalness={0.7} roughness={0.35} />
          </mesh>
          {[[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x, -0.03, z]}>
              <sphereGeometry args={[0.025, 8, 6]} />
              <meshStandardMaterial color="#222" />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh position={[0, -0.675, 0]}>
          <sphereGeometry args={[0.02, 12, 10]} />
          <meshStandardMaterial color="#222" />
        </mesh>
      )}
    </group>
  );

  const browUp = expr === 'happy' || expr === 'excited' ? 0.05 : expr === 'sleepy' ? -0.03 : 0;
  const bushy = elder || s.mustache;
  const eyeAt = (side: number) => {
    const p = facePoint(side * EYE_X, EYE_Y);
    return [p.x, p.y, p.z - EYE_R * 0.66] as V3;
  };

  return (
    <group ref={root} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color="#1d3b2a" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {seated && <Wheelchair wheels={wheels} />}
      {device === 'walker' && (
        <group ref={walker} position={[0, 0, 0.33]}>
          <WalkerFrame />
        </group>
      )}

      <group ref={body} position={[0, HIP, 0]}>
        {leg(-1, thighL, shinL)}
        {leg(1, thighR, shinR)}

        <group ref={torso}>
          <G geo={torsoGeometry(sex)} m={cloth} />
          {!monk && !wearsSkirt && <G geo={hipsGeometry(sex)} m={mat('cloth', s.pantsColor)} />}
          {/* neck and collar */}
          <P position={[0, 0.6, 0]} color={skin} kind="skin">
            <cylinderGeometry args={[female ? 0.05 : 0.06, female ? 0.062 : 0.074, 0.15, 28]} />
          </P>
          {!monk && (
            <P position={[0, 0.562, 0.004]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[1, 0.9, 1]} color={outfit === 'tribal' ? trim : shade(s.shirtColor, -0.1)} kind="cloth">
              <torusGeometry args={[female ? 0.072 : 0.082, 0.014, 10, 36]} />
            </P>
          )}
          {/* placket and buttons */}
          {!monk && (
            <>
              <G geo={PLACKET(sex)} m={outfit === 'tribal' ? mat('cloth', trim) : mat('cloth', shade(s.shirtColor, -0.06))} shadow={false} />
              {[0.46, 0.38, 0.3, 0.22, 0.14].map((y) => {
                const p = bodyPoint(sex, 0, y, 0.009);
                return (
                  <P key={y} position={[0, p.y, p.z]} rotation={[Math.PI / 2, 0, 0]} color={outfit === 'tribal' ? '#D8D8DC' : '#F4EAD8'} kind={outfit === 'tribal' ? 'metal' : 'plain'}>
                    <cylinderGeometry args={[0.0085, 0.0085, 0.006, 14]} />
                  </P>
                );
              })}
            </>
          )}

          {adv && (
            <>
              <mesh geometry={vestGeometry(sex)} material={leatherVest(vest)} castShadow />
              {/* pha khao ma slung across the chest */}
              <G geo={bandGeometry(sex, 0.29, 0.17, 0.07, 0.03)} m={plaidMat()} />
              <G geo={bandGeometry(sex, waist, 0, 0.042, 0.028)} m={mat('leather', LEATHER_DARK)} />
              <P position={[0, waist, bodyPoint(sex, 0, waist, 0.034).z]} color={BRASS} kind="metal">
                <torusGeometry args={[0.022, 0.006, 8, 4]} />
              </P>
              <RoundedBox args={[0.08, 0.09, 0.045]} radius={0.016} smoothness={3} position={[0.185, waist - 0.05, 0.09]} rotation={[0, 0.9, 0]} material={mat('leather', LEATHER)} castShadow />
              {/* recovery badge */}
              <group position={[bodyPoint(sex, 0.55, 0.36, 0.03).x, 0.38, bodyPoint(sex, 0.55, 0.36, 0.03).z]} rotation={[0, 0.5, 0]}>
                <P rotation={[Math.PI / 2, 0, 0]} color={BRASS} kind="metal">
                  <cylinderGeometry args={[0.026, 0.026, 0.008, 28]} />
                </P>
                {[0, 1].map((k) => (
                  <P key={k} position={[0, 0, 0.005]} rotation={[0, 0, (k * Math.PI) / 2]} color="#2F855A">
                    <boxGeometry args={[0.03, 0.009, 0.004]} />
                  </P>
                ))}
              </group>
              {/* scarf */}
              <P position={[0, 0.575, 0.004]} rotation={[Math.PI / 2 - 0.16, 0, 0]} scale={[1, 0.95, 1.25]} color={scarfColor} kind="cloth">
                <torusGeometry args={[0.086, 0.028, 14, 40]} />
              </P>
              <group ref={scarf} position={[0.045, 0.555, 0.1]}>
                <P position={[0, -0.07, 0.012]} rotation={[-0.2, 0, 0]} scale={[1, 1, 0.3]} color={scarfColor} kind="cloth">
                  <capsuleGeometry args={[0.028, 0.1, 8, 16]} />
                </P>
              </group>
            </>
          )}

          {monk && (
            <>
              <G geo={bandGeometry(sex, 0.27, -0.2, 0.17, 0.018)} m={mat('cloth', shade(s.shirtColor, -0.08))} />
              <G geo={skirt(true)} m={cloth} />
              <P position={[0, 0.2, 0.24]} color="#2E2622" kind="metal">
                <sphereGeometry args={[0.085, 28, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
              </P>
            </>
          )}
          {outfit === 'tribal' && (
            <>
              <G geo={bandGeometry(sex, 0.03, 0, 0.045, 0.012)} m={mat('cloth', trim)} />
              {s.sash && <G geo={bandGeometry(sex, 0.29, 0.18, 0.085, 0.016)} m={mat('cloth', s.sash)} />}
            </>
          )}
          {outfit === 'villager' && <G geo={bandGeometry(sex, 0.05, 0, 0.085, 0.02)} m={plaidMat()} />}
          {wearsSkirt && <G geo={skirt(false)} m={outfit === 'nurse' ? cloth : sinMat(s.pantsColor, outfit === 'tribal' ? trim : shade(s.pantsColor, -0.12))} />}

          {s.cape && (
            <group ref={cape} position={[0, 0.535, -0.09]}>
              <G geo={capeGeometry()} m={mat('cloth', s.shirtColor === '#E05A5A' ? '#2F855A' : '#A8322C')} />
            </group>
          )}

          {s.backpack && (
            <group position={[0, 0.27, -0.24]}>
              <RoundedBox args={[0.27, 0.33, 0.14]} radius={0.04} smoothness={4} material={mat('leather', LEATHER)} castShadow />
              <RoundedBox args={[0.28, 0.13, 0.155]} radius={0.035} smoothness={4} position={[0, 0.11, 0]} material={mat('leather', LEATHER_DARK)} castShadow />
              <RoundedBox args={[0.17, 0.11, 0.05]} radius={0.02} smoothness={3} position={[0, -0.07, -0.08]} material={mat('leather', LEATHER_DARK)} castShadow />
              <P position={[0, 0.215, 0]} rotation={[0, 0, Math.PI / 2]} color="#7FB69A" kind="cloth">
                <capsuleGeometry args={[0.052, 0.24, 8, 20]} />
              </P>
            </group>
          )}

          {s.backpack && [-1, 1].map((side) => <G key={side} geo={strapGeometry(sex, side)} m={mat('leather', LEATHER_DARK)} />)}

          {/* arms */}
          {[
            { ref: armL, side: -1 },
            { ref: armR, side: 1 },
          ].map(({ ref, side }) => {
            const bareArm = monk && side === 1;
            return (
              <group key={side} ref={ref} position={[side * (female ? 0.172 : 0.2), 0.455, 0]}>
                <G geo={upperArm()} m={skinM} />
                {!bareArm && <G geo={longArms ? longSleeve() : sleeve()} m={cloth} />}
                <group ref={side === -1 ? foreL : foreR} position={[0, -0.25, 0]}>
                  <G geo={forearm()} m={skinM} />
                  {longArms && <G geo={cuff()} m={cloth} />}
                  {outfit === 'tribal' && (
                    <P position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} color={trim} kind="cloth">
                      <torusGeometry args={[0.052, 0.009, 8, 28]} />
                    </P>
                  )}
                  {adv && (
                    <P position={[0, -0.155, 0]} color={LEATHER} kind="leather">
                      <cylinderGeometry args={[0.046, 0.04, 0.085, 24]} />
                    </P>
                  )}
                  <Hand side={side} m={skinM} grip={(side === 1 && (device === 'cane' || device === 'quadCane')) || device === 'walker' || seated} />
                  {side === 1 && cane}
                </group>
              </group>
            );
          })}

          {/* head */}
          <group ref={head} position={[0, 0.915, 0.012]}>
            <G geo={headGeometry()} m={mat('face', skin)} />
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.231, -0.012, -0.018]} rotation={[0, side * 0.35, side * -0.12]}>
                <P scale={[0.38, 1, 0.68]} color={skin} kind="skin">
                  <sphereGeometry args={[0.058, 24, 18]} />
                </P>
                <P position={[side * 0.014, 0.004, 0.006]} rotation={[0, Math.PI / 2, 0]} scale={[0.66, 1, 1]} color={shade(skin, -0.08)} kind="skin">
                  <torusGeometry args={[0.036, 0.008, 8, 24]} />
                </P>
                {female && (
                  <P position={[side * 0.006, -0.066, 0.004]} color={BRASS} kind="metal">
                    <sphereGeometry args={[0.011, 12, 10]} />
                  </P>
                )}
              </group>
            ))}
            {hair}
            {outfit === 'tribal' && s.headband && <G geo={HEADBAND()} m={mat('cloth', s.headband)} />}
            {outfit === 'nurse' && (
              <group position={[0, 0.265, 0.09]} rotation={[-0.5, 0, 0]}>
                <P color="#FFFFFF" kind="cloth">
                  <cylinderGeometry args={[0.15, 0.13, 0.075, 32, 1, true, -1.15, 2.3]} />
                </P>
                {[0, 1].map((k) => (
                  <P key={k} position={[0, 0, 0.143]} rotation={[0, 0, (k * Math.PI) / 2]} color="#C8302E">
                    <boxGeometry args={[0.04, 0.012, 0.004]} />
                  </P>
                ))}
              </group>
            )}

            {/* eyes: eyeball, iris, catch-light */}
            {[-1, 1].map((side) => (
              <group key={side} position={eyeAt(side)} rotation={[0, side * 0.1, 0]}>
                <mesh material={scleraMat()}>
                  <sphereGeometry args={[EYE_R, 32, 24]} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={irisMat()}>
                  <sphereGeometry args={[EYE_R * 1.012, 36, 14, 0, Math.PI * 2, 0, 0.66]} />
                </mesh>
                <mesh position={[0.012, 0.017, EYE_R * 0.98]}>
                  <sphereGeometry args={[0.0065, 12, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
            {/* eyelids hinge around each eyeball */}
            <group ref={eyes}>
              {[-1, 1].flatMap((side) => [
                <group key={`u${side}`} userData={{ up: true }} position={eyeAt(side)} rotation={[-0.66, 0, 0]}>
                  <mesh material={mat('skin', shade(skin, -0.03))}>
                    <sphereGeometry args={[EYE_R * 1.1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  </mesh>
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={mat('plain', '#2A1812')}>
                    <torusGeometry args={[EYE_R * 1.09, female ? 0.0058 : 0.004, 8, 36, Math.PI]} />
                  </mesh>
                  {female && (
                    <mesh position={[side * EYE_R * 0.98, 0, EYE_R * 0.52]} rotation={[0, 0, side * -1.1]} material={mat('plain', '#2A1812')}>
                      <coneGeometry args={[0.0058, 0.026, 8]} />
                    </mesh>
                  )}
                </group>,
                <group key={`d${side}`} userData={{ up: false }} position={eyeAt(side)} rotation={[0.62, 0, 0]}>
                  <mesh rotation={[Math.PI, 0, 0]} material={mat('skin', shade(skin, -0.02))}>
                    <sphereGeometry args={[EYE_R * 1.07, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  </mesh>
                </group>,
              ])}
            </group>
            {/* eyebrows (monks shave theirs) */}
            {!monk && [-1, 1].map((side) => (
              <G
                key={side}
                geo={faceLine(`brow-${side}-${bushy}-${female}`, [[side * 0.16, 0.255], [side * 0.3, 0.32], [side * 0.45, 0.3], [side * 0.55, 0.235]], bushy ? 0.0135 : female ? 0.0065 : 0.01, 0.003)}
                m={mat('plain', elder ? s.hairColor : shade(s.hairColor, -0.02))}
                position={[0, browUp * HEAD_R, 0]}
                shadow={false}
              />
            ))}
            {/* mouth */}
            {expr === 'smile' || expr === 'sleepy' ? (
              <>
                <G geo={faceLine('mouth', [[-0.2, -0.43], [-0.1, -0.485], [0, -0.5], [0.1, -0.485], [0.2, -0.43]], 0.0048, 0.0015)} m={mat('plain', '#8C3B34')} shadow={false} />
                <G geo={faceLine('lip', [[-0.13, -0.51], [0, -0.545], [0.13, -0.51]], 0.0105, -0.003)} m={mat('skin', female ? '#C9605A' : shade(skin, -0.1))} shadow={false} />
              </>
            ) : (
              <group position={facePoint(0, -0.49, -0.014).toArray() as V3} rotation={[0.12, 0, 0]}>
                <mesh scale={[1.25, 1, 0.42]} rotation={[0, 0, Math.PI]} material={mat('plain', '#5A1C1A')}>
                  <sphereGeometry args={[0.05, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[0, -0.006, 0.0075]} scale={[1.05, 0.2, 0.34]} material={mat('plain', '#FFFDF8')}>
                  <sphereGeometry args={[0.05, 28, 12]} />
                </mesh>
                <mesh position={[0, -0.034, 0.008]} scale={[0.7, 0.28, 0.3]} material={mat('plain', '#D96A68')}>
                  <sphereGeometry args={[0.05, 20, 12]} />
                </mesh>
              </group>
            )}
            {/* laugh and forehead lines of the elders */}
            {elder && (
              <>
                {[-1, 1].map((side) => (
                  <G key={side} geo={faceLine(`fold-${side}`, [[side * 0.15, -0.23], [side * 0.25, -0.33], [side * 0.275, -0.44]], 0.0034, -0.0012)} m={mat('skin', shade(skin, -0.13))} shadow={false} />
                ))}
              </>
            )}
            {s.mustache &&
              [-1, 1].map((side) => (
                <G key={side} geo={faceLine(`mo-${side}`, [[side * 0.01, -0.33], [side * 0.11, -0.36], [side * 0.22, -0.41], [side * 0.28, -0.385]], 0.019, 0.004)} m={mat('hair', s.hairColor)} />
              ))}
            {s.glasses && (
              <group>
                {[-1, 1].map((side) => {
                  const [x, y, z] = eyeAt(side);
                  return (
                    <group key={side} position={[x, y - 0.004, z + EYE_R * 1.42]} rotation={[0, side * 0.12, 0]}>
                      <P color="#6E4A2C" kind="metal">
                        <torusGeometry args={[0.067, 0.0055, 10, 44]} />
                      </P>
                      <mesh material={lensMat()}>
                        <circleGeometry args={[0.066, 36]} />
                      </mesh>

                    </group>
                  );
                })}
                {[-1, 1].map((side) => {
                  const [x, y, z] = eyeAt(side);
                  return <G key={side} geo={rod(`arm-${side}`, [x + side * 0.066, y + 0.012, z + EYE_R * 1.3], [side * 0.238, 0.028, -0.01], 0.004)} m={mat('metal', '#6E4A2C')} shadow={false} />;
                })}
                <P position={[0, eyeAt(1)[1] + 0.008, eyeAt(1)[2] + EYE_R * 1.55]} rotation={[0, 0, Math.PI / 2]} color="#6E4A2C" kind="metal">
                  <capsuleGeometry args={[0.0045, 0.05, 6, 10]} />
                </P>
              </group>
            )}
          </group>
        </group>
      </group>

      {s.pet !== false && <PetElephant action={action} />}

      {action === 'coin' && <Coin position={[0, 2.35, 0]} size={0.28} speed={8} />}
      {(action === 'levelUp' || action === 'happy' || action === 'coin') && (
        <Sparkles count={30} scale={[2, 2.5, 2]} position={[0, 1.4, 0]} size={5} speed={1.2} color="#FFC857" />
      )}
      {action === 'levelUp' && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.75, 40]} />
          <meshBasicMaterial color="#FFE08A" transparent opacity={0.7} />
        </mesh>
      )}
    </group>
  );
}


/** Palm, four fingers and a thumb; closes around a grip when holding something. */
function Hand({ side, m, grip }: { side: number; m: THREE.Material; grip: boolean }) {
  const curl = grip ? 1.25 : 0.28;
  return (
    <group position={[0, -0.232, 0]}>
      <mesh position={[0, -0.03, 0]} scale={[0.5, 1, 0.95]} material={m} castShadow>
        <sphereGeometry args={[0.042, 22, 16]} />
      </mesh>
      {[-0.026, -0.009, 0.009, 0.026].map((z, i) => (
        <group key={z} position={[0, -0.058, z]} rotation={[0, 0, side * -curl * 0.55]}>
          <mesh position={[0, -0.016, 0]} material={m}>
            <capsuleGeometry args={[0.0088, 0.022 + (i === 1 || i === 2 ? 0.005 : 0), 6, 12]} />
          </mesh>
          <group position={[0, -0.034, 0]} rotation={[0, 0, side * -curl * 0.8]}>
            <mesh position={[0, -0.01, 0]} material={m}>
              <capsuleGeometry args={[0.0082, 0.018, 6, 12]} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[side * -0.012, -0.032, 0.042]} rotation={[-0.6, 0, side * -curl * 0.4]} material={m}>
        <capsuleGeometry args={[0.0105, 0.03, 6, 12]} />
      </mesh>
    </group>
  );
}

let headband: THREE.BufferGeometry | null = null;
function HEADBAND() {
  if (headband) return headband;
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 36 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2;
      const y = 0.46 - 0.1 * (1 - Math.cos(a));
      const d = new THREE.Vector3(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y));
      return headPoint(d).addScaledVector(d, 0.13 * HEAD_R);
    }),
    true,
  );
  headband = new THREE.TubeGeometry(curve, 72, 0.016, 10, true);
  return headband;
}
const plackets: Record<string, THREE.BufferGeometry> = {};
function PLACKET(sex: 'm' | 'f') {
  if (!plackets[sex]) {
    const verts: number[] = [];
    const idx: number[] = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const y = 0.02 + (0.5 * i) / N;
      for (const a of [-0.1, 0, 0.1]) verts.push(...bodyPoint(sex, a, y, a === 0 ? 0.006 : 0.003).toArray());
      if (i < N) for (let k = 0; k < 2; k++) { const n = i * 3 + k; idx.push(n, n + 1, n + 3, n + 1, n + 4, n + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    plackets[sex] = g;
  }
  return plackets[sex];
}
function leatherVest(color: string) {
  const m = mat('leather', color);
  m.side = THREE.DoubleSide;
  return m;
}

function WalkerFrame() {
  const metal = <meshStandardMaterial color="#B8C2CC" metalness={0.8} roughness={0.25} />;
  return (
    <group>
      {[[-0.28, 0.12], [0.28, 0.12], [-0.28, -0.18], [0.28, -0.18]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
            {metal}
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.05, 8]} />
            <meshStandardMaterial color="#444" />
          </mesh>
        </group>
      ))}
      {[-0.28, 0.28].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.8, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.32, 8]} />
            {metal}
          </mesh>
          <mesh position={[x, 0.8, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.14, 8]} />
            <meshStandardMaterial color="#2F855A" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.8, 0.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.56, 8]} />
        {metal}
      </mesh>
      <mesh position={[0, 0.35, 0.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.56, 8]} />
        {metal}
      </mesh>
    </group>
  );
}

function Wheelchair({ wheels }: { wheels: React.MutableRefObject<THREE.Group[]> }) {
  const frame = '#4A5568';
  return (
    <group>
      {/* seat & back */}
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.55, 0.07, 0.5]} />
        <meshStandardMaterial color="#2F855A" />
      </mesh>
      <mesh position={[0, 0.85, -0.25]} rotation={[-0.1, 0, 0]} castShadow>
        <boxGeometry args={[0.55, 0.6, 0.06]} />
        <meshStandardMaterial color="#2F855A" />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.7, -0.05]}>
            <boxGeometry args={[0.04, 0.04, 0.45]} />
            <meshStandardMaterial color={frame} metalness={0.6} />
          </mesh>
          <mesh position={[x, 1.15, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.15, 8]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[x * 0.6, 0.22, 0.4]}>
            <boxGeometry args={[0.15, 0.03, 0.12]} />
            <meshStandardMaterial color={frame} metalness={0.6} />
          </mesh>
        </group>
      ))}
      {/* big wheels */}
      {[-0.36, 0.36].map((x, i) => (
        <group key={x} position={[x, 0.36, -0.05]} ref={(g) => { if (g) wheels.current[i] = g; }}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.32, 0.035, 10, 32]} />
            <meshStandardMaterial color="#2B2B2B" roughness={0.8} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.27, 0.012, 6, 32]} />
            <meshStandardMaterial color="#C0C8D0" metalness={0.8} roughness={0.2} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} rotation={[(k / 6) * Math.PI, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.6, 4]} />
              <meshStandardMaterial color="#C0C8D0" metalness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
      {/* casters */}
      {[-0.22, 0.22].map((x, i) => (
        <group key={x} position={[x, 0.08, 0.32]} ref={(g) => { if (g) wheels.current[2 + i] = g; }}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 0.04, 12]} />
            <meshStandardMaterial color="#2B2B2B" />
          </mesh>
        </group>
      ))}
    </group>
  );
}


/** ช้างน้อย – baby white elephant companion that hops along beside the hero. */
function PetElephant({ action }: { action: CharAction }) {
  const hop = useRef<THREE.Group>(null);
  const trunk = useRef<THREE.Group>(null);
  const ears = useRef<THREE.Group[]>([]);
  const skin = '#E9E4EF';
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const moving = action === 'walk' || action === 'run';
    const party = action === 'happy' || action === 'coin' || action === 'levelUp';
    if (hop.current) {
      hop.current.position.y = moving ? Math.abs(Math.sin(t * 7)) * 0.1 : party ? Math.abs(Math.sin(t * 6)) * 0.22 : Math.sin(t * 2) * 0.012;
      hop.current.rotation.z = moving ? Math.sin(t * 7) * 0.06 : 0;
    }
    if (trunk.current) trunk.current.rotation.x = party ? -1.3 + Math.sin(t * 8) * 0.2 : -0.35 + Math.sin(t * 2.4) * 0.18;
    ears.current.forEach((e, i) => e && (e.rotation.y = (i ? -1 : 1) * (0.25 + Math.sin(t * (moving ? 9 : 3)) * 0.18)));
  });
  return (
    <group position={[-0.78, 0, -0.25]} scale={0.62}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#1d3b2a" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={hop}>
        {/* legs */}
        {[[-0.16, 0.16], [0.16, 0.16], [-0.16, -0.18], [0.16, -0.18]].map(([x, z]) => (
          <P key={`${x}${z}`} position={[x, 0.14, z]} color={skin} t={0.014}>
            <cylinderGeometry args={[0.09, 0.1, 0.28, 12]} />
          </P>
        ))}
        {/* body */}
        <P position={[0, 0.42, -0.02]} scale={[1, 0.88, 1.15]} color={skin} t={0.02}>
          <sphereGeometry args={[0.32, 22, 16]} />
        </P>
        {/* royal saddle cloth */}
        <P position={[0, 0.66, -0.04]} scale={[1, 0.25, 1]} color="#C8443A" t={0.012}>
          <sphereGeometry args={[0.27, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        </P>
        <mesh position={[0, 0.66, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.27, 0.018, 6, 24]} />
          <meshStandardMaterial color="#FFC857" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.02, -0.38]} rotation={[0.6, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.01, 0.2, 6]} />
          <meshStandardMaterial color={skin} roughness={0.7} />
        </mesh>
        {/* head */}
        <group position={[0, 0.66, 0.3]}>
          <P color={skin} t={0.02}>
            <sphereGeometry args={[0.27, 22, 16]} />
          </P>
          {[-1, 1].map((side, i) => (
            <group key={side} position={[side * 0.24, 0.02, -0.06]} ref={(g) => { if (g) ears.current[i] = g; }}>
              <P position={[side * 0.12, 0, 0]} scale={[1, 1, 0.22]} color={skin} t={0.012}>
                <sphereGeometry args={[0.18, 16, 12]} />
              </P>
              <mesh position={[side * 0.12, 0, 0.035]} scale={[0.75, 0.75, 0.1]}>
                <sphereGeometry args={[0.18, 16, 12]} />
                <meshStandardMaterial color="#F4B6C6" roughness={0.7} />
              </mesh>
            </group>
          ))}
          {/* eyes */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.1, 0.05, 0.235]}>
              <mesh scale={[0.85, 1.1, 0.4]}>
                <sphereGeometry args={[0.045, 12, 10]} />
                <meshBasicMaterial color="#2B1D16" />
              </mesh>
              <mesh position={[0.012, 0.018, 0.018]}>
                <sphereGeometry args={[0.015, 8, 6]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.17, -0.05, 0.19]} scale={[1.2, 0.7, 0.3]}>
              <sphereGeometry args={[0.04, 10, 8]} />
              <meshBasicMaterial color="#F59A9A" transparent opacity={0.7} />
            </mesh>
          ))}
          {/* trunk */}
          <group ref={trunk} position={[0, -0.06, 0.22]}>
            <P position={[0, -0.1, 0.02]} color={skin} t={0.012}>
              <capsuleGeometry args={[0.06, 0.14, 4, 10]} />
            </P>
            <P position={[0, -0.22, 0.07]} rotation={[-0.8, 0, 0]} color={skin} t={0.012}>
              <capsuleGeometry args={[0.05, 0.08, 4, 10]} />
            </P>
          </group>
          {/* gold headpiece */}
          <mesh position={[0, 0.22, 0.12]} rotation={[0.35, 0, 0]}>
            <coneGeometry args={[0.07, 0.16, 8]} />
            <meshStandardMaterial color="#FFC857" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.17, 0.08]} rotation={[0.35, 0, 0]}>
            <torusGeometry args={[0.1, 0.018, 6, 16]} />
            <meshStandardMaterial color="#FFC857" roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
