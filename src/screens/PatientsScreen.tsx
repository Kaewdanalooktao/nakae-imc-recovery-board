import { useState } from 'react';
import { ClipboardList, Edit3, Map as MapIcon, Plus, Search, Trash2, User, UserPlus } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { BandChip, CoinIcon, EmptyState } from '../components/ui';
import { navigate, useStore } from '../data/store';
import { useAllViews, type PatientView } from '../data/selectors';
import { MAX_PATIENTS, PATIENT_IDS, STATUS_LABEL, deletePatient } from '../data/operations';
import { MAX_ROUNDS } from '../clinical/barthel';
import { PatientForm } from './PatientForm';
import type { Patient } from '../types';

const STATUS_STYLE = {
  pending: 'bg-sky/40 text-[#2F6E91]',
  active: 'bg-mint text-forest-dark',
  completed: 'bg-gold/40 text-brown-dark',
};

export function PatientsScreen() {
  const { db, apply, confirm } = useStore();
  const views = useAllViews();
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ open: boolean; editing: Patient | null; presetId?: string; key: number }>({ open: false, editing: null, key: 0 });

  const filtered = views.filter((v) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [v.patient.patientId, v.patient.diagnosis, v.patient.hospital, v.patient.symptoms].some((x) => x.toLowerCase().includes(s));
  });

  const openNew = (presetId?: string) => setForm((f) => ({ open: true, editing: null, presetId, key: f.key + 1 }));
  const openEdit = (p: Patient) => setForm((f) => ({ open: true, editing: p, key: f.key + 1 }));

  const remove = async (v: PatientView) => {
    const r = await confirm({
      title: `ลบผู้ป่วย ${v.patient.patientId}?`,
      danger: true,
      confirmText: 'ลบถาวร',
      typeToConfirm: v.patient.patientId,
      message: (
        <p>
          ข้อมูลผู้ป่วย ผลประเมิน ADL <b>{v.assessments.length} ครั้ง</b> และเหรียญทั้งหมดจะถูกลบออกจากอุปกรณ์นี้
          (ระบบจะบันทึกการลบไว้ในประวัติการใช้งาน) แนะนำให้ส่งออกไฟล์สำรองก่อน
        </p>
      ),
    });
    if (r.ok) apply((d) => deletePatient(d, v.patient.patientId, d.settings.lastAssessor || 'ผู้ใช้'), `ลบ ${v.patient.patientId} แล้ว`);
  };

  const select = (id: string, tab = 'map') => {
    apply((d) => ({ ...d, settings: { ...d.settings, lastPatientId: id } }));
    navigate(`/patient/${id}/${tab}`);
  };

  const full = db.patients.length >= MAX_PATIENTS;

  return (
    <div>
      <PageTitle
        title="เลือกผู้ป่วย / Patient Selection"
        sub={`ลงทะเบียนแล้ว ${db.patients.length} จาก ${MAX_PATIENTS} ราย`}
        actions={
          <button className="btn-primary" onClick={() => openNew()} disabled={full} data-tip={full ? 'ครบ 10 รายแล้ว' : 'เพิ่มผู้ป่วยใหม่'}>
            <UserPlus size={18} /> ลงทะเบียนผู้ป่วย
          </button>
        }
      />
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
        <input className="input pl-10" placeholder="ค้นหา: รหัส, การวินิจฉัย, โรงพยาบาล…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {db.patients.length === 0 && (
        <div className="mb-6">
          <EmptyState
            icon={<User size={30} />}
            title="ยังไม่มีผู้ป่วยในระบบ"
            text="เริ่มต้นด้วยการลงทะเบียนผู้ป่วย IMC รายแรก จากนั้นเลือกตัวละครและเริ่มประเมิน Barthel ADL"
            action={
              <button className="btn-gold" onClick={() => openNew('IMC-001')}>
                <Plus size={18} /> ลงทะเบียน IMC-001
              </button>
            }
          />
        </div>
      )}

      {q && filtered.length === 0 && <p className="text-stone-500 mb-4">ไม่พบผู้ป่วยที่ตรงกับ “{q}”</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PATIENT_IDS.map((id) => {
          const v = filtered.find((x) => x.patient.patientId === id);
          const exists = views.some((x) => x.patient.patientId === id);
          if (!v) {
            if (exists || q) return null;
            return (
              <button key={id} onClick={() => openNew(id)} className="rounded-2xl border-2 border-dashed border-mint bg-white/50 p-5 flex items-center gap-3 text-left hover:bg-mint-light/60 transition min-h-[120px]">
                <div className="w-12 h-12 rounded-xl bg-mint-light text-forest flex items-center justify-center">
                  <Plus />
                </div>
                <div>
                  <div className="font-display text-forest-dark">{id}</div>
                  <div className="text-sm text-stone-500">ช่องว่าง – กดเพื่อลงทะเบียน</div>
                </div>
              </button>
            );
          }
          return (
            <div key={id} className="card p-4 flex flex-col gap-3 slide-up">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display text-xl text-forest-dark">{v.patient.patientId}</div>
                  <div className="text-sm text-stone-600 line-clamp-1">{v.patient.diagnosis}</div>
                  <div className="text-xs text-stone-500 line-clamp-1">{v.patient.hospital}</div>
                </div>
                <span className={`chip ${STATUS_STYLE[v.status]}`}>{STATUS_LABEL[v.status]}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-cream p-2">
                  <div className="text-[11px] text-stone-500">ADL ล่าสุด</div>
                  <div className="font-display text-2xl text-forest">{v.patient.currentADL ?? '–'}<span className="text-sm text-stone-400">/20</span></div>
                </div>
                <div className="rounded-xl bg-cream p-2">
                  <div className="text-[11px] text-stone-500">ประเมินแล้ว</div>
                  <div className="font-display text-2xl text-forest">{v.assessments.length}<span className="text-sm text-stone-400">/{MAX_ROUNDS}</span></div>
                </div>
                <div className="rounded-xl bg-cream p-2 flex flex-col items-center">
                  <div className="text-[11px] text-stone-500">เหรียญ</div>
                  <div className="flex items-center gap-1 font-display text-2xl text-brown">
                    <CoinIcon size={20} n="" /> {v.reward.earnedCoins}
                  </div>
                </div>
              </div>
              <BandChip band={v.band} className="self-start" />
              <div className="flex flex-wrap gap-2 mt-auto">
                <button className="btn-gold btn-sm flex-1" onClick={() => select(id)}>
                  <MapIcon size={16} /> เล่น
                </button>
                <button className="btn-primary btn-sm flex-1" onClick={() => select(id, 'assess')} data-tip="ประเมิน Barthel ADL ครั้งถัดไป">
                  <ClipboardList size={16} /> ประเมิน
                </button>
                <button className="btn-light btn-sm" onClick={() => select(id, 'profile')} aria-label="โปรไฟล์" data-tip="โปรไฟล์">
                  <User size={16} />
                </button>
                <button className="btn-light btn-sm" onClick={() => openEdit(v.patient)} aria-label="แก้ไข" data-tip="แก้ไขข้อมูล">
                  <Edit3 size={16} />
                </button>
                <button className="btn-light btn-sm !text-[#E05A5A]" onClick={() => remove(v)} aria-label="ลบ" data-tip="ลบผู้ป่วย">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {form.open && (
        <PatientForm
          key={form.key}
          open
          editing={form.editing}
          presetId={form.presetId}
          onClose={() => setForm((f) => ({ ...f, open: false }))}
          onSaved={(id, isNew) => {
            if (isNew) {
              apply((d) => ({ ...d, settings: { ...d.settings, lastPatientId: id } }));
              navigate(`/patient/${id}/character`);
            }
          }}
        />
      )}
    </div>
  );
}
