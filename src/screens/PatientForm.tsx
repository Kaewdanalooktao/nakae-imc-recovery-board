import { useState } from 'react';
import { Save } from 'lucide-react';
import { Field, Modal } from '../components/ui';
import { useStore } from '../data/store';
import { PATIENT_IDS, addPatient, todayISO, updatePatient, validatePatient, type PatientInput } from '../data/operations';
import { defaultCharacter } from '../game/characters';
import type { Patient } from '../types';

export function PatientForm({ open, onClose, editing, presetId, onSaved }: { open: boolean; onClose: () => void; editing?: Patient | null; presetId?: string; onSaved?: (id: string, isNew: boolean) => void }) {
  const { db, apply } = useStore();
  const free = PATIENT_IDS.filter((id) => !db.patients.some((p) => p.patientId === id));
  const [form, setForm] = useState<PatientInput>(() =>
    editing
      ? { ...editing }
      : {
          patientId: presetId ?? free[0] ?? '',
          hospital: '',
          diagnosis: '',
          symptoms: '',
          onsetDate: '',
          dischargeDate: '',
          followupStartDate: todayISO(),
          followupEndDate: '',
          initialADL: null,
          characterSettings: defaultCharacter(),
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const isNew = !editing;
  const baselineLocked = !!editing && editing.initialADLSource === 'round1' && db.assessments.some((a) => a.patientId === editing.patientId);

  const set = <K extends keyof PatientInput>(k: K, v: PatientInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (saving) return;
    const e = validatePatient(form, db, isNew);
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const ok = apply(
      (d) => (isNew ? addPatient(d, form, db.settings.lastAssessor || 'ผู้ใช้') : updatePatient(d, form, db.settings.lastAssessor || 'ผู้ใช้')),
      isNew ? `ลงทะเบียน ${form.patientId} สำเร็จ` : `บันทึกข้อมูล ${form.patientId} สำเร็จ`,
    );
    setSaving(false);
    if (ok) {
      onSaved?.(form.patientId, isNew);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={isNew ? 'ลงทะเบียนผู้ป่วย IMC' : `แก้ไขข้อมูล ${form.patientId}`}
      footer={
        <>
          <button className="btn-light" onClick={onClose}>
            ยกเลิก
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            <Save size={18} /> บันทึก
          </button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="1. Patient ID" required error={errors.patientId}>
          <select className="input" value={form.patientId} disabled={!isNew} onChange={(e) => set('patientId', e.target.value)}>
            {(isNew ? free : [form.patientId]).map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </Field>
        <Field label="2. โรงพยาบาลแม่ข่าย" required error={errors.hospital}>
          <input className="input" value={form.hospital} onChange={(e) => set('hospital', e.target.value)} placeholder="เช่น รพ.นครพนม" list="hospitals" />
          <datalist id="hospitals">
            <option>โรงพยาบาลนครพนม</option>
            <option>โรงพยาบาลสกลนคร</option>
            <option>โรงพยาบาลมุกดาหาร</option>
          </datalist>
        </Field>
        <Field label="3. การวินิจฉัยโรค" required error={errors.diagnosis}>
          <input className="input" value={form.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} placeholder="เช่น Stroke, TBI, SCI, Hip fracture" list="dx" />
          <datalist id="dx">
            <option>Stroke (Ischemic)</option>
            <option>Stroke (Hemorrhagic)</option>
            <option>Traumatic Brain Injury</option>
            <option>Spinal Cord Injury</option>
            <option>Fracture of hip</option>
          </datalist>
        </Field>
        <Field label="4. ลักษณะอาการ" error={errors.symptoms}>
          <input className="input" value={form.symptoms} onChange={(e) => set('symptoms', e.target.value)} placeholder="เช่น อ่อนแรงซีกขวา พูดไม่ชัด" />
        </Field>
        <Field label="5. วันที่เริ่มป่วย" required error={errors.onsetDate}>
          <input type="date" className="input" value={form.onsetDate} max={todayISO()} onChange={(e) => set('onsetDate', e.target.value)} />
        </Field>
        <Field label="6. วันที่ D/C" error={errors.dischargeDate}>
          <input type="date" className="input" value={form.dischargeDate} onChange={(e) => set('dischargeDate', e.target.value)} />
        </Field>
        <Field label="7. วันเริ่มต้นติดตาม" required error={errors.followupStartDate}>
          <input type="date" className="input" value={form.followupStartDate} onChange={(e) => set('followupStartDate', e.target.value)} />
        </Field>
        <Field label="8. วันที่สิ้นสุดการติดตาม" error={errors.followupEndDate} hint="เว้นว่างได้หากยังไม่ทราบ">
          <input type="date" className="input" value={form.followupEndDate} onChange={(e) => set('followupEndDate', e.target.value)} />
        </Field>
        <Field
          label="9. คะแนน ADL เริ่มต้น (0–20)"
          error={errors.initialADL}
          hint={baselineLocked ? 'ล็อกไว้ – ใช้คะแนนจากการประเมินครั้งที่ 1' : 'กรอกได้หากมีผลจากใบส่งตัว หากเว้นว่าง ระบบจะใช้ผลประเมินครั้งที่ 1'}
        >
          <input
            type="number"
            min={0}
            max={20}
            step={1}
            className="input"
            disabled={baselineLocked}
            value={form.initialADL ?? ''}
            onChange={(e) => set('initialADL', e.target.value === '' ? null : Number(e.target.value))}
          />
        </Field>
        <Field label="10. คะแนน ADL ปัจจุบัน" hint="คำนวณอัตโนมัติจากผลประเมินล่าสุด (แก้ไขด้วยมือไม่ได้)">
          <input className="input bg-cream" disabled value={editing?.currentADL ?? form.initialADL ?? 'ยังไม่มีผล'} />
        </Field>
      </div>
    </Modal>
  );
}
