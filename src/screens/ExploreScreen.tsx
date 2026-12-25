import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Gamepad2, RotateCcw, RotateCw, Tag, ZoomIn, ZoomOut } from 'lucide-react';
import { SceneCanvas, autoQuality } from '../components/SceneCanvas';
import { navigate, useStore } from '../data/store';
import { defaultCharacter } from '../game/characters';
import { STATIONS } from '../game/stations';
import { MapScene, type CameraApi } from '../three/World';
import { CtrlBtn } from './MapScreen';

const VISITOR = defaultCharacter();
/** The game map for anyone: a visitor strolls to the chosen station. No patient records are read here. */
export function ExploreScreen() {
  const { db } = useStore();
  const quality = autoQuality(db.settings.graphicsQuality);
  const api = useRef<CameraApi | null>(null);
  const [at, setAt] = useState(0);
  const [labels, setLabels] = useState(true);
  const [walking, setWalking] = useState(false);
  const go = (i: number | null) => {
    if (i === null || i === at || i < 0 || i > 20) return;
    setAt(i);
    setWalking(true);
  };
  const s = STATIONS[at];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <SceneCanvas shadows={quality === 'high'} dpr={quality === 'high' ? [1.5, 2] : [1, 1.5]} camera={{ position: [26, 30, 30], fov: 38 }}>
        <MapScene quality={quality} settings={VISITOR} state={{ current: at, maxReached: 20 }} target={at} idleAction={walking ? 'idle' : 'wave'} selected={at} showAllLabels={labels} follow={false} onSelect={go} onArrive={() => setWalking(false)} api={api} />
      </SceneCanvas>
      <div className="absolute z-40 top-2 right-2 flex flex-col gap-2">
        <CtrlBtn tip="ซูมเข้า" onClick={() => api.current?.zoom(0.75)}><ZoomIn size={20} /></CtrlBtn>
        <CtrlBtn tip="ซูมออก" onClick={() => api.current?.zoom(1.35)}><ZoomOut size={20} /></CtrlBtn>
        <CtrlBtn tip="หมุนซ้าย" onClick={() => api.current?.rotate(-Math.PI / 6)}><RotateCcw size={20} /></CtrlBtn>
        <CtrlBtn tip="หมุนขวา" onClick={() => api.current?.rotate(Math.PI / 6)}><RotateCw size={20} /></CtrlBtn>
        <CtrlBtn tip="ดูทั้งแผนที่" onClick={() => api.current?.reset()}><Eye size={20} /></CtrlBtn>
        <CtrlBtn tip={labels ? 'ซ่อนชื่อสถานที่' : 'แสดงชื่อสถานที่'} active={labels} onClick={() => setLabels((v) => !v)}><Tag size={20} /></CtrlBtn>
      </div>
      <div className="absolute z-40 bottom-[4.6rem] md:bottom-3 left-2 right-2 sm:right-auto sm:w-[430px]">
        <div className="card p-4 bg-white/95">
          <div className="flex items-start gap-3">
            <div className="station-badge is-reached shrink-0">{at}</div>
            <div className="min-w-0 flex-1" aria-live="polite">
              <div className="font-display text-lg text-forest-dark leading-tight">{s.name}</div>
              <p className="text-sm text-stone-700 mt-1">{s.description}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn-light btn-sm !min-h-[44px]" disabled={at === 0} onClick={() => go(at - 1)} aria-label="ด่านก่อนหน้า"><ChevronLeft size={20} /></button>
            <button className="btn-light btn-sm !min-h-[44px] flex-1" disabled={at === 20} onClick={() => go(at + 1)}>ด่านต่อไป <ChevronRight size={20} /></button>
            <button className="btn-gold btn-sm !min-h-[44px] flex-1" onClick={() => navigate('/quiz')}><Gamepad2 size={18} /> เล่นเกม</button>
          </div>
        </div>
      </div>
    </div>
  );
}
