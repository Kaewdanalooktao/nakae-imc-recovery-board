// Ground-contact effects: dust puffs, fading footprints, wheelchair tyre tracks.
// Pooled meshes (no allocations per frame). Coordinates are in the parent group's space.
import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { StepKind } from './Character';

export interface FootFXApi {
  spawn: (x: number, y: number, z: number, heading: number, kind: StepKind, run: boolean) => void;
}

const DUST = 48;
const PRINTS = 70;
const PRINT_LIFE = 4.5;

interface Dust { life: number; max: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number }
interface Print { life: number; x: number; y: number; z: number; a: number; kind: StepKind }

const printGeo = {
  foot: new THREE.CircleGeometry(0.075, 12).scale(0.7, 1.25, 1),
  wheel: new THREE.PlaneGeometry(0.06, 0.34),
  walker: new THREE.CircleGeometry(0.035, 8),
};
const dustGeo = new THREE.IcosahedronGeometry(0.09, 0);

/** `scroll` slides everything along -Z (used for walk-in-place previews). */
export function FootFX({ api, scroll = 0, dustColor = '#E9D9B5', printColor = '#7A5A3A' }: { api: MutableRefObject<FootFXApi | null>; scroll?: number; dustColor?: string; printColor?: string }) {
  const dustRefs = useRef<(THREE.Mesh | null)[]>([]);
  const printRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dust = useMemo<Dust[]>(() => Array.from({ length: DUST }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 })), []);
  const prints = useMemo<Print[]>(() => Array.from({ length: PRINTS }, () => ({ life: 0, x: 0, y: 0, z: 0, a: 0, kind: 'foot' as StepKind })), []);
  const cursor = useRef({ d: 0, p: 0 });

  api.current = {
    spawn: (x, y, z, heading, kind, run) => {
      const pr = prints[cursor.current.p];
      cursor.current.p = (cursor.current.p + 1) % PRINTS;
      Object.assign(pr, { life: PRINT_LIFE, x, y, z, a: heading, kind });
      const m = printRefs.current[prints.indexOf(pr)];
      if (m) m.geometry = printGeo[kind];
      const n = kind === 'wheel' ? 1 : run ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const d = dust[cursor.current.d];
        cursor.current.d = (cursor.current.d + 1) % DUST;
        const ang = Math.random() * Math.PI * 2;
        const sp = (run ? 0.9 : 0.45) * (0.5 + Math.random());
        Object.assign(d, {
          life: 0,
          max: 0.55 + Math.random() * 0.35,
          x: x + Math.cos(ang) * 0.05,
          y: y + 0.03,
          z: z + Math.sin(ang) * 0.05,
          vx: Math.cos(ang) * sp,
          vy: 0.35 + Math.random() * 0.45,
          vz: Math.sin(ang) * sp,
          s: (run ? 1.2 : 0.8) * (0.7 + Math.random() * 0.6),
        });
      }
    },
  };

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    dust.forEach((d, i) => {
      const m = dustRefs.current[i];
      if (!m) return;
      if (d.life >= d.max) {
        m.visible = false;
        return;
      }
      d.life += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += (d.vz - scroll) * dt;
      d.vx *= 0.9;
      d.vz *= 0.9;
      d.vy *= 0.92;
      const k = d.life / d.max;
      m.visible = true;
      m.position.set(d.x, d.y, d.z);
      m.scale.setScalar(d.s * (0.6 + k * 1.4));
      m.rotation.y += dt * 2;
      (m.material as THREE.MeshStandardMaterial).opacity = 0.75 * (1 - k);
    });
    prints.forEach((p, i) => {
      const m = printRefs.current[i];
      if (!m) return;
      if (p.life <= 0) {
        m.visible = false;
        return;
      }
      p.life -= dt;
      p.z -= scroll * dt;
      if (scroll && p.z < -1.4) p.life = 0;
      m.visible = true;
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(-Math.PI / 2, 0, p.a);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.32 * Math.min(1, p.life / 1.5);
    });
  });

  return (
    <group>
      {dust.map((_, i) => (
        <mesh key={`d${i}`} ref={(m) => {
            dustRefs.current[i] = m;
          }} geometry={dustGeo} visible={false}>
          <meshStandardMaterial color={dustColor} transparent opacity={0} roughness={1} depthWrite={false} />
        </mesh>
      ))}
      {prints.map((_, i) => (
        <mesh key={`p${i}`} ref={(m) => {
            printRefs.current[i] = m;
          }} geometry={printGeo.foot} visible={false} renderOrder={1}>
          <meshBasicMaterial color={printColor} transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
    </group>
  );
}

/** Converts a character-local contact point into parent space and spawns the effect. */
export function contactPoint(side: -1 | 1, kind: StepKind) {
  if (kind === 'wheel') return [[side * 0.36, -0.05]] as const;
  if (kind === 'walker') return [[-0.28, 0.6], [0.28, 0.6]] as const;
  return [[side * 0.13, 0.18]] as const;
}

export function spawnStep(api: FootFXApi | null, side: -1 | 1, kind: StepKind, run: boolean, pos: THREE.Vector3, heading: number, scale = 1) {
  if (!api) return;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  for (const [lx, lz] of contactPoint(side, kind)) {
    const x = lx * scale;
    const z = lz * scale;
    api.spawn(pos.x + x * c + z * s, pos.y + 0.035, pos.z - x * s + z * c, heading, kind, run);
  }
}
