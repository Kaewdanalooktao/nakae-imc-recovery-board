// Small procedural building blocks shared by landmarks and scenery.
import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { DistantPeak, SoftCloud } from './nature';
import { NOISE, guessKind, surface, type SurfaceKind } from './surface';

type V3 = [number, number, number];

interface P {
  position?: V3;
  rotation?: V3;
  scale?: V3 | number;
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
  opacity?: number;
  shadow?: boolean;
  /** Surface texture; chosen from the colour when omitted. */
  kind?: SurfaceKind;
}

function Mat({ color, emissive, emissiveIntensity, metalness = 0, roughness, opacity, kind }: P) {
  return <primitive object={surface(kind ?? guessKind(color, metalness), color, { emissive, emissiveIntensity, opacity, ...(metalness ? {} : { roughness }) })} attach="material" />;
}

export function Box({ args, shadow = true, ...p }: P & { args: V3 }) {
  return (
    <mesh position={p.position} rotation={p.rotation} scale={p.scale} castShadow={shadow} receiveShadow>
      <boxGeometry args={args} />
      <Mat {...p} />
    </mesh>
  );
}

export function Cyl({ args, shadow = true, ...p }: P & { args: [number, number, number, number?] }) {
  return (
    <mesh position={p.position} rotation={p.rotation} scale={p.scale} castShadow={shadow} receiveShadow>
      <cylinderGeometry args={[args[0], args[1], args[2], args[3] ?? 20]} />
      <Mat {...p} />
    </mesh>
  );
}

export function Cone({ args, shadow = true, ...p }: P & { args: [number, number, number?] }) {
  return (
    <mesh position={p.position} rotation={p.rotation} scale={p.scale} castShadow={shadow} receiveShadow>
      <coneGeometry args={[args[0], args[1], args[2] ?? 20]} />
      <Mat {...p} />
    </mesh>
  );
}

export function Ball({ r, shadow = true, ...p }: P & { r: number }) {
  return (
    <mesh position={p.position} rotation={p.rotation} scale={p.scale} castShadow={shadow} receiveShadow>
      <sphereGeometry args={[r, 20, 14]} />
      <Mat {...p} />
    </mesh>
  );
}

/** Thai-style gable roof (triangular prism) with optional chofa finials. */
export function GableRoof({ w, d, h, color, position = [0, 0, 0], chofa = '#FFC857', tiers = 1 }: { w: number; d: number; h: number; color: string; position?: V3; chofa?: string | null; tiers?: number }) {
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  }, [w, d, h]);
  return (
    <group position={position}>
      {Array.from({ length: tiers }).map((_, i) => (
        <mesh key={i} geometry={geo} castShadow receiveShadow position={[0, i * h * 0.45, 0]} scale={[1 - i * 0.18, 1, 1 - i * 0.15]} rotation={[0, Math.PI / 2, 0]}>
          <primitive object={surface('roof', i % 2 ? shade(color, -0.1) : color)} attach="material" />
        </mesh>
      ))}
      {chofa && (
        <>
          <Cone args={[0.07, 0.45, 6]} color={chofa} position={[d / 2 - 0.05, h + (tiers - 1) * h * 0.45 + 0.15, 0]} rotation={[0, 0, -0.5]} metalness={0.5} roughness={0.3} />
          <Cone args={[0.07, 0.45, 6]} color={chofa} position={[-d / 2 + 0.05, h + (tiers - 1) * h * 0.45 + 0.15, 0]} rotation={[0, 0, 0.5]} metalness={0.5} roughness={0.3} />
        </>
      )}
    </group>
  );
}

export function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

/** Waving flag – vertex displacement on CPU (tiny plane). */
export function Flag({ position = [0, 0, 0], colors, height = 2.2, w = 0.9, h = 0.6, phase = 0 }: { position?: V3; colors: string[]; height?: number; w?: number; h?: number; phase?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 10, colors.length * 2);
    const col: number[] = [];
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) + h / 2) / h; // 0..1
      const idx = Math.min(colors.length - 1, Math.floor((1 - y) * colors.length * 0.9999));
      const c = new THREE.Color(colors[idx]);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.translate(w / 2, 0, 0);
    g.userData.base = Float32Array.from(pos.array as Float32Array);
    return g;
  }, [colors, w, h]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const pos = m.geometry.attributes.position as THREE.BufferAttribute;
    const base = m.geometry.userData.base as Float32Array;
    const t = clock.elapsedTime * 3 + phase;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      pos.setZ(i, Math.sin(x * 5 - t) * 0.08 * (x / w));
    }
    pos.needsUpdate = true;
  });
  return (
    <group position={position}>
      <Cyl args={[0.035, 0.045, height, 8]} color="#d8d8d8" position={[0, height / 2, 0]} metalness={0.4} />
      <Ball r={0.07} color="#FFC857" position={[0, height + 0.05, 0]} metalness={0.5} />
      <mesh ref={ref} geometry={geo} position={[0.03, height - h / 2 - 0.05, 0]} castShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
    </group>
  );
}

export const THAI_FLAG = ['#C8102E', '#FFFFFF', '#2D2A4A', '#2D2A4A', '#FFFFFF', '#C8102E'];

/** Gentle wind sway wrapper. */
export function Sway({ children, amount = 0.05, speed = 1.3, phase = 0, position }: { children: ReactNode; amount?: number; speed?: number; phase?: number; position?: V3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * speed + phase;
    ref.current.rotation.z = Math.sin(t) * amount;
    ref.current.rotation.x = Math.cos(t * 0.8) * amount * 0.6;
  });
  return (
    <group ref={ref} position={position}>
      {children}
    </group>
  );
}

/** Spinning gold coin. */
export function Coin({ position = [0, 0, 0], size = 0.35, dim = false, speed = 2 }: { position?: V3; size?: number; dim?: boolean; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = clock.elapsedTime * speed;
    ref.current.position.y = position[1] + Math.sin(clock.elapsedTime * 2 + position[0]) * 0.08;
  });
  const color = dim ? '#c9c9c9' : '#FFC857';
  return (
    <group ref={ref} position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[size, size, size * 0.22, 28]} />
        <meshStandardMaterial color={color} metalness={0.75} roughness={0.25} emissive={dim ? '#000' : '#7a4f00'} emissiveIntensity={dim ? 0 : 0.35} transparent={dim} opacity={dim ? 0.55 : 1} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[size * 0.7, size * 0.7, size * 0.26, 28]} />
        <meshStandardMaterial color={dim ? '#b0b0b0' : '#E0A325'} metalness={0.8} roughness={0.3} transparent={dim} opacity={dim ? 0.55 : 1} />
      </mesh>
      <mesh position={[0, 0, size * 0.14]}>
        <circleGeometry args={[size * 0.32, 5]} />
        <meshStandardMaterial color={dim ? '#999' : '#FFF1B8'} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, -size * 0.14]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[size * 0.32, 5]} />
        <meshStandardMaterial color={dim ? '#999' : '#FFF1B8'} metalness={0.4} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Animated water shader material (flowing stripes along U for rivers, ripples for lakes). */
export function useWaterMaterial(mode: 'river' | 'lake' | 'fall') {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { uTime: { value: 0 }, uMode: { value: mode === 'river' ? 0 : mode === 'lake' ? 1 : 2 } },
        vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          uniform float uTime; uniform float uMode; varying vec2 vUv; varying vec3 vW;
          ${NOISE}
          float waves(vec2 q){ return fbm(vec3(q*1.6, uTime*.35)) + .5*fbm(vec3(q*4.2+3., uTime*.6)); }
          void main(){
            if (uMode > 1.5) {
              // falling water: streaks stretched along the drop, breaking into spray
              float s = fbm(vec3(vUv.x*16., vUv.y*3.2 + uTime*2.6, 1.)); float t = fbm(vec3(vUv.x*34., vUv.y*6. + uTime*4.4, 5.));
              float white = smoothstep(.34,.72, s*.6+t*.5);
              float edge = smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x);
              gl_FragColor = vec4(mix(vec3(.50,.70,.76), vec3(.97,.99,1.), white), (.55+.45*white)*smoothstep(.0,.5,edge+s*.4));
            } else {
              float edge = uMode < .5 ? min(vUv.y, 1.-vUv.y)*2. : 1. - distance(vUv, vec2(.5))*2.;
              vec2 flow = uMode < .5 ? vec2(-uTime*.10, uTime*.55) : vec2(uTime*.05, uTime*.03);
              vec2 q = vW.xz + flow;
              float e = .06; float w0 = waves(q);
              vec3 n = normalize(vec3((w0-waves(q+vec2(e,0.)))*1.5, 1., (w0-waves(q+vec2(0.,e)))*1.5));
              vec3 V = normalize(cameraPosition - vW);
              float fres = .06 + .94*pow(1.-max(dot(n,V),0.), 4.);
              vec3 R = reflect(-V, n);
              vec3 sky = mix(vec3(.86,.92,.95), vec3(.36,.62,.86), smoothstep(0.,.8,R.y));
              vec3 deep = vec3(.05,.24,.29); vec3 shallow = vec3(.36,.56,.46);
              vec3 body = mix(shallow, deep, smoothstep(.0,.55,edge));
              vec3 c = mix(body, sky, clamp(fres*1.1+.12,0.,1.));
              vec3 L = normalize(vec3(.55,.8,.35));
              c += vec3(1.,.95,.82)*pow(max(dot(R,L),0.), 140.)*1.4;
              float foam = smoothstep(.16,.0,edge + (w0-.7)*.22);
              c = mix(c, vec3(.93,.96,.94), foam*.7);
              gl_FragColor = vec4(c, mix(.72,.95,smoothstep(0.,.3,edge)));
            }
          }`,
      }),
    [mode],
  );
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return mat;
}

/** Deterministic PRNG for scenery placement. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- Sky decorations ------------------------------------------------------------

let glowTex: THREE.CanvasTexture | null = null;
function sunGlow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,240,180,1)');
  grd.addColorStop(0.25, 'rgba(255,214,107,0.65)');
  grd.addColorStop(0.6, 'rgba(255,190,90,0.18)');
  grd.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** Cute storybook sun: glowing disc, soft halo, slowly turning rays and a smiling face. Always faces the camera. */
export function Sun({ position = [0, 0, 0], size = 3, overlay = false }: { position?: V3; size?: number; overlay?: boolean }) {
  const dt = !overlay;
  const rays = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Sprite>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (rays.current) rays.current.rotation.z = t * 0.15;
    if (pulse.current) pulse.current.scale.setScalar(size * (5.2 + Math.sin(t * 1.5) * 0.35));
  });
  return (
    <Billboard position={position} renderOrder={overlay ? 999 : 0}>
      <sprite ref={pulse} scale={size * 5.2}>
        <spriteMaterial map={sunGlow()} transparent depthWrite={false} fog={false} depthTest={dt} blending={THREE.AdditiveBlending} />
      </sprite>
      <group ref={rays}>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const long = i % 2 === 0;
          return (
            <mesh key={i} position={[Math.cos(a) * size * (long ? 1.55 : 1.4), Math.sin(a) * size * (long ? 1.55 : 1.4), -0.05]} rotation={[0, 0, a - Math.PI / 2]}>
              <coneGeometry args={[size * 0.18, size * (long ? 0.75 : 0.5), 3]} />
              <meshBasicMaterial color={long ? '#FFC857' : '#FFD98A'} fog={false} depthTest={dt} transparent opacity={0.9} />
            </mesh>
          );
        })}
      </group>
      <mesh>
        <circleGeometry args={[size * 1.08, 48]} />
        <meshBasicMaterial color="#FFB938" fog={false} depthTest={dt} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <circleGeometry args={[size, 48]} />
        <meshBasicMaterial color="#FFE27A" fog={false} depthTest={dt} />
      </mesh>
      <mesh position={[-size * 0.25, size * 0.28, 0.02]}>
        <circleGeometry args={[size * 0.3, 24]} />
        <meshBasicMaterial color="#FFF3C4" fog={false} depthTest={dt} />
      </mesh>
      {/* face */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * size * 0.32, size * 0.1, 0.03]} scale={[1, 1.25, 1]}>
          <circleGeometry args={[size * 0.09, 16]} />
          <meshBasicMaterial color="#7D4D2A" fog={false} depthTest={dt} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`b${s}`} position={[s * size * 0.52, -size * 0.18, 0.03]} scale={[1.3, 0.8, 1]}>
          <circleGeometry args={[size * 0.12, 16]} />
          <meshBasicMaterial color="#FF9E7A" fog={false} depthTest={dt} transparent opacity={0.75} />
        </mesh>
      ))}
      <mesh position={[0, -size * 0.12, 0.03]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[size * 0.22, size * 0.045, 8, 20, Math.PI]} />
        <meshBasicMaterial color="#7D4D2A" fog={false} depthTest={dt} />
      </mesh>
    </Billboard>
  );
}

/** Soft cumulus cloud. */
export function BlueCloud({ scale = 1 }: { scale?: number }) {
  return <SoftCloud scale={scale} />;
}

/** Keeps the sun at a fixed spot on screen (normalised device coords), however the camera moves. */
export function ScreenSun({ ndc, distance = 45, size = 3, overlay = false }: { ndc: [number, number]; distance?: number; size?: number; overlay?: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!ref.current) return;
    v.set(ndc[0], ndc[1], 0.5).unproject(camera).sub(camera.position).normalize();
    ref.current.position.copy(camera.position).addScaledVector(v, distance);
  });
  return (
    <group ref={ref}>
      <Sun size={size} overlay={overlay} />
    </group>
  );
}

/** Ring of low-poly mountains for distant backdrops (atmospheric colour per layer). */
export function MountainRange({ radius, count, yBase, minH, maxH, color, peak, seed = 1 }: { radius: number; count: number; yBase: number; minH: number; maxH: number; color: string; peak: string; seed?: number }) {
  const peaks = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + r() * 0.15;
      const h = minH + r() * (maxH - minH);
      return { x: Math.cos(a) * (radius + r() * 6), z: Math.sin(a) * (radius + r() * 6), h, w: h * (0.9 + r() * 0.5), seg: 5 + Math.floor(r() * 3), rot: r() * Math.PI };
    });
  }, [radius, count, minH, maxH, seed]);
  return (
    <group>
      {peaks.map((p, i) => (
        <DistantPeak key={i} position={[p.x, yBase, p.z]} w={p.w} h={p.h} color={i % 3 ? color : peak} seed={i * 5 + seed} />
      ))}
    </group>
  );
}
