// Thai temple architecture kit (procedural):
//  - ThaiTemple: ubosot/sim with stepped multi-tier roof, chofa, bai raka, hang hong,
//    gilded na ban pediments, lotus-capital columns, podium, naga stairs, bai sema
//  - ThaiChedi: bell-shaped chedi (lathe) with redented base, banlang, plong chanai rings
//  - Mondop: square tiered spire pavilion (used for the city pillar shrine)
// Orientation: the main façade faces +Z.
import { useMemo } from 'react';
import * as THREE from 'three';
import { guessKind, surface, type SurfaceKind } from '../surface';

export const T_GOLD = '#E9B640';
export const T_GOLD_DARK = '#B8862A';
export const T_WHITE = '#FBF8F1';
export const T_RED = '#B83A2E';

type V3 = [number, number, number];

function M({ color, metal = false, kind }: { color: string; metal?: boolean; kind?: SurfaceKind }) {
  return <primitive object={surface(metal ? 'gold' : kind ?? guessKind(color), color)} attach="material" />;
}

function Bx({ args, position, rotation, color, metal }: { args: V3; position?: V3; rotation?: V3; color: string; metal?: boolean }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={args} />
      <M color={color} metal={metal} />
    </mesh>
  );
}

function triangleGeo(w: number, h: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

function flatTriangle(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/** Curved, hook-shaped chofa finial at a gable apex. `dir` = +1 front, -1 back. */
function Chofa({ position, dir, size = 1 }: { position: V3; dir: number; size?: number }) {
  return (
    <group position={position} rotation={[0, dir > 0 ? 0 : Math.PI, 0]} scale={size}>
      <mesh position={[0, 0.12, 0.02]} castShadow>
        <cylinderGeometry args={[0.035, 0.05, 0.24, 8]} />
        <M color={T_GOLD} metal />
      </mesh>
      <mesh position={[0, 0.24, 0.12]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.12, 0.032, 8, 16, Math.PI * 0.75]} />
        <M color={T_GOLD} metal />
      </mesh>
      <mesh position={[0, 0.34, 0.24]} rotation={[0.9, 0, 0]} castShadow>
        <coneGeometry args={[0.035, 0.14, 8]} />
        <M color={T_GOLD} metal />
      </mesh>
    </group>
  );
}

/** One gable roof tier with trims, pediment, bai raka teeth and hang hong. */
function RoofTier({ w, h, l, y, color, trim, apexChofa, teeth }: { w: number; h: number; l: number; y: number; color: string; trim: string; apexChofa: boolean; teeth: boolean }) {
  const body = useMemo(() => triangleGeo(w, h, l), [w, h, l]);
  const ped = useMemo(() => flatTriangle(w * 0.78, h * 0.78), [w, h]);
  const pedIn = useMemo(() => flatTriangle(w * 0.5, h * 0.5), [w, h]);
  const edgeLen = Math.hypot(w / 2, h);
  const ang = Math.atan2(h, w / 2);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={body} castShadow receiveShadow>
        <M color={color} kind="roof" />
      </mesh>
      {/* eave trims */}
      {[-1, 1].map((sx) => (
        <Bx key={sx} args={[0.07, 0.07, l + 0.04]} position={[(sx * w) / 2, 0.02, 0]} color={trim} />
      ))}
      {[-1, 1].map((sz) => (
        <group key={sz} position={[0, 0, (sz * l) / 2]}>
          {/* gilded pediment (na ban) */}
          <mesh geometry={ped} position={[0, h * 0.08, sz * 0.012]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]}>
            <M color={T_GOLD} metal />
          </mesh>
          <mesh geometry={pedIn} position={[0, h * 0.16, sz * 0.02]} rotation={[0, sz > 0 ? 0 : Math.PI, 0]}>
            <M color={T_RED} />
          </mesh>
          <mesh position={[0, h * 0.34, sz * 0.03]}>
            <sphereGeometry args={[Math.min(w, h) * 0.07, 12, 10]} />
            <M color={T_GOLD} metal />
          </mesh>
          {/* bargeboards (lamyong) */}
          {[-1, 1].map((sx) => (
            <group key={sx}>
              <Bx args={[edgeLen + 0.06, 0.08, 0.07]} position={[(sx * w) / 4, h / 2, sz * 0.04]} rotation={[0, 0, -sx * ang]} color={T_GOLD} metal />
              {/* hang hong – upturned end */}
              <mesh position={[(sx * w) / 2 + sx * 0.04, 0.08, sz * 0.04]} rotation={[0, 0, -sx * 0.5]} castShadow>
                <coneGeometry args={[0.04, 0.2, 6]} />
                <M color={T_GOLD} metal />
              </mesh>
              {/* bai raka – serrated fins */}
              {teeth &&
                Array.from({ length: 5 }).map((_, k) => {
                  const f = (k + 1) / 6;
                  return (
                    <mesh key={k} position={[sx * (w / 2) * (1 - f), h * f + 0.07, sz * 0.04]} rotation={[0, 0, -sx * (ang - Math.PI / 2) * 0.6]} castShadow>
                      <coneGeometry args={[0.03, 0.13, 4]} />
                      <M color={T_GOLD} metal />
                    </mesh>
                  );
                })}
            </group>
          ))}
          {apexChofa && <Chofa position={[0, h, sz * 0.03]} dir={sz} size={Math.max(0.8, w / 2.2)} />}
        </group>
      ))}
    </group>
  );
}

/** Stepped Thai roof: top tier + lower stepped tiers at front/back + flared side eaves. */
export function ThaiRoof({ w, l, y, color, trim, tiers = 3 }: { w: number; l: number; y: number; color: string; trim: string; tiers?: number }) {
  const pitch = 1.25; // height / half-width – steep Thai pitch
  const step = 0.42;
  const drop = 0.32;
  const h = (w / 2) * pitch;
  const topY = y + 0.32 + drop * (tiers - 1);
  const skirt = useMemo(() => triangleGeo(w + 0.7, 0.42, l * 0.55 + step * 2 * (tiers - 1) + 0.2), [w, l, tiers]);
  return (
    <group>
      {/* side eave skirt (pitch break) */}
      <mesh geometry={skirt} position={[0, y, 0]} castShadow>
        <M color={trim} kind="roof" />
      </mesh>
      {Array.from({ length: tiers }).map((_, k) => (
        <RoofTier
          key={k}
          w={w * (1 - k * 0.04)}
          h={h * (1 - k * 0.04)}
          l={l * 0.55 + step * 2 * k}
          y={topY - k * drop}
          color={k % 2 ? shadeHex(color, -0.08) : color}
          trim={trim}
          apexChofa={k === 0}
          teeth={k === 0}
        />
      ))}
      {/* long ridge with central gilded spire */}
      <Bx args={[0.07, 0.07, l * 0.55]} position={[0, topY + h, 0]} color={T_GOLD} metal />
    </group>
  );
}

function shadeHex(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

function LotusColumn({ position, h }: { position: V3; h: number }) {
  return (
    <group position={position}>
      <Bx args={[0.16, 0.08, 0.16]} position={[0, 0.04, 0]} color={T_RED} />
      <Bx args={[0.12, h, 0.12]} position={[0, h / 2 + 0.08, 0]} color={T_WHITE} />
      <mesh position={[0, h + 0.1, 0]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.12, 0.16, 8]} />
        <M color={T_GOLD} metal />
      </mesh>
      <Bx args={[0.1, 0.05, 0.1]} position={[0, h * 0.25, 0]} color={T_GOLD} metal />
    </group>
  );
}

function Naga({ x, zFront, top }: { x: number; zFront: number; top: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, top + 0.06, zFront - 0.05),
      new THREE.Vector3(x, top * 0.55 + 0.06, zFront + 0.45),
      new THREE.Vector3(x, 0.12, zFront + 0.85),
      new THREE.Vector3(x, 0.32, zFront + 1.05),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.055, 8, false);
  }, [x, zFront, top]);
  return (
    <group>
      <mesh geometry={geo} castShadow>
        <M color="#2F855A" />
      </mesh>
      <group position={[x, 0.42, zFront + 1.08]}>
        <mesh castShadow>
          <sphereGeometry args={[0.085, 12, 10]} />
          <M color="#2F855A" />
        </mesh>
        {[-0.9, -0.45, 0, 0.45, 0.9].map((a) => (
          <mesh key={a} position={[Math.sin(a) * 0.1, 0.1 + Math.cos(a) * 0.04, -0.03]} rotation={[0, 0, -a]} castShadow>
            <coneGeometry args={[0.035, 0.18, 5]} />
            <M color={T_GOLD} metal />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function BaiSema({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Bx args={[0.22, 0.1, 0.22]} position={[0, 0.05, 0]} color="#D9CBB0" />
      <mesh position={[0, 0.26, 0]} scale={[1, 1.6, 0.4]} castShadow>
        <sphereGeometry args={[0.1, 10, 8]} />
        <M color="#E6DCC6" />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow>
        <coneGeometry args={[0.04, 0.1, 6]} />
        <M color="#E6DCC6" />
      </mesh>
    </group>
  );
}

export interface ThaiTempleProps {
  roof?: string;
  roofTrim?: string;
  wall?: string;
  len?: number;
  wid?: number;
  tiers?: number;
  sema?: boolean;
  naga?: boolean;
  mural?: string | null;
}

/** Thai ubosot / Isan sim. */
export function ThaiTemple({ roof = '#C8443A', roofTrim = '#2F855A', wall = T_WHITE, len = 2.6, wid = 1.5, tiers = 3, sema = true, naga = true, mural = null }: ThaiTempleProps) {
  const podium = 0.42;
  const bh = 1.05;
  const colH = bh - 0.05;
  const front = len / 2 + 0.35; // porch line
  const nCols = Math.max(3, Math.round(len / 0.55));
  const sides = Array.from({ length: nCols }, (_, i) => -len / 2 + (i * len) / (nCols - 1));
  return (
    <group>
      {/* podium with moulded bands */}
      <Bx args={[wid + 0.9, 0.18, len + 1.2]} position={[0, 0.09, 0.1]} color="#E6DCC6" />
      <Bx args={[wid + 0.7, 0.16, len + 1.0]} position={[0, 0.26, 0.1]} color={T_WHITE} />
      <Bx args={[wid + 0.72, 0.05, len + 1.02]} position={[0, 0.33, 0.1]} color={T_RED} />
      <Bx args={[wid + 0.6, 0.06, len + 0.9]} position={[0, podium - 0.03, 0.1]} color="#E6DCC6" />
      {/* walls */}
      <Bx args={[wid, bh, len]} position={[0, podium + bh / 2, 0]} color={wall} />
      {mural && <Bx args={[wid + 0.02, 0.22, len + 0.02]} position={[0, podium + bh - 0.2, 0]} color={mural} />}
      <Bx args={[wid + 0.06, 0.06, len + 0.06]} position={[0, podium + bh, 0]} color={T_GOLD} metal />
      {/* door and windows */}
      <group position={[0, podium, len / 2 + 0.01]}>
        <Bx args={[0.5, 0.72, 0.04]} position={[0, 0.36, 0]} color={T_GOLD_DARK} metal />
        <Bx args={[0.42, 0.64, 0.05]} position={[0, 0.34, 0]} color="#8B2A1E" />
        <mesh position={[0, 0.8, 0.02]}>
          <coneGeometry args={[0.3, 0.22, 3]} />
          <M color={T_GOLD} metal />
        </mesh>
      </group>
      {[-1, 1].map((sx) =>
        sides.slice(1, -1).map((z) => (
          <group key={`${sx}${z}`} position={[(sx * wid) / 2 + sx * 0.01, podium + 0.5, z]}>
            <Bx args={[0.03, 0.42, 0.28]} color={T_GOLD_DARK} metal />
            <Bx args={[0.04, 0.36, 0.22]} color="#8B2A1E" />
          </group>
        )),
      )}
      {/* colonnade */}
      {[-1, 1].map((sx) => sides.map((z) => <LotusColumn key={`${sx}c${z}`} position={[sx * (wid / 2 + 0.22), podium, z]} h={colH} />))}
      {[-wid / 2 - 0.22, -wid / 6, wid / 6, wid / 2 + 0.22].map((x) => (
        <LotusColumn key={`p${x}`} position={[x, podium, front]} h={colH} />
      ))}
      <ThaiRoof w={wid + 0.75} l={len + 1.1} y={podium + bh + 0.1} color={roof} trim={roofTrim} tiers={tiers} />
      {/* front steps */}
      {[0, 1, 2].map((k) => (
        <Bx key={k} args={[0.8, 0.12, 0.25]} position={[0, podium - 0.06 - k * 0.12, front + 0.3 + k * 0.22]} color="#E6DCC6" />
      ))}
      {naga && [-0.5, 0.5].map((x) => <Naga key={x} x={x} zFront={front + 0.1} top={podium} />)}
      {sema &&
        Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          return <BaiSema key={i} position={[Math.cos(a) * (wid / 2 + 1.0), 0, 0.1 + Math.sin(a) * (len / 2 + 1.0)]} />;
        })}
    </group>
  );
}

/** Bell-shaped Thai chedi (lanna/ratanakosin style). */
export function ThaiChedi({ color = T_GOLD, metal = true, height = 5, accent = T_GOLD }: { color?: string; metal?: boolean; height?: number; accent?: string }) {
  const s = height / 5;
  const bell = useMemo(() => {
    const pts = [
      [0.95, 0], [0.95, 0.12], [0.85, 0.14], [0.85, 0.26], [0.76, 0.28], [0.76, 0.38],
      [0.82, 0.42], [0.84, 0.6], [0.8, 0.85], [0.7, 1.1], [0.55, 1.32], [0.35, 1.48], [0.12, 1.55], [0, 1.56],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 56);
  }, []);
  const mat = <M color={color} metal={metal} />;
  const acc = <M color={accent} metal />;
  return (
    <group scale={s}>
      {/* redented square base */}
      {[[2.2, 0.25], [1.85, 0.22], [1.5, 0.2]].map(([w, h], i, a) => {
        const y = a.slice(0, i).reduce((acc2, [, hh]) => acc2 + hh, 0) + h / 2;
        return (
          <group key={i}>
            <mesh position={[0, y, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h, w * 0.72]} />
              {mat}
            </mesh>
            <mesh position={[0, y, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.72, h, w]} />
              {mat}
            </mesh>
          </group>
        );
      })}
      <mesh geometry={bell} position={[0, 0.67, 0]} castShadow>
        {mat}
      </mesh>
      {/* banlang (throne) */}
      <mesh position={[0, 2.33, 0]} castShadow>
        <boxGeometry args={[0.55, 0.22, 0.55]} />
        {acc}
      </mesh>
      <mesh position={[0, 2.47, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.26, 0.08, 16]} />
        {acc}
      </mesh>
      {/* plong chanai rings */}
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[0, 2.58 + i * 0.13, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.2 - i * 0.022, 0.05 - i * 0.004, 8, 20]} />
          {mat}
        </mesh>
      ))}
      {/* lotus bud + spire */}
      <mesh position={[0, 3.6, 0]} scale={[1, 1.5, 1]} castShadow>
        <sphereGeometry args={[0.1, 14, 10]} />
        {acc}
      </mesh>
      <mesh position={[0, 4.2, 0]} castShadow>
        <coneGeometry args={[0.06, 1.0, 10]} />
        {acc}
      </mesh>
      <mesh position={[0, 4.75, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color="#FFF1B8" emissive="#FFC857" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

/** Mondop / sala with a stepped square spire (city pillar shrine). */
export function Mondop({ roof = T_RED, size = 2 }: { roof?: string; size?: number }) {
  const half = size / 2 - 0.15;
  return (
    <group>
      <Bx args={[size + 0.6, 0.2, size + 0.6]} position={[0, 0.1, 0]} color="#E6DCC6" />
      <Bx args={[size + 0.4, 0.16, size + 0.4]} position={[0, 0.28, 0]} color={T_WHITE} />
      <Bx args={[size + 0.42, 0.05, size + 0.42]} position={[0, 0.32, 0]} color={T_RED} />
      <Bx args={[size + 0.34, 0.04, size + 0.34]} position={[0, 0.35, 0]} color="#EDE6D6" />
      {[[-half, -half], [half, -half], [-half, half], [half, half], [0, half], [0, -half], [half, 0], [-half, 0]].map(([x, z]) => (
        <LotusColumn key={`${x}${z}`} position={[x, 0.36, z]} h={1.3} />
      ))}
      <Bx args={[size + 0.1, 0.1, size + 0.1]} position={[0, 1.88, 0]} color={T_GOLD} metal />
      {/* stepped tiers */}
      {Array.from({ length: 5 }).map((_, i) => {
        const w = (size + 0.6) * (1 - i * 0.17);
        const y = 1.95 + i * 0.42;
        return (
          <group key={i} position={[0, y, 0]}>
            <mesh position={[0, 0.17, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <cylinderGeometry args={[(w * 0.5) / Math.SQRT1_2 * 0.62, (w * 0.5) / Math.SQRT1_2, 0.34, 4]} />
              <M color={i % 2 ? shadeHex(roof, -0.08) : roof} kind="roof" />
            </mesh>
            <Bx args={[w * 0.66, 0.06, w * 0.66]} position={[0, 0.36, 0]} color={T_GOLD} metal />
            {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
              <mesh key={`${sx}${sz}`} position={[sx * w * 0.44, 0.08, sz * w * 0.44]} rotation={[sz * 0.4, 0, -sx * 0.4]}>
                <coneGeometry args={[0.035, 0.18, 6]} />
                <M color={T_GOLD} metal />
              </mesh>
            ))}
          </group>
        );
      })}
      <mesh position={[0, 4.6, 0]} castShadow>
        <coneGeometry args={[0.12, 1.2, 12]} />
        <M color={T_GOLD} metal />
      </mesh>
      <mesh position={[0, 5.25, 0]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color="#FFF1B8" emissive="#FFC857" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}
