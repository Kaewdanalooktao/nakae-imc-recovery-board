// Procedural chibi character with joint-based animation and assistive devices.
// Animations are driven in useFrame from the `action` prop – no external assets needed.
import { useMemo, useRef, type ReactNode } from 'react';
import type React from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { CharacterSettings } from '../types';
import { Coin, shade } from './parts';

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

// --- Toon "premium mobile RPG" look: stepped shading + ink outlines -----------
const GRADIENT = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 175, 225, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const OUTLINE = '#3B2A22';
const LEATHER = '#9A6438';
const LEATHER_DARK = '#5E3B22';
const BOOT = '#6B4430';

/** Isan pha khao ma (checked cotton cloth) texture. */
let plaidTex: THREE.CanvasTexture | null = null;
function plaid() {
  if (plaidTex) return plaidTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#C8443A';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(30,60,120,0.75)';
  g.fillRect(0, 0, 32, 64);
  g.fillRect(0, 0, 64, 32);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (const v of [14, 46]) {
    g.fillRect(v, 0, 4, 64);
    g.fillRect(0, v, 64, 4);
  }
  plaidTex = new THREE.CanvasTexture(c);
  plaidTex.wrapS = plaidTex.wrapT = THREE.RepeatWrapping;
  plaidTex.repeat.set(10, 1);
  plaidTex.magFilter = THREE.NearestFilter;
  plaidTex.colorSpace = THREE.SRGBColorSpace;
  return plaidTex;
}

type V3 = [number, number, number];

/** Toon-shaded mesh with optional ink outline. */
function P({ children, position, rotation, scale, color, outline = true, t = 0.016 }: { children: ReactNode; position?: V3; rotation?: V3; scale?: V3 | number; color: string; outline?: boolean; t?: number }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow>
      {children}
      <meshToonMaterial color={color} gradientMap={GRADIENT} />
      {outline && <Outlines thickness={t} color={OUTLINE} />}
    </mesh>
  );
}

const HIP = 0.52;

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
      by = 0.58;
      tLx = tRx = -1.5;
      sLx = sRx = 1.45;
    }

    switch (action) {
      case 'idle': {
        by += Math.sin(t * 2) * 0.012;
        headZ = Math.sin(t * 0.7) * 0.05;
        aLz += Math.sin(t * 2) * 0.03;
        aRz -= Math.sin(t * 2) * 0.03;
        break;
      }
      case 'walk':
      case 'run': {
        const run = action === 'run' && !seated && !slowDevice;
        if (seated) {
          // wheelchair push: both arms cycle on the hand rims
          const c = t * 4;
          aLx = aRx = -0.6 + Math.sin(c) * 0.55;
          eL = eR = -0.55 - Math.cos(c) * 0.35;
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
          aLx = aRx = -1.05;
          eL = eR = -0.35;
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
            walker.current.position.z = 0.42 + (c < 0.3 ? c / 0.3 : 1 - (c - 0.3) / 0.7) * 0.12;
          }
        } else {
          // Gait phase advances with distance travelled, so feet never slide:
          // one step (half a cycle = π) per stride length.
          const stride = run ? 0.8 : slowDevice ? 0.32 : 0.5;
          const v = speed > 0 ? speed : run ? 3 : 1.2;
          gait.current += (Math.PI * v * step) / stride;
          const sn = Math.sin(gait.current);
          const cs = Math.cos(gait.current);
          const amp = run ? 0.95 : slowDevice ? 0.4 : 0.58;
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
          by += (1 - Math.abs(sn)) * (run ? 0.1 : 0.05) - (run ? 0.02 : 0);
          bRotZ = cs * (run ? 0.035 : 0.055); // weight shift over the stance leg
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
          by = 0.14;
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
      aLx = aRx = -1.05;
      eL = eR = -0.35;
      aLz = 0.1;
      aRz = -0.1;
      torsoX = 0.12;
    }
    if (walker.current && !moving) {
      walker.current.position.y = 0;
      walker.current.position.z = 0.45;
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

    // blinking
    if (eyes.current) {
      const blink = expr !== 'happy' && t % 3.6 < 0.12;
      eyes.current.scale.y = expr === 'sleepy' ? 0.15 : blink ? 0.1 : 1;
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
  // Leather jerkin, unless the tunic itself is brown – then a forest-green jerkin.
  const vest = ['#A66B3F', '#7D6A4F', '#C9B79C'].includes(s.shirtColor) ? '#2F855A' : LEATHER;
  const scarfColor = s.shirtColor === '#FFC857' ? '#E05A5A' : '#FFC857';
  const blushOn = expr !== 'sleepy';
  const outfit = s.outfit ?? 'adventurer';
  const adv = outfit === 'adventurer';

  const hair = useMemo(() => {
    const c = s.hairColor;
    const cap = (
      <P position={[0, 0.07, -0.02]} rotation={[-0.25, 0, 0]} color={c}>
        <sphereGeometry args={[0.48, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
      </P>
    );
    const bangs = (
      <group>
        {[-0.62, -0.31, 0, 0.31, 0.62].map((a, i) => (
          <P key={a} position={[Math.sin(a) * 0.37, 0.22 - Math.abs(a) * 0.08, Math.cos(a) * 0.33]} rotation={[0.35, a, (i - 2) * 0.12]} scale={[1, 0.8, 0.55]} color={c} t={0.012}>
            <sphereGeometry args={[0.13, 14, 10]} />
          </P>
        ))}
      </group>
    );
    switch (s.hairStyle) {
      case 'bald':
        return (
          <group>
            {[-1, 1].map((side) =>
              [0, 1, 2].map((k) => (
                <P key={`${side}${k}`} position={[side * (0.4 - k * 0.04), 0.02 - k * 0.05, -0.05 - k * 0.12]} color={c} t={0.012}>
                  <sphereGeometry args={[0.11, 12, 10]} />
                </P>
              )),
            )}
            <P position={[0, 0.02, -0.38]} scale={[1.4, 0.8, 0.7]} color={c}>
              <sphereGeometry args={[0.16, 12, 10]} />
            </P>
            <mesh position={[0.12, 0.38, 0.18]} rotation={[-0.6, 0.3, 0]} scale={[1, 0.55, 1]}>
              <circleGeometry args={[0.08, 16]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
            </mesh>
          </group>
        );
      case 'short':
        return (
          <group>
            {cap}
            {bangs}
            {[[-0.15, 0.3], [0.05, 0.45], [0.22, 0.25], [-0.02, 0.1]].map(([x, rz], i) => (
              <P key={i} position={[x, 0.46, -0.05 - i * 0.06]} rotation={[-0.5, 0, rz - 0.3]} color={c} t={0.012}>
                <coneGeometry args={[0.1, 0.24, 8]} />
              </P>
            ))}
          </group>
        );
      case 'bun':
        return (
          <group>
            {cap}
            {bangs}
            <P position={[0, 0.42, -0.24]} color={c}>
              <sphereGeometry args={[0.19, 16, 12]} />
            </P>
            <mesh position={[0, 0.44, -0.24]} rotation={[0, 0, 1.2]}>
              <cylinderGeometry args={[0.014, 0.014, 0.6, 6]} />
              <meshToonMaterial color="#E0A325" gradientMap={GRADIENT} />
            </mesh>
            <group position={[0.2, 0.36, -0.12]}>
              {[0, 1, 2, 3, 4].map((k) => (
                <P key={k} position={[Math.cos((k * Math.PI * 2) / 5) * 0.05, Math.sin((k * Math.PI * 2) / 5) * 0.05, 0]} color="#F29CB7" t={0.008}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                </P>
              ))}
              <P color="#FFC857" outline={false}>
                <sphereGeometry args={[0.03, 8, 6]} />
              </P>
            </group>
          </group>
        );
      case 'long':
        return (
          <group>
            {cap}
            {bangs}
            <P position={[0, -0.12, -0.2]} color={c}>
              <capsuleGeometry args={[0.37, 0.32, 6, 16]} />
            </P>
            {[-1, 1].map((side) => (
              <P key={side} position={[side * 0.38, -0.14, 0.08]} rotation={[0, 0, side * 0.12]} color={c} t={0.012}>
                <capsuleGeometry args={[0.09, 0.28, 4, 10]} />
              </P>
            ))}
            <P position={[0, 0.04, 0.06]} rotation={[-0.35, 0, 0]} color="#2F855A" t={0.01}>
              <torusGeometry args={[0.485, 0.032, 8, 32, Math.PI]} />
            </P>
          </group>
        );
      case 'ponytail':
        return (
          <group>
            {cap}
            {bangs}
            {[-1, 1].map((side) => (
              <P key={side} position={[side * 0.09, 0.2, -0.47]} rotation={[0, 0, side * Math.PI / 2]} scale={[1, 1, 0.5]} color="#E05A5A" t={0.01}>
                <coneGeometry args={[0.07, 0.15, 3]} />
              </P>
            ))}
            <group ref={pony} position={[0, 0.18, -0.47]}>
              <P position={[0, -0.22, -0.02]} color={c}>
                <capsuleGeometry args={[0.1, 0.3, 6, 12]} />
              </P>
              <P position={[0, -0.45, -0.02]} color={c} t={0.012}>
                <coneGeometry args={[0.1, 0.18, 10]} />
              </P>
            </group>
          </group>
        );
      case 'none':
        return null;
      case 'conehat':
        // Isan farmer's woven hat (ngob)
        return (
          <group>
            {cap}
            <group position={[0, 0.32, 0]} rotation={[-0.08, 0, 0]}>
              <P position={[0, 0.16, 0]} color="#E2C37A">
                <coneGeometry args={[0.78, 0.42, 28]} />
              </P>
              <P position={[0, -0.04, 0]} color="#C9A55E" outline={false}>
                <cylinderGeometry args={[0.36, 0.4, 0.1, 20]} />
              </P>
            </group>
          </group>
        );
      case 'hat':
        return (
          <group>
            {cap}
            {bangs}
            <group position={[0, 0.3, 0]} rotation={[-0.1, 0, 0.06]}>
              <P color="#B88A52">
                <cylinderGeometry args={[0.7, 0.72, 0.05, 32]} />
              </P>
              <P position={[0, 0.17, 0]} color="#B88A52">
                <cylinderGeometry args={[0.35, 0.44, 0.32, 24]} />
              </P>
              <P position={[0, 0.06, 0]} color="#2F855A" outline={false}>
                <cylinderGeometry args={[0.445, 0.445, 0.08, 24]} />
              </P>
              <group ref={feather} position={[0.38, 0.12, -0.08]}>
                <P position={[0, 0.2, 0]} scale={[0.35, 1, 0.12]} color="#E05A5A" t={0.01}>
                  <sphereGeometry args={[0.2, 12, 10]} />
                </P>
              </group>
            </group>
          </group>
        );
    }
  }, [s.hairStyle, s.hairColor]);

  const leg = (side: number, thigh: React.RefObject<THREE.Group>, shin: React.RefObject<THREE.Group>) => (
    <group key={side} ref={thigh} position={[side * 0.13, 0, 0]}>
      <P position={[0, -0.12, 0]} color={female ? skin : s.pantsColor}>
        <capsuleGeometry args={[0.1, 0.12, 4, 12]} />
      </P>
      <group ref={shin} position={[0, -0.25, 0]}>
        <P position={[0, -0.08, 0]} color={BOOT}>
          <cylinderGeometry args={[0.1, 0.095, 0.2, 14]} />
        </P>
        <P position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} color="#C9A06B" outline={false}>
          <torusGeometry args={[0.1, 0.03, 8, 18]} />
        </P>
        <mesh position={[0, -0.07, 0.1]}>
          <boxGeometry args={[0.06, 0.045, 0.015]} />
          <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
        </mesh>
        <P position={[0, -0.2, 0.045]} scale={[1, 0.7, 1.45]} color={BOOT}>
          <sphereGeometry args={[0.118, 14, 10]} />
        </P>
      </group>
    </group>
  );

  const cane = (device === 'cane' || device === 'quadCane') && (
    <group position={[0, -0.16, 0.05]}>
      <mesh position={[0, -0.27, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.56, 8]} />
        <meshStandardMaterial color={device === 'cane' ? '#7D4D2A' : '#9AA3AD'} metalness={device === 'cane' ? 0 : 0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.03, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.026, 0.1, 4, 8]} />
        <meshStandardMaterial color="#3A3A3A" />
      </mesh>
      {device === 'quadCane' ? (
        <group position={[0, -0.55, 0]}>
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
        <mesh position={[0, -0.56, 0]}>
          <sphereGeometry args={[0.03, 8, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
      )}
    </group>
  );

  const browY = expr === 'happy' || expr === 'excited' ? 0.17 : expr === 'sleepy' ? 0.12 : 0.145;
  const bushy = s.hairStyle === 'bald' || s.mustache;

  return (
    <group ref={root} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.48, 24]} />
        <meshBasicMaterial color="#1d3b2a" transparent opacity={0.2} depthWrite={false} />
      </mesh>

      {seated && <Wheelchair wheels={wheels} />}
      {device === 'walker' && (
        <group ref={walker} position={[0, 0, 0.45]}>
          <WalkerFrame />
        </group>
      )}

      <group ref={body} position={[0, HIP, 0]}>
        {leg(-1, thighL, shinL)}
        {leg(1, thighR, shinR)}

        <group ref={torso}>
          {/* tunic */}
          <P position={[0, 0.27, 0]} color={s.shirtColor}>
            <capsuleGeometry args={[0.26, 0.2, 8, 18]} />
          </P>
          {/* open adventurer vest */}
          {adv && (
            <mesh position={[0, 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.275, 0.3, 0.42, 28, 1, true, Math.PI * 0.2, Math.PI * 1.6]} />
              <meshToonMaterial color={vest} gradientMap={GRADIENT} side={THREE.DoubleSide} />
            </mesh>
          )}
          {outfit === 'monk' && (
            <>
              {/* saffron robe draped over the left shoulder + alms bowl */}
              <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, -0.62, 0]} scale={[1, 0.86, 1]} castShadow>
                <torusGeometry args={[0.3, 0.075, 8, 36]} />
                <meshToonMaterial color={shade(s.shirtColor, -0.12)} gradientMap={GRADIENT} />
                <Outlines thickness={0.01} color={OUTLINE} />
              </mesh>
              <P position={[0, 0.0, 0]} color={s.shirtColor}>
                <cylinderGeometry args={[0.27, 0.34, 0.32, 22]} />
              </P>
              <P position={[0, 0.18, 0.34]} scale={[1, 0.7, 1]} color="#3A2E2A">
                <sphereGeometry args={[0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} />
              </P>
            </>
          )}
          {outfit === 'tribal' && (
            <>
              {/* woven hem and collar trim */}
              <P position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} color={s.trim ?? '#C8102E'} t={0.008}>
                <torusGeometry args={[0.285, 0.035, 8, 30]} />
              </P>
              <P position={[0, 0.54, 0.01]} rotation={[Math.PI / 2 - 0.25, 0, 0]} color={s.trim ?? '#C8102E'} t={0.008}>
                <torusGeometry args={[0.15, 0.035, 8, 22]} />
              </P>
              <mesh position={[0, 0.34, 0.258]}>
                <boxGeometry args={[0.04, 0.4, 0.01]} />
                <meshToonMaterial color={s.trim ?? '#C8102E'} gradientMap={GRADIENT} />
              </mesh>
              {[0.42, 0.3, 0.18].map((y) => (
                <mesh key={y} position={[0, y, 0.27]}>
                  <sphereGeometry args={[0.022, 8, 6]} />
                  <meshToonMaterial color="#E6E6E6" gradientMap={GRADIENT} />
                </mesh>
              ))}
              {/* pha biang shoulder cloth */}
              {s.sash && (
                <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, -0.62, 0]} scale={[1, 0.86, 1]} castShadow>
                  <torusGeometry args={[0.31, 0.05, 8, 36]} />
                  <meshToonMaterial color={s.sash} gradientMap={GRADIENT} />
                  <Outlines thickness={0.008} color={OUTLINE} />
                </mesh>
              )}
              {female && (
                <P position={[0, -0.11, 0]} rotation={[Math.PI / 2, 0, 0]} color={s.trim ?? '#C8102E'} t={0.008}>
                  <torusGeometry args={[0.365, 0.03, 8, 30]} />
                </P>
              )}
            </>
          )}
          {outfit === 'villager' && (
            <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.28, 0.05, 8, 30]} />
              <meshToonMaterial map={plaid()} gradientMap={GRADIENT} />
              <Outlines thickness={0.008} color={OUTLINE} />
            </mesh>
          )}
          {female && (
            <P position={[0, 0.02, 0]} color={s.pantsColor}>
              <cylinderGeometry args={[0.26, 0.37, 0.3, 22]} />
            </P>
          )}
          {/* belt, buckle and pouch */}
          {adv && (<>
          <P position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} color={LEATHER_DARK} t={0.01}>
            <torusGeometry args={[0.28, 0.035, 8, 28]} />
          </P>
          <P position={[0, 0.1, 0.305]} color="#FFC857" t={0.01}>
            <boxGeometry args={[0.1, 0.085, 0.03]} />
          </P>
          <P position={[0.25, 0.04, 0.12]} rotation={[0, 0.6, 0]} color={LEATHER} t={0.01}>
            <boxGeometry args={[0.1, 0.12, 0.07]} />
          </P>
          </>)}
          {/* recovery crest */}
          {adv && (<>
          <group position={[0, 0.34, 0.262]}>
            <P rotation={[Math.PI / 2, 0, 0]} color="#FFC857" t={0.01}>
              <cylinderGeometry args={[0.055, 0.055, 0.02, 20]} />
            </P>
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[0.055, 0.016, 0.005]} />
              <meshBasicMaterial color="#2F855A" />
            </mesh>
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[0.016, 0.055, 0.005]} />
              <meshBasicMaterial color="#2F855A" />
            </mesh>
          </group>
          {/* scarf */}
          <P position={[0, 0.55, 0.01]} rotation={[Math.PI / 2 - 0.25, 0, 0]} color={scarfColor}>
            <torusGeometry args={[0.17, 0.06, 10, 22]} />
          </P>
          <group ref={scarf} position={[0.09, 0.52, 0.17]}>
            <P position={[0, -0.1, 0]} color={scarfColor} t={0.01}>
              <boxGeometry args={[0.09, 0.2, 0.035]} />
            </P>
          </group>

          {/* pha khao ma sash across the chest */}
          <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0.62, 0]} scale={[1, 0.86, 1]} castShadow>
            <torusGeometry args={[0.31, 0.045, 8, 36]} />
            <meshToonMaterial map={plaid()} gradientMap={GRADIENT} />
            <Outlines thickness={0.008} color={OUTLINE} />
          </mesh>
          <mesh position={[-0.2, 0.06, 0.21]} rotation={[0, 0, -0.3]} castShadow>
            <boxGeometry args={[0.08, 0.16, 0.03]} />
            <meshToonMaterial map={plaid()} gradientMap={GRADIENT} />
          </mesh>
          </>)}

          {s.cape && (
            <group ref={cape} position={[0, 0.55, -0.2]}>
              <mesh position={[0, -0.32, -0.02]} castShadow>
                <boxGeometry args={[0.52, 0.64, 0.025]} />
                <meshToonMaterial color={s.shirtColor === '#E05A5A' ? '#2F855A' : '#C8443A'} gradientMap={GRADIENT} />
                <Outlines thickness={0.012} color={OUTLINE} />
              </mesh>
              <mesh position={[0, -0.63, -0.02]}>
                <boxGeometry args={[0.53, 0.05, 0.035]} />
                <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
              </mesh>
              {[-0.2, 0.2].map((x) => (
                <mesh key={x} position={[x, 0, 0.02]}>
                  <sphereGeometry args={[0.045, 10, 8]} />
                  <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
                </mesh>
              ))}
            </group>
          )}

          {s.backpack && (
            <group position={[0, 0.3, -0.29]}>
              <P color={LEATHER}>
                <boxGeometry args={[0.38, 0.4, 0.2]} />
              </P>
              <P position={[0, 0.12, 0.02]} color={LEATHER_DARK} t={0.01}>
                <boxGeometry args={[0.4, 0.15, 0.2]} />
              </P>
              <P position={[0, 0.26, -0.02]} rotation={[0, 0, Math.PI / 2]} color="#A7E8C3">
                <cylinderGeometry args={[0.08, 0.08, 0.44, 14]} />
              </P>
              {[-0.13, 0.13].map((x) => (
                <mesh key={x} position={[x, 0.02, 0.52]}>
                  <boxGeometry args={[0.05, 0.36, 0.02]} />
                  <meshToonMaterial color={LEATHER_DARK} gradientMap={GRADIENT} />
                </mesh>
              ))}
            </group>
          )}

          {/* arms */}
          {[
            { ref: armL, side: -1 },
            { ref: armR, side: 1 },
          ].map(({ ref, side }) => (
            <group key={side} ref={ref} position={[side * 0.3, 0.42, 0]}>
              {adv && (
                <P position={[0, 0.02, 0]} scale={[1, 0.62, 1]} color={shade(vest, 0.06)} t={0.012}>
                  <sphereGeometry args={[0.125, 14, 10]} />
                </P>
              )}
              <P position={[0, -0.1, 0]} color={s.shirtColor}>
                <capsuleGeometry args={[0.08, 0.12, 4, 10]} />
              </P>
              {/* elbow joint */}
              <group ref={side === -1 ? foreL : foreR} position={[0, -0.2, 0]}>
                <P position={[0, -0.02, 0]} color={s.shirtColor} t={0.012}>
                  <sphereGeometry args={[0.078, 12, 10]} />
                </P>
                <P position={[0, -0.07, 0]} color={adv ? LEATHER : s.shirtColor} t={0.01}>
                  <cylinderGeometry args={[0.086, 0.08, 0.1, 12]} />
                </P>
                {(adv || outfit === 'tribal') && (
                  <P position={[0, -0.115, 0]} rotation={[Math.PI / 2, 0, 0]} color={adv ? '#FFC857' : s.trim ?? '#C8102E'} outline={false}>
                    <torusGeometry args={[0.081, 0.018, 6, 14]} />
                  </P>
                )}
                <P position={[0, -0.17, 0]} color={skin}>
                  <sphereGeometry args={[0.088, 12, 10]} />
                </P>
                {side === 1 && cane}
              </group>
            </group>
          ))}

          {/* head */}
          <group ref={head} position={[0, 0.98, 0]}>
            <P scale={[1.04, 0.96, 1]} color={skin} t={0.024}>
              <sphereGeometry args={[0.46, 36, 26]} />
            </P>
            {[-1, 1].map((side) => (
              <P key={side} position={[side * 0.46, -0.03, 0]} color={skin} t={0.012}>
                <sphereGeometry args={[0.075, 12, 10]} />
              </P>
            ))}
            {hair}
            {outfit === 'tribal' && s.headband && (
              <P position={[0, 0.16, -0.02]} rotation={[Math.PI / 2 - 0.3, 0, 0]} color={s.headband} t={0.01}>
                <torusGeometry args={[0.47, 0.04, 8, 36]} />
              </P>
            )}
            {outfit === 'nurse' && (
              <group position={[0, 0.42, 0.12]} rotation={[-0.35, 0, 0]}>
                <P color="#FFFFFF">
                  <boxGeometry args={[0.36, 0.14, 0.16]} />
                </P>
                <mesh position={[0, 0.01, 0.085]}>
                  <boxGeometry args={[0.09, 0.025, 0.005]} />
                  <meshBasicMaterial color="#E05A5A" />
                </mesh>
                <mesh position={[0, 0.01, 0.085]}>
                  <boxGeometry args={[0.025, 0.09, 0.005]} />
                  <meshBasicMaterial color="#E05A5A" />
                </mesh>
              </group>
            )}
            {!['bald', 'hat', 'none', 'conehat'].includes(s.hairStyle) && (
              <mesh position={[0, 0.27, 0.06]} rotation={[-1.05, 0, 0]}>
                <torusGeometry args={[0.37, 0.022, 6, 24, Math.PI * 0.45]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
              </mesh>
            )}

            {/* eyes */}
            <group ref={eyes} position={[0, -0.03, 0.405]}>
              {[-1, 1].map((side) =>
                expr === 'happy' ? (
                  <mesh key={side} position={[side * 0.16, 0.02, 0.02]}>
                    <torusGeometry args={[0.06, 0.02, 6, 16, Math.PI]} />
                    <meshBasicMaterial color="#2B1D16" />
                  </mesh>
                ) : (
                  <group key={side} position={[side * 0.16, 0, 0]} rotation={[0, side * 0.22, 0]} scale={expr === 'excited' ? 1.12 : 1}>
                    <mesh scale={[0.82, 1.15, 0.35]}>
                      <sphereGeometry args={[0.088, 18, 14]} />
                      <meshBasicMaterial color="#2B1D16" />
                    </mesh>
                    <mesh position={[0, -0.018, 0.016]} scale={[0.78, 1, 0.3]}>
                      <sphereGeometry args={[0.062, 16, 12]} />
                      <meshBasicMaterial color="#7A4A2A" />
                    </mesh>
                    <mesh position={[0, -0.04, 0.03]} scale={[1, 0.5, 0.3]}>
                      <sphereGeometry args={[0.035, 10, 8]} />
                      <meshBasicMaterial color="#B57A4A" />
                    </mesh>
                    <mesh position={[side * 0.02 + 0.006, 0.04, 0.036]}>
                      <sphereGeometry args={[0.03, 10, 8]} />
                      <meshBasicMaterial color="#ffffff" />
                    </mesh>
                    <mesh position={[-0.022, -0.04, 0.036]}>
                      <sphereGeometry args={[0.013, 8, 6]} />
                      <meshBasicMaterial color="#ffffff" />
                    </mesh>
                    {female && (
                      <mesh position={[side * 0.07, 0.085, 0.01]} rotation={[0, 0, side * -0.6]}>
                        <boxGeometry args={[0.06, 0.016, 0.01]} />
                        <meshBasicMaterial color="#2B1D16" />
                      </mesh>
                    )}
                  </group>
                ),
              )}
            </group>
            {/* eyebrows */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.16, browY, 0.418]} rotation={[0, side * 0.2, Math.PI / 2 + side * (expr === 'sleepy' ? -0.15 : 0.12)]}>
                <capsuleGeometry args={[bushy ? 0.028 : 0.017, bushy ? 0.09 : 0.07, 4, 8]} />
                <meshToonMaterial color={bushy && s.hairStyle === 'bald' ? s.hairColor : shade(s.hairColor, -0.1)} gradientMap={GRADIENT} />
              </mesh>
            ))}
            {/* nose */}
            <mesh position={[0, -0.09, 0.448]} scale={[1.2, 0.9, 0.8]}>
              <sphereGeometry args={[0.028, 10, 8]} />
              <meshToonMaterial color={shade(skin, -0.07)} gradientMap={GRADIENT} />
            </mesh>
            {/* blush */}
            {blushOn &&
              [-1, 1].map((side) => (
                <mesh key={side} position={[side * 0.27, -0.13, 0.36]} rotation={[0, side * 0.6, 0]} scale={[1.3, 0.7, 0.3]}>
                  <sphereGeometry args={[0.06, 12, 8]} />
                  <meshBasicMaterial color="#F59A9A" transparent opacity={0.65} />
                </mesh>
              ))}
            {/* mouth */}
            {expr === 'smile' || expr === 'sleepy' ? (
              <mesh position={[0, -0.17, 0.43]} rotation={[0.25, 0, Math.PI]} scale={expr === 'sleepy' ? 0.55 : 1}>
                <torusGeometry args={[0.055, 0.016, 6, 14, Math.PI]} />
                <meshBasicMaterial color="#7A2E2A" />
              </mesh>
            ) : (
              <group position={[0, -0.17, 0.425]} rotation={[0.2, 0, 0]}>
                <mesh scale={[1.1, expr === 'happy' ? 0.8 : 1, 0.5]}>
                  <sphereGeometry args={[0.065, 16, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
                  <meshBasicMaterial color="#6E2424" side={THREE.DoubleSide} />
                </mesh>
                <mesh position={[0, -0.035, 0.012]} scale={[1, 0.5, 0.4]}>
                  <sphereGeometry args={[0.035, 10, 8]} />
                  <meshBasicMaterial color="#F07C7C" />
                </mesh>
              </group>
            )}
            {s.mustache &&
              [-1, 1].map((side) => (
                <P key={side} position={[side * 0.055, -0.125, 0.44]} rotation={[0, 0, side * -0.35]} scale={[1.3, 0.55, 0.6]} color={s.hairColor} t={0.008}>
                  <sphereGeometry args={[0.055, 12, 8]} />
                </P>
              ))}
            {s.glasses && (
              <group position={[0, -0.03, 0.455]}>
                {[-1, 1].map((side) => (
                  <mesh key={side} position={[side * 0.16, 0, -0.01]} rotation={[0, side * 0.22, 0]}>
                    <torusGeometry args={[0.1, 0.013, 6, 24]} />
                    <meshToonMaterial color="#8B5A33" gradientMap={GRADIENT} />
                  </mesh>
                ))}
                <mesh position={[0, 0.02, 0]}>
                  <boxGeometry args={[0.08, 0.015, 0.015]} />
                  <meshToonMaterial color="#8B5A33" gradientMap={GRADIENT} />
                </mesh>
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
          <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
        </mesh>
        <mesh position={[0, -0.02, -0.38]} rotation={[0.6, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.01, 0.2, 6]} />
          <meshToonMaterial color={skin} gradientMap={GRADIENT} />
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
                <meshToonMaterial color="#F4B6C6" gradientMap={GRADIENT} />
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
            <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
            <Outlines thickness={0.008} color={OUTLINE} />
          </mesh>
          <mesh position={[0, 0.17, 0.08]} rotation={[0.35, 0, 0]}>
            <torusGeometry args={[0.1, 0.018, 6, 16]} />
            <meshToonMaterial color="#FFC857" gradientMap={GRADIENT} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
