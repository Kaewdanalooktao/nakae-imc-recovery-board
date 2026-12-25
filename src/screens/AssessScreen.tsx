import { useEffect, useRef, useState } from 'react';
import { ClipboardCheck, Coins, Info } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { BandChip, EmptyState } from '../components/ui';
import { navigate, useStore } from '../data/store';
import { addAssessment, checkAssessment, type AddResult } from '../data/operations';
import { clearDraft, loadDraft, saveDraft } from '../data/repository';
import { BARTHEL_ITEMS, MAX_ROUNDS, interpret } from '../clinical/barthel';
import { STATIONS } from '../game/stations';
import type { PatientView } from '../data/selectors';
import { AssessmentForm, emptyDraft, type Draft } from './AssessmentForm';

export function AssessScreen({ view }: { view: PatientView }) {
  const { db, apply, confirm, setPending } = useStore();
  const pid = view.patient.patientId;
  const [draft, setDraft] = useState<Draft>(() => loadDraft<Draft>(pid) ?? emptyDraft(db.settings.lastAssessor));
  const [showErrors, setShowErrors] = useState(false);
  const saving = useRef(false);
  const round = view.assessments.length + 1;
  const done = view.assessments.length >= MAX_ROUNDS;

  // Persist unsaved form so nothing is lost when switching pages.
  useEffect(() => saveDraft(pid, draft), [pid, draft]);

  if (done) {
    return (
      <EmptyState
        icon={<ClipboardCheck size={30} />}
        title={`ประเมินครบ ${MAX_ROUNDS} ครั้งแล้ว`}
        text="การติดตามผลของผู้ป่วยรายนี้ครบตามโครงการ สามารถดูประวัติและรายงานได้"
        action={
          <button className="btn-primary" onClick={() => navigate(`/patient/${pid}/journey`)}>
            ดูประวัติการประเมิน
          </button>
        }
      />
    );
  }

  const submit = async () => {
    if (saving.current) return;
    setShowErrors(true);
    const input = { patientId: pid, ...draft };
    const check = checkAssessment(db, input);
    if (check.errors.length || check.total === null) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const total = check.total;
    const prev = view.latest;
    saving.current = true;
    const r = await confirm({
      title: `ยืนยันบันทึกผลประเมินครั้งที่ ${round}`,
      confirmText: 'บันทึกผล',
      message: (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-1 text-center text-xs">
            {BARTHEL_ITEMS.map((i) => (
              <div key={i.key} className="rounded-lg bg-cream p-1">
                <div className="text-stone-500 truncate">{i.en}</div>
                <div className="font-display text-lg text-forest">
                  {draft.scores[i.key]}
                  <span className="text-stone-400 text-xs">/{i.max}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-display text-3xl text-forest-dark">{total}/20</div>
            <BandChip band={interpret(total, view.criteria)} />
            {prev && (
              <span className="text-sm text-stone-600">
                ครั้งก่อน {prev.totalScore} ({total - prev.totalScore >= 0 ? '+' : ''}
                {total - prev.totalScore})
              </span>
            )}
          </div>
          <p className="text-sm text-stone-600">
            วันที่ {draft.assessmentDate} · ผู้ประเมิน {draft.assessor}
          </p>
          {check.warnings.length > 0 && (
            <ul className="rounded-xl bg-gold/20 border border-gold p-3 text-sm space-y-1">
              {check.warnings.map((w) => (
                <li key={w}>⚠️ {w}</li>
              ))}
            </ul>
          )}
          <p className="text-sm text-forest">
            ตัวละครจะเดินทางไปยังด่าน {total} “{STATIONS[total].name}” และได้รับเหรียญทองครั้งที่ {round}
          </p>
        </div>
      ),
    });
    if (!r.ok) {
      saving.current = false;
      return;
    }
    let result: AddResult | null = null;
    const ok = apply((d) => {
      result = addAssessment(d, input);
      return result.db;
    }, `บันทึกผลประเมินครั้งที่ ${round} สำเร็จ – ได้รับเหรียญทอง 1 เหรียญ`);
    saving.current = false;
    if (ok && result) {
      const res = result as AddResult;
      clearDraft(pid);
      setDraft(emptyDraft(draft.assessor));
      setPending({
        patientId: pid,
        from: res.fromStation,
        to: res.toStation,
        round: res.assessment.roundNumber,
        newAchievements: res.newAchievements,
        levelBefore: res.levelBefore,
        levelAfter: res.levelAfter,
      });
      navigate(`/patient/${pid}/map`);
    }
  };

  return (
    <div>
      <PageTitle
        title={`แบบประเมิน Barthel ADL – ครั้งที่ ${round}/${MAX_ROUNDS}`}
        sub={
          <span>
            ผู้ป่วย {pid} · ADL ล่าสุด {view.patient.currentADL ?? '–'}/20
          </span>
        }
      />
      <div className="card p-3 mb-4 flex gap-2 text-sm text-stone-700 bg-mint-light/60">
        <Info size={18} className="text-forest shrink-0 mt-0.5" />
        <span>
          เลือกคะแนนให้ครบทั้ง 10 ข้อ ระบบจะคำนวณคะแนนรวมให้อัตโนมัติ (เต็ม 20) · คะแนน ADL เป็นข้อมูลทางคลินิก ใช้กำหนดตำแหน่งด่านบนแผนที่ ส่วน{' '}
          <b>เหรียญ</b> ได้จากการบันทึกผลสำเร็จครั้งละ 1 เหรียญ ไม่ขึ้นกับคะแนน · ร่างแบบประเมินถูกบันทึกอัตโนมัติ
        </span>
      </div>
      <AssessmentForm patientId={pid} draft={draft} onChange={setDraft} showErrors={showErrors} />
      <div className="mt-4 flex justify-end gap-2 pb-4">
        <button className="btn-light" onClick={() => navigate(`/patient/${pid}/map`)}>
          กลับแผนที่
        </button>
        <button className="btn-gold text-lg min-h-[52px]" onClick={submit}>
          <Coins size={20} /> บันทึกผลประเมิน
        </button>
      </div>
    </div>
  );
}
