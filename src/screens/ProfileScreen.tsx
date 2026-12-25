import { useState } from 'react';
import { Edit3, Palette } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { SceneCanvas } from '../components/SceneCanvas';
import { BandChip, formatThaiDate } from '../components/ui';
import { navigate } from '../data/store';
import type { PatientView } from '../data/selectors';
import { STATUS_LABEL } from '../data/operations';
import { deviceName, presetName } from '../game/characters';
import { PreviewStage } from '../three/Stages';
import { PatientForm } from './PatientForm';
import { Delta } from './JourneyScreen';

export function ProfileScreen({ view }: { view: PatientView }) {
  const p = view.patient;
  const [edit, setEdit] = useState(false);
  const rows: [string, string][] = [
    ['โรงพยาบาลแม่ข่าย', p.hospital],
    ['การวินิจฉัยโรค', p.diagnosis],
    ['ลักษณะอาการ', p.symptoms || '-'],
    ['วันที่เริ่มป่วย', formatThaiDate(p.onsetDate)],
    ['วันที่ D/C', formatThaiDate(p.dischargeDate)],
    ['วันเริ่มต้นติดตาม', formatThaiDate(p.followupStartDate)],
    ['วันที่สิ้นสุดการติดตาม', formatThaiDate(p.followupEndDate)],
    ['สถานะการติดตาม', STATUS_LABEL[view.status]],
  ];
  return (
    <div>
      <PageTitle
        title={`โปรไฟล์ผู้ป่วย ${p.patientId}`}
        actions={
          <button className="btn-light" onClick={() => setEdit(true)}>
            <Edit3 size={18} /> แก้ไขข้อมูล
          </button>
        }
      />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card overflow-hidden">
          <div className="relative h-64 bg-gradient-to-b from-sky/70 to-cream">
            <SceneCanvas camera={{ position: [2, 1.8, 4], fov: 38 }}>
              <PreviewStage settings={p.characterSettings} action="idle" />
            </SceneCanvas>
          </div>
          <div className="p-4">
            <div className="font-display text-forest-dark">{presetName(p.characterSettings.preset)}</div>
            <div className="text-sm text-stone-600">อุปกรณ์ช่วยเดิน: {deviceName(p.characterSettings.device)}</div>
            <div className="text-sm text-stone-600">
              Lv.{view.level.level} {view.level.name} · เหรียญ {view.reward.earnedCoins}/20
            </div>
            <button className="btn-gold btn-sm w-full mt-3" onClick={() => navigate(`/patient/${p.patientId}/character`)}>
              <Palette size={16} /> ปรับแต่งตัวละคร
            </button>
          </div>
        </div>
        <div className="card p-4 lg:col-span-2">
          <h3 className="font-display text-forest-dark mb-3">ข้อมูลผู้ป่วย</h3>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            {rows.map(([k, v]) => (
              <div key={k} className="border-b border-cream-dark pb-1.5">
                <dt className="text-xs text-stone-500">{k}</dt>
                <dd className="text-[15px]">{v}</dd>
              </div>
            ))}
          </dl>
          <h3 className="font-display text-forest-dark mt-5 mb-3">สรุปการฟื้นฟู (ข้อมูลคลินิก)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ADL เริ่มต้น</div>
              <div className="font-display text-2xl text-forest">{p.initialADL ?? '–'}</div>
              <div className="text-[11px] text-stone-400">{p.initialADLSource === 'registration' ? 'จากใบส่งตัว' : p.initialADLSource === 'round1' ? 'จากครั้งที่ 1' : ''}</div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ADL ปัจจุบัน</div>
              <div className="font-display text-2xl text-forest">{p.currentADL ?? '–'}</div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">เปลี่ยนแปลง</div>
              <div className="font-display text-2xl">
                <Delta v={view.change} />
              </div>
            </div>
            <div className="rounded-xl bg-cream p-2">
              <div className="text-xs text-stone-500">ประเมินแล้ว</div>
              <div className="font-display text-2xl text-forest">{view.assessments.length}/20</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-stone-600">ระดับการพึ่งพาปัจจุบัน:</span>
            <BandChip band={view.band} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary btn-sm" onClick={() => navigate(`/patient/${p.patientId}/journey`)}>
              ดูประวัติการฟื้นฟู
            </button>
            <button className="btn-light btn-sm" onClick={() => navigate(`/report?patient=${p.patientId}`)}>
              รายงานรายบุคคล
            </button>
          </div>
        </div>
      </div>
      {edit && <PatientForm open editing={p} onClose={() => setEdit(false)} />}
    </div>
  );
}
