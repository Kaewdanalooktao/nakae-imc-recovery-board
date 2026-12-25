import { useRef, useState } from 'react';
import { Database, FileJson, History, MonitorCog, Plus, Save, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { Field, formatThaiDateTime } from '../components/ui';
import { useStore } from '../data/store';
import { activeCriteria, emptyDb, parseImport, updateCriteria } from '../data/operations';
import { exportJSON } from '../data/export';
import { validateBands } from '../clinical/barthel';
import type { CriteriaBand } from '../types';

export function SettingsScreen() {
  const { cloud, db, apply, replaceDb, confirm, toast } = useStore();
  const cur = activeCriteria(db);
  const [bands, setBands] = useState<CriteriaBand[]>(cur.bands.map((b) => ({ ...b })));
  const [source, setSource] = useState(cur.source);
  const [by, setBy] = useState(db.settings.lastAssessor);
  const fileRef = useRef<HTMLInputElement>(null);
  const errors = validateBands(bands);
  const changed = JSON.stringify(bands) !== JSON.stringify(cur.bands) || source !== cur.source;

  const setBand = (i: number, patch: Partial<CriteriaBand>) => setBands((bs) => bs.map((b, k) => (k === i ? { ...b, ...patch } : b)));

  const saveCriteria = async () => {
    if (errors.length) return;
    const r = await confirm({
      title: 'เปลี่ยนเกณฑ์แปลผล ADL?',
      reasonLabel: 'เหตุผลการเปลี่ยนแปลง',
      confirmText: 'บันทึกเกณฑ์ใหม่',
      message: <p>เกณฑ์ใหม่จะใช้กับการแสดงผลและการประเมินครั้งถัดไป ผลประเมินเดิมยังเก็บระดับการพึ่งพา ณ วันที่บันทึกและเวอร์ชันเกณฑ์ไว้ตามเดิม ประวัติการเปลี่ยนเกณฑ์จะถูกเก็บไว้ทั้งหมด</p>,
    });
    if (r.ok) apply((d) => updateCriteria(d, bands, source, by, r.reason), 'บันทึกเกณฑ์แปลผลใหม่แล้ว');
  };

  const onImport = async (file: File) => {
    const text = await file.text();
    let next;
    try {
      next = parseImport(text);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'นำเข้าไม่สำเร็จ', 'error');
      return;
    }
    const r = await confirm({
      title: 'นำเข้าข้อมูลจากไฟล์สำรอง?',
      danger: true,
      confirmText: 'แทนที่ข้อมูล',
      message: (
        <p>
          พบผู้ป่วย {next.patients.length} ราย ผลประเมิน {next.assessments.length} ครั้ง ข้อมูลปัจจุบันในเครื่อง ({db.patients.length} ราย, {db.assessments.length} ครั้ง) จะถูกแทนที่ทั้งหมด แนะนำให้ส่งออกไฟล์สำรองก่อน
        </p>
      ),
    });
    if (!r.ok) return;
    try {
      replaceDb({ ...next, audit: [...next.audit, { id: `log_${Date.now()}`, ts: new Date().toISOString(), action: 'นำเข้าข้อมูล JSON', detail: file.name }] });
      toast('นำเข้าข้อมูลสำเร็จ');
    } catch {
      /* toast shown by store */
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle title="ตั้งค่า" sub="เกณฑ์แปลผล · การแสดงผล 3D · สำรองและกู้คืนข้อมูล" />

      <div className="card p-4">
        <h3 className="font-display text-forest-dark flex items-center gap-2">
          <SlidersHorizontal size={20} /> เกณฑ์แปลผล Barthel ADL (เกณฑ์ที่หน่วยงานกำหนด)
        </h3>
        <p className="text-sm text-stone-600 mb-3">เวอร์ชันปัจจุบัน {cur.version} · ปรับเมื่อ {formatThaiDateTime(cur.changedAt)} โดย {cur.changedBy}</p>
        <div className="space-y-2">
          {bands.map((b, i) => (
            <div key={i} className="grid grid-cols-[70px_70px_1fr_44px_44px] gap-2 items-center">
              <input type="number" className="input !px-2" value={b.min} min={0} max={20} onChange={(e) => setBand(i, { min: Number(e.target.value) })} aria-label="คะแนนต่ำสุด" />
              <input type="number" className="input !px-2" value={b.max} min={0} max={20} onChange={(e) => setBand(i, { max: Number(e.target.value) })} aria-label="คะแนนสูงสุด" />
              <input className="input" value={b.label} onChange={(e) => setBand(i, { label: e.target.value })} aria-label="ชื่อระดับ" />
              <input type="color" className="w-11 h-11 rounded-lg border border-mint" value={b.color} onChange={(e) => setBand(i, { color: e.target.value })} aria-label="สี" />
              <button className="btn-light btn-sm !px-0 !min-h-[44px]" onClick={() => setBands((bs) => bs.filter((_, k) => k !== i))} disabled={bands.length <= 1} aria-label="ลบระดับ">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <div className="text-xs text-stone-500 mt-1">คอลัมน์: คะแนนต่ำสุด · คะแนนสูงสุด · ชื่อระดับ · สี</div>
        <button className="btn-light btn-sm mt-2" onClick={() => setBands((bs) => [...bs, { min: 0, max: 0, label: '', color: '#888888' }])}>
          <Plus size={15} /> เพิ่มระดับ
        </button>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <Field label="แหล่งที่มาของเกณฑ์">
            <input className="input" value={source} onChange={(e) => setSource(e.target.value)} />
          </Field>
          <Field label="ผู้เปลี่ยนแปลง" required>
            <input className="input" value={by} onChange={(e) => setBy(e.target.value)} placeholder="ชื่อ/รหัส" />
          </Field>
        </div>
        {errors.length > 0 && (
          <ul className="mt-2 text-sm text-[#C0392B] list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="flex gap-2 mt-3">
          <button className="btn-primary" disabled={!changed || errors.length > 0 || !by.trim()} onClick={saveCriteria}>
            <Save size={18} /> บันทึกเกณฑ์
          </button>
          <button className="btn-light" disabled={!changed} onClick={() => { setBands(cur.bands.map((b) => ({ ...b }))); setSource(cur.source); }}>
            ยกเลิกการแก้ไข
          </button>
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-forest font-semibold flex items-center gap-1.5">
            <History size={16} /> ประวัติการเปลี่ยนเกณฑ์ ({db.criteriaHistory.length})
          </summary>
          <ol className="mt-2 space-y-2">
            {[...db.criteriaHistory].reverse().map((c) => (
              <li key={c.version} className="rounded-xl border border-cream-dark p-3 text-sm">
                <div className="font-semibold">
                  เวอร์ชัน {c.version} · {formatThaiDateTime(c.changedAt)} · {c.changedBy}
                </div>
                <div className="text-stone-600">เหตุผล: {c.reason}</div>
                <div className="text-stone-500">{c.bands.map((b) => `${b.min}–${b.max} ${b.label}`).join(' | ')}</div>
              </li>
            ))}
          </ol>
        </details>
      </div>

      <div className="card p-4">
        <h3 className="font-display text-forest-dark flex items-center gap-2 mb-2">
          <MonitorCog size={20} /> คุณภาพกราฟิก 3D
        </h3>
        <div className="flex flex-wrap gap-2">
          {([['auto', 'อัตโนมัติ (ตามอุปกรณ์)'], ['high', 'สูง (เงา + รายละเอียดเต็ม)'], ['low', 'ประหยัด (เหมาะกับมือถือ)']] as const).map(([k, label]) => (
            <button key={k} className={`btn btn-sm ${db.settings.graphicsQuality === k ? 'bg-forest text-white' : 'bg-cream text-forest'}`} onClick={() => apply((d) => ({ ...d, settings: { ...d.settings, graphicsQuality: k } }), 'บันทึกการตั้งค่าแล้ว')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="card p-4">
        <h3 className="font-display text-forest-dark flex items-center gap-2 mb-1">
          <Database size={20} /> สำรองและกู้คืนข้อมูล
        </h3>
        <p className="text-sm text-stone-600 mb-3">
          {cloud.email ? 'ข้อมูลเก็บในฐานข้อมูลกลาง การนำเข้าหรือล้างข้อมูลมีผลกับทุกเครื่องที่ใช้บัญชี Admin' : 'ข้อมูลเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น เข้าสู่ระบบเพื่อบันทึกลงฐานข้อมูลกลาง'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => { exportJSON(db); toast('ส่งออกไฟล์สำรองแล้ว'); }}>
            <FileJson size={18} /> ส่งออก JSON
          </button>
          <button className="btn-light" onClick={() => fileRef.current?.click()}>
            <Upload size={18} /> นำเข้า JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = '';
            }}
          />
          <button
            className="btn-danger"
            onClick={async () => {
              const r = await confirm({ title: 'ล้างข้อมูลทั้งหมด?', danger: true, typeToConfirm: 'ลบทั้งหมด', confirmText: 'ล้างข้อมูล', message: <p>ผู้ป่วย ผลประเมิน เหรียญ และประวัติทั้งหมด{cloud.email ? 'ในฐานข้อมูลกลาง (ทุกเครื่อง)' : 'ในเครื่องนี้'}จะถูกลบ กรุณาส่งออก JSON ก่อน</p> });
              if (r.ok) {
                replaceDb(emptyDb());
                toast('ล้างข้อมูลแล้ว');
              }
            }}
          >
            <Trash2 size={18} /> ล้างข้อมูลทั้งหมด
          </button>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="font-display text-forest-dark flex items-center gap-2 mb-2">
          <History size={20} /> ประวัติการใช้งาน (Audit log)
        </h3>
        {db.audit.length === 0 ? (
          <p className="text-sm text-stone-500">ยังไม่มีรายการ</p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <tbody>
                {[...db.audit].reverse().slice(0, 200).map((a) => (
                  <tr key={a.id} className="border-t border-cream-dark align-top">
                    <td className="p-1.5 whitespace-nowrap text-stone-500">{formatThaiDateTime(a.ts)}</td>
                    <td className="p-1.5 font-semibold">{a.action}</td>
                    <td className="p-1.5">{a.patientId}</td>
                    <td className="p-1.5 text-stone-600 break-all">{a.detail}</td>
                    <td className="p-1.5 text-stone-500">{a.by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
