import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Check, CheckCircle2, ClipboardCheck, GraduationCap, HeartHandshake, Home, RefreshCw, Stethoscope, X } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { Confetti, ProgressBar } from '../components/ui';
import { navigate } from '../data/store';
import { dealIds, isRight, newSeed } from '../quiz/engine';
import { Face, NOTE, NextBtn, QuestionCard } from '../quiz/parts';
import { byId } from '../quiz/questions';
import { COURSES, PASS, type Course, type Role } from '../quiz/training';

interface Progress { pre?: number; post?: number; best?: number; lessons?: number }
const KEY = 'nakae-imc-training/v1';
const load = (): Partial<Record<Role, Progress>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } };
const LOOK: Record<Role, { icon: typeof Home; face: string }> = { osm: { icon: Home, face: 'auntie' }, osp: { icon: Stethoscope, face: 'worker' }, cg: { icon: HeartHandshake, face: 'uncle' } };

function Test({ ids, title, reveal, onDone }: { ids: string[]; title: string; reveal: boolean; onDone: (right: number, wrong: string[]) => void }) {
  const deck = useMemo(() => dealIds(ids, newSeed()), [ids]);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const next = () => { if (i + 1 >= deck.length) onDone(deck.length - wrong.length, wrong); else { setChosen(null); setI(i + 1); window.scrollTo({ top: 0 }); } };
  return (
    <QuestionCard key={i} asked={deck[i]} no={i + 1} total={deck.length} chosen={chosen} revealed={chosen !== null} hideAnswer={!reveal}
      head={<div className="font-display text-lg text-brown-dark mb-2">{title}</div>}
      onPick={(c) => { setChosen(c); if (!isRight(deck[i], c)) setWrong([...wrong, deck[i].q.id]); }}
      foot={chosen !== null && <NextBtn onClick={next}>{i + 1 >= deck.length ? 'ดูคะแนน' : 'ข้อต่อไป'}</NextBtn>} />
  );
}

function LessonView({ course, n, onNext, onBack }: { course: Course; n: number; onNext: () => void; onBack: () => void }) {
  const l = course.lessons[n];
  const asked = useMemo(() => dealIds([l.check], newSeed())[0], [l]);
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="space-y-4">
      <section className="card p-5 sm:p-7">
        <div className="text-brown-dark font-display">บทที่ {n + 1} จาก {course.lessons.length}</div>
        <h1 className="text-2xl sm:text-3xl text-forest-dark mb-3">{l.title}</h1>
        <ul className="space-y-3 text-lg">{l.points.map((p) => <li key={p} className="flex gap-3"><Check size={22} className="text-forest shrink-0 mt-1" /><span>{p}</span></li>)}</ul>
      </section>
      <QuestionCard asked={asked} no={1} total={1} chosen={chosen} revealed={chosen !== null} onPick={setChosen} head={<div className="font-display text-lg text-brown-dark mb-2">ลองตอบท้ายบท</div>}
        foot={chosen !== null && <NextBtn onClick={onNext}>{n + 1 >= course.lessons.length ? 'ไปทำแบบทดสอบหลังเรียน' : 'บทต่อไป'}</NextBtn>} />
      <button className="btn-light" onClick={onBack}><ArrowLeft size={18} /> {n ? 'บทก่อนหน้า' : 'หน้าหลักสูตร'}</button>
    </div>
  );
}

function CourseView({ course }: { course: Course }) {
  const [step, setStep] = useState<'intro' | 'pre' | 'preDone' | 'learn' | 'post' | 'done'>('intro');
  const [n, setN] = useState(0);
  const [p, setP] = useState<Progress>(() => load()[course.id] ?? {});
  const [missed, setMissed] = useState<string[]>([]);
  const save = (patch: Progress) => {
    const next = { ...p, ...patch };
    setP(next);
    try { localStorage.setItem(KEY, JSON.stringify({ ...load(), [course.id]: next })); } catch { /* private mode */ }
  };
  const go = (s: typeof step, lesson = 0) => { setN(lesson); setStep(s); window.scrollTo({ top: 0 }); };
  const face = LOOK[course.id].face;
  if (step === 'pre') return <Test ids={course.test} title="แบบทดสอบก่อนเรียน" reveal={false} onDone={(r) => { save({ pre: r }); go('preDone'); }} />;
  if (step === 'post') return <Test ids={course.test} title="แบบทดสอบหลังเรียน" reveal onDone={(r, w) => { save({ post: r, best: Math.max(r, p.best ?? 0) }); setMissed(w); go('done'); }} />;
  if (step === 'preDone')
    return <div className="card p-6 text-center"><div className="flex justify-center"><Face id={face} size={100} /></div><h1 className="text-2xl text-forest-dark mt-2">ก่อนเรียนได้ {p.pre}/10 คะแนน</h1><p className="mb-5">ยังไม่เฉลยตอนนี้ เรียน {course.lessons.length} บทสั้นๆ แล้วมาทำชุดเดิมอีกครั้ง</p><NextBtn onClick={() => go('learn')}>เริ่มบทเรียน</NextBtn></div>;
  if (step === 'learn')
    return <LessonView key={n} course={course} n={n} onBack={() => (n ? go('learn', n - 1) : go('intro'))} onNext={() => { save({ lessons: Math.max(p.lessons ?? 0, n + 1) }); if (n + 1 < course.lessons.length) go('learn', n + 1); else go('post'); }} />;
  if (step === 'done') {
    const passed = (p.post ?? 0) >= PASS;
    return (
      <div className="space-y-4">
        {passed && <Confetti />}
        <div className="card p-6 text-center">
          <div className="flex justify-center"><Face id={face} size={100} /></div>
          <h1 className="text-2xl sm:text-3xl text-forest-dark mt-2">{passed ? `ผ่านหลักสูตร ${course.short} แล้ว` : `ได้ ${p.post}/10 อีกนิดเดียว`}</h1>
          <p>{passed ? 'ขอบคุณที่ช่วยดูแลผู้ป่วยในชุมชนของเรา' : `ต้องได้ ${PASS} คะแนนขึ้นไป ทบทวนแล้วลองใหม่ได้ไม่จำกัด`}</p>
          <div className="max-w-md mx-auto my-5 space-y-3 text-left">
            {p.pre !== undefined && <div><div className="flex justify-between"><span>ก่อนเรียน</span><b>{p.pre}/10</b></div><ProgressBar value={p.pre} max={10} color="#D9B98A" /></div>}
            <div><div className="flex justify-between"><span>หลังเรียน</span><b>{p.post}/10</b></div><ProgressBar value={p.post ?? 0} max={10} color="#2F855A" /></div>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {passed ? <button className="btn-gold" onClick={() => navigate('/quiz')}>ไปเล่นเกมแข่งกับเพื่อน</button> : <button className="btn-gold" onClick={() => go('post')}><RefreshCw size={18} /> ทำแบบทดสอบใหม่</button>}
            <button className="btn-light" onClick={() => go('learn')}><BookOpen size={18} /> ทบทวนบทเรียน</button>
            <button className="btn-light" onClick={() => navigate('/training')}>เลือกกลุ่มอื่น</button>
          </div>
        </div>
        {missed.length > 0 && <div className="card p-5"><h2 className="text-xl text-forest-dark">ข้อที่ควรทบทวน</h2><ul className="divide-y divide-cream-dark">{missed.map(byId).map((q) => <li key={q.id} className="py-3"><b>{q.q}</b><div className="text-forest-dark">{q.options[0]}</div><p className="text-sm text-stone-700">{q.why}</p></li>)}</ul></div>}
        <p className="text-sm text-stone-600">ผลนี้ใช้ฝึกทบทวนตัวเอง เก็บในเครื่องนี้เท่านั้น ไม่ใช่ใบรับรองการอบรม</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <button className="btn-light btn-sm !min-h-[44px]" onClick={() => navigate('/training')}><ArrowLeft size={18} /> เลือกกลุ่มอื่น</button>
      <section className="card p-5 sm:p-7">
        <div className="flex items-center gap-4"><Face id={face} size={84} /><div><h1 className="text-2xl sm:text-3xl text-forest-dark">หลักสูตร {course.short}</h1><p className="text-stone-700">{course.name}</p></div></div>
        <p className="mt-3 text-lg">{course.lead}</p>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <div className="rounded-2xl bg-mint-light p-4"><h2 className="text-lg text-forest-dark mb-1">ทำได้</h2><ul className="space-y-1.5">{course.can.map((c) => <li key={c} className="flex gap-2"><Check size={19} className="text-forest shrink-0 mt-1" />{c}</li>)}</ul></div>
          <div className="rounded-2xl bg-[#FDECEC] p-4"><h2 className="text-lg text-[#8F2C2C] mb-1">ไม่ทำเอง ให้ส่งต่อทีม</h2><ul className="space-y-1.5">{course.cannot.map((c) => <li key={c} className="flex gap-2"><X size={19} className="text-[#B83232] shrink-0 mt-1" />{c}</li>)}</ul></div>
        </div>
        <div className="mt-5 grid sm:grid-cols-2 gap-3">
          <button className="btn-gold min-h-[54px]" onClick={() => go('pre')}><ClipboardCheck size={20} /> ทดสอบก่อนเรียน 10 ข้อ</button>
          <button className="btn-light min-h-[54px]" onClick={() => go('learn')}><BookOpen size={20} /> ข้ามไปบทเรียน</button>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="text-xl text-forest-dark mb-2">บทเรียน</h2>
        <ol className="space-y-1">{course.lessons.map((l, i) => <li key={l.title}><button className="w-full text-left flex items-center gap-3 rounded-xl px-2 min-h-[48px] hover:bg-mint-light" onClick={() => go('learn', i)}><span className="station-badge is-reached shrink-0">{i + 1}</span><span className="flex-1">{l.title}</span>{(p.lessons ?? 0) > i && <CheckCircle2 size={20} className="text-forest" aria-label="เรียนแล้ว" />}</button></li>)}</ol>
      </section>
      <p className="text-sm text-stone-600">ที่มา: {course.src} · {NOTE} ขอบเขตงานจริงให้ยึดตามที่หน่วยงานต้นสังกัดมอบหมาย</p>
    </div>
  );
}

export function TrainingScreen({ role }: { role?: string }) {
  const course = COURSES.find((c) => c.id === role);
  const saved = load();
  if (course) return <div className="max-w-3xl mx-auto"><CourseView key={course.id} course={course} /></div>;
  return (
    <div className="max-w-5xl mx-auto">
      <PageTitle title="ฝึกอบรมทีมชุมชน" sub="เลือกบทบาทของคุณ ทดสอบก่อนเรียน เรียน 5 บทสั้นๆ แล้วทดสอบอีกครั้ง" />
      <div className="grid md:grid-cols-3 gap-4">
        {COURSES.map((c) => {
          const s = saved[c.id];
          return (
            <button key={c.id} className="card p-5 text-left hover:!border-gold transition flex flex-col" onClick={() => navigate(`/training/${c.id}`)}>
              <Face id={LOOK[c.id].face} size={84} />
              <div className="font-display text-3xl text-forest-dark mt-3">{c.short}</div>
              <div className="text-stone-600">{c.name}</div>
              <p className="mt-2 flex-1">{c.lead}</p>
              <div className="mt-4 btn-primary w-full"><GraduationCap size={19} /> {s?.best !== undefined ? `ผลดีที่สุด ${s.best}/10` : 'เริ่มเรียน'}</div>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-stone-600 text-center mt-5">{NOTE}</p>
    </div>
  );
}
