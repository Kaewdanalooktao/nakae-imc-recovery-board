import { BarChart3, Gamepad2, GraduationCap, LogIn, Map as MapIcon, Users } from 'lucide-react';
import { SceneCanvas } from '../components/SceneCanvas';
import { PRODUCT_TH, TAGLINE } from '../components/Layout';
import { navigate, useStore } from '../data/store';
import { WelcomeStage } from '../three/Stages';
import { defaultCharacter } from '../game/characters';

function Crest() {
  return (
    <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-lg shrink-0" aria-hidden>
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF1B8" />
          <stop offset="0.5" stopColor="#FFC857" />
          <stop offset="1" stopColor="#C4891A" />
        </linearGradient>
      </defs>
      {/* laurel */}
      {Array.from({ length: 7 }).map((_, i) => (
        <g key={i}>
          <ellipse cx={60 - 44 * Math.cos((i * Math.PI) / 9 + 0.35)} cy={66 + 40 * Math.sin((i * Math.PI) / 9 + 0.35) - 30} rx="7" ry="3.5" fill="#48A673" transform={`rotate(${-60 + i * 20} ${60 - 44 * Math.cos((i * Math.PI) / 9 + 0.35)} ${66 + 40 * Math.sin((i * Math.PI) / 9 + 0.35) - 30})`} />
          <ellipse cx={60 + 44 * Math.cos((i * Math.PI) / 9 + 0.35)} cy={66 + 40 * Math.sin((i * Math.PI) / 9 + 0.35) - 30} rx="7" ry="3.5" fill="#48A673" transform={`rotate(${60 - i * 20} ${60 + 44 * Math.cos((i * Math.PI) / 9 + 0.35)} ${66 + 40 * Math.sin((i * Math.PI) / 9 + 0.35) - 30})`} />
        </g>
      ))}
      <circle cx="60" cy="58" r="34" fill="url(#cg)" stroke="#7D4D2A" strokeWidth="4" />
      <circle cx="60" cy="58" r="26" fill="#2F855A" stroke="#FFF1B8" strokeWidth="2" />
      <path d="M60 38l5.6 11.4 12.6 1.8-9.1 8.9 2.1 12.5L60 66.7l-11.2 5.9 2.1-12.5-9.1-8.9 12.6-1.8z" fill="url(#cg)" stroke="#7D4D2A" strokeWidth="1.5" />
    </svg>
  );
}

export function WelcomeScreen() {
  const { db, cloud } = useStore();
  const last = cloud.email && db.settings.lastPatientId ? db.patients.find((p) => p.patientId === db.settings.lastPatientId) : null;
  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#BFE6F7]">
      <SceneCanvas camera={{ position: [0, 8.5, 21], fov: 40 }} fallback={<div className="absolute inset-0 bg-gradient-to-b from-sky to-[#FFE3B0]" />}>
        <WelcomeStage settings={last?.characterSettings ?? defaultCharacter()} />
      </SceneCanvas>

      {/* readability vignettes */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#1b4f33]/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#1b4f33]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-0 cover-motes" />

      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-4 pt-5 pb-6 sm:pt-8 sm:pb-10">
        {/* Title lockup */}
        <div className="flex flex-col items-center text-center title-drop">
          <div className="flex items-center gap-3 sm:gap-4">
            <Crest />
            <div className="text-left leading-none">
              <div className="title-gold text-[44px] sm:text-[72px]">NAKAE IMC</div>
              <div className="ribbon mt-1 sm:mt-2">
                <span className="text-base sm:text-[24px]">RECOVERY BOARD</span>
              </div>
            </div>
          </div>
          <div className="mt-3 sm:mt-4 rounded-full bg-cream/95 border-2 border-gold px-4 sm:px-6 py-1 sm:py-1.5 shadow-lg">
            <span className="font-display text-forest-dark text-base sm:text-xl">{PRODUCT_TH}</span>
          </div>
          <p className="mt-2 sm:mt-3 max-w-xl rounded-full bg-[#1b4f33]/45 px-4 py-0.5 text-white text-sm sm:text-base font-medium tagline-shadow">“{TAGLINE}”</p>
        </div>

        {/* Actions */}
        <div className="pointer-events-auto flex flex-col items-center gap-3 w-full max-w-md menu-rise">
          <button className="btn-start w-full" onClick={() => navigate('/quiz')}>
            <Gamepad2 size={28} /> เล่นเกมตอบคำถาม IMC
          </button>
          <div className="flex gap-3 w-full">
            <button className="btn-primary flex-1 min-h-[52px] !px-2" onClick={() => navigate('/map')}>
              <MapIcon size={19} /> ดูแผนที่เกม
            </button>
            <button className="btn-primary flex-1 min-h-[52px] !px-2" onClick={() => navigate('/training')}>
              <GraduationCap size={20} /> อบรม อสม. อสพ. CG
            </button>
          </div>
          {cloud.email ? (
            <div className="flex gap-3 w-full">
              <button className="btn-light flex-1 !px-2" onClick={() => navigate(last ? `/patient/${last.patientId}/map` : '/patients')}>
                <Users size={18} /> {last ? `ผู้ป่วย ${last.patientId}` : 'ผู้ป่วย'}
              </button>
              <button className="btn-light flex-1 !px-2" onClick={() => navigate('/dashboard')}>
                <BarChart3 size={18} /> Dashboard
              </button>
            </div>
          ) : (
            <button className="btn-light w-full" onClick={() => navigate('/account')}>
              <LogIn size={18} /> สำหรับ Admin
            </button>
          )}
          <p className="text-white/85 text-xs tagline-shadow">โรงพยาบาลนาแก · จังหวัดนครพนม · Intermediate Care</p>
        </div>
      </div>
    </div>
  );
}
