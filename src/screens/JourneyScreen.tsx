import { useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Edit3, Eye, History, Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageTitle } from '../components/Layout';
import { BandChip, CoinIcon, EmptyState, Modal, ProgressBar, formatThaiDate, formatThaiDateTime } from '../components/ui';
import { navigate, useStore } from '../data/store';
import type { PatientView } from '../data/selectors';
import { checkAssessment, deleteLatestAssessment, reviseAssessment } from '../data/operations';
import { BARTHEL_ITEMS, MAX_ROUNDS, interpret } from '../clinical/barthel';
import { STATIONS } from '../game/stations';
import type { Assessment } from '../types';
import { AssessmentForm, type Draft } from './AssessmentForm';

export function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-stone-400">–</span>;
  if (v > 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-forest font-semibold">
        <ArrowUpRight size={15} />+{v}
      </span>
    );
  if (v < 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-[#C0392B] font-semibold">
        <ArrowDownRight size={15} />
        {v}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-0.5 text-stone-500">
      <ArrowRight size={15} />0
    </span>
  );
}

export function AssessmentDetail({ a, onClose }: { a: Assessment; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} wide title={`ผลประเมินครั้งที่ ${a.roundNumber} · ${formatThaiDate(a.assessmentDate)}`}>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
        {BARTHEL_ITEMS.map((i) => (
          <div key={i.key} className="rounded-xl bg-cream p-2 text-center">
            <div className="text-xs text-stone-500">{i.en}</div>
            <div className="font-display text-xl text-forest">
              {a[i.key]}
              <span className="text-xs text-stone-400">/{i.max}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <div className="font-display text-3xl text-forest-dark">{a.totalScore}/20</div>
        <span className="chip bg-cream text-forest-dark">{a.dependencyLevel}</span>
        <span className="text-sm text-stone-500">เกณฑ์เวอร์ชัน {a.criteriaVersion}</span>
      </div>
      <p className="text-sm text-stone-600">
        ผู้ประเมิน: {a.assessor} · บันทึกเมื่อ {formatThaiDateTime(a.createdAt)}
        {a.note && <> · หมายเหตุ: {a.note}</>}
      </p>
      {a.revisions.length > 0 && (
        <div className="mt-4">
          <h4 className="font-display text-forest-dark flex items-center gap-1.5 mb-2">
            <History size={18} /> ประวัติการแก้ไข ({a.revisions.length})
          </h4>
          <ol className="space-y-2">
            {[...a.revisions].reverse().map((r, k) => (
              <li key={k} className="rounded-xl border border-cream-dark p-3 text-sm">
                <div className="font-semibold">
                  {formatThaiDateTime(r.revisedAt)} โดย {r.revisedBy}
                </div>
                <div className="text-stone-600">เหตุผล: {r.reason}</div>
                <div className="text-stone-500 mt-1">
                  ค่าก่อนแก้ไข: {r.previous.totalScore}/20 วันที่ {r.previous.assessmentDate} ผู้ประเมิน {r.previous.assessor} · [
                  {BARTHEL_ITEMS.map((i) => `${i.en} ${r.previous[i.key]}`).join(', ')}]
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Modal>
  );
}

function ReviseModal({ a, onClose }: { a: Assessment; onClose: () => void }) {
  const { db, apply, confirm } = useStore();
  const [draft, setDraft] = useState<Draft>({
    scores: Object.fromEntries(BARTHEL_ITEMS.map((i) => [i.key, a[i.key]])),
    assessmentDate: a.assessmentDate,
    assessor: a.assessor,
    note: a.note,
  });
  const [showErrors, setShowErrors] = useState(false);
  const save = async () => {
    setShowErrors(true);
    const check = checkAssessment(db, { patientId: a.patientId, ...draft }, a.assessmentId);
    if (check.errors.length || check.total === null) return;
    const r = await confirm({
      title: `ยืนยันแก้ไขผลประเมินครั้งที่ ${a.roundNumber}`,
      confirmText: 'บันทึกการแก้ไข',
      reasonLabel: 'เหตุผลการแก้ไข (จะถูกเก็บในประวัติ)',
      message: (
        <p>
          คะแนนเดิม <b>{a.totalScore}</b> → คะแนนใหม่ <b>{check.total}</b>. ค่าเดิมจะถูกเก็บไว้ในประวัติการแก้ไข ไม่ถูกลบทิ้ง
          {check.warnings.map((w) => (
            <span key={w} className="block text-[#B9770E] mt-1">⚠️ {w}</span>
          ))}
        </p>
      ),
    });
    if (!r.ok) return;
    if (apply((d) => reviseAssessment(d, a.assessmentId, { patientId: a.patientId, ...draft }, r.reason, draft.assessor), `แก้ไขผลประเมินครั้งที่ ${a.roundNumber} แล้ว (บันทึกประวัติการแก้ไข)`)) onClose();
  };
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={`แก้ไขผลประเมินครั้งที่ ${a.roundNumber}`}
      footer={
        <>
          <button className="btn-light" onClick={onClose}>
            ยกเลิก
          </button>
          <button className="btn-primary" onClick={save}>
            บันทึกการแก้ไข
          </button>
        </>
      }
    >
      <AssessmentForm patientId={a.patientId} draft={draft} onChange={setDraft} editingId={a.assessmentId} compact showErrors={showErrors} />
    </Modal>
  );
}

export function JourneyScreen({ view }: { view: PatientView }) {
  const { apply, confirm } = useStore();
  const pid = view.patient.patientId;
  const [detail, setDetail] = useState<Assessment | null>(null);
  const [editing, setEditing] = useState<Assessment | null>(null);
  const list = view.assessments;
  const data = list.map((a) => ({ round: a.roundNumber, adl: a.totalScore, date: a.assessmentDate }));

  const removeLast = async () => {
    const last = list[list.length - 1];
    const r = await confirm({
      title: `ลบผลประเมินครั้งที่ ${last.roundNumber}?`,
      danger: true,
      confirmText: 'ลบผลประเมิน',
      reasonLabel: 'เหตุผลการลบ (เช่น บันทึกผิดคน/บันทึกซ้ำ)',
      message: (
        <p>
          ใช้สำหรับแก้ไขการบันทึกผิดพลาดเท่านั้น ลบได้เฉพาะครั้งล่าสุด ข้อมูลเดิมทั้งหมดจะถูกเก็บไว้ในประวัติการใช้งาน (Audit log)
          และเหรียญของครั้งนี้จะถูกนำออกเพราะไม่ใช่การประเมินที่เกิดขึ้นจริง
        </p>
      ),
    });
    if (r.ok) apply((d) => deleteLatestAssessment(d, pid, r.reason, d.settings.lastAssessor || 'ผู้ใช้'), `ลบผลประเมินครั้งที่ ${last.roundNumber} แล้ว`);
  };

  return (
    <div>
      <PageTitle title="Recovery Journey – เส้นทางเหรียญทอง" sub={`ผู้ป่วย ${pid} · เหรียญได้จากการบันทึกผลประเมินสำเร็จ ครั้งละ 1 เหรียญ`} />

      <div className="card p-4 sm:p-5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="font-display text-xl text-brown flex items-center gap-2">
            <CoinIcon size={34} spin n="" /> {view.reward.earnedCoins} / {MAX_ROUNDS} เหรียญ
          </div>
          <div className="text-sm text-stone-600">เหลืออีก {MAX_ROUNDS - view.reward.earnedCoins} ครั้ง</div>
        </div>
        <ProgressBar value={view.reward.earnedCoins} max={MAX_ROUNDS} />
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 sm:gap-3 mt-4">
          {Array.from({ length: MAX_ROUNDS }, (_, i) => {
            const a = list[i];
            return (
              <button
                key={i}
                onClick={() => a && setDetail(a)}
                disabled={!a}
                className="flex flex-col items-center gap-1 disabled:cursor-default"
                data-tip={a ? `ครั้งที่ ${i + 1}: ADL ${a.totalScore} (${formatThaiDate(a.assessmentDate)})` : `ครั้งที่ ${i + 1}: ยังไม่ได้รับ`}
              >
                <CoinIcon size={44} n={i + 1} empty={!a} spin={!!a && i === list.length - 1} />
                <span className="text-[11px] text-stone-500 h-4">{a ? `ADL ${a.totalScore}` : ''}</span>
              </button>
            );
          })}
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<History size={30} />}
          title="ยังไม่มีประวัติการประเมิน"
          text="บันทึกผลประเมิน Barthel ADL ครั้งแรกเพื่อรับเหรียญทองเหรียญแรกและเริ่มการเดินทาง"
          action={
            <button className="btn-gold" onClick={() => navigate(`/patient/${pid}/assess`)}>
              เริ่มประเมินครั้งที่ 1
            </button>
          }
        />
      ) : (
        <>
          <div className="card p-4 mb-4">
            <h3 className="font-display text-forest-dark mb-2">คะแนน ADL รายครั้ง (ข้อมูลจริง)</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="round" tickFormatter={(r) => `#${r}`} />
                  <YAxis domain={[0, 20]} ticks={[0, 4, 8, 12, 16, 20]} />
                  <Tooltip formatter={(v) => [`${v}/20`, 'ADL']} labelFormatter={(r) => `ครั้งที่ ${r}`} />
                  {view.patient.initialADL !== null && <ReferenceLine y={view.patient.initialADL} stroke="#A66B3F" strokeDasharray="4 4" label={{ value: 'เริ่มต้น', fontSize: 11, fill: '#A66B3F' }} />}
                  <Line type="monotone" dataKey="adl" stroke="#2F855A" strokeWidth={3} dot={{ r: 5, fill: '#FFC857', stroke: '#2F855A' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 pb-2">
              <h3 className="font-display text-forest-dark">ประวัติการประเมินย้อนหลัง</h3>
              <button className="btn-light btn-sm !text-[#E05A5A]" onClick={removeLast} data-tip="ลบเฉพาะครั้งล่าสุดที่บันทึกผิดพลาด">
                <Trash2 size={15} /> ลบครั้งล่าสุด
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-cream text-forest-dark">
                  <tr>
                    <th className="p-2 text-left">ครั้งที่</th>
                    <th className="p-2 text-left">วันที่</th>
                    <th className="p-2">ADL</th>
                    <th className="p-2">เทียบครั้งก่อน</th>
                    <th className="p-2 text-left">ระดับการพึ่งพา</th>
                    <th className="p-2 text-left">ด่าน</th>
                    <th className="p-2 text-left">ผู้ประเมิน</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {[...list].reverse().map((a) => {
                    const prev = list[a.roundNumber - 2];
                    return (
                      <tr key={a.assessmentId} className="border-t border-cream-dark">
                        <td className="p-2 font-display">
                          <span className="inline-flex items-center gap-1.5">
                            <CoinIcon size={22} n={a.roundNumber} /> {a.revisions.length > 0 && <span className="chip bg-sky/40 text-[#2F6E91]">แก้ไขแล้ว</span>}
                          </span>
                        </td>
                        <td className="p-2 whitespace-nowrap">{formatThaiDate(a.assessmentDate)}</td>
                        <td className="p-2 text-center font-display text-lg text-forest">{a.totalScore}</td>
                        <td className="p-2 text-center">
                          <Delta v={prev ? a.totalScore - prev.totalScore : null} />
                        </td>
                        <td className="p-2">
                          <BandChip band={interpret(a.totalScore, view.criteria)} />
                        </td>
                        <td className="p-2 whitespace-nowrap text-stone-600">
                          {a.totalScore}. {STATIONS[a.totalScore].name}
                        </td>
                        <td className="p-2">{a.assessor}</td>
                        <td className="p-2 whitespace-nowrap text-right">
                          <button className="btn-light btn-sm !px-2" onClick={() => setDetail(a)} aria-label="ดูรายละเอียด" data-tip="ดูรายละเอียด">
                            <Eye size={15} />
                          </button>{' '}
                          <button className="btn-light btn-sm !px-2" onClick={() => setEditing(a)} aria-label="แก้ไข" data-tip="แก้ไข (เก็บประวัติ)">
                            <Edit3 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {detail && <AssessmentDetail a={detail} onClose={() => setDetail(null)} />}
      {editing && <ReviseModal a={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
