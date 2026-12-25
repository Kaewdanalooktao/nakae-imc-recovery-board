// 21 unique procedural landmarks – one per station (index = ADL score).
// Each landmark is built around its local origin on the ground (y = 0).
import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Ball, Box, Cone, Cyl, Flag, GableRoof, Sway, THAI_FLAG, useWaterMaterial } from '../parts';
import { Mondop, T_GOLD, ThaiChedi, ThaiTemple } from './ThaiArchitecture';

const GOLD = '#F2B53A';
const WHITE = '#FBF8F1';
const RED = '#C8443A';
const ORANGE = '#E87A2E';
const ROOF_GREEN = '#2F855A';

function Steps({ w, n = 3, color = '#E8E0CF', y = 0 }: { w: number; n?: number; color?: string; y?: number }) {
  return (
    <>
      {Array.from({ length: n }).map((_, i) => (
        <Box key={i} args={[w - i * 0.35, 0.14, w - i * 0.35]} color={color} position={[0, y + 0.07 + i * 0.14, 0]} />
      ))}
    </>
  );
}

function Tree({ position, s = 1, color = '#4FAF5B' }: { position: [number, number, number]; s?: number; color?: string }) {
  return (
    <Sway position={position} amount={0.04} phase={position[0] * 1.3}>
      <Cyl args={[0.08 * s, 0.12 * s, 0.7 * s, 8]} color="#8B5A33" position={[0, 0.35 * s, 0]} />
      <Ball r={0.45 * s} color={color} position={[0, 0.95 * s, 0]} />
    </Sway>
  );
}

function Pine({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <Sway position={position} amount={0.035} phase={position[2]}>
      <Cyl args={[0.07 * s, 0.1 * s, 0.5 * s, 6]} color="#7A4E2D" position={[0, 0.25 * s, 0]} />
      <Cone args={[0.55 * s, 0.9 * s, 8]} color="#2F855A" position={[0, 0.8 * s, 0]} />
      <Cone args={[0.42 * s, 0.75 * s, 8]} color="#3A9A66" position={[0, 1.2 * s, 0]} />
      <Cone args={[0.28 * s, 0.6 * s, 8]} color="#48A673" position={[0, 1.55 * s, 0]} />
    </Sway>
  );
}

export function SugarPalm({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <Sway position={position} amount={0.05} phase={position[0] + position[2]}>
      <Cyl args={[0.07 * s, 0.11 * s, 2.4 * s, 8]} color="#6E4A2C" position={[0, 1.2 * s, 0]} />
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[0, 2.45 * s, 0]} rotation={[0.5, (i / 7) * Math.PI * 2, 0]} castShadow>
          <coneGeometry args={[0.35 * s, 0.9 * s, 3, 1, true]} />
          <meshStandardMaterial color={i % 2 ? '#3D9A4E' : '#55B862'} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </Sway>
  );
}

function Mountain({ position, r, h, color = '#5BA866', snow = false, rock = '#9C8E7A' }: { position: [number, number, number]; r: number; h: number; color?: string; snow?: boolean; rock?: string }) {
  return (
    <group position={position}>
      <Cone args={[r, h, 9]} color={color} position={[0, h / 2, 0]} />
      <Cone args={[r * 0.42, h * 0.38, 9]} color={snow ? '#F4F4F4' : rock} position={[0, h * 0.82, 0]} />
    </group>
  );
}

// 0 ─ Hospital
function Hospital() {
  return (
    <group>
      <Box args={[3.6, 1.8, 2.2]} color={WHITE} position={[0, 0.9, 0]} />
      <Box args={[3.8, 0.18, 2.4]} color={ROOF_GREEN} position={[0, 1.88, 0]} />
      <Box args={[1.5, 1.0, 1.4]} color={WHITE} position={[-0.6, 2.45, 0]} />
      <Box args={[1.6, 0.15, 1.5]} color={ROOF_GREEN} position={[-0.6, 3.0, 0]} />
      {/* red cross */}
      <Box args={[0.6, 0.18, 0.06]} color={RED} position={[-0.6, 2.5, 0.73]} emissive={RED} emissiveIntensity={0.3} />
      <Box args={[0.18, 0.6, 0.06]} color={RED} position={[-0.6, 2.5, 0.73]} emissive={RED} emissiveIntensity={0.3} />
      {/* windows */}
      {[-1.2, -0.4, 0.4, 1.2].map((x) => (
        <Box key={x} args={[0.45, 0.4, 0.05]} color="#A7D8F0" position={[x, 1.25, 1.11]} metalness={0.3} roughness={0.2} />
      ))}
      <Box args={[0.8, 0.8, 0.05]} color="#6FB6DB" position={[0.9, 0.4, 1.11]} />
      <Box args={[1.4, 0.1, 0.9]} color={ROOF_GREEN} position={[0.9, 0.95, 1.5]} />
      {/* ambulance */}
      <group position={[2.4, 0, 1.6]} rotation={[0, -0.4, 0]}>
        <Box args={[1.0, 0.55, 0.55]} color={WHITE} position={[0, 0.42, 0]} />
        <Box args={[0.35, 0.4, 0.55]} color={WHITE} position={[0.6, 0.35, 0]} />
        <Box args={[0.5, 0.08, 0.56]} color={RED} position={[-0.1, 0.45, 0]} />
        <Box args={[0.12, 0.08, 0.2]} color="#3B82F6" position={[0.1, 0.74, 0]} emissive="#3B82F6" emissiveIntensity={1} />
        {[-0.3, 0.45].map((x) => [-0.28, 0.28].map((z) => <Cyl key={`${x}${z}`} args={[0.13, 0.13, 0.08, 12]} color="#333" position={[x, 0.13, z]} rotation={[Math.PI / 2, 0, 0]} />))}
      </group>
      <Flag position={[-2.2, 0, 1.3]} colors={THAI_FLAG} />
    </group>
  );
}

// 1 ─ Golden chedi (Phra That Si Khun)
function KampaengKaeo({ r, gap = 0.9 }: { r: number; gap?: number }) {
  // low white temple wall with red coping and gilded corner posts; opening at the front
  return (
    <group>
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => (
        <group key={a} rotation={[0, a, 0]}>
          {a === 0 ? (
            [-1, 1].map((sx) => (
              <group key={sx}>
                <Box args={[r - gap / 2, 0.32, 0.12]} color={WHITE} position={[sx * (r / 2 + gap / 4), 0.16, r]} />
                <Box args={[r - gap / 2, 0.05, 0.16]} color={RED} position={[sx * (r / 2 + gap / 4), 0.34, r]} />
                <Cyl args={[0.07, 0.07, 0.5, 8]} color={WHITE} position={[sx * gap * 0.5, 0.25, r]} />
                <Cone args={[0.07, 0.2, 8]} color={T_GOLD} position={[sx * gap * 0.5, 0.6, r]} metalness={0.6} />
              </group>
            ))
          ) : (
            <>
              <Box args={[r * 2, 0.32, 0.12]} color={WHITE} position={[0, 0.16, r]} />
              <Box args={[r * 2, 0.05, 0.16]} color={RED} position={[0, 0.34, r]} />
            </>
          )}
          <Cyl args={[0.09, 0.09, 0.5, 8]} color={WHITE} position={[r, 0.25, r]} />
          <Cone args={[0.08, 0.24, 8]} color={T_GOLD} position={[r, 0.62, r]} metalness={0.6} />
        </group>
      ))}
    </group>
  );
}

function GoldenChedi() {
  return (
    <group>
      <Box args={[4.2, 0.1, 4.2]} color="#E6DCC6" position={[0, 0.05, 0]} />
      <group position={[0, 0.1, 0]}>
        <ThaiChedi height={5.2} />
      </group>
      {[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.1, z]}>
          <ThaiChedi height={1.25} />
        </group>
      ))}
      <KampaengKaeo r={2.05} />
      <Flag position={[-2.4, 0, 1.6]} colors={['#F7C531', '#F7C531']} height={2.4} phase={0.5} />
    </group>
  );
}

// 2 ─ City pillar shrine (mondop)
function CityPillar() {
  return (
    <group scale={0.82}>
      <Mondop roof={RED} size={2} />
      <Cyl args={[0.16, 0.2, 1.1, 14]} color="#F5E7C1" position={[0, 0.92, 0]} />
      <Cyl args={[0.21, 0.21, 0.1, 14]} color="#E05A5A" position={[0, 1.05, 0]} />
      <Cone args={[0.16, 0.38, 14]} color={T_GOLD} position={[0, 1.66, 0]} metalness={0.6} />
      {[-1.6, 1.6].map((x) => (
        <Flag key={x} position={[x, 0, 1.6]} colors={['#F7C531', '#F7C531']} height={2.2} phase={x} />
      ))}
    </group>
  );
}

// 3 ─ Temple among mountains (Wat Phu Phan Udom Tham)
function MountainTemple() {
  return (
    <group>
      <Mountain position={[-2.4, 0, -1.2]} r={1.9} h={3.6} color="#4E9E5E" />
      <Mountain position={[2.5, 0, -1.0]} r={1.7} h={3.1} color="#5BAA68" />
      <Cyl args={[2.1, 2.5, 1.0, 12]} color="#6FB26E" position={[0, 0.5, -0.2]} />
      <group position={[0, 1.0, -0.4]} scale={0.6}>
        <ThaiTemple roof="#C8443A" roofTrim="#2F855A" len={2.4} wid={1.4} tiers={3} sema={false} />
      </group>
      <group position={[1.5, 1.0, 0.7]}>
        <ThaiChedi height={1.5} color={WHITE} metal={false} />
      </group>
      {Array.from({ length: 5 }).map((_, i) => (
        <Box key={i} args={[0.7, 0.12, 0.3]} color="#E6DCC6" position={[0, 0.12 + i * 0.2, 2.45 - i * 0.18]} />
      ))}
      <Tree position={[-1.6, 1.0, 1.0]} s={0.6} />
    </group>
  );
}

// 4 ─ Isan local-architecture temple (sim) – Wat Sang Phra In
function IsanThat({ h = 2.4 }: { h?: number }) {
  return (
    <group>
      <Box args={[0.9, 0.3, 0.9]} color="#E6DCC6" position={[0, 0.15, 0]} />
      <Box args={[0.7, 0.5, 0.7]} color={WHITE} position={[0, 0.55, 0]} />
      <Box args={[0.74, 0.06, 0.74]} color={RED} position={[0, 0.82, 0]} />
      <mesh position={[0, 0.85 + h * 0.3, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.46, h * 0.6, 4]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      <Cone args={[0.12, h * 0.35, 8]} color={T_GOLD} position={[0, 0.85 + h * 0.6 + h * 0.17, 0]} metalness={0.6} />
    </group>
  );
}

function IsanTemple() {
  return (
    <group>
      <group scale={0.82}>
        <ThaiTemple roof={ORANGE} roofTrim="#2F855A" wall="#F3E3BC" len={2.3} wid={1.35} tiers={2} mural="#6FB6DB" />
      </group>
      <group position={[2.3, 0, -0.9]}>
        <IsanThat />
      </group>
      <Flag position={[-2.1, 0, 1.4]} colors={['#F7C531', '#F7C531']} phase={1} />
      <Tree position={[-2.2, 0, -1.4]} s={0.8} color="#3E9E52" />
    </group>
  );
}

// 5 ─ National park w/ forest & rock cliff
function NationalPark() {
  return (
    <group>
      <Box args={[2.4, 2.2, 1.4]} color="#B3A28A" position={[-0.6, 1.1, -0.6]} rotation={[0, 0.3, 0]} />
      <Box args={[1.6, 1.4, 1.2]} color="#A6937A" position={[0.9, 0.7, -0.9]} rotation={[0, -0.2, 0]} />
      {/* carved hand prints */}
      {[-1.0, -0.5, 0].map((x) => (
        <Ball key={x} r={0.12} color="#8C4B2F" position={[x, 1.4, 0.15 + x * 0.25]} scale={[1, 1.3, 0.3]} />
      ))}
      {[[-2, 0.8], [-1.2, 1.4], [1.8, 0.7], [2.2, -0.4], [0.2, 1.6], [-2.4, -0.8]].map(([x, z], i) => (
        <Pine key={i} position={[x, 0, z]} s={0.8 + (i % 3) * 0.15} />
      ))}
      {/* park sign */}
      <group position={[0.9, 0, 1.6]}>
        <Cyl args={[0.05, 0.05, 0.8, 6]} color="#7A4E2D" position={[-0.35, 0.4, 0]} />
        <Cyl args={[0.05, 0.05, 0.8, 6]} color="#7A4E2D" position={[0.35, 0.4, 0]} />
        <Box args={[0.95, 0.45, 0.08]} color="#A66B3F" position={[0, 0.7, 0]} />
        <Box args={[0.75, 0.25, 0.09]} color="#FFF5DF" position={[0, 0.7, 0.01]} />
      </group>
    </group>
  );
}

// 6 ─ Rock plateau viewpoint
function RockViewpoint() {
  return (
    <group>
      {[[0, 0, 2.6, 2.0, 0.3], [1.2, 0.8, 1.5, 1.3, 0.55], [-1.0, -0.7, 1.6, 1.1, 0.42], [0.4, -1.1, 1.2, 1.0, 0.7]].map(([x, z, w, d, h], i) => (
        <Box key={i} args={[w, h, d]} color={i % 2 ? '#B9AE9C' : '#A89C88'} position={[x, h / 2, z]} rotation={[0, i * 0.4, 0]} />
      ))}
      {/* deck */}
      <group position={[0.4, 0.7, -1.1]}>
        <Box args={[1.3, 0.08, 1.0]} color="#A66B3F" position={[0, 0.04, 0]} />
        {[-0.6, 0.6].map((x) => (
          <Box key={x} args={[0.06, 0.45, 1.0]} color="#7D4D2A" position={[x, 0.3, 0]} />
        ))}
        <Box args={[1.3, 0.06, 0.06]} color="#7D4D2A" position={[0, 0.5, -0.48]} />
        {/* telescope */}
        <Cyl args={[0.03, 0.03, 0.5, 6]} color="#555" position={[0, 0.3, 0]} />
        <Cyl args={[0.07, 0.05, 0.45, 10]} color="#2F855A" position={[0, 0.6, -0.1]} rotation={[1.2, 0, 0]} />
      </group>
      <Ball r={0.35} color="#F5D76E" position={[-1.6, 0.25, 0.9]} scale={[1, 0.5, 1]} />
      <Ball r={0.25} color="#E8A0BF" position={[1.6, 0.18, 1.0]} scale={[1, 0.5, 1]} />
    </group>
  );
}

// 7 ─ Phu Haeng mountain
function PhuHaeng() {
  return (
    <group>
      <Mountain position={[0, 0, 0]} r={2.6} h={4.6} color="#4C9F5C" />
      <Mountain position={[-2.2, 0, 0.6]} r={1.4} h={2.4} color="#62B36D" />
      <Mountain position={[2.0, 0, 0.8]} r={1.2} h={2.0} color="#6CBB74" />
      {/* hiking trail sign + flag at summit */}
      <Flag position={[0, 4.2, 0]} colors={['#FFC857', '#2F855A']} height={0.9} w={0.5} h={0.32} />
      <Pine position={[1.5, 0, 1.9]} s={0.8} />
      <Pine position={[-1.0, 0, 2.0]} s={0.7} />
    </group>
  );
}

function Lake({ r, children }: { r: number; children?: ReactNode }) {
  const mat = useWaterMaterial('lake');
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[r + 0.35, 40]} />
        <meshStandardMaterial color="#D9C38F" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} material={mat}>
        <circleGeometry args={[r, 40]} />
      </mesh>
      {children}
    </group>
  );
}

function Boat({ position, r = 1.2 }: { position: [number, number, number]; r?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * 0.25;
    ref.current.position.set(position[0] + Math.cos(t) * r, 0.1 + Math.sin(clock.elapsedTime * 2) * 0.03, position[2] + Math.sin(t) * r);
    ref.current.rotation.y = -t;
  });
  return (
    <group ref={ref}>
      <Box args={[0.25, 0.14, 0.7]} color="#A66B3F" />
      <Ball r={0.1} color="#F1C6A0" position={[0, 0.17, 0]} />
      <Cone args={[0.15, 0.12, 12]} color="#F3E3BC" position={[0, 0.3, 0]} />
    </group>
  );
}

// 8 ─ Huai Kan Lueang reservoir (dam + boat)
function ReservoirDam() {
  return (
    <group>
      <Lake r={3.0}>
        <Boat position={[0.3, 0, 0.2]} r={1.4} />
      </Lake>
      <Box args={[0.6, 0.7, 4.2]} color="#C9C2B4" position={[3.3, 0.35, 0]} />
      <Box args={[0.7, 0.08, 4.3]} color="#9E968A" position={[3.3, 0.72, 0]} />
      {[-1.5, 0, 1.5].map((z) => (
        <Box key={z} args={[0.3, 0.45, 0.3]} color="#E6E0D4" position={[3.3, 0.98, z]} />
      ))}
    </group>
  );
}

// 9 ─ District office
function DistrictOffice() {
  return (
    <group>
      <Box args={[3.6, 0.3, 2.2]} color="#E6DCC6" position={[0, 0.15, 0]} />
      <Box args={[3.2, 1.6, 1.6]} color="#FFF5DF" position={[0, 1.1, -0.1]} />
      {[-1.2, -0.4, 0.4, 1.2].map((x) => (
        <Cyl key={x} args={[0.1, 0.1, 1.5, 10]} color={WHITE} position={[x, 1.05, 0.85]} />
      ))}
      <Box args={[3.4, 0.15, 2.0]} color="#C9B79C" position={[0, 1.95, 0.05]} />
      <GableRoof w={2.0} d={3.2} h={0.8} color="#B84A2E" position={[0, 2.02, 0.05]} chofa={GOLD} />
      <Box args={[1.0, 0.35, 0.05]} color={GOLD} position={[0, 2.25, 1.06]} metalness={0.5} />
      <Flag position={[0, 0, 2.0]} colors={THAI_FLAG} height={2.8} />
    </group>
  );
}

// 10 ─ Peace memorial
function PeaceMemorial() {
  return (
    <group>
      <Steps w={3} n={3} color="#DDD6C8" />
      <Box args={[0.7, 0.4, 0.7]} color="#BDB5A6" position={[0, 0.62, 0]} />
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.32, 2.5, 4]} />
        <meshStandardMaterial color="#F2EEE6" roughness={0.4} />
      </mesh>
      <Cone args={[0.13, 0.35, 4]} color={GOLD} position={[0, 3.42, 0]} metalness={0.6} />
      {/* wreath */}
      <mesh position={[0, 0.9, 0.38]} castShadow>
        <torusGeometry args={[0.22, 0.07, 8, 20]} />
        <meshStandardMaterial color="#2F855A" />
      </mesh>
      {[-1.25, 1.25].map((x) => (
        <Tree key={x} position={[x, 0, -1.2]} s={0.7} />
      ))}
      {/* doves */}
      <Ball r={0.1} color="#fff" position={[0.5, 3.0, 0.2]} scale={[1.6, 0.8, 0.8]} />
    </group>
  );
}

// 11 ─ Fresh market
function Market() {
  const stalls: [number, number, string][] = [[-1.4, 0, '#E05A5A'], [0, 0.2, '#FFC857'], [1.4, 0, '#6FB6DB'], [-0.7, 1.4, '#48A673'], [0.8, 1.5, '#E8A0BF']];
  return (
    <group>
      <Box args={[4.2, 0.08, 3.4]} color="#D9CBB0" position={[0, 0.04, 0.6]} />
      {stalls.map(([x, z, c], i) => (
        <group key={i} position={[x, 0, z]}>
          <Box args={[1.0, 0.45, 0.7]} color="#A66B3F" position={[0, 0.3, 0]} />
          {[-0.45, 0.45].map((px) => (
            <Cyl key={px} args={[0.03, 0.03, 1.3, 6]} color="#ddd" position={[px, 0.65, -0.3]} />
          ))}
          <mesh position={[0, 1.3, 0]} rotation={[0.25, 0, 0]} castShadow>
            <boxGeometry args={[1.2, 0.06, 1.0]} />
            <meshStandardMaterial color={c} />
          </mesh>
          {[-0.28, 0, 0.28].map((fx, k) => (
            <Ball key={fx} r={0.1} color={['#F08C3C', '#7CC96E', '#E05A5A'][(k + i) % 3]} position={[fx, 0.6, 0.05]} />
          ))}
        </group>
      ))}
      <Box args={[0.35, 0.35, 0.35]} color="#C9A66B" position={[1.9, 0.18, 1.2]} />
      <Box args={[0.3, 0.3, 0.3]} color="#C9A66B" position={[1.9, 0.52, 1.2]} />
    </group>
  );
}

// 12 ─ Wat Sri Champa (frangipani trees)
function Frangipani({ position }: { position: [number, number, number] }) {
  return (
    <Sway position={position} amount={0.04} phase={position[0]}>
      <Cyl args={[0.08, 0.12, 0.8, 8]} color="#9B7B5F" position={[0, 0.4, 0]} />
      {[[-0.3, 0], [0.3, 0.1], [0, -0.3]].map(([x, z], i) => (
        <group key={i}>
          <Ball r={0.36} color="#4E9E5E" position={[x, 1.0, z]} />
          {[0, 1, 2].map((k) => (
            <Ball key={k} r={0.07} color="#FFFDF5" emissive="#FFE9A8" emissiveIntensity={0.2} position={[x + Math.cos(k * 2.1) * 0.25, 1.25, z + Math.sin(k * 2.1) * 0.25]} />
          ))}
        </group>
      ))}
    </Sway>
  );
}
function WatSriChampa() {
  return (
    <group>
      <group scale={0.74}>
        <ThaiTemple roof="#2F855A" roofTrim={ORANGE} len={2.4} wid={1.4} tiers={3} />
      </group>
      <Frangipani position={[-1.9, 0, 1.3]} />
      <Frangipani position={[1.9, 0, 1.5]} />
      <Frangipani position={[1.8, 0, -1.7]} />
    </group>
  );
}

// 13 ─ Nong Sang reservoir (lotus + sala)
function NongSang() {
  return (
    <group>
      <Lake r={2.4}>
        {[[-0.8, 0.6], [0.5, -0.9], [1.0, 0.7], [-0.3, -0.2], [-1.2, -0.6]].map(([x, z], i) => (
          <group key={i} position={[x, 0.07, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.22, 14, 0.4, Math.PI * 1.8]} />
              <meshStandardMaterial color="#48A673" side={THREE.DoubleSide} />
            </mesh>
            {i % 2 === 0 && <Cone args={[0.08, 0.16, 6]} color="#F29CB7" position={[0.05, 0.08, 0]} />}
          </group>
        ))}
      </Lake>
      {/* pier + sala */}
      <Box args={[0.5, 0.06, 1.6]} color="#A66B3F" position={[2.0, 0.22, -0.3]} rotation={[0, 0.6, 0]} />
      <group position={[2.6, 0, -1.0]}>
        <Box args={[1.1, 0.2, 1.1]} color="#A66B3F" position={[0, 0.1, 0]} />
        {[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z]) => (
          <Cyl key={`${x}${z}`} args={[0.05, 0.05, 0.9, 6]} color="#7D4D2A" position={[x, 0.65, z]} />
        ))}
        <GableRoof w={1.4} d={1.4} h={0.55} color="#C9522E" position={[0, 1.1, 0]} chofa={null} />
      </group>
    </group>
  );
}

// 14 ─ Bridge over Lam Nam Kam (marker sits on the deck; built along local X)
export function Bridge() {
  const arch = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return { x: -1.8 + t * 3.6, y: Math.sin(t * Math.PI) * 0.45 };
  });
  return (
    <group>
      {arch.slice(0, -1).map((p, i) => {
        const n = arch[i + 1];
        const len = Math.hypot(n.x - p.x, n.y - p.y);
        const ang = Math.atan2(n.y - p.y, n.x - p.x);
        return (
          <group key={i} position={[(p.x + n.x) / 2, (p.y + n.y) / 2 + 0.12, 0]} rotation={[0, 0, ang]}>
            <Box args={[len + 0.02, 0.14, 1.5]} color="#C9A06B" />
            <Box args={[len + 0.02, 0.3, 0.08]} color={RED} position={[0, 0.22, 0.72]} />
            <Box args={[len + 0.02, 0.3, 0.08]} color={RED} position={[0, 0.22, -0.72]} />
          </group>
        );
      })}
      {[-1.4, 1.4].map((x) => (
        <Cyl key={x} args={[0.15, 0.2, 0.5, 8]} color="#9E968A" position={[x, 0.1, 0]} />
      ))}
      {[-1.8, 1.8].map((x) =>
        [-0.75, 0.75].map((z) => <Ball key={`${x}${z}`} r={0.12} color={GOLD} position={[x, 0.5, z]} metalness={0.5} />),
      )}
    </group>
  );
}

// 15 ─ Post office
function PostOffice() {
  return (
    <group>
      <Box args={[2.6, 1.5, 1.8]} color="#FFF5DF" position={[0, 0.75, 0]} />
      <Box args={[2.7, 0.35, 1.9]} color="#D2343A" position={[0, 1.65, 0]} />
      <Box args={[2.8, 0.1, 2.0]} color="#F3E3BC" position={[0, 1.87, 0]} />
      <Box args={[0.6, 0.85, 0.05]} color="#B5651D" position={[0, 0.43, 0.91]} />
      {[-0.85, 0.85].map((x) => (
        <Box key={x} args={[0.5, 0.45, 0.05]} color="#A7D8F0" position={[x, 0.95, 0.91]} />
      ))}
      {/* envelope logo */}
      <Box args={[0.6, 0.38, 0.05]} color={WHITE} position={[0, 1.65, 0.97]} />
      <mesh position={[0, 1.7, 1.0]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.3, 0.2, 3]} />
        <meshStandardMaterial color="#D2343A" />
      </mesh>
      {/* mailbox */}
      <group position={[1.7, 0, 1.0]}>
        <Cyl args={[0.05, 0.05, 0.6, 6]} color="#444" position={[0, 0.3, 0]} />
        <Cyl args={[0.22, 0.22, 0.6, 14]} color="#D2343A" position={[0, 0.9, 0]} />
        <Ball r={0.22} color="#D2343A" position={[0, 1.2, 0]} />
      </group>
    </group>
  );
}

// 16 ─ Wat Thanon Tan (palm-lined road)
function WatThanonTan() {
  return (
    <group>
      <group position={[0, 0, -0.5]} scale={0.7}>
        <ThaiTemple roof="#C8443A" roofTrim="#2F855A" len={2.4} wid={1.4} tiers={3} />
      </group>
      <group position={[-2.1, 0, -1.0]}>
        <ThaiChedi height={1.8} color={WHITE} metal={false} />
      </group>
      {[-2.6, -1.3, 0, 1.3, 2.6].map((x, i) => (
        <SugarPalm key={x} position={[x, 0, 1.9 + (i % 2) * 0.15]} s={0.85} />
      ))}
    </group>
  );
}

// 17 ─ Police station
function PoliceStation() {
  const light = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (light.current) {
      const on = Math.sin(clock.elapsedTime * 6) > 0;
      light.current.color.set(on ? '#3B82F6' : '#E05A5A');
      light.current.emissive.set(on ? '#3B82F6' : '#E05A5A');
    }
  });
  return (
    <group>
      <Box args={[3.0, 1.6, 1.8]} color="#E9DFC9" position={[0, 0.8, 0]} />
      <Box args={[3.1, 0.3, 1.9]} color="#5A3E2B" position={[0, 1.75, 0]} />
      <Box args={[1.2, 0.8, 1.2]} color="#E9DFC9" position={[0.7, 2.3, -0.1]} />
      <Box args={[1.3, 0.15, 1.3]} color="#5A3E2B" position={[0.7, 2.75, -0.1]} />
      <mesh position={[0.7, 2.95, -0.1]}>
        <cylinderGeometry args={[0.12, 0.12, 0.2, 12]} />
        <meshStandardMaterial ref={light} color="#3B82F6" emissive="#3B82F6" emissiveIntensity={1.4} />
      </mesh>
      <Box args={[1.6, 0.3, 0.05]} color="#2D3A66" position={[-0.4, 1.35, 0.91]} />
      <Box args={[0.6, 0.85, 0.05]} color="#5A3E2B" position={[-0.4, 0.43, 0.91]} />
      {[0.6, 1.2].map((x) => (
        <Box key={x} args={[0.4, 0.4, 0.05]} color="#A7D8F0" position={[x, 0.95, 0.91]} />
      ))}
      <Flag position={[-1.9, 0, 1.0]} colors={THAI_FLAG} height={2.4} phase={2} />
    </group>
  );
}

// 18 ─ Mobile development unit (camp)
function DevUnit() {
  return (
    <group>
      <Box args={[2.4, 1.1, 1.3]} color="#7E8C5A" position={[-0.6, 0.55, -0.4]} />
      <GableRoof w={1.6} d={2.6} h={0.55} color="#5E6B40" position={[-0.6, 1.1, -0.4]} chofa={null} />
      {/* tents */}
      {[[1.3, 0.8], [0.0, 1.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.45, z]} rotation={[0, i * 0.6, 0]} castShadow>
          <coneGeometry args={[0.75, 0.9, 4]} />
          <meshStandardMaterial color={i ? '#8C9A62' : '#6E7B4A'} />
        </mesh>
      ))}
      {/* water tower */}
      <group position={[1.6, 0, -1.0]}>
        {[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([x, z]) => (
          <Cyl key={`${x}${z}`} args={[0.04, 0.04, 1.6, 6]} color="#888" position={[x, 0.8, z]} />
        ))}
        <Cyl args={[0.45, 0.45, 0.6, 14]} color="#6FB6DB" position={[0, 1.9, 0]} />
        <Cone args={[0.5, 0.3, 14]} color="#4A8BB0" position={[0, 2.35, 0]} />
      </group>
      <Box args={[0.7, 0.35, 0.05]} color="#FFC857" position={[-0.6, 0.75, 0.26]} />
      <Flag position={[-2.2, 0, 0.8]} colors={THAI_FLAG} height={2.2} phase={0.7} />
    </group>
  );
}

// 19 ─ Phu Tham Phra (mountain + Buddha cave)
function CaveMountain() {
  return (
    <group>
      <Mountain position={[0, 0, -0.4]} r={2.4} h={3.6} color="#7A9E6A" rock="#A89C88" />
      <Mountain position={[2.0, 0, -0.2]} r={1.3} h={2.2} color="#86AA74" />
      {/* cave mouth */}
      <mesh position={[0, 0.65, 1.55]} rotation={[-0.3, 0, 0]}>
        <circleGeometry args={[0.65, 20, 0, Math.PI]} />
        <meshStandardMaterial color="#2B2420" />
      </mesh>
      {/* Buddha (glowing) */}
      <group position={[0, 0.05, 1.75]}>
        <Box args={[0.55, 0.15, 0.35]} color={GOLD} position={[0, 0.08, 0]} metalness={0.6} />
        <Ball r={0.22} color={GOLD} position={[0, 0.3, 0]} scale={[1.2, 0.8, 0.9]} metalness={0.6} emissive="#FFB300" emissiveIntensity={0.35} />
        <Ball r={0.15} color={GOLD} position={[0, 0.55, 0]} metalness={0.6} emissive="#FFB300" emissiveIntensity={0.35} />
        <Cone args={[0.06, 0.15, 8]} color={GOLD} position={[0, 0.74, 0]} metalness={0.6} />
      </group>
      <pointLight position={[0, 0.8, 2.2]} color="#FFD27A" intensity={2} distance={3} />
    </group>
  );
}

// 20 ─ Grand white-gold chedi (final destination)
function FinalChedi() {
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (halo.current) {
      halo.current.rotation.z = clock.elapsedTime * 0.4;
      const k = 1 + Math.sin(clock.elapsedTime * 2) * 0.05;
      halo.current.scale.set(k, k, k);
    }
  });
  return (
    <group>
      <Box args={[4.6, 0.3, 4.6]} color="#E6DCC6" position={[0, 0.15, 0]} />
      <Box args={[4.0, 0.3, 4.0]} color={WHITE} position={[0, 0.45, 0]} />
      <Box args={[4.05, 0.06, 4.05]} color={T_GOLD} position={[0, 0.62, 0]} metalness={0.6} />
      <group position={[0, 0.6, 0]}>
        <ThaiChedi height={6.2} color={WHITE} metal={false} accent={T_GOLD} />
      </group>
      <mesh ref={halo} position={[0, 4.4, 0]}>
        <torusGeometry args={[1.25, 0.04, 8, 48]} />
        <meshBasicMaterial color="#FFE08A" transparent opacity={0.7} />
      </mesh>
      {[[-1.75, -1.75], [1.75, -1.75], [-1.75, 1.75], [1.75, 1.75]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.6, z]}>
          <ThaiChedi height={1.4} />
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          {[0, 1, 2].map((k) => (
            <Box key={k} args={[0.9, 0.12, 0.3]} color="#E6DCC6" position={[0, 0.3 - k * 0.12, 2.15 + k * 0.25]} />
          ))}
          <Flag position={[sx * 2.6, 0, 1.2]} colors={sx > 0 ? ['#FFFFFF', '#FFFFFF'] : ['#F7C531', '#F7C531']} height={2.8} phase={sx} />
        </group>
      ))}
    </group>
  );
}

export const LANDMARKS = [
  Hospital, GoldenChedi, CityPillar, MountainTemple, IsanTemple, NationalPark, RockViewpoint, PhuHaeng,
  ReservoirDam, DistrictOffice, PeaceMemorial, Market, WatSriChampa, NongSang, Bridge, PostOffice,
  WatThanonTan, PoliceStation, DevUnit, CaveMountain, FinalChedi,
];

export { Tree, Pine, Mountain, GoldenChedi, Hospital };

/** Named access for scenes that compose landmarks freely (e.g. the cover page). */
export const LANDMARKS_BY_NAME = { Hospital, GoldenChedi, CityPillar, IsanTemple, PhuHaeng, DistrictOffice, Market, FinalChedi };
