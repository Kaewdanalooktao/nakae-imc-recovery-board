import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { BARTHEL_ITEMS, BARTHEL_MAX_TOTAL, interpret, validateScores, type PartialScores } from '../clinical/barthel';
import { useStore } from '../data/store';
import { activeCriteria, checkAssessment, todayISO, type AssessmentInput } from '../data/operations';
import { BandChip, Field } from '../components/ui';

export interface Draft {
  scores: PartialScores;
  assessmentDate: string;
  assessor: string;
  note: string;
}

export function emptyDraft(assessor: string): Draft {
  return { scores: {}, assessmentDate: todayISO(), assessor, note: '' };
}

/** Barthel form. Totals are always computed by the system; the user only picks options. */
export function AssessmentForm({ patientId, draft, onChange, editingId, compact = false, showErrors = false }: { patientId: string; draft: Draft; onChange: (d: Draft) => void; editingId?: string; compact?: boolean; showErrors?: boolean }) {
  const { db } = useStore();
  const criteria = activeCriteria(db);
  const v = validateScores(draft.scores);
  const answered = BARTHEL_ITEMS.length - v.missing.length;
  const partial = BARTHEL_ITEMS.reduce((s, i) => s + (draft.scores[i.key] ?? 0), 0);
  const input: AssessmentInput = { patientId, ...draft };
  const check = checkAssessment(db, input, editingId);

  const pick = (key: string, score: number) => onChange({ ...draft, scores: { ...draft.scores, [key]: score } });

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="วันที่ประเมิน" required>
          <input type="date" className="input" value={draft.assessmentDate} max={todayISO()} onChange={(e) => onChange({ ...draft, assessmentDate: e.target.value })} />
        </Field>
        <Field label="ชื่อหรือรหัสผู้ประเมิน" required>
          <input className="input" value={draft.assessor} onChange={(e) => onChange({ ...draft, assessor: e.target.value })} placeholder="เช่น PT-01 / กภ.สมใจ" />
        </Field>
        <Field label="หมายเหตุ">
          <input className="input" value={draft.note} onChange={(e) => onChange({ ...draft, note: e.target.value })} placeholder="(ไม่บังคับ)" />
        </Field>
      </div>

      <div className={`grid gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
        {BARTHEL_ITEMS.map((item) => {
          const val = draft.scores[item.key];
          const missing = showErrors && (val === undefined || val === null);
          return (
            <fieldset key={item.key} className={`card p-3 sm:p-4 ${missing ? '!border-[#E05A5A] !border-2' : ''}`}>
              <legend className="sr-only">{item.en}</legend>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="font-display text-forest-dark">
                    {item.no}. {item.en} <span className="text-stone-500 text-sm">(0–{item.max})</span>
                  </div>
                  <div className="text-sm text-stone-600">{item.th}</div>
                </div>
                <div className={`font-display text-2xl w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${val !== undefined && val !== null ? 'bg-forest text-white' : 'bg-cream text-stone-400'}`}>
                  {val ?? '–'}
                </div>
              </div>
              <div className="space-y-1.5">
                {item.options.map((o) => {
                  const on = val === o.score;
                  return (
                    <label
                      key={o.score}
                      className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 cursor-pointer border-2 transition min-h-[44px] ${on ? 'border-forest bg-mint-light' : 'border-transparent bg-cream/70 hover:border-mint'}`}
                    >
                      <input type="radio" className="mt-1 accent-forest w-4 h-4 shrink-0" name={`${editingId ?? 'new'}-${item.key}`} checked={on} onChange={() => pick(item.key, o.score)} />
                      <span className={`font-display w-6 shrink-0 ${on ? 'text-forest' : 'text-stone-500'}`}>{o.score}</span>
                      <span className="text-[15px] leading-snug">{o.text}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="sticky bottom-[64px] md:bottom-2 z-30">
        <div className="card p-3 sm:p-4 border-2 !border-gold">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div>
              <div className="text-xs text-stone-500">คะแนนรวม (คำนวณอัตโนมัติ)</div>
              <div className="font-display text-3xl text-forest-dark leading-none">
                {v.complete ? v.total : <span className="text-stone-400">{partial}</span>}
                <span className="text-base text-stone-400"> / {BARTHEL_MAX_TOTAL}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-stone-500">ตอบแล้ว</div>
              <div className="font-display text-xl">{answered}/10</div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-stone-500">ระดับการพึ่งพา</div>
              {v.complete && v.total !== null ? <BandChip band={interpret(v.total, criteria)} className="!text-sm" /> : <span className="text-sm text-stone-400">เลือกให้ครบ 10 ข้อ</span>}
            </div>
            <button className="btn-light btn-sm ml-auto" onClick={() => onChange({ ...draft, scores: {} })} data-tip="ล้างคำตอบทั้งหมด">
              <RotateCcw size={15} /> ล้าง
            </button>
          </div>
          {(check.errors.length > 0 || check.warnings.length > 0) && (answered > 0 || showErrors) && (
            <ul className="mt-2 space-y-1 text-sm">
              {check.errors.map((e) => (
                <li key={e} className="flex gap-1.5 text-[#C0392B]">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {e}
                </li>
              ))}
              {check.warnings.map((w) => (
                <li key={w} className="flex gap-1.5 text-[#B9770E]">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {w}
                </li>
              ))}
            </ul>
          )}
          {check.errors.length === 0 && check.warnings.length === 0 && v.complete && (
            <p className="mt-2 text-sm text-forest flex gap-1.5">
              <CheckCircle2 size={16} className="mt-0.5" /> ข้อมูลครบถ้วน พร้อมบันทึก
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

