import { useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Printer } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { PRODUCT_EN, PRODUCT_TH, PageTitle } from '../components/Layout';
import { BandChip, EmptyState, formatThaiDate } from '../components/ui';
import { useStore } from '../data/store';
import { useAllViews } from '../data/selectors';
import { STATUS_LABEL, todayISO } from '../data/operations';
import { assessmentsCSV, download, exportJSON, patientsCSV } from '../data/export';
import { BARTHEL_ITEMS, interpret } from '../clinical/barthel';
import { Delta } from './JourneyScreen';

export function ReportScreen() {
  const { db, toast } = useStore();
  const views = useAllViews();
  const qs = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const [pid, setPid] = useState<string>(qs.get('patient') ?? 'all');
  const shown = pid === 'all' ? views : views.filter((v) => v.patient.patientId === pid);
  const criteria = db.criteriaHistory[db.criteriaHistory.length - 1];

  if (views.length === 0)
    return (
      <div>
        <PageTitle title="รายงาน" />
        <EmptyState icon={<FileSpreadsheet size={30} />} title="ยังไม่มีข้อมูลสำหรับรายงาน" text="ลงทะเบียนผู้ป่วยและบันทึกผลประเมินก่อน จึงจะส่งออกรายงานได้" />
      </div>
    );

  return (
    <div>
      <PageTitle
        title="รายงานผลการฟื้นฟู"
        sub="ส่งออก CSV / พิมพ์รายงาน / สำรองข้อมูล JSON"
        actions={
          <>
            <select className="input !w-auto" value={pid} onChange={(e) => setPid(e.target.value)} aria-label="เลือกผู้ป่วย">
              <option value="all">ผู้ป่วยทั้งหมด</option>
              {views.map((v) => (
                <option key={v.patient.patientId}>{v.patient.patientId}</option>
              ))}
            </select>
            <button
              className="btn-primary"
              onClick={() => {
                download(`nakae-imc-assessments-${pid}-${todayISO()}.csv`, assessmentsCSV(db, pid === 'all' ? undefined : pid), 'text/csv;charset=utf-8');
                toast('ส่งออก CSV ผลประเมินแล้ว');
              }}
            >
              <FileSpreadsheet size={18} /> CSV ผลประเมิน
            </button>
            <button
              className="btn-light"
              onClick={() => {
                download(`nakae-imc-patients-${todayISO()}.csv`, patientsCSV(db), 'text/csv;charset=utf-8');
                toast('ส่งออก CSV สรุปผู้ป่วยแล้ว');
              }}
            >
              <Download size={18} /> CSV สรุปผู้ป่วย
            </button>
            <button className="btn-light" onClick={() => { exportJSON(db); toast('ส่งออกไฟล์สำรอง JSON แล้ว'); }}>
              <FileJson size={18} /> JSON
            </button>
            <button className="btn-gold" onClick={() => window.print()}>
              <Printer size={18} /> พิมพ์รายงาน
            </button>
          </>
        }
      />

      <div className="print-only mb-4">
        <h1 className="text-2xl">{PRODUCT_EN}</h1>
        <p>{PRODUCT_TH} · โรงพยาบาลนาแก จังหวัดนครพนม</p>
        <p className="text-sm">พิมพ์เมื่อ {new Date().toLocaleString('th-TH')} · เกณฑ์แปลผลเวอร์ชัน {criteria.version} ({criteria.source})</p>
      </div>

      <div className="space-y-4">
        {shown.map((v) => (
          <div key={v.patient.patientId} className="card p-4">
            <div className="flex flex-wrap justify-between gap-2 mb-2">
              <div>
                <h3 className="font-display text-xl text-forest-dark">{v.patient.patientId}</h3>
                <p className="text-sm text-stone-600">
                  {v.patient.diagnosis} · {v.patient.hospital} · {v.patient.symptoms}
                </p>
                <p className="text-xs text-stone-500">
                  เริ่มป่วย {formatThaiDate(v.patient.onsetDate)} · D/C {formatThaiDate(v.patient.dischargeDate)} · ติดตาม {formatThaiDate(v.patient.followupStartDate)} – {formatThaiDate(v.patient.followupEndDate)} · {STATUS_LABEL[v.status]}
                </p>
              </div>
              <div className="flex gap-4 text-center">
                <div>
                  <div className="text-xs text-stone-500">เริ่มต้น</div>
                  <div className="font-display text-2xl">{v.patient.initialADL ?? '–'}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">ปัจจุบัน</div>
                  <div className="font-display text-2xl text-forest">{v.patient.currentADL ?? '–'}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">เปลี่ยนแปลง</div>
                  <div className="font-display text-2xl">
                    <Delta v={v.change} />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">ครั้ง</div>
                  <div className="font-display text-2xl">{v.assessments.length}/20</div>
                </div>
              </div>
            </div>
            {v.assessments.length === 0 ? (
              <p className="text-sm text-stone-500">ยังไม่มีผลประเมิน</p>
            ) : (
              <>
                <div className="h-40 mb-2">
                  <ResponsiveContainer>
                    <LineChart data={v.assessments.map((a) => ({ r: a.roundNumber, adl: a.totalScore }))} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="r" />
                      <YAxis domain={[0, 20]} ticks={[0, 5, 10, 15, 20]} />
                      <Line dataKey="adl" stroke="#2F855A" strokeWidth={2.5} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-cream">
                      <tr>
                        <th className="p-1.5 text-left">#</th>
                        <th className="p-1.5 text-left">วันที่</th>
                        {BARTHEL_ITEMS.map((i) => (
                          <th key={i.key} className="p-1.5" title={i.th}>
                            {i.en}
                          </th>
                        ))}
                        <th className="p-1.5">รวม</th>
                        <th className="p-1.5 text-left">ระดับ</th>
                        <th className="p-1.5 text-left">ผู้ประเมิน</th>
                      </tr>
                    </thead>
                    <tbody>
                      {v.assessments.map((a) => (
                        <tr key={a.assessmentId} className="border-t border-cream-dark">
                          <td className="p-1.5">{a.roundNumber}{a.revisions.length ? '*' : ''}</td>
                          <td className="p-1.5 whitespace-nowrap">{formatThaiDate(a.assessmentDate)}</td>
                          {BARTHEL_ITEMS.map((i) => (
                            <td key={i.key} className="p-1.5 text-center">
                              {a[i.key]}
                            </td>
                          ))}
                          <td className="p-1.5 text-center font-bold">{a.totalScore}</td>
                          <td className="p-1.5">
                            <BandChip band={interpret(a.totalScore, criteria)} />
                          </td>
                          <td className="p-1.5">{a.assessor}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-stone-500 mt-1">* มีประวัติการแก้ไข (ดูรายละเอียดได้ในหน้าเหรียญ/ประวัติ)</p>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
