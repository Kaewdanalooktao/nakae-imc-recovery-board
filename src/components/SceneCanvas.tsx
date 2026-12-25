import { Component, Suspense, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { STATIONS } from '../game/stations';

class GLBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('3D error', err);
  }
  render() {
    if (this.state.failed) return this.props.fallback ?? <NoWebGL />;
    return this.props.children;
  }
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Shown if WebGL is unavailable – never leave a blank screen. */
export function NoWebGL() {
  return (
    <div className="absolute inset-0 overflow-auto bg-cream p-4">
      <p className="font-display text-forest text-lg mb-2">อุปกรณ์นี้ไม่รองรับการแสดงผล 3D (WebGL)</p>
      <p className="text-sm text-stone-600 mb-3">ระบบยังใช้งานได้ครบ – รายชื่อด่านทั้ง 21 ด่าน:</p>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm">
        {STATIONS.map((s) => (
          <li key={s.id} className="card px-3 py-1.5">
            <b className="text-forest">{s.id}.</b> {s.name}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Loader3D({ text = 'กำลังสร้างโลก 3D…' }: { text?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-sky/60 to-mint/60">
      <div className="loader-coin" />
      <p className="font-display text-forest">{text}</p>
    </div>
  );
}

export function SceneCanvas({ children, shadows = true, camera, dpr = [1.5, 2], className = '', fallback }: { children: ReactNode; shadows?: boolean; camera?: { position: [number, number, number]; fov?: number }; dpr?: [number, number]; className?: string; fallback?: ReactNode }) {
  // If the browser drops the WebGL context (GPU reset / too many 3D views), remount the scene.
  const [generation, setGeneration] = useState(0);
  const [lost, setLost] = useState(false);
  if (!hasWebGL()) return <>{fallback ?? <NoWebGL />}</>;
  return (
    <div className={`absolute inset-0 ${className}`}>
      <GLBoundary fallback={fallback}>
        <Suspense fallback={<Loader3D />}>
          <Canvas
            key={generation}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setLost(true);
                setTimeout(() => {
                  setGeneration((g) => g + 1);
                  setLost(false);
                }, 800);
              });
            }}
            shadows={shadows ? 'soft' : false}
            dpr={dpr}
            camera={{ position: camera?.position ?? [0, 3, 8], fov: camera?.fov ?? 40, near: 0.1, far: 300 }}
            gl={{ antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
          >
            {children}
          </Canvas>
        </Suspense>
      </GLBoundary>
      {lost && <Loader3D text="กำลังโหลดฉาก 3D ใหม่…" />}
    </div>
  );
}

export function autoQuality(pref: 'auto' | 'high' | 'low'): 'high' | 'low' {
  if (pref !== 'auto') return pref;
  const small = window.matchMedia('(max-width: 768px)').matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  return small || cores <= 4 ? 'low' : 'high';
}
