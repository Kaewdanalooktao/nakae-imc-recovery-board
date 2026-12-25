import { Gamepad2, Stethoscope } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { Badge3D, CoinIcon, ProgressBar, formatThaiDateTime } from '../components/ui';
import type { PatientView } from '../data/selectors';
import { ACHIEVEMENTS, LEVELS } from '../game/rewards';
import { MAX_ROUNDS } from '../clinical/barthel';

export function AchievementsScreen({ view }: { view: PatientView }) {
  const unlocked = new Map(view.reward.achievements.map((a) => [a.id, a.unlockedAt]));
  const n = view.assessments.length;
  const progressFor = (id: string) => {
    const need = { firstStep: 1, keepMoving: 5, halfwayHero: 10, recoveryStar: 15, finalJourney: 20 }[id];
    return need ? `${Math.min(n, need)}/${need} ครั้ง` : null;
  };
  return (
    <div>
      <PageTitle title="ภารกิจและรางวัล (Achievements)" sub={`ผู้ป่วย ${view.patient.patientId}`} />

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card p-4">
          <h3 className="font-display text-forest-dark flex items-center gap-2 mb-3">
            <Gamepad2 size={20} /> Game Score (คะแนนเกม)
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">เหรียญ</div>
              <div className="font-display text-2xl text-brown flex justify-center items-center gap-1">
                <CoinIcon size={20} n="" /> {view.reward.earnedCoins}
              </div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">Achievement</div>
              <div className="font-display text-2xl text-forest">
                {view.reward.achievements.length}/{ACHIEVEMENTS.length}
              </div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ระดับตัวละคร</div>
              <div className="font-display text-2xl text-forest">Lv.{view.level.level}</div>
            </div>
          </div>
          <div className="mt-3 text-sm">
            <div className="flex justify-between mb-1">
              <span>{LEVELS[view.level.level - 1]}</span>
              <span className="text-stone-500">{view.level.nextAt ? `เลเวลถัดไปที่ ${view.level.nextAt} เหรียญ` : 'เลเวลสูงสุดแล้ว'}</span>
            </div>
            <ProgressBar value={view.reward.earnedCoins} max={MAX_ROUNDS} />
            <p className="text-xs text-stone-500 mt-2">ความก้าวหน้าการเข้าร่วมกิจกรรม {Math.round((n / MAX_ROUNDS) * 100)}% – ระดับตัวละครคิดจากจำนวนครั้งที่ประเมินเท่านั้น</p>
          </div>
        </div>
        <div className="card p-4">
          <h3 className="font-display text-forest-dark flex items-center gap-2 mb-3">
            <Stethoscope size={20} /> Clinical Score (คะแนนคลินิก)
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ADL เริ่มต้น</div>
              <div className="font-display text-2xl text-forest">{view.patient.initialADL ?? '–'}</div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ADL ปัจจุบัน</div>
              <div className="font-display text-2xl text-forest">{view.patient.currentADL ?? '–'}</div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">เปลี่ยนแปลง</div>
              <div className="font-display text-2xl text-forest">{view.change === null ? '–' : `${view.change > 0 ? '+' : ''}${view.change}`}</div>
            </div>
          </div>
          <p className="text-xs text-stone-500 mt-3">
            คะแนน Barthel ADL จริงจากแบบประเมิน แยกจากคะแนนเกมโดยสิ้นเชิง – ไม่นำเหรียญหรือเลเวลไปคำนวณเป็นคะแนน ADL
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACHIEVEMENTS.map((a) => {
          const at = unlocked.get(a.id);
          return (
            <div key={a.id} className={`card p-4 flex items-center gap-4 ${at ? '' : 'opacity-90'}`}>
              <Badge3D def={a} locked={!at} />
              <div className="min-w-0">
                <div className="font-display text-lg text-forest-dark">{a.title}</div>
                <div className="text-sm text-brown">{a.th}</div>
                <div className="text-sm text-stone-600">{a.description}</div>
                <div className="text-xs mt-1">
                  {at ? <span className="text-forest font-semibold">✓ ได้รับเมื่อ {formatThaiDateTime(at)}</span> : <span className="text-stone-500">🔒 {progressFor(a.id) ?? 'ยังไม่สำเร็จ'}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
