import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList, Crosshair, Eye, EyeOff, Hand, Lock, MapPin, Moon, RotateCcw, RotateCw, Sparkle, Tag, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { SceneCanvas, autoQuality } from '../components/SceneCanvas';
import { BandChip, Badge3D, CoinIcon, Confetti, Modal, ProgressBar } from '../components/ui';
import { navigate, useStore, type PendingJourney } from '../data/store';
import type { PatientView } from '../data/selectors';
import { interpret, MAX_ROUNDS } from '../clinical/barthel';
import { ACHIEVEMENTS, LEVELS } from '../game/rewards';
import { STATIONS } from '../game/stations';
import { MapScene, type CameraApi } from '../three/World';
import { RewardStage } from '../three/Stages';
import type { CharAction } from '../three/Character';

function CtrlBtn({ onClick, tip, children, active = false }: { onClick: () => void; tip: string; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      data-tip={tip}
      aria-label={tip}
      className={`w-11 h-11 rounded-xl flex items-center justify-center border transition active:translate-y-0.5 ${active ? 'bg-forest text-white border-forest-dark' : 'bg-white/95 text-forest border-mint hover:bg-mint-light'}`}
      style={{ boxShadow: active ? '0 3px 0 #1b4f33' : '0 3px 0 #9fd9b8' }}
    >
      {children}
    </button>
  );
}

export function MapScreen({ view }: { view: PatientView }) {
  const { db, apply, pending, setPending } = useStore();
  const pid = view.patient.patientId;
  const mine = pending && pending.patientId === pid ? pending : null;
  const [journey] = useState<PendingJourney | null>(mine);
  const [target, setTarget] = useState<number>(() => (journey ? journey.from ?? 0 : view.patient.currentADL ?? 0));
  const [idleAction, setIdleAction] = useState<CharAction>(journey ? 'idle' : 'wave');
  const [selected, setSelected] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [reward, setReward] = useState<PendingJourney | null>(null);
  const [arrivalText, setArrivalText] = useState<string | null>(null);
  const [hudOpen, setHudOpen] = useState(() => window.innerWidth >= 640);
  const api = useRef<CameraApi | null>(null);
  const quality = autoQuality(db.settings.graphicsQuality);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  // Dev-only handle for inspecting landmarks from the console.
  if (import.meta.env.DEV) (window as unknown as { __mapCam?: typeof api }).__mapCam = api;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Start the walk for a freshly-saved assessment.
  useEffect(() => {
    if (!journey) {
      later(() => setIdleAction('idle'), 2600);
      return;
    }
    setPending(null);
    later(() => {
      if ((journey.from ?? 0) === journey.to) handleArrive();
      else setTarget(journey.to);
    }, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep character in sync if the clinical score changes elsewhere (e.g. revision).
  useEffect(() => {
    if (!journey && view.patient.currentADL !== null) setTarget(view.patient.currentADL);
  }, [view.patient.currentADL, journey]);

  const handleArrive = useCallback(() => {
    if (!journey) return;
    const st = STATIONS[journey.to];
    setArrivalText(`เดินทางถึงด่าน ${st.id} ${st.name}!`);
    setIdleAction('coin');
    later(() => {
      setIdleAction(journey.levelAfter > journey.levelBefore ? 'levelUp' : 'happy');
      setReward(journey);
    }, 1700);
    later(() => setArrivalText(null), 3200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey]);

  const closeReward = () => {
    setReward(null);
    later(() => setIdleAction('idle'), 1500);
  };

  const current = view.patient.currentADL;
  const noData = current === null;
  const sel = selected !== null ? STATIONS[selected] : null;
  const selReached = selected !== null && view.maxReached !== null && selected <= view.maxReached;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <SceneCanvas shadows={quality === 'high'} dpr={quality === 'high' ? [1.5, 2] : [1, 1.5]} camera={{ position: [26, 30, 30], fov: 38 }}>
        <MapScene
          key={pid}
          quality={quality}
          settings={view.patient.characterSettings}
          state={{ current, maxReached: view.maxReached }}
          target={target}
          idleAction={idleAction}
          selected={selected}
          showAllLabels={db.settings.showAllLabels}
          follow={follow}
          onSelect={setSelected}
          onArrive={handleArrive}
          api={api}
          nameplate={{ level: view.level.level, name: pid }}
        />
      </SceneCanvas>

      {/* HUD */}
      <div className="absolute z-40 top-2 left-2 right-16 sm:right-auto sm:w-[340px] pointer-events-none">
        <div className="card p-3 pointer-events-auto bg-white/90 backdrop-blur">
          <button className="flex items-center gap-2 w-full text-left" onClick={() => setHudOpen((o) => !o)} aria-expanded={hudOpen}>
            <div className="font-display text-lg text-forest-dark">{pid}</div>
            <span className="chip bg-gold text-brown-dark">Lv.{view.level.level} {view.level.name}</span>
            {!hudOpen && (
              <span className="ml-auto text-sm text-forest font-display flex items-center gap-1">
                ADL {current ?? '–'} · <CoinIcon size={16} n="" /> {view.reward.earnedCoins}
              </span>
            )}
            <span className="ml-auto text-stone-400 text-xs">{hudOpen ? '▲' : '▼'}</span>
          </button>
          {hudOpen && (<>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-cream px-2 py-1.5" data-tip="คะแนน Barthel ADL จริงจากการประเมินล่าสุด – ใช้กำหนดตำแหน่งด่าน">
              <div className="text-[11px] text-stone-500">ADL ปัจจุบัน (คลินิก)</div>
              <div className="font-display text-xl text-forest">
                {current ?? '–'}
                <span className="text-xs text-stone-400">/20</span>
              </div>
            </div>
            <div className="rounded-xl bg-cream px-2 py-1.5" data-tip="เหรียญจากการบันทึกผลประเมิน ครั้งละ 1 เหรียญ (ไม่ขึ้นกับคะแนน)">
              <div className="text-[11px] text-stone-500">เหรียญทอง (เกม)</div>
              <div className="font-display text-xl text-brown flex items-center gap-1">
                <CoinIcon size={18} n="" spin /> {view.reward.earnedCoins}
                <span className="text-xs text-stone-400">/{MAX_ROUNDS}</span>
              </div>
            </div>
          </div>
          <div className="mt-2">
            <ProgressBar value={view.reward.earnedCoins} max={MAX_ROUNDS} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
            <MapPin size={15} className="text-forest" />
            {noData ? <span className="text-stone-500">ยังไม่มีผลประเมิน – รออยู่ที่จุดเริ่มต้น</span> : <span className="text-forest-dark">ด่าน {current} · {STATIONS[current].name}</span>}
          </div>
          <div className="mt-1">
            <BandChip band={view.band} />
          </div>
          <button className="btn-gold btn-sm w-full mt-2" onClick={() => navigate(`/patient/${pid}/assess`)} disabled={view.assessments.length >= MAX_ROUNDS}>
            <ClipboardList size={16} /> {view.assessments.length >= MAX_ROUNDS ? 'ประเมินครบ 20 ครั้งแล้ว' : `ประเมินครั้งที่ ${view.assessments.length + 1}`}
          </button>
          </>
          )}
        </div>
      </div>

      {/* Camera & character controls */}
      <div className="absolute z-40 top-2 right-2 flex flex-col gap-2 max-h-[calc(100%-5rem)] overflow-y-auto">
        <CtrlBtn tip="ซูมเข้า" onClick={() => api.current?.zoom(0.75)}>
          <ZoomIn size={20} />
        </CtrlBtn>
        <CtrlBtn tip="ซูมออก" onClick={() => api.current?.zoom(1.35)}>
          <ZoomOut size={20} />
        </CtrlBtn>
        <CtrlBtn tip="หมุนซ้าย" onClick={() => api.current?.rotate(-Math.PI / 6)}>
          <RotateCcw size={20} />
        </CtrlBtn>
        <CtrlBtn tip="หมุนขวา" onClick={() => api.current?.rotate(Math.PI / 6)}>
          <RotateCw size={20} />
        </CtrlBtn>
        <CtrlBtn tip="มุมมองเริ่มต้น (ทั้งแผนที่)" onClick={() => api.current?.reset()}>
          <Eye size={20} />
        </CtrlBtn>
        <CtrlBtn tip="ไปที่ตัวละคร" onClick={() => api.current?.focus(target)}>
          <Crosshair size={20} />
        </CtrlBtn>
        <CtrlBtn tip={follow ? 'กล้องติดตามตัวละคร: เปิด' : 'กล้องติดตามตัวละคร: ปิด'} active={follow} onClick={() => setFollow((f) => !f)}>
          <Sparkle size={20} />
        </CtrlBtn>
        <CtrlBtn
          tip={db.settings.showAllLabels ? 'ซ่อนชื่อสถานที่' : 'แสดงชื่อสถานที่ทั้งหมด'}
          active={db.settings.showAllLabels}
          onClick={() => apply((d) => ({ ...d, settings: { ...d.settings, showAllLabels: !d.settings.showAllLabels } }))}
        >
          {db.settings.showAllLabels ? <Tag size={20} /> : <EyeOff size={20} />}
        </CtrlBtn>
        <CtrlBtn tip="โบกมือทักทาย" onClick={() => { setIdleAction('wave'); later(() => setIdleAction('idle'), 2500); }}>
          <Hand size={20} />
        </CtrlBtn>
        <CtrlBtn tip="นั่งพัก" active={idleAction === 'rest'} onClick={() => setIdleAction((a) => (a === 'rest' ? 'idle' : 'rest'))}>
          <Moon size={20} />
        </CtrlBtn>
      </div>

      <div className="absolute z-40 bottom-2 left-2 hidden sm:block card px-3 py-2 text-xs text-stone-600 bg-white/90 pointer-events-none">
        ลากเพื่อหมุน · เลื่อน/บีบนิ้วเพื่อซูม · คลิกขวา/สองนิ้วเพื่อเลื่อนแผนที่ · คลิกด่านเพื่อดูรายละเอียด
      </div>

      {arrivalText && (
        <div className="absolute z-40 top-1/3 left-1/2 -translate-x-1/2 pop-in pointer-events-none">
          <div className="card px-6 py-3 font-display text-xl sm:text-2xl text-forest-dark text-center border-2 !border-gold">{arrivalText}</div>
        </div>
      )}

      {/* Station detail panel */}
      {sel && (
        <div className="absolute z-40 bottom-16 md:bottom-3 left-2 right-2 sm:left-auto sm:right-16 sm:w-[380px] slide-up">
          <div className="card p-4 bg-white/95">
            <div className="flex items-start gap-3">
              <div className={`station-badge shrink-0 ${sel.id === current ? 'is-current' : selReached ? 'is-reached' : 'is-locked'}`}>{sel.id}</div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg text-forest-dark leading-tight">{sel.name}</div>
                <div className="text-sm text-brown">{sel.subtitle}</div>
              </div>
              <button className="text-stone-400 hover:text-stone-700" onClick={() => setSelected(null)} aria-label="ปิด">
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-stone-700 mt-2">{sel.description}</p>
            <div className="mt-2 flex flex-wrap gap-2 items-center text-sm">
              <span className="chip bg-cream text-forest-dark">ด่าน = ADL {sel.id} คะแนน</span>
              <BandChip band={interpret(sel.id, view.criteria)} />
            </div>
            <div className="mt-2 text-sm">
              {sel.id === current ? (
                <span className="text-forest font-semibold">📍 ตำแหน่งปัจจุบันของผู้ป่วย</span>
              ) : selReached ? (
                <span className="text-forest">✓ เคยเดินทางถึงแล้ว (จากผลประเมินจริง)</span>
              ) : (
                <span className="text-stone-500 flex items-center gap-1">
                  <Lock size={14} /> ยังไม่ปลดล็อก – ถึงได้เมื่อผลประเมิน ADL = {sel.id}
                </span>
              )}
            </div>
            <button className="btn-light btn-sm mt-3 w-full" onClick={() => api.current?.focus(sel.id)}>
              <Crosshair size={16} /> เลื่อนกล้องไปที่นี่
            </button>
          </div>
        </div>
      )}

      {reward && <RewardModal reward={reward} onClose={closeReward} />}
    </div>
  );
}

function RewardModal({ reward, onClose }: { reward: PendingJourney; onClose: () => void }) {
  const st = STATIONS[reward.to];
  const diff = reward.from !== null ? reward.to - reward.from : null;
  return (
    <>
      <Confetti />
      <Modal open onClose={onClose} title="🎉 ยินดีด้วย! บันทึกผลสำเร็จ" footer={<button className="btn-gold" onClick={onClose}>ไปต่อ!</button>}>
        <div className="flex flex-col items-center text-center gap-3">
          <div className="relative w-full h-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#3a6f55] to-forest-dark">
            <SceneCanvas camera={{ position: [0, 1.2, 4], fov: 40 }} dpr={[1, 1.5]} shadows={false}>
              <RewardStage open />
            </SceneCanvas>
          </div>
          <div className="flex items-center gap-2 font-display text-xl text-brown">
            <CoinIcon size={36} n={reward.round} spin /> ได้รับเหรียญทองครั้งที่ {reward.round}/{MAX_ROUNDS}
          </div>
          <p className="text-stone-700">
            ตัวละครเดินทางไปยัง <b>ด่าน {st.id} {st.name}</b> ตามคะแนน ADL จริง {reward.to}/20
            {diff !== null && diff !== 0 && (
              <span className={diff > 0 ? 'text-forest' : 'text-[#C0392B]'}> ({diff > 0 ? '+' : ''}{diff} จากครั้งก่อน)</span>
            )}
          </p>
          {diff !== null && diff < 0 && <p className="text-sm text-stone-600">คะแนนลดลงไม่เป็นไร เหรียญที่สะสมไว้ยังอยู่ครบ – ทุกก้าวคือความพยายาม 💚</p>}
          {reward.levelAfter > reward.levelBefore && (
            <div className="rounded-xl bg-gold/30 border-2 border-gold px-4 py-2 font-display text-brown-dark pop-in">
              ⬆️ LEVEL UP! Lv.{reward.levelAfter} {LEVELS[reward.levelAfter - 1]}
            </div>
          )}
          {reward.newAchievements.length > 0 && (
            <div className="w-full">
              <div className="font-display text-forest-dark mb-2">Achievement Unlocked!</div>
              <div className="flex flex-wrap justify-center gap-4">
                {reward.newAchievements.map((id) => {
                  const def = ACHIEVEMENTS.find((a) => a.id === id)!;
                  return (
                    <div key={id} className="flex flex-col items-center gap-1">
                      <Badge3D def={def} size={72} shine />
                      <div className="font-display text-sm">{def.title}</div>
                      <div className="text-xs text-stone-500">{def.th}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
