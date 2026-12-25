// Plants, rocks, mountains, grass, clouds and signs – all generated in code and shared.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from './surface';

type V3 = [number, number, number];
const store = new Map<string, unknown>();
function once<T>(k: string, f: () => T): T {
  if (!store.has(k)) store.set(k, f());
  return store.get(k) as T;
}
export function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - ix), fy = s(y - iy), fz = s(z - iz);
  const L = THREE.MathUtils.lerp;
  const g = (a: number, b: number, c: number) => hash(ix + a, iy + b, iz + c);
  return L(L(L(g(0, 0, 0), g(1, 0, 0), fx), L(g(0, 1, 0), g(1, 1, 0), fx), fy), L(L(g(0, 0, 1), g(1, 0, 1), fx), L(g(0, 1, 1), g(1, 1, 1), fx), fy), fz);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.16;

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Cut-out sprite whose clear pixels keep the plant's own colour, so distant mip levels don't turn black. */
function cutout(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g);
  const src = g.getImageData(0, 0, size, size).data;
  let R = 0, G = 0, B = 0, n = 0;
  for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 200) { R += src[i]; G += src[i + 1]; B += src[i + 2]; n++; }
  const out = new Uint8Array(src.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = (y * size + x) * 4, b = ((size - 1 - y) * size + x) * 4;
    const solid = src[a + 3] > 60;
    out[b] = solid ? src[a] : R / n;
    out[b + 1] = solid ? src[a + 1] : G / n;
    out[b + 2] = solid ? src[a + 2] : B / n;
    out[b + 3] = src[a + 3];
  }
  const t = new THREE.DataTexture(out, size, size);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// --- Leaves --------------------------------------------------------------------
const leafTex = () =>
  once('leaf', () =>
    cutout(128, (g) => {
      const r = rand(4);
      for (let i = 0; i < 46; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 46;
        const v = 196 + r() * 59;
        g.save();
        g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
        g.rotate(a + (r() - 0.5) * 1.6);
        g.fillStyle = `rgb(${v * 0.93},${v},${v * 0.8})`;
        g.beginPath();
        g.moveTo(-11, 0);
        g.quadraticCurveTo(0, -6.5, 12, 0);
        g.quadraticCurveTo(0, 6.5, -11, 0);
        g.fill();
        g.strokeStyle = 'rgba(60,80,40,0.35)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(-10, 0);
        g.lineTo(11, 0);
        g.stroke();
        g.restore();
      }
    }),
  );
const leafMat = (color: string) =>
  once(`leafm-${color}`, () => new THREE.MeshStandardMaterial({ color, map: leafTex(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.7, vertexColors: true }));

type Crown = 'round' | 'cone' | 'wide';
/** Crown of leaf sprays; normals follow the crown so it is shaded as one soft volume. */
const crownGeometry = (kind: Crown, seed: number) =>
  once(`crown-${kind}-${seed}`, () => {
    const r = rand(seed * 97 + 13);
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const lobes: [number, number, number, number][] =
      kind === 'round'
        ? [[0, 1.0, 0, 0.42], ...Array.from({ length: 6 }, (_, i): [number, number, number, number] => [Math.cos(i * 1.05 + r()) * 0.3, 0.86 + r() * 0.38, Math.sin(i * 1.05 + r()) * 0.3, 0.24 + r() * 0.1])]
        : [[0, 0.98, 0, 0.3], ...Array.from({ length: 7 }, (_, i): [number, number, number, number] => [Math.cos(i * 0.9) * 0.42, 0.88 + r() * 0.2, Math.sin(i * 0.9) * 0.42, 0.2 + r() * 0.08])];
    const n = kind === 'cone' ? 210 : 230;
    const v = new THREE.Vector3(), c = new THREE.Vector3(), N = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      let size = 0.17 + r() * 0.1;
      if (kind === 'cone') {
        const t = Math.pow(r(), 0.75); // 0 bottom … 1 top
        const tier = 0.8 + 0.2 * Math.cos(t * Math.PI * 9);
        const rad = 0.5 * (1.02 - t) * tier * (0.7 + 0.3 * r());
        v.set(Math.cos(a) * rad, 0.36 + (1 - t) * 0 + t * 1.42, Math.sin(a) * rad);
        c.set(0, v.y - 0.12, 0);
        size *= 1.05 - t * 0.45;
      } else {
        const l = lobes[Math.floor(r() * lobes.length)];
        const k = l[3] * (0.72 + 0.32 * r());
        v.set(l[0] + Math.cos(a) * s * k, l[1] + u * k * 0.88, l[2] + Math.sin(a) * s * k);
        c.set(l[0] * 0.5, 0.9, l[2] * 0.5);
      }
      N.copy(v).sub(c).normalize();
      e.set(r() * 6.28, r() * 6.28, r() * 6.28);
      q.setFromEuler(e);
      const top = THREE.MathUtils.clamp((v.y - 0.55) / 0.85, 0, 1);
      const sh = 0.85 + 0.75 * top + (r() - 0.5) * 0.35;
      const warm = r() * 0.3;
      const b = pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = new THREE.Vector3(x * size, y * size, 0).applyQuaternion(q).add(v);
        pos.push(p.x, p.y, p.z);
        nor.push(N.x, N.y, N.z);
        uv.push((x + 1) / 2, (y + 1) / 2);
        col.push(sh + warm, sh + warm * 0.4, sh * 0.8);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  });
/** Leaning trunk with a few boughs. */
const trunkGeometry = (seed: number, tall = false) =>
  once(`trunk-${seed}-${tall}`, () => {
    const r = rand(seed * 31 + 5);
    const parts: THREE.BufferGeometry[] = [];
    const limb = (a: V3, b: V3, r0: number, r1: number) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
      const g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 9, 3);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      parts.push(g);
    };
    const lean = (r() - 0.5) * 0.12;
    limb([0, -0.02, 0], [lean * 0.3, 0.12, 0], 0.13, 0.085);
    limb([lean * 0.3, 0.1, 0], [lean, 0.66, 0], 0.085, 0.055);
    if (tall) limb([lean, 0.6, 0], [lean, 1.6, 0], 0.055, 0.015);
    else for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); limb([lean, 0.5 + i * 0.05, 0], [lean + Math.cos(a) * 0.3, 0.95 + r() * 0.1, Math.sin(a) * 0.3], 0.045, 0.016); }
    return mergeGeometries(parts)!;
  });

/** Trees lean with the breeze; one shared clock keeps it cheap. */
function Wind({ position, phase, amount, children }: { position: V3; phase: number; amount: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * 1.1 + phase;
    ref.current.rotation.z = Math.sin(t) * amount + Math.sin(t * 2.7) * amount * 0.25;
    ref.current.rotation.x = Math.cos(t * 0.8) * amount * 0.6;
  });
  return <group ref={ref} position={position}>{children}</group>;
}
const seedOf = (p: V3, n: number) => Math.abs(Math.round(p[0] * 7.3 + p[2] * 13.1)) % n;

export function Tree({ position, s = 1, color = '#5FA04E', wide = false }: { position: V3; s?: number; color?: string; wide?: boolean }) {
  const k = seedOf(position, 5);
  const natural = useMemo(() => {
    const c = new THREE.Color(color).lerp(new THREE.Color(['#6C9A3E', '#7FA648', '#4F8A3C', '#8BA845', '#5E9440'][k]), 0.6);
    return `#${c.getHexString()}`;
  }, [color, k]);
  return (
    <Wind position={position} phase={position[0] * 1.3} amount={0.025}>
      <group scale={s * 1.12} rotation={[0, k * 1.3 + position[0], 0]}>
        <mesh geometry={trunkGeometry(k)} material={surface('wood', '#7B5B40')} castShadow />
        <mesh geometry={crownGeometry(wide ? 'wide' : 'round', k)} material={leafMat(natural)} castShadow receiveShadow />
      </group>
    </Wind>
  );
}
export function Pine({ position, s = 1 }: { position: V3; s?: number }) {
  const k = seedOf(position, 4);
  return (
    <Wind position={position} phase={position[2]} amount={0.018}>
      <group scale={s * 1.06} rotation={[0, k * 2 + position[0], 0]}>
        <mesh geometry={trunkGeometry(k, true)} material={surface('wood', '#6B4C36')} castShadow />
        <mesh geometry={crownGeometry('cone', k)} material={leafMat(['#4C7F45', '#578A4B', '#467848', '#5F8F48'][k])} castShadow receiveShadow />
      </group>
    </Wind>
  );
}

/** Borassus (ต้นตาล): ringed trunk and a ball of stiff, pleated fan leaves. */
const fanGeometry = () =>
  once('fan', () => {
    const parts: THREE.BufferGeometry[] = [];
    const r = rand(9);
    for (let f = 0; f < 19; f++) {
      const old = f > 14;
      const pos: number[] = [], idx: number[] = [], col: number[] = [];
      const ribs = 15;
      const shade = old ? [0.3, 0.2, 0.08] : [0.1 + r() * 0.05, 0.2 + r() * 0.06, 0.055];
      pos.push(0, 0.3, 0);
      col.push(...shade.map((x) => x * 0.7));
      for (let i = 0; i <= ribs * 2; i++) {
        const a = (i / (ribs * 2) - 0.5) * Math.PI * 1.25;
        const tip = i % 2 === 0;
        const L = 0.3 + (tip ? 0.44 : 0.29) * (0.82 + 0.18 * Math.cos(a));
        pos.push(Math.sin(a) * (L - 0.05), 0.3 + Math.cos(a) * (L - 0.3), (tip ? 0.035 : -0.02) - Math.abs(a) * 0.03);
        col.push(...shade.map((x) => x * (tip ? 1.25 : 0.95)));
        if (i) idx.push(0, i, i + 1);
      }
      const leaf = new THREE.BufferGeometry();
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      leaf.setIndex(idx);
      const stem = new THREE.CylinderGeometry(0.012, 0.02, 0.34, 5).toNonIndexed();
      stem.translate(0, 0.16, 0);
      stem.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: stem.attributes.position.count }, () => [0.18, 0.22, 0.07]).flat(), 3));
      const g = mergeGeometries([leaf.toNonIndexed(), stem].map((x) => { x.deleteAttribute('uv'); x.deleteAttribute('normal'); return x; }))!;
      const tilt = old ? 2.3 + r() * 0.4 : Math.acos(1 - ((f + 0.5) / 15) * 1.35);
      g.rotateX(tilt);
      g.rotateY(f * 2.399);
      parts.push(g);
    }
    const g = mergeGeometries(parts)!;
    g.computeVertexNormals();
    return g;
  });
const palmTrunk = () =>
  once('palmtrunk', () => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      pts.push(new THREE.Vector2(0.075 + 0.05 * Math.exp(-t * 9) + 0.012 * Math.sin(t * Math.PI) + (i % 3 === 0 ? 0.006 : 0), t * 2.4));
    }
    return new THREE.LatheGeometry(pts, 14);
  });
export function SugarPalm({ position, s = 1 }: { position: V3; s?: number }) {
  return (
    <Wind position={position} phase={position[0] + position[2]} amount={0.02}>
      <group scale={s} rotation={[0, position[0] * 3, 0]}>
        <mesh geometry={palmTrunk()} material={surface('stone', '#7A6A5A')} castShadow />
        <mesh geometry={fanGeometry()} position={[0, 2.36, 0]} castShadow material={once('fanm', () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.65 }))} />
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.26) * 0.12, 2.26 - (i % 2) * 0.07, Math.sin(i * 1.26) * 0.12]} material={surface('smooth', '#3A2A2E', { roughness: 0.45 })}>
            <sphereGeometry args={[0.055, 10, 8]} />
          </mesh>
        ))}
      </group>
    </Wind>
  );
}

const flowerTex = () =>
  once('flower', () =>
    cutout(64, (g) => {
      for (let i = 0; i < 5; i++) {
        g.save();
        g.translate(32, 32);
        g.rotate((i / 5) * Math.PI * 2);
        g.fillStyle = '#fff';
        g.beginPath();
        g.ellipse(0, -15, 9, 15, 0, 0, 7);
        g.fill();
        g.restore();
      }
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 14);
      r.addColorStop(0, '#F6B72E');
      r.addColorStop(1, 'rgba(246,183,46,0)');
      g.fillStyle = r;
      g.fillRect(16, 16, 32, 32);
    }),
  );
export const flowerMat = (color: string) => once(`fl-${color}`, () => new THREE.MeshStandardMaterial({ color, map: flowerTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, emissive: color, emissiveIntensity: 0.12 }));

/** Frangipani (จำปา/ลั่นทม) in bloom. */
export function Frangipani({ position }: { position: V3 }) {
  const petals = useMemo(() => {
    const r = rand(21);
    return Array.from({ length: 30 }, () => {
      const a = r() * 6.28, e = 0.15 + r() * 1.1;
      return { p: [Math.cos(a) * Math.cos(e) * 0.66, 0.96 + Math.sin(e) * 0.32, Math.sin(a) * Math.cos(e) * 0.66] as V3, r: [-1.2 + r(), r() * 6, 0] as V3 };
    });
  }, []);
  return (
    <group position={position}>
      <Tree position={[0, 0, 0]} s={1.05} color="#5F9A4A" wide />
      {petals.map((f, i) => (
        <mesh key={i} position={f.p} rotation={f.r} material={flowerMat('#FFF9EE')}>
          <planeGeometry args={[0.13, 0.13]} />
        </mesh>
      ))}
    </group>
  );
}

// --- Rock and mountain -----------------------------------------------------------
const rockGeometry = (seed: number) =>
  once(`rock-${seed}`, () => {
    const g = new THREE.IcosahedronGeometry(1, 5);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      // squarish block, bedding planes, then erosion
      const box = 1 / Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
      const k = 0.62 + 0.3 * box + (fbm(v.x * 1.7 + seed * 5, v.y * 1.7, v.z * 1.7) - 0.5) * 0.55;
      v.multiplyScalar(k);
      const bed = Math.sin((v.y * 9 + fbm(v.x * 2 + seed, 0, v.z * 2) * 5)) * 0.035;
      v.x *= 1 + bed;
      v.z *= 1 + bed;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  });
/** Weathered sandstone block filling roughly the given box (centre at `position`). */
export function Rock({ size, position, rotation, color = '#A59A86', seed = 1 }: { size: V3; position?: V3; rotation?: V3; color?: string; seed?: number }) {
  return <mesh geometry={rockGeometry(seed)} material={surface('stone', color)} position={position} rotation={rotation} scale={[size[0] * 0.55, size[1] * 0.55, size[2] * 0.55]} castShadow receiveShadow />;
}

const peakGeometry = (seed: number, segR = 46, segA = 72) =>
  once(`peak-${seed}-${segA}`, () => {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const forest = new THREE.Color('#ffffff'), rock = new THREE.Color('#c9b79a'), dark = new THREE.Color('#b4bf9a'), c = new THREE.Color();
    for (let i = 0; i <= segR; i++) {
      const t = i / segR; // 0 summit … 1 foot
      for (let j = 0; j <= segA; j++) {
        const a = (j / segA) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ridge = Math.abs(fbm(ca * 1.9 + seed * 3.1, t * 0.9, sa * 1.9) - 0.5) * 2;
        const spread = t * (0.84 + 0.34 * (1 - ridge));
        const x = ca * spread, z = sa * spread;
        const fall = Math.pow(1 - t, 1.25) * 0.94 + 0.06 * Math.cos((t * Math.PI) / 2);
        const lump = (fbm(x * 7 + seed, t * 2, z * 7) - 0.5) * 0.12 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.62);
        const y = i === segR ? -0.03 : Math.max(-0.02, fall - ridge * 0.13 * Math.sin(t * Math.PI) + lump);
        pos.push(x, y, z);
        const bare = THREE.MathUtils.smoothstep(fbm(x * 4 + seed * 2, y * 5, z * 4) + (y - 0.55) * 0.55, 0.52, 0.66);
        c.copy(dark).lerp(forest, fbm(x * 14, y * 14, z * 14 + seed)).lerp(rock, bare * 0.85);
        const m = 0.82 + 0.36 * (1 - ridge);
        col.push(c.r * m, c.g * m, c.b * m);
        if (i < segR && j < segA) { const n = i * (segA + 1) + j; idx.push(n, n + 1, n + segA + 1, n + 1, n + segA + 2, n + segA + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
export function Mountain({ position, r, h, color = '#5C8A4C', clearFront = false }: { clearFront?: boolean; position: V3; r: number; h: number; color?: string; snow?: boolean; rock?: string }) {
  const seed = 1 + seedOf(position, 6);
  const c = useMemo(() => `#${new THREE.Color(color).lerp(new THREE.Color('#6E8A48'), 0.7).getHexString()}`, [color]);
  const trees = useMemo(() => {
    const rr = rand(seed * 11);
    return Array.from({ length: 9 }, () => { const a = rr() * 6.28, d = 0.86 + rr() * 0.18; return { p: [Math.cos(a) * r * d, 0, Math.sin(a) * r * d] as V3, s: 0.45 + rr() * 0.3, pine: rr() > 0.6 }; }).filter((t) => !clearFront || t.p[2] < r * 0.35);
  }, [r, seed, clearFront]);
  return (
    <group position={position}>
      <mesh geometry={peakGeometry(seed)} material={surface('forest', c, { vertexColors: true })} scale={[r, h, r]} castShadow receiveShadow />
      {trees.map((t, i) => (t.pine ? <Pine key={i} position={t.p} s={t.s} /> : <Tree key={i} position={t.p} s={t.s} />))}
    </group>
  );
}
export function DistantPeak({ position, w, h, color, seed }: { position: V3; w: number; h: number; color: string; seed: number }) {
  return <mesh geometry={peakGeometry(1 + (seed % 6), 26, 44)} material={surface('smooth', color, { vertexColors: true, roughness: 1 })} position={position} rotation={[0, seed * 1.7, 0]} scale={[w * 1.25, h, w * 1.25]} />;
}

// --- Grass ---------------------------------------------------------------------
const bladeTex = () =>
  once('blade', () =>
    cutout(64, (g) => {
      const r = rand(3);
      for (let i = 0; i < 17; i++) {
        const x = 5 + r() * 54, top = 4 + r() * 30, lean = (r() - 0.5) * 22;
        const v = 200 + r() * 55;
        const gr = g.createLinearGradient(0, 64, 0, top);
        gr.addColorStop(0, `rgb(${v * 0.78},${v * 0.86},${v * 0.55})`);
        gr.addColorStop(1, `rgb(${v},${v},${v * 0.66})`);
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(x - 2.4, 64);
        g.quadraticCurveTo(x - 1 + lean * 0.3, 40, x + lean, top);
        g.quadraticCurveTo(x + 2 + lean * 0.3, 40, x + 2.4, 64);
        g.fill();
      }
    }),
  );
export function GrassField({ points }: { points: { x: number; z: number; s: number; r: number }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const a = new THREE.PlaneGeometry(0.42, 0.3).translate(0, 0.14, 0);
    const g = mergeGeometries([a, a.clone().rotateY(Math.PI / 2)])!;
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: bladeTex(), alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9 }), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    points.forEach((p, i) => {
      o.position.set(p.x, 0, p.z);
      o.rotation.y = p.r * 6.28;
      o.scale.setScalar(p.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set('#A9CB62').lerp(new THREE.Color('#DDD67C'), Math.pow(fbm(p.x * 0.3, 0, p.z * 0.3), 2) * 1.2));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [points]);
  return <instancedMesh ref={ref} args={[geo, mat, points.length]} receiveShadow />;
}
/** Loose stones (river banks, lake shores, road edges). */
export function Pebbles({ points, color = '#A99E8C' }: { points: { x: number; z: number; s: number; r: number }[]; color?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * hash(+p.getX(i).toFixed(2), +p.getY(i).toFixed(2), +p.getZ(i).toFixed(2)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.62, p.getZ(i) * k); }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    points.forEach((p, i) => {
      o.position.set(p.x, p.s * 0.2, p.z);
      o.rotation.set(0, p.r * 6.28, 0);
      o.scale.set(p.s, p.s, p.s * (0.7 + p.r * 0.5));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.setScalar(0.72 + p.r * 0.45));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [points]);
  return <instancedMesh ref={ref} args={[geo, surface('stone', color), points.length]} castShadow receiveShadow />;
}

// --- Clouds --------------------------------------------------------------------
const cloudTex = () =>
  once('cloud', () =>
    canvas(256, 160, (g) => {
      const r = rand(12);
      for (let i = 0; i < 70; i++) {
        const t = r();
        const x = 128 + (r() - 0.5) * 170 * (1 - t * 0.55);
        const y = 118 - t * 72;
        const rad = 16 + r() * 26 * (1 - t * 0.35);
        const shade = 226 + t * 29;
        const gr = g.createRadialGradient(x, y - rad * 0.2, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${shade},${shade + 0},255,0.5)`);
        gr.addColorStop(1, `rgba(${shade},${shade},255,0)`);
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }),
  );
export function SoftCloud({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      {([[0, 0, 0, 5.2], [1.5, -0.2, -0.4, 3.6], [-1.6, -0.15, 0.3, 3.8]] as const).map(([x, y, z, s], i) => (
        <sprite key={i} position={[x, y, z]} scale={[s, s * 0.62, 1]}>
          <spriteMaterial map={cloudTex()} transparent depthWrite={false} fog={false} opacity={0.92} />
        </sprite>
      ))}
    </group>
  );
}

// --- Buildings -----------------------------------------------------------------
/** Framed window with reflective glass and a sill. */
export function Window({ position, rotation, w = 0.45, h = 0.42, frame = '#F6F2E8' }: { position: V3; rotation?: V3; w?: number; h?: number; frame?: string }) {
  const f = surface('smooth', frame);
  const t = 0.035;
  return (
    <group position={position} rotation={rotation}>
      <mesh material={surface('glass', '#7FA9BF')}><boxGeometry args={[w, h, 0.02]} /></mesh>
      {([[0, h / 2, w + t, t], [0, -h / 2, w + t, t], [-w / 2, 0, t, h], [w / 2, 0, t, h], [0, 0, t * 0.6, h]] as const).map(([x, y, a, b], i) => (
        <mesh key={i} position={[x, y, 0.012]} material={f} castShadow><boxGeometry args={[a, b, 0.045]} /></mesh>
      ))}
      <mesh position={[0, -h / 2 - 0.035, 0.04]} material={f} castShadow receiveShadow><boxGeometry args={[w + 0.12, 0.03, 0.11]} /></mesh>
      <mesh position={[0, h / 2 + 0.05, 0.05]} material={f} castShadow><boxGeometry args={[w + 0.14, 0.03, 0.14]} /></mesh>
    </group>
  );
}
/** Name board painted in Thai. */
export function Sign({ text, position, rotation, w, h, bg = '#FBF8F1', fg = '#22643F', border }: { text: string; position: V3; rotation?: V3; w: number; h: number; bg?: string; fg?: string; border?: string }) {
  const tex = useMemo(() => {
    const H = 128;
    const W = Math.round((H * w) / h);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const draw = () => {
      const g = c.getContext('2d')!;
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(7, 7, W - 14, H - 14); }
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let px = 74;
      do g.font = `600 ${px}px Mitr, "IBM Plex Sans Thai Looped", sans-serif`; while (g.measureText(text).width > W - 36 && (px -= 3) > 12);
      g.fillText(text, W / 2, H / 2 + 6);
      t.needsUpdate = true;
    };
    draw();
    void document.fonts?.load('600 40px Mitr', text).then(draw);
    return t;
  }, [text, w, h, bg, fg, border]);
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow material={surface('smooth', border ?? bg)}><boxGeometry args={[w + 0.03, h + 0.03, 0.04]} /></mesh>
      <mesh position={[0, 0, 0.023]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
    </group>
  );
}
/** Clipped hedge. */
export function Hedge({ position, w, d = 0.2, h = 0.22 }: { position: V3; w: number; d?: number; h?: number }) {
  return <mesh position={[position[0], position[1] + h / 2, position[2]]} material={surface('grass', '#4F7F3A')} castShadow receiveShadow><boxGeometry args={[w, h, d, 1, 1, 1]} /></mesh>;
}
