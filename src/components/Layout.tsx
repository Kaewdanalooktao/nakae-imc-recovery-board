import type { ReactNode } from 'react';
import { Cloud, CloudOff, LogIn, RefreshCw } from 'lucide-react';
import { Award, BarChart3, ClipboardList, Coins, FileText, Gamepad2, GraduationCap, Home, Map, Settings, User, Users } from 'lucide-react';
import { navigate, useStore } from '../data/store';

export const PRODUCT_EN = 'NAKAE IMC RECOVERY BOARD';
export const PRODUCT_TH = 'บอร์ดเกมส์ IMC ฟื้นฟูเติมใจ ไทนาแก';
export const TAGLINE = 'ทุกก้าวคือความหวัง ทุกเหรียญคือความพยายาม ทุกการฟื้นฟูคือความสำเร็จ';

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <div className="rounded-2xl bg-gold flex items-center justify-center shrink-0" style={{ width: size, height: size, boxShadow: '0 4px 0 #c4891a' }}>
      <svg viewBox="0 0 64 64" width={size * 0.7} height={size * 0.7}>
        <path d="M32 6l7 14 15 2-11 11 3 15-14-7-14 7 3-15L10 22l15-2z" fill="#2F855A" />
        <circle cx="32" cy="30" r="7" fill="#FFF5DF" />
      </svg>
    </div>
  );
}

/** Where the records are being kept, always visible. */
function CloudChip() {
  const { cloud } = useStore();
  const off = cloud.status === 'offline';
  const busy = cloud.status === 'saving' || cloud.status === 'connecting';
  const text = !cloud.email ? 'Admin' : off ? `รอส่ง ${cloud.waiting}` : busy ? 'กำลังบันทึก' : 'บันทึกแล้ว';
  const Icon = !cloud.email ? LogIn : off ? CloudOff : busy ? RefreshCw : Cloud;
  return (
    <button onClick={() => navigate('/account')} className={`btn btn-sm shrink-0 border ${off ? 'border-gold-dark bg-gold/30 text-brown-dark' : 'border-mint bg-white text-forest'}`} aria-label={`ฐานข้อมูล: ${text}`}>
      <Icon size={17} className={busy ? 'animate-spin' : ''} /> {text}
    </button>
  );
}

const PATIENT_TABS = [
  { key: 'map', label: 'แผนที่', icon: Map },
  { key: 'assess', label: 'ประเมิน ADL', icon: ClipboardList },
  { key: 'journey', label: 'เหรียญ', icon: Coins },
  { key: 'achievements', label: 'รางวัล', icon: Award },
  { key: 'profile', label: 'โปรไฟล์', icon: User },
];

const MAIN = [
  { path: '/patients', label: 'ผู้ป่วย', icon: Users, match: ['patients', 'patient'] },
  { path: '/dashboard', label: 'Dashboard', icon: BarChart3, match: ['dashboard'] },
  { path: '/report', label: 'รายงาน', icon: FileText, match: ['report'] },
  { path: '/settings', label: 'ตั้งค่า', icon: Settings, match: ['settings'] },
];

/** What visitors see: nothing here touches patient records. */
const VISITOR = [
  { path: '/quiz', label: 'เกมตอบคำถาม', icon: Gamepad2, match: ['quiz'] },
  { path: '/map', label: 'แผนที่เกม', icon: Map, match: ['map'] },
  { path: '/training', label: 'ฝึกอบรม', icon: GraduationCap, match: ['training'] },
];

export function Layout({ route, children, fullBleed = false }: { route: string[]; children: ReactNode; fullBleed?: boolean }) {
  const { db, cloud } = useStore();
  const nav = cloud.email && !VISITOR.some((m) => m.match.includes(route[0])) ? MAIN : VISITOR;
  const patientId = cloud.email && route[0] === 'patient' ? route[1] : null;
  const tab = route[2];
  const patient = patientId ? db.patients.find((p) => p.patientId === patientId) : null;

  return (
    <div className={`flex flex-col ${fullBleed ? 'h-[100dvh]' : 'min-h-[100dvh]'}`}>
      <header className="no-print sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-cream-dark">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="flex items-center gap-2.5 min-w-0 text-left" data-tip="กลับหน้าแรก">
            <Logo />
            <div className="min-w-0 leading-tight">
              <div className="font-display text-forest-dark text-base truncate">{PRODUCT_EN}</div>
              <div className="text-xs sm:text-sm text-brown truncate">{PRODUCT_TH}</div>
            </div>
          </button>
          <nav className="ml-auto hidden md:flex items-center gap-1.5">
            {nav.map((m) => {
              const active = m.match.includes(route[0]);
              return (
                <button key={m.path} onClick={() => navigate(m.path)} className={`btn btn-sm ${active ? 'bg-forest text-white' : 'text-forest hover:bg-mint-light'}`}>
                  <m.icon size={17} /> {m.label}
                </button>
              );
            })}
          </nav>
          <div className="ml-auto md:ml-0"><CloudChip /></div>
        </div>
        {patient && (
          <div className="border-t border-cream-dark bg-white/70">
            <div className="max-w-7xl mx-auto px-2 sm:px-4 flex items-center gap-1 overflow-x-auto py-1.5">
              <span className="chip bg-forest text-white mr-1 shrink-0 text-sm">{patient.patientId}</span>
              {PATIENT_TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => navigate(`/patient/${patient.patientId}/${t.key}`)}
                  className={`btn btn-sm shrink-0 ${tab === t.key ? 'bg-gold text-brown-dark' : 'text-forest hover:bg-mint-light'}`}
                >
                  <t.icon size={16} /> {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>
      <main className={fullBleed ? 'flex-1 relative min-h-0' : 'flex-1 w-full max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-24 md:pb-8'}>{children}</main>
      {!fullBleed && (
        <footer className="no-print hidden md:block text-center text-xs text-stone-500 pb-4">
          “{TAGLINE}” · โรงพยาบาลนาแก จังหวัดนครพนม
        </footer>
      )}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-cream-dark grid grid-flow-col auto-cols-fr" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <button onClick={() => navigate('/')} className={`flex flex-col items-center py-2 text-xs ${route.length === 0 ? 'text-forest' : 'text-stone-500'}`}>
          <Home size={20} /> หน้าแรก
        </button>
        {nav.map((m) => (
          <button key={m.path} onClick={() => navigate(m.path)} className={`flex flex-col items-center py-2 text-xs ${m.match.includes(route[0]) ? 'text-forest font-semibold' : 'text-stone-500'}`}>
            <m.icon size={20} /> {m.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div>
        <h1 className="text-2xl sm:text-3xl text-forest-dark">{title}</h1>
        {sub && <p className="text-stone-600 mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
    </div>
  );
}
