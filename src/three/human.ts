// Sculpted geometry, textures and shared materials for the people of Na Kae.
// Everything is generated in code (no model files), cached and shared between characters.
import * as THREE from 'three';

export const HEAD_R = 0.27;
const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, y: number, cx: number, cy: number, sx: number, sy = sx) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

/** Skull and face surface for a unit direction, in head-local units. */
export function headPoint(d: THREE.Vector3, out = new THREE.Vector3()) {
  const { x, y, z } = d;
  const ax = Math.abs(x);
  const front = ss(0.05, 0.55, z);
  // rounder jaw than a plain sphere gives, still tapering to the chin
  const ring = Math.sqrt(Math.max(1e-4, 1 - y * y));
  const jaw = y < 0 ? Math.min(1.75, (1 - (-y) ** 2.9) ** (1 / 2.9) / ring) * (1 - 0.3 * ss(0.1, 0.95, -y)) : 1 - 0.04 * y;
  let px = x * 0.87 * jaw;
  let py = y * (y < 0 ? 1.02 : 1.08);
  let pz = z * (z < 0 ? 1.03 : 0.93) * (y < 0 && z > 0 ? 1 + (jaw - 1) * 0.35 : 1);
  pz -= 0.035 * bell(ax, y, 0.35, 0.06, 0.17, 0.13) * front; // eye sockets
  pz += 0.035 * bell(ax, y, 0.3, 0.3, 0.22, 0.09) * front; // brow
  pz += 0.055 * bell(ax, y, 0.42, -0.26, 0.2) * front; // cheeks
  px += Math.sign(x) * 0.02 * bell(ax, y, 0.6, -0.25, 0.25) * front;
  pz += 0.07 * Math.exp(-((x / 0.085) ** 2)) * ss(0.2, -0.1, y) * ss(-0.3, -0.2, y) * front; // nose bridge
  pz += 0.105 * bell(x, y, 0, -0.17, 0.095, 0.075) * front; // nose tip
  pz += 0.04 * bell(ax, y, 0.095, -0.2, 0.05) * front; // nostrils
  pz += 0.04 * bell(x, y, 0, -0.47, 0.2, 0.1) * front; // mouth
  pz += 0.045 * bell(x, y, 0, -0.8, 0.24, 0.15) * front; // chin
  py -= 0.02 * bell(x, y, 0, -0.95, 0.4) * front;
  return out.set(px, py, pz).multiplyScalar(HEAD_R);
}
/** Point on the face at front-view coordinates (x, y in unit-sphere terms), lifted off the skin by `lift`. */
export function facePoint(x: number, y: number, lift = 0) {
  const d = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
  const p = headPoint(d);
  p.z += lift;
  return p;
}

const cache = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export const headGeometry = () =>
  once('head', () => {
    const g = new THREE.SphereGeometry(1, 72, 52);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const d = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(pos, i).normalize();
      headPoint(d, p);
      pos.setXYZ(i, p.x, p.y, p.z);
      const f = ss(0.1, 0.5, d.z);
      const ax = Math.abs(d.x);
      // warm blood tones painted into the skin
      const warm = f * (0.55 * bell(ax, d.y, 0.44, -0.25, 0.17, 0.13) + 0.4 * bell(d.x, d.y, 0, -0.18, 0.1, 0.07));
      const shade = f * (0.16 * bell(ax, d.y, 0.35, 0.1, 0.17, 0.1) + 0.12 * bell(d.x, d.y, 0, -0.29, 0.1, 0.035)) + 0.14 * ss(-0.65, -1, d.y);
      col.set([1 - shade * 0.7, 1 - warm * 0.3 - shade, 1 - warm * 0.3 - shade * 1.05], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });

export type HairCut = 'crop' | 'tied' | 'fringe' | 'balding';
/** Hair shell grown from the same skull surface, with a real hairline and combed strands. */
export const hairGeometry = (cut: HairCut) =>
  once(`hair-${cut}`, () => {
    const g = new THREE.SphereGeometry(1, 108, 50);
    const pos = g.attributes.position;
    const d = new THREE.Vector3();
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const keep = new Float32Array(pos.count);
    const thick = { crop: 0.12, tied: 0.085, fringe: 0.13, balding: 0.07 }[cut];
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(pos, i).normalize();
      const az = Math.atan2(d.x, d.z);
      const a = Math.abs(az);
      let line = a < 0.75 ? 0.56 : 0;
      // forehead -> temple -> sideburn -> behind the ear -> nape
      if (a >= 0.75) line = THREE.MathUtils.lerp(0.56, 0.0, ss(0.75, 1.2, a));
      if (a > 1.25) line = THREE.MathUtils.lerp(0.0, 0.2, ss(1.25, 1.45, a) * (1 - ss(1.75, 1.95, a))) - 0.5 * ss(1.8, 2.3, a);
      if (cut === 'fringe') line -= 0.2 * (1 - ss(0.7, 1.05, a)) * (0.72 + 0.28 * Math.sin(az * 2.2 + 0.9));
      if (cut === 'crop') line -= 0.05 * (1 - ss(0.5, 0.9, a)) * (1 + Math.sin(az * 15) * 0.7);
      let grow = ss(line - 0.02, line + 0.13, d.y);
      if (cut === 'balding') grow = Math.min(grow, ss(0.42, 0.2, d.y)) * ss(0.95, 1.2, a);
      const flow = cut === 'tied' ? az * 34 + d.y * 3 : az * 30 + Math.sin(d.y * 7) * 1.4;
      const strand = Math.sin(flow) * 0.5 + Math.sin(flow * 2.3 + 1.7) * 0.3;
      const lift = grow * (thick + strand * thick * (cut === 'tied' ? 0.1 : 0.17) + (cut === 'crop' ? 0.05 * ss(0.4, 0.9, d.y) : 0)) - (1 - grow) * 0.05;
      headPoint(d, p);
      n.copy(d).multiplyScalar(lift * HEAD_R);
      p.add(n);
      pos.setXYZ(i, p.x, p.y, p.z);
      keep[i] = grow;
    }
    const idx = g.index!.array;
    const out: number[] = [];
    for (let i = 0; i < idx.length; i += 3) if (Math.max(keep[idx[i]], keep[idx[i + 1]], keep[idx[i + 2]]) > 0.01) out.push(idx[i], idx[i + 1], idx[i + 2]);
    g.setIndex(out);
    g.computeVertexNormals();
    return g;
  });

/** Long hair falling behind the shoulders. */
export const longHairGeometry = () =>
  once('hair-long', () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 90, 24, true, Math.PI * 0.44, Math.PI * 1.12);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const az = Math.atan2(pos.getX(i), pos.getZ(i));
      const t = 0.5 - pos.getY(i); // 0 top, 1 tips
      const r = HEAD_R * (0.98 + 0.12 * Math.sin(t * Math.PI) - 0.16 * t + Math.sin(az * 26 + t * 2) * 0.022);
      pos.setXYZ(i, Math.sin(az) * r * 0.98, 0.09 - t * 0.55 - 0.03 * Math.cos(az * 2), Math.cos(az) * r - 0.01);
    }
    g.computeVertexNormals();
    return g;
  });

// --- Body --------------------------------------------------------------------
type Pt = [number, number];
const TORSO: Record<'m' | 'f', Pt[]> = {
  m: [[0.02, -0.075], [0.13, -0.07], [0.168, -0.02], [0.172, 0.06], [0.168, 0.16], [0.182, 0.28], [0.196, 0.38], [0.188, 0.46], [0.142, 0.525], [0.085, 0.558], [0.074, 0.575]],
  f: [[0.02, -0.075], [0.13, -0.07], [0.172, -0.02], [0.17, 0.05], [0.142, 0.15], [0.152, 0.25], [0.178, 0.34], [0.166, 0.44], [0.124, 0.515], [0.076, 0.552], [0.068, 0.57]],
};
const SX = 1.14;
const SZ = 0.78;
const smooth = (pts: Pt[], n: number) => new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(n);

function radiusAt(sex: 'm' | 'f', y: number) {
  const pts = once(`prof-${sex}`, () => smooth(TORSO[sex], 60));
  for (let i = 1; i < pts.length; i++) if (pts[i].y >= y) return THREE.MathUtils.lerp(pts[i - 1].x, pts[i].x, (y - pts[i - 1].y) / Math.max(1e-6, pts[i].y - pts[i - 1].y));
  return pts[pts.length - 1].x;
}
/** Point on the clothed torso: azimuth 0 = front. */
export function bodyPoint(sex: 'm' | 'f', az: number, y: number, lift = 0) {
  const r = radiusAt(sex, y);
  return new THREE.Vector3(Math.sin(az) * (r * SX + lift), y, Math.cos(az) * (r * SZ + lift));
}
export const torsoGeometry = (sex: 'm' | 'f') =>
  once(`torso-${sex}`, () => new THREE.LatheGeometry(smooth(TORSO[sex], 40), 48).scale(SX, 1, SZ));

/** Seat and waistband of the trousers. */
export const hipsGeometry = (sex: 'm' | 'f') =>
  once(`hips-${sex}`, () => {
    const pts = smooth(TORSO[sex], 80).filter((p) => p.y < 0.075).map((p) => new THREE.Vector2(p.x + 0.007, p.y - 0.004));
    return new THREE.LatheGeometry(pts, 44).scale(SX, 1, SZ);
  });
/** Shoulder strap of the backpack, over the shoulder and down the chest. */
export const strapGeometry = (sex: 'm' | 'f', side: number) =>
  once(`strap-${sex}-${side}`, () => {
    const pts = [bodyPoint(sex, side * 2.35, 0.46, 0.03), new THREE.Vector3(side * 0.125, 0.555, -0.03), bodyPoint(sex, side * 0.85, 0.47, 0.03), bodyPoint(sex, side * 0.82, 0.34, 0.032), bodyPoint(sex, side * 1.15, 0.18, 0.03), bodyPoint(sex, side * 1.75, 0.11, 0.028)];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 8);
  });
/** Straight rod between two points (spectacle arms). */
export const rod = (key: string, a: [number, number, number], b: [number, number, number], r: number) =>
  once(`rod-${key}`, () => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 8));

/** Open-fronted waistcoat following the torso. */
export const vestGeometry = (sex: 'm' | 'f') =>
  once(`vest-${sex}`, () => {
    const pts = smooth(TORSO[sex], 60).filter((p) => p.y > -0.005 && p.y < 0.53).map((p) => new THREE.Vector2(p.x + 0.014, p.y));
    return new THREE.LatheGeometry(pts, 44, Math.PI * 0.16, Math.PI * 1.68).scale(SX, 1, SZ);
  });

/** Flat woven band lying on the body, level (belt, hem) or slung from one shoulder. */
export const bandGeometry = (sex: 'm' | 'f', y: number, slant = 0, width = 0.05, lift = 0.012) =>
  once(`band-${sex}-${y}-${slant}-${width}-${lift}`, () => {
    const N = 72;
    const verts: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= N; i++) {
      const az = (i / N) * Math.PI * 2;
      const yc = y + slant * Math.sin(az);
      for (let k = 0; k < 4; k++) {
        const v = k / 3 - 0.5;
        const p = bodyPoint(sex, az, Math.min(0.55, yc + v * width), lift * (k === 0 || k === 3 ? 0.35 : 1));
        verts.push(p.x, p.y, p.z);
        uv.push(i / N, k / 3);
      }
      if (i < N) for (let k = 0; k < 3; k++) { const a = i * 4 + k; index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });

const lathe = (key: string, pts: Pt[], seg = 24, sx = 1, sz = 1) => once(key, () => new THREE.LatheGeometry(smooth(pts, 24), seg).scale(sx, 1, sz));
export const upperArm = () => lathe('uarm', [[0.002, -0.272], [0.042, -0.262], [0.05, -0.2], [0.056, -0.1], [0.064, -0.02], [0.056, 0.035], [0.002, 0.062]]);
export const sleeve = () => lathe('sleeve', [[0.064, -0.17], [0.066, -0.1], [0.07, -0.02], [0.06, 0.035], [0.034, 0.062], [0.002, 0.07]]);
export const longSleeve = () => lathe('lsleeve', [[0.002, -0.285], [0.05, -0.272], [0.06, -0.2], [0.063, -0.1], [0.07, -0.02], [0.06, 0.035], [0.034, 0.062], [0.002, 0.07]]);
export const forearm = () => lathe('farm', [[0.002, -0.235], [0.031, -0.228], [0.034, -0.18], [0.045, -0.08], [0.047, -0.03], [0.04, 0.02], [0.002, 0.042]]);
export const cuff = () => lathe('cuff', [[0.045, -0.105], [0.056, -0.103], [0.06, -0.05], [0.057, 0.0], [0.045, 0.035], [0.002, 0.05]]);
export const thigh = () => lathe('thigh', [[0.002, -0.4], [0.05, -0.385], [0.066, -0.32], [0.08, -0.2], [0.092, -0.06], [0.086, 0.03], [0.002, 0.07]]);
export const shin = () => lathe('shin', [[0.002, -0.36], [0.04, -0.352], [0.044, -0.28], [0.062, -0.12], [0.06, -0.04], [0.05, 0.02], [0.002, 0.045]]);
export const trouser = () => lathe('trouser', [[0.05, -0.33], [0.068, -0.328], [0.071, -0.2], [0.075, -0.08], [0.07, 0.0], [0.002, 0.06]]);
export const skirt = (long: boolean) =>
  long
    ? lathe('sinlong', [[0.215, -0.66], [0.205, -0.4], [0.195, -0.15], [0.18, 0.02], [0.155, 0.1]], 44, SX, 0.95)
    : lathe('sin', [[0.236, -0.44], [0.224, -0.32], [0.212, -0.2], [0.198, -0.08], [0.18, 0.03], [0.149, 0.13]], 44, SX, 0.98);

/** Shoe with toe box, instep and heel. */
export const shoe = () =>
  once('shoe', () => {
    const g = new THREE.SphereGeometry(1, 32, 24);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const w = 0.053 + 0.011 * ss(-0.4, 0.6, z);
      const h = y > 0 ? 0.078 - 0.034 * ss(-0.2, 0.7, z) : 0.03;
      pos.setXYZ(i, x * w, Math.max(-0.022, y * h), z * 0.125 + 0.045);
    }
    g.computeVertexNormals();
    return g;
  });

/** Cape: a softly pleated cloth hanging down the back. */
export const capeGeometry = () =>
  once('cape', () => {
    const g = new THREE.PlaneGeometry(1, 1, 36, 18);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) * 2;
      const t = 0.5 - pos.getY(i);
      const half = 0.17 + 0.13 * t;
      pos.setXYZ(i, u * half, -t * 0.78, -0.02 - 0.1 * (1 - u * u) - 0.05 * t + Math.sin(u * 9) * 0.014 * t);
    }
    g.computeVertexNormals();
    return g;
  });

// --- Textures ----------------------------------------------------------------
function paint(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const weave = () =>
  once('t-weave', () => {
    const t = paint(64, (g, s) => {
      for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
        const v = (x / 4 + y / 4) % 2 ? 150 : 95;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 4, 4);
      }
    }, false);
    t.repeat.set(14, 10);
    return t;
  });
const strands = () =>
  once('t-strands', () => {
    const t = paint(256, (g, s) => {
      g.fillStyle = '#c8c8c8';
      g.fillRect(0, 0, s, s);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 420; i++) {
        const v = 130 + rnd() * 125;
        g.strokeStyle = `rgba(${v},${v},${v},0.5)`;
        g.lineWidth = 0.6 + rnd() * 1.6;
        const x = rnd() * s;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, s);
        g.stroke();
      }
    });
    t.repeat.set(3, 1);
    return t;
  });
/** Checked cotton pha khao ma. */
const plaid = () =>
  once('t-plaid', () => {
    const t = paint(64, (g, s) => {
      g.fillStyle = '#B8322B';
      g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(24,48,100,0.72)';
      g.fillRect(0, 0, 32, s);
      g.fillRect(0, 0, s, 32);
      g.fillStyle = 'rgba(255,250,235,0.6)';
      for (const v of [14, 46]) { g.fillRect(v, 0, 3, s); g.fillRect(0, v, s, 3); }
    });
    t.repeat.set(16, 1);
    return t;
  });
/** Pha sin: plain body with a woven tin jok hem. */
const sinTexture = (color: string, trim: string) =>
  once(`t-sin-${color}-${trim}`, () => {
    const t = paint(256, (g, s) => {
      g.fillStyle = color;
      g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(255,255,255,0.09)';
      for (let x = 0; x < s; x += 32) g.fillRect(x, 0, 5, s);
      // lathe v runs from the hem (0, canvas bottom) upward
      const y0 = s * 0.74;
      g.fillStyle = trim;
      g.fillRect(0, y0, s, s - y0);
      g.fillStyle = '#F2D27A';
      g.fillRect(0, y0, s, 4);
      g.fillRect(0, s - 7, s, 4);
      for (let x = 0; x < s; x += 32) {
        g.fillStyle = '#F2D27A';
        g.beginPath();
        g.moveTo(x + 16, y0 + 10); g.lineTo(x + 30, y0 + 31); g.lineTo(x + 16, y0 + 52); g.lineTo(x + 2, y0 + 31);
        g.fill();
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(x + 16, y0 + 20); g.lineTo(x + 24, y0 + 31); g.lineTo(x + 16, y0 + 42); g.lineTo(x + 8, y0 + 31);
        g.fill();
      }
    });
    t.repeat.set(3, 1);
    return t;
  });
const irisTexture = () =>
  once('t-iris', () =>
    paint(128, (g, s) => {
      // v = 1 at the pole (pupil) -> top of the canvas
      const grad = g.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#0B0706');
      grad.addColorStop(0.4, '#0B0706');
      grad.addColorStop(0.46, '#3A1E10');
      grad.addColorStop(0.75, '#7A4826');
      grad.addColorStop(0.92, '#3A1E10');
      grad.addColorStop(1, '#1A0E08');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 3) {
        g.fillStyle = `rgba(214,150,92,${0.12 + 0.2 * Math.abs(Math.sin(x * 7.3))})`;
        g.fillRect(x, s * 0.48, 1.4, s * 0.38);
      }
    }),
  );

// --- Materials (shared by colour) --------------------------------------------
export type Finish = 'skin' | 'face' | 'cloth' | 'hair' | 'leather' | 'metal' | 'plain';
export function mat(kind: Finish, color: string): THREE.MeshStandardMaterial {
  return once(`m-${kind}-${color}`, () => {
    const c = new THREE.Color(color);
    const m = new THREE.MeshStandardMaterial({ color: c });
    if (kind === 'skin' || kind === 'face') {
      m.roughness = 0.58;
      m.emissive = c.clone().multiply(new THREE.Color('#c0553a')); // light carried through skin
      m.emissiveIntensity = 0.13;
      m.vertexColors = kind === 'face';
    } else if (kind === 'cloth') {
      m.roughness = 0.88;
      m.bumpMap = weave();
      m.bumpScale = 0.6;
      m.side = THREE.DoubleSide;
    } else if (kind === 'hair') {
      m.roughness = 0.46;
      m.map = strands();
      m.side = THREE.DoubleSide;
    } else if (kind === 'leather') m.roughness = 0.55;
    else if (kind === 'metal') { m.roughness = 0.3; m.metalness = 0.75; }
    else m.roughness = 0.7;
    return m;
  });
}
export const plaidMat = () => once('m-plaid', () => new THREE.MeshStandardMaterial({ map: plaid(), roughness: 0.9, side: THREE.DoubleSide }));
export const sinMat = (color: string, trim: string) =>
  once(`m-sin-${color}-${trim}`, () => new THREE.MeshStandardMaterial({ map: sinTexture(color, trim), roughness: 0.75, side: THREE.DoubleSide }));
export const irisMat = () => once('m-iris', () => new THREE.MeshStandardMaterial({ map: irisTexture(), roughness: 0.12 }));
export const scleraMat = () => once('m-sclera', () => new THREE.MeshStandardMaterial({ color: '#FBF6F0', roughness: 0.25 }));
export const lensMat = () => once('m-lens', () => new THREE.MeshStandardMaterial({ color: '#DDEFFA', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }));

// --- Face lines ----------------------------------------------------------------
/** Thin line drawn on the skin through front-view points. */
export const faceLine = (key: string, pts: [number, number][], r: number, lift = 0.002) =>
  once(`line-${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => facePoint(x, y, lift)));
    const g = new THREE.TubeGeometry(curve, 28, r, 8);
    // taper both ends
    const pos = g.attributes.position;
    const c = new THREE.Vector3();
    for (let i = 0; i <= 28; i++) {
      curve.getPointAt(i / 28, c);
      const k = 0.25 + 0.75 * Math.sin((i / 28) * Math.PI) ** 0.6;
      for (let j = 0; j <= 8; j++) {
        const n = i * 9 + j;
        pos.setXYZ(n, c.x + (pos.getX(n) - c.x) * k, c.y + (pos.getY(n) - c.y) * k, c.z + (pos.getZ(n) - c.z) * k);
      }
    }
    g.computeVertexNormals();
    return g;
  });
