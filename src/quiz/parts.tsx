import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, Clock, Trophy, X } from 'lucide-react';
import { Confetti } from '../components/ui';
import { STATIONS } from '../game/stations';
import { AVATARS } from './avatars';
import { TIME_LIMIT, type Answer, type Asked, type Standing } from './engine';
import { TOPIC_LABEL, byId } from './questions';

export const NOTE = 'เนื้อหาเป็นความรู้ทั่วไป การดูแลผู้ป่วยแต่ละคนให้ยึดตามทีมที่ดูแล เหตุฉุกเฉินโทร 1669';
const LETTER = ['ก', 'ข', 'ค', 'ง'];
export function Face({ id, size = 40 }: { id: string; size?: number }) {
  const a = AVATARS[id] ?? AVATARS.grandpa;
  return <span className="inline-flex shrink-0 rounded-full overflow-hidden border-2 bg-cream items-end justify-center" style={{ width: size, height: size, borderColor: a.color }}><img src={a.img} alt="" className="w-full h-full object-cover object-top" /></span>;
}

export function QuestionCard({ asked, no, total, chosen, revealed, timed, head, foot, hideAnswer = false, onPick }: {
  asked: Asked; no: number; total: number; chosen: number | null; revealed: boolean; timed?: boolean; head?: ReactNode; foot?: ReactNode; hideAnswer?: boolean;
  onPick: (choice: number, ms: number) => void;
}) {
  const start = useRef(performance.now());
  const [left, setLeft] = useState(TIME_LIMIT);
  const pick = useRef(onPick);
  pick.current = onPick;
  const open = chosen === null && !revealed;
  useEffect(() => {
    if (!timed || !open) return;
    const t = setInterval(() => {
      const ms = performance.now() - start.current;
      setLeft(Math.max(0, TIME_LIMIT - ms / 1000));
      if (ms >= TIME_LIMIT * 1000) { clearInterval(t); pick.current(-1, TIME_LIMIT * 1000); }
    }, 200);
    return () => clearInterval(t);
  }, [timed, open]);
  const right = asked.order.indexOf(0);
  const ok = chosen !== null && chosen === right;
  return (
    <section className="card p-4 sm:p-6" aria-label={`ข้อ ${no} จาก ${total}`}>
      {head}
      <div className="flex items-center gap-2 text-sm mb-2">
        <span className="chip bg-forest text-white text-sm">ข้อ {no}/{total}</span>
        <span className="text-stone-600">{TOPIC_LABEL[asked.q.topic]}</span>
        {timed && <span className={`ml-auto flex items-center gap-1 font-display tabular-nums ${left <= 8 && open ? 'text-[#B83232]' : 'text-stone-600'}`}><Clock size={17} /> {Math.ceil(left)} วินาที</span>}
      </div>
      <h2 className="text-xl sm:text-2xl text-forest-dark mb-4">{asked.q.q}</h2>
      <div className="grid gap-2.5">
        {asked.order.map((o, k) => {
          const show = revealed && !hideAnswer;
          const cls = show && k === right ? 'is-right' : show && k === chosen ? 'is-wrong' : k === chosen ? 'is-picked' : '';
          return (
            <button key={k} className={`quiz-opt ${cls}`} disabled={!open} onClick={() => onPick(k, performance.now() - start.current)}>
              <span className="quiz-letter">{show && k === right ? <Check size={18} /> : show && k === chosen ? <X size={18} /> : LETTER[k]}</span>
              <span>{asked.q.options[o]}</span>
            </button>
          );
        })}
      </div>
      {revealed && !hideAnswer && (
        <div className={`mt-4 rounded-xl p-4 slide-up ${ok ? 'bg-mint-light' : 'bg-[#FFF0D6]'}`} role="status">
          <div className="font-display text-lg text-forest-dark">{ok ? 'ถูกต้อง เก่งมาก' : chosen === -1 || chosen === null ? 'หมดเวลา คำตอบอยู่ด้านบน' : 'ยังไม่ใช่ ลองจำคำตอบนี้ไว้'}</div>
          <p>{asked.q.why}</p>
          <p className="text-sm text-stone-600 mt-1">ที่มา: {asked.q.src}</p>
        </div>
      )}
      {foot && <div className="mt-4">{foot}</div>}
    </section>
  );
}
export const NextBtn = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button className="btn-gold w-full min-h-[52px] text-lg" onClick={onClick} autoFocus>{children} <ArrowRight size={20} /></button>
);

export function ScoreList({ rows, meId, active, status, per }: { rows: Standing[]; meId?: string; active?: string; per: number; status?: (id: string) => ReactNode }) {
  return (
    <ol className="grid grid-cols-2 lg:grid-cols-1 gap-2">
      {rows.map((r) => (
        <li key={r.player.id} className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border-2 min-w-0 ${active === r.player.id ? 'border-gold bg-gold/20' : 'border-transparent bg-white/80'}`}>
          <Face id={r.player.avatar} size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="font-display truncate">{r.player.name}{meId === r.player.id && rows.length > 1 ? ' (คุณ)' : ''}</div>
            <div className="text-xs text-stone-600 truncate">ถูก {r.correct}/{per} · ด่าน {r.pos}</div>
          </div>
          {status?.(r.player.id)}
        </li>
      ))}
    </ol>
  );
}

export function Results({ rows, meId, per, log, deck, actions }: { rows: Standing[]; meId?: string; per: number; log: Answer[]; deck: Asked[]; actions: ReactNode }) {
  const me = rows.find((r) => r.player.id === meId);
  const solo = rows.length === 1;
  const top = rows[0];
  const wrong = [...new Set(log.filter((a) => !a.ok && (!meId || a.pid === meId)).map((a) => deck[a.qi]?.q.id).filter(Boolean))].map((id) => byId(id as string));
  const glad = solo ? top.correct >= per * 0.6 : !meId || top.player.id === meId;
  const podium = [rows[1], rows[0], rows[2]].filter(Boolean);
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {glad && <Confetti />}
      <div className="card p-5 sm:p-7 text-center">
        <Trophy size={44} className="mx-auto text-gold-dark" />
        <h1 className="text-2xl sm:text-3xl text-forest-dark mt-1">
          {solo ? `ตอบถูก ${top.correct} จาก ${per} ข้อ` : me ? (me.rank === 1 ? 'คุณชนะ ยินดีด้วย' : `คุณได้อันดับ ${me.rank}`) : `${top.player.name} ชนะ ยินดีด้วย`}
        </h1>
        <p className="text-stone-700">{solo ? `เดินทางถึงด่าน ${top.pos} ${STATIONS[top.pos].name}` : `คะแนนเท่ากันตัดสินจากเวลาที่ใช้ตอบถูก`}</p>
        {solo ? <div className="mt-4 flex justify-center"><Face id={top.player.avatar} size={120} /></div> : (
          <div className="mt-6 flex items-end justify-center gap-3 sm:gap-6">
            {podium.map((r) => (
              <div key={r.player.id} className="w-24 sm:w-32 flex flex-col items-center">
                <Face id={r.player.avatar} size={r.rank === 1 ? 88 : 64} />
                <div className="font-display mt-1 w-full truncate">{r.player.name}</div>
                <div className={`w-full rounded-t-xl font-display flex flex-col items-center justify-center ${r.rank === 1 ? 'bg-gold h-24 text-brown-dark' : r.rank === 2 ? 'bg-mint h-16 text-forest-dark' : 'bg-cream-dark h-14 text-brown-dark'}`}>
                  <span className="text-2xl leading-none">{r.rank}</span><span className="text-sm">ถูก {r.correct}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {rows.length > 3 && <div className="mt-4 text-left"><ScoreList rows={rows.slice(3)} meId={meId} per={per} /></div>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
      </div>
      {wrong.length > 0 && (
        <div className="card p-5">
          <h2 className="text-xl text-forest-dark mb-2">ทบทวนข้อที่พลาด {wrong.length} ข้อ</h2>
          <ul className="divide-y divide-cream-dark">
            {wrong.map((q) => <li key={q.id} className="py-3"><div className="font-semibold">{q.q}</div><div className="text-forest-dark flex gap-1.5"><Check size={19} className="shrink-0 mt-1" /> {q.options[0]}</div><p className="text-stone-700 text-sm">{q.why}</p></li>)}
          </ul>
        </div>
      )}
      <p className="text-sm text-stone-600 text-center">{NOTE}</p>
    </div>
  );
}
