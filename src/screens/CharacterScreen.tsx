import { useState } from 'react';
import { Accessibility, Check, Map as MapIcon, Save } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { SceneCanvas } from '../components/SceneCanvas';
import { navigate, useStore } from '../data/store';
import { updateCharacter } from '../data/operations';
import { DEVICES, HAIR_COLORS, HAIR_STYLES, PANTS_COLORS, PRESETS, SHIRT_COLORS, SKIN_TONES } from '../game/characters';
import { ACTION_LABELS, type CharAction } from '../three/Character';
import { PreviewStage } from '../three/Stages';
import type { CharacterSettings, Patient } from '../types';

function Swatches({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            aria-label={c}
            className={`w-9 h-9 rounded-full border-2 flex items-center justify-center ${value === c ? 'border-forest ring-4 ring-mint' : 'border-white shadow'}`}
            style={{ background: c }}
          >
            {value === c && <Check size={16} className="mix-blend-difference text-white" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CharacterScreen({ patient }: { patient: Patient }) {
  const { apply } = useStore();
  const [s, setS] = useState<CharacterSettings>(patient.characterSettings);
  const [action, setAction] = useState<CharAction>('wave');
  const set = <K extends keyof CharacterSettings>(k: K, v: CharacterSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(patient.characterSettings);

  const save = (goMap = false) => {
    if (apply((d) => updateCharacter(d, patient.patientId, s), 'บันทึกตัวละครแล้ว') && goMap) navigate(`/patient/${patient.patientId}/map`);
  };

  return (
    <div>
      <PageTitle
        title="ออกแบบตัวละคร"
        sub={`ผู้ป่วย ${patient.patientId} – เลือกตัวละคร ทรงผม สีเสื้อ และอุปกรณ์ช่วยเดิน`}
        actions={
          <>
            <button className="btn-light" onClick={() => save(false)} disabled={!dirty}>
              <Save size={18} /> บันทึก
            </button>
            <button className="btn-gold" onClick={() => save(true)}>
              <MapIcon size={18} /> บันทึกและไปที่แผนที่
            </button>
          </>
        }
      />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4">
        <div className="card overflow-hidden lg:sticky lg:top-36 self-start">
          <div className="relative h-[340px] sm:h-[440px] bg-gradient-to-b from-sky/70 to-cream">
            <SceneCanvas camera={{ position: [2.2, 2.0, 4.2], fov: 38 }}>
              <PreviewStage settings={s} action={action} />
            </SceneCanvas>
            <div className="absolute top-2 left-2 chip bg-white/90 text-forest">ลากเพื่อหมุนดูรอบตัว</div>
          </div>
          <div className="p-3 border-t border-cream-dark">
            <div className="label">ทดลอง Animation</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ACTION_LABELS) as CharAction[]).map((a) => (
                <button key={a} onClick={() => setAction(a)} className={`btn btn-sm ${action === a ? 'bg-forest text-white' : 'bg-cream text-forest hover:bg-mint-light'}`}>
                  {a === 'walk' && s.device === 'wheelchair' ? 'เข็นรถเข็น' : a === 'walk' && s.device === 'walker' ? 'เดินด้วย Walker' : ACTION_LABELS[a]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="label">ตัวละครต้นแบบ</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setS((x) => ({ ...p.settings, device: x.device }))}
                  className={`rounded-xl p-3 text-left border-2 transition ${s.preset === p.id ? 'border-forest bg-mint-light' : 'border-cream-dark bg-white hover:border-mint'}`}
                >
                  <div className="flex gap-1 mb-1">
                    <span className="w-4 h-4 rounded-full" style={{ background: p.settings.shirtColor, border: '1px solid #ddd' }} />
                    <span className="w-4 h-4 rounded-full" style={{ background: p.settings.hairColor, border: '1px solid #ddd' }} />
                  </div>
                  <div className="font-display text-forest-dark text-sm">{p.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="label">เพศ</div>
                <div className="flex gap-2">
                  {(['male', 'female'] as const).map((g) => (
                    <button key={g} onClick={() => set('gender', g)} className={`btn btn-sm flex-1 ${s.gender === g ? 'bg-forest text-white' : 'bg-cream text-forest'}`}>
                      {g === 'male' ? 'ชาย' : 'หญิง'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="label">ทรงผม</div>
                <select className="input" value={s.hairStyle} onChange={(e) => set('hairStyle', e.target.value as CharacterSettings['hairStyle'])}>
                  {HAIR_STYLES.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Swatches label="สีเสื้อ" colors={SHIRT_COLORS} value={s.shirtColor} onChange={(c) => set('shirtColor', c)} />
            <Swatches label="สีกางเกง / กระโปรง" colors={PANTS_COLORS} value={s.pantsColor} onChange={(c) => set('pantsColor', c)} />
            <Swatches label="สีผม" colors={HAIR_COLORS} value={s.hairColor} onChange={(c) => set('hairColor', c)} />
            <Swatches label="สีผิว" colors={SKIN_TONES} value={s.skinTone} onChange={(c) => set('skinTone', c)} />
            <div className="flex flex-wrap gap-2">
              {([['glasses', 'แว่นตา'], ['mustache', 'หนวด'], ['backpack', 'เป้สะพายหลัง'], ['cape', 'ผ้าคลุมฮีโร่'], ['pet', 'ช้างน้อยคู่หู']] as const).map(([k, label]) => {
                const on = k === 'pet' ? s.pet !== false : s[k];
                return (
                  <label key={k} className={`btn btn-sm cursor-pointer ${on ? 'bg-forest text-white' : 'bg-cream text-forest'}`}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={(e) => set(k, e.target.checked)} />
                    {on && <Check size={14} />} {label}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="card p-4">
            <div className="label flex items-center gap-2">
              <Accessibility size={18} /> อุปกรณ์ช่วยเดิน
            </div>
            <p className="text-xs text-stone-500 mb-2">
              ผู้ดูแลเลือกเองตามสภาพการเคลื่อนไหวจริงของผู้ป่วย – ระบบไม่กำหนดอัตโนมัติจากคะแนน ADL
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DEVICES.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    set('device', d.id);
                    setAction('walk');
                  }}
                  className={`rounded-xl p-2.5 border-2 text-center transition ${s.device === d.id ? 'border-forest bg-mint-light' : 'border-cream-dark bg-white hover:border-mint'}`}
                >
                  <div className="font-display text-sm text-forest-dark">{d.name}</div>
                  <div className="text-[11px] text-stone-500">{d.en}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
