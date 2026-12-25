import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Crown, Flame, Footprints, Info, Shield, Star, TrendingUp, X, XCircle } from 'lucide-react';
import { useStore } from '../data/store';
import type { AchievementDef } from '../game/rewards';
import type { CriteriaBand } from '../types';

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="fixed z-[100] top-3 right-3 left-3 sm:left-auto flex flex-col gap-2 items-end pointer-events-none no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto slide-up flex items-start gap-2 rounded-xl px-4 py-3 shadow-lg max-w-sm w-full sm:w-auto border-2 ${
            t.kind === 'success' ? 'bg-forest text-white border-forest-dark' : t.kind === 'error' ? 'bg-[#E05A5A] text-white border-[#a83a3a]' : 'bg-white text-forest border-mint'
          }`}
        >
          {t.kind === 'success' ? <CheckCircle2 size={20} /> : t.kind === 'error' ? <XCircle size={20} /> : <Info size={20} />}
          <span className="text-[15px] flex-1">{t.text}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="ปิด" className="opacity-80 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-forest-dark/40 backdrop-blur-[2px] p-0 sm:p-4 no-print" onMouseDown={onClose}>
      <div
        className={`card pop-in w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92vh] flex flex-col rounded-b-none sm:rounded-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
      >
        <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-2 border-b border-cream-dark">
          <h3 className="text-lg text-forest-dark">{title}</h3>
          <button className="btn-light btn-sm !min-h-[32px] !px-2" onClick={onClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-cream-dark flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog() {
  const { confirmState, closeConfirm } = useStore();
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  useEffect(() => {
    setReason('');
    setTyped('');
  }, [confirmState]);
  if (!confirmState) return null;
  const c = confirmState;
  const ok = (!c.reasonLabel || reason.trim().length > 0) && (!c.typeToConfirm || typed.trim() === c.typeToConfirm);
  return (
    <Modal
      open
      onClose={() => closeConfirm({ ok: false, reason: '' })}
      title={
        <span className="flex items-center gap-2">
          {c.danger ? <AlertTriangle className="text-[#E05A5A]" /> : <Info className="text-forest" />}
          {c.title}
        </span>
      }
      footer={
        <>
          <button className="btn-light" onClick={() => closeConfirm({ ok: false, reason: '' })}>
            ยกเลิก
          </button>
          <button className={c.danger ? 'btn-danger' : 'btn-primary'} disabled={!ok} onClick={() => closeConfirm({ ok: true, reason: reason.trim() })}>
            {c.confirmText ?? 'ยืนยัน'}
          </button>
        </>
      }
    >
      <div className="space-y-3 text-[15px]">
        {c.message}
        {c.reasonLabel && (
          <div>
            <label className="label">{c.reasonLabel} *</label>
            <textarea className="input min-h-[72px] py-2" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </div>
        )}
        {c.typeToConfirm && (
          <div>
            <label className="label">
              พิมพ์ <code className="bg-cream px-1 rounded">{c.typeToConfirm}</code> เพื่อยืนยัน
            </label>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
      </div>
    </Modal>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card p-8 flex flex-col items-center text-center gap-3">
      <div className="w-16 h-16 rounded-2xl bg-mint-light text-forest flex items-center justify-center">{icon}</div>
      <h3 className="text-lg text-forest-dark">{title}</h3>
      {text && <p className="text-stone-600 max-w-md">{text}</p>}
      {action}
    </div>
  );
}

export function BandChip({ band, className = '' }: { band: CriteriaBand | null; className?: string }) {
  if (!band) return <span className={`chip bg-stone-100 text-stone-500 ${className}`}>ยังไม่มีผลประเมิน</span>;
  return (
    <span className={`chip ${className}`} style={{ background: `${band.color}22`, color: band.color, border: `1px solid ${band.color}55` }}>
      {band.label}
    </span>
  );
}

export function CoinIcon({ size = 28, n, spin = false, empty = false }: { size?: number; n?: number | string; spin?: boolean; empty?: boolean }) {
  return (
    <span className={`coin3d inline-flex shrink-0 ${spin ? 'spin' : ''} ${empty ? 'empty' : ''}`} style={{ ['--s' as string]: `${size}px` }}>
      {n ?? '★'}
    </span>
  );
}

const ICONS = { footprints: Footprints, flame: Flame, shield: Shield, star: Star, crown: Crown, trending: TrendingUp };

export function Badge3D({ def, locked, size = 84, shine = false }: { def: AchievementDef; locked?: boolean; size?: number; shine?: boolean }) {
  const I = ICONS[def.icon];
  return (
    <div className={`badge3d ${locked ? 'locked' : ''} ${shine ? 'shine' : ''}`} style={{ ['--c' as string]: def.color, ['--s' as string]: `${size}px` }}>
      <I size={size * 0.46} strokeWidth={2.4} />
    </div>
  );
}

export function StatCard({ icon, label, value, sub, color = '#2F855A', tip }: { icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode; color?: string; tip?: string }) {
  return (
    <div className="card p-4 flex items-center gap-3" data-tip={tip}>
      <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: color, boxShadow: `0 4px 0 ${color}99` }}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-stone-500">{label}</div>
        <div className="font-display text-2xl text-stone-800 leading-tight">{value}</div>
        {sub && <div className="text-xs text-stone-500">{sub}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ value, max, color = '#FFC857' }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="h-4 rounded-full bg-cream-dark/70 overflow-hidden border border-cream-dark" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}, #FFE08A)` }} />
    </div>
  );
}

export function Field({ label, error, children, hint, required }: { label: string; error?: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <div>
      <label className="label">
        {label}
        {required && <span className="text-[#E05A5A]"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-stone-500 mt-1">{hint}</p>}
      {error && <p className="text-xs text-[#E05A5A] mt-1">{error}</p>}
    </div>
  );
}

export function Confetti({ count = 60 }: { count?: number }) {
  const colors = ['#FFC857', '#2F855A', '#A7E8C3', '#A7D8F0', '#E8A0BF', '#F08C3C'];
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 0.8, dur: 2.2 + Math.random() * 1.8, c: colors[i % colors.length], r: Math.random() * 360 })),
  );
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-[90]">
      {pieces.map((p, i) => (
        <span key={i} className="confetti" style={{ left: `${p.left}%`, background: p.c, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.r}deg)` }} />
      ))}
    </div>
  );
}

export function formatThaiDate(iso: string) {
  if (!iso) return '-';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

export function formatThaiDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}
