import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bot, Check, Copy, DoorOpen, Hourglass, Minus, Play, Plus, RefreshCw, User, Users, Wifi, X } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { navigate, useStore } from '../data/store';
import { AVATARS, HUMAN_AVATARS } from '../quiz/avatars';
import { BOT_LEVELS, botAnswer, deal, isRight, newSeed, standings, type Answer, type BotLevel, type Player } from '../quiz/engine';
import { Face, NOTE, NextBtn, QuestionCard, Results, ScoreList } from '../quiz/parts';
import { PACKS, type Pack } from '../quiz/questions';
import { ROUNDS, roomCode, useRoom } from '../quiz/room';
import { Track } from '../quiz/Track';

type Mode = 'solo' | 'bot' | 'friends' | 'online';
const MODES: { id: Mode; name: string; text: string; icon: typeof User }[] = [
  { id: 'solo', name: 'เล่นคนเดียว', text: 'ค่อยๆ คิด ไม่จับเวลา', icon: User },
  { id: 'bot', name: 'แข่งกับบอท', text: 'เลือกความเก่งของบอทได้', icon: Bot },
  { id: 'friends', name: 'หลายคนเครื่องเดียว', text: 'ผลัดกันตอบ 2–4 คน', icon: Users },
  { id: 'online', name: 'หลายคนคนละเครื่อง', text: 'เข้าห้องด้วยรหัส สูงสุด 8 คน', icon: Wifi },
];
const SITE = 'https://kaewdanalooktao.github.io/nakae-imc-recovery-board/';
const PREF = 'nakae-imc-quiz';
const loadPref = (): { name: string; avatar: string } => {
  try { const p = JSON.parse(localStorage.getItem(PREF) ?? ''); return { name: String(p.name ?? '').slice(0, 16), avatar: p.avatar in AVATARS ? p.avatar : 'grandpa' }; } catch { return { name: '', avatar: 'grandpa' }; }
};
/** Survives a refresh, so a player who reloads returns to the same seat. */
const seat = () => {
  try { let id = sessionStorage.getItem(PREF); if (!id) sessionStorage.setItem(PREF, (id = crypto.randomUUID().slice(0, 12))); return id; } catch { return String(Math.random()).slice(2, 12); }
};

function AvatarPick({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="เลือกตัวละคร">
      {HUMAN_AVATARS.map((id) => (
        <button key={id} role="radio" aria-checked={value === id} aria-label={AVATARS[id].name} onClick={() => onChange(id)} className={`rounded-full p-1 transition ${value === id ? 'bg-gold' : 'opacity-70 hover:opacity-100'}`}><Face id={id} size={52} /></button>
      ))}
    </div>
  );
}
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="label !text-base">{label}</div>
      <div className="flex flex-wrap gap-2">{options.map((o) => <button key={o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={`btn border-2 ${value === o.id ? 'bg-forest text-white border-forest' : 'bg-white text-forest-dark border-mint'}`}>{o.name}</button>)}</div>
    </div>
  );
}

function Arena({ rows, per, active, meId, status, children }: { rows: ReturnType<typeof standings>; per: number; active?: string; meId?: string; status?: (id: string) => ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[1.15fr_1fr] lg:grid-rows-[auto_1fr] gap-3 lg:gap-4 items-start">
      <Track rows={rows} active={active} meId={meId} />
      <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">{children}</div>
      <ScoreList rows={rows} per={per} active={active} meId={meId} status={status} />
    </div>
  );
}

/** Solo, against bots, or friends taking turns on one device. */
function LocalGame({ mode, players, pack, onExit }: { mode: Exclude<Mode, 'online'>; players: Player[]; pack: Pack; onExit: () => void }) {
  const turns = mode === 'friends';
  const per = turns ? 5 : 10;
  const [seed, setSeed] = useState(newSeed);
  const deck = useMemo(() => deal(seed, turns ? per * players.length : per, pack), [seed, turns, per, players.length, pack]);
  const [i, setI] = useState(0);
  const [log, setLog] = useState<Answer[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [gate, setGate] = useState(turns);
  const bots = players.filter((p) => p.bot);
  const plan = useMemo(() => (i < deck.length ? bots.map((b) => botAnswer(b, i, deck[i])) : []), [i, deck]); // eslint-disable-line react-hooks/exhaustive-deps
  const [thought, setThought] = useState<string[]>([]);
  useEffect(() => {
    if (chosen !== null) return;
    setThought([]);
    const t = plan.map((a) => setTimeout(() => setThought((v) => [...v, a.pid]), a.ms));
    return () => t.forEach(clearTimeout);
  }, [plan, chosen]);
  const rows = standings(players, log, per);
  const who = turns ? players[i % players.length] : players[0];
  const again = () => { setSeed(newSeed()); setI(0); setLog([]); setChosen(null); setGate(turns); };

  if (i >= deck.length)
    return <Results rows={rows} meId={turns ? undefined : players[0].id} per={per} log={log} deck={deck} actions={<><button className="btn-gold" onClick={again}><RefreshCw size={19} /> เล่นอีกครั้ง</button><button className="btn-light" onClick={onExit}>เปลี่ยนโหมด</button><button className="btn-light" onClick={() => navigate('/map')}>ดูแผนที่</button></>} />;
  const answer = (choice: number, ms: number) => {
    if (chosen !== null) return;
    setChosen(choice);
    setLog((l) => [...l, { pid: who.id, qi: i, choice, ok: isRight(deck[i], choice), ms }, ...plan]);
  };
  const next = () => { setChosen(null); setGate(turns); setI(i + 1); window.scrollTo({ top: 0 }); };
  const status = bots.length ? (id: string) => {
    const a = plan.find((p) => p.pid === id);
    if (!a) return null;
    if (chosen !== null) return a.ok ? <Check size={20} className="text-forest" aria-label="ตอบถูก" /> : <X size={20} className="text-[#B83232]" aria-label="ตอบผิด" />;
    return thought.includes(id) ? <span className="text-xs text-forest">ตอบแล้ว</span> : <Hourglass size={16} className="text-stone-400" aria-label="กำลังคิด" />;
  } : undefined;
  return (
    <Arena rows={turns ? [...rows].sort((a, b) => players.indexOf(a.player) - players.indexOf(b.player)) : rows} per={per} active={turns ? who.id : undefined} meId={turns ? undefined : players[0].id} status={status}>
      {gate ? (
        <div className="card p-6 text-center">
          <div className="flex justify-center"><Face id={who.avatar} size={110} /></div>
          <h2 className="text-2xl text-forest-dark mt-3">ตาของ {who.name}</h2>
          <p className="text-stone-700 mb-5">ส่งเครื่องให้ {who.name} แล้วกดเริ่ม มีเวลา 30 วินาที</p>
          <NextBtn onClick={() => setGate(false)}>พร้อมแล้ว</NextBtn>
        </div>
      ) : (
        <QuestionCard key={`${seed}-${i}`} asked={deck[i]} no={turns ? Math.floor(i / players.length) + 1 : i + 1} total={per} chosen={chosen} revealed={chosen !== null} timed={mode !== 'solo'} onPick={answer}
          head={turns && <div className="flex items-center gap-2 mb-3 font-display text-lg"><Face id={who.avatar} size={40} /> {who.name}</div>}
          foot={chosen !== null && <NextBtn onClick={next}>{i + 1 >= deck.length ? 'ดูผลการแข่งขัน' : turns ? 'คนต่อไป' : 'ข้อต่อไป'}</NextBtn>} />
      )}
    </Arena>
  );
}

function OnlineGame({ code, me, hosting, onExit }: { code: string; me: Player; hosting: boolean; onExit: () => void }) {
  const { toast } = useStore();
  const room = useRoom(code, me, hosting);
  const { state, link } = room;
  const [mine, setMine] = useState<{ i: number; seed: number; choice: number } | null>(null);
  const deck = useMemo(() => (state ? deal(state.seed, ROUNDS, state.pack) : []), [state?.seed, state?.pack]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = `${location.protocol.startsWith('http') ? location.href.split('#')[0] : SITE}#/quiz/${code}`;
  const exit = <button className="btn-light" onClick={onExit}>ออกจากห้อง</button>;
  const problem = { missing: ['ไม่พบห้องนี้', 'ตรวจรหัสอีกครั้ง หรือให้คนเปิดห้องเปิดหน้าเกมค้างไว้'], lost: ['การเชื่อมต่อขาดหาย', hosting ? 'ตรวจอินเทอร์เน็ตแล้วเปิดห้องใหม่' : 'คนเปิดห้องอาจออกไปแล้ว หรืออินเทอร์เน็ตหลุด'], full: ['เข้าห้องนี้ไม่ได้ตอนนี้', 'ห้องเต็ม หรือเริ่มเล่นไปแล้ว รอรอบถัดไปได้ที่หน้านี้'] }[link as 'missing' | 'lost' | 'full'];
  if (problem)
    return <div className="card max-w-lg mx-auto p-6 text-center"><h1 className="text-2xl text-forest-dark">{problem[0]}</h1><p className="mb-4">{problem[1]}</p>{exit}</div>;
  if (!state || link === 'connecting') return <div className="card max-w-lg mx-auto p-8 text-center"><div className="loader-coin mx-auto mb-3" /><p>กำลังเข้าห้อง {code}</p></div>;

  if (state.phase === 'lobby')
    return (
      <div className="max-w-2xl mx-auto card p-5 sm:p-7 space-y-5">
        <div className="text-center">
          <div className="text-stone-600">รหัสห้อง</div>
          <div className="font-display text-6xl tracking-[0.12em] text-forest-dark tabular-nums">{code}</div>
          <button className="btn-light mt-2" onClick={() => navigator.clipboard.writeText(url).then(() => toast('คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย'), () => toast(url, 'info'))}><Copy size={18} /> คัดลอกลิงก์เข้าห้อง</button>
        </div>
        <div>
          <div className="label !text-base">ผู้เล่นในห้อง {state.players.length} คน</div>
          <ul className="flex flex-wrap gap-2">{state.players.map((p) => <li key={p.id} className="flex items-center gap-2 bg-cream rounded-full pr-4 pop-in"><Face id={p.avatar} size={44} /><span className="font-display">{p.name}</span></li>)}</ul>
        </div>
        {hosting ? <>
          <Choice label="ชุดคำถาม" value={state.pack} options={PACKS} onChange={room.setPack} />
          <button className="btn-gold w-full min-h-[56px] text-lg" disabled={state.players.length < 2} onClick={room.start}><Play size={20} /> {state.players.length < 2 ? 'รอเพื่อนเข้าห้องอย่างน้อย 1 คน' : 'เริ่มแข่ง'}</button>
        </> : <p className="text-center font-display text-lg text-forest-dark">รอคนเปิดห้องกดเริ่ม</p>}
        <div className="text-center">{exit}</div>
      </div>
    );
  const rows = standings(state.players, state.phase === 'ask' ? state.log.filter((a) => a.qi < state.i) : state.log, ROUNDS);
  if (state.phase === 'done')
    return <Results rows={rows} meId={me.id} per={ROUNDS} log={state.log} deck={deck} actions={<>{hosting ? <button className="btn-gold" onClick={room.again}><RefreshCw size={19} /> แข่งอีกรอบ</button> : <span className="self-center">รอคนเปิดห้องเริ่มรอบใหม่</span>}{exit}</>} />;
  const picked = mine && mine.i === state.i && mine.seed === state.seed ? mine.choice : null;
  const reveal = state.phase === 'reveal';
  return (
    <Arena rows={rows} per={ROUNDS} meId={me.id} status={(id) => {
      const a = state.log.find((x) => x.qi === state.i && x.pid === id);
      if (reveal) return a?.ok ? <Check size={20} className="text-forest" aria-label="ตอบถูก" /> : <X size={20} className="text-[#B83232]" aria-label="ไม่ถูก" />;
      return a ? <span className="text-xs text-forest">ตอบแล้ว</span> : <Hourglass size={16} className="text-stone-400" aria-label="กำลังคิด" />;
    }}>
      <QuestionCard key={`${state.seed}-${state.i}`} asked={deck[state.i]} no={state.i + 1} total={ROUNDS} chosen={picked} revealed={reveal} timed
        onPick={(choice, ms) => { setMine({ i: state.i, seed: state.seed, choice }); room.answer(choice, ms); }}
        foot={reveal ? hosting ? <NextBtn onClick={room.next}>{state.i + 1 >= ROUNDS ? 'ดูผลการแข่งขัน' : 'ข้อต่อไป'}</NextBtn> : <p className="text-center text-stone-600">รอคนเปิดห้องกดข้อต่อไป</p> : picked !== null && <p className="text-center text-stone-600">ส่งคำตอบแล้ว รอเพื่อนตอบ</p>} />
    </Arena>
  );
}

export function QuizScreen({ code }: { code?: string }) {
  const invited = code && /^\d{5}$/.test(code) ? code : '';
  const pref = useRef(loadPref());
  const [mode, setMode] = useState<Mode>(invited ? 'online' : 'solo');
  const [name, setName] = useState(pref.current.name);
  const [avatar, setAvatar] = useState(pref.current.avatar);
  const [pack, setPack] = useState<Pack>('all');
  const [level, setLevel] = useState<BotLevel>('normal');
  const [bots, setBots] = useState(1);
  const [friends, setFriends] = useState(['', '']);
  const [join, setJoin] = useState(invited);
  const [game, setGame] = useState<{ players: Player[]; online?: { code: string; hosting: boolean } } | null>(null);

  const me = (): Player => {
    try { localStorage.setItem(PREF, JSON.stringify({ name, avatar })); } catch { /* private mode */ }
    return { id: seat(), name: name.trim() || AVATARS[avatar].name, avatar };
  };
  const start = () => {
    window.scrollTo({ top: 0 });
    if (mode === 'friends') return setGame({ players: friends.map((n, i) => ({ id: `p${i}`, name: n.trim() || `ผู้เล่น ${i + 1}`, avatar: HUMAN_AVATARS[i] })) });
    const b: Player[] = mode === 'bot' ? Array.from({ length: bots }, (_, i) => ({ id: `bot${i}`, name: `บอท${['ช้างน้อย', 'นักเดินทาง', 'พี่สาว'][i]}`, avatar: ['elephant', 'traveler', 'worker'][i], bot: level })) : [];
    setGame({ players: [me(), ...b] });
  };
  const exit = () => { setGame(null); if (code) navigate('/quiz'); };

  if (game?.online) return <OnlineGame key={game.online.code} code={game.online.code} hosting={game.online.hosting} me={game.players[0]} onExit={exit} />;
  if (game) return <LocalGame mode={mode as 'solo'} players={game.players} pack={pack} onExit={exit} />;
  return (
    <div className="max-w-3xl mx-auto">
      <PageTitle title="เกมตอบคำถาม IMC" sub="ตอบถูกแล้วเดินไปตามแผนที่นาแก จากโรงพยาบาลสู่วัดป่าเทพนิมิต" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4" role="radiogroup" aria-label="โหมด">
        {MODES.map((m) => (
          <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)} className={`rounded-2xl border-[3px] p-3 text-left transition ${mode === m.id ? 'border-gold bg-[#FFF6DC]' : 'border-transparent bg-white/90 hover:border-mint'}`}>
            <m.icon size={28} className="text-forest" />
            <div className="font-display text-lg text-forest-dark leading-snug mt-1">{m.name}</div>
            <div className="text-sm text-stone-600">{m.text}</div>
          </button>
        ))}
      </div>
      <div className="card p-5 space-y-5">
        {mode === 'friends' ? (
          <div>
            <div className="label !text-base">ชื่อผู้เล่น</div>
            <div className="grid sm:grid-cols-2 gap-2">{friends.map((n, i) => <label key={i} className="flex items-center gap-2"><Face id={HUMAN_AVATARS[i]} size={44} /><input className="input" maxLength={16} placeholder={`ผู้เล่น ${i + 1}`} aria-label={`ชื่อผู้เล่น ${i + 1}`} value={n} onChange={(e) => setFriends((f) => f.map((x, k) => (k === i ? e.target.value : x)))} /></label>)}</div>
            <div className="flex gap-2 mt-3">
              <button className="btn-light btn-sm !min-h-[44px]" disabled={friends.length >= 4} onClick={() => setFriends([...friends, ''])}><Plus size={17} /> เพิ่มคน</button>
              <button className="btn-light btn-sm !min-h-[44px]" disabled={friends.length <= 2} onClick={() => setFriends(friends.slice(0, -1))}><Minus size={17} /> ลดคน</button>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            <label><span className="label !text-base">ชื่อเล่น</span><input className="input" maxLength={16} placeholder={AVATARS[avatar].name} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <div><div className="label !text-base">ตัวละคร</div><AvatarPick value={avatar} onChange={setAvatar} /></div>
          </div>
        )}
        {mode === 'bot' && <div className="grid sm:grid-cols-2 gap-4">
          <Choice label="ความเก่งของบอท" value={level} options={(Object.keys(BOT_LEVELS) as BotLevel[]).map((id) => ({ id, name: BOT_LEVELS[id].name }))} onChange={setLevel} />
          <Choice label="จำนวนบอท" value={String(bots)} options={['1', '2', '3'].map((id) => ({ id, name: `${id} ตัว` }))} onChange={(v) => setBots(+v)} />
        </div>}
        {mode !== 'online' ? <>
          <Choice label="ชุดคำถาม" value={pack} options={PACKS} onChange={setPack} />
          <button className="btn-start w-full" onClick={start}><Play size={24} fill="currentColor" /> เริ่มเล่น</button>
        </> : (
          <div className="grid sm:grid-cols-2 gap-4">
            <form className="rounded-2xl bg-cream p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(join)) setGame({ players: [me()], online: { code: join, hosting: false } }); }}>
              <label className="block"><span className="label !text-base">มีรหัสห้องแล้ว</span><input className="input text-center text-2xl tracking-widest font-display" inputMode="numeric" placeholder="12345" maxLength={5} value={join} onChange={(e) => setJoin(e.target.value.replace(/\D/g, ''))} /></label>
              <button className="btn-primary w-full" disabled={join.length !== 5}><DoorOpen size={19} /> เข้าห้อง</button>
            </form>
            <div className="rounded-2xl bg-cream p-4 flex flex-col justify-between gap-3">
              <div><div className="label !text-base">เปิดห้องใหม่</div><p>เปิดห้องแล้วส่งรหัสให้เพื่อน เล่นได้จากมือถือของแต่ละคน</p></div>
              <button className="btn-gold w-full" onClick={() => setGame({ players: [me()], online: { code: roomCode(), hosting: true } })}><Wifi size={19} /> เปิดห้อง</button>
            </div>
            <p className="sm:col-span-2 text-sm text-stone-600">เพื่อนในห้องจะเห็นชื่อเล่นและคะแนน ระบบไม่เก็บไว้ อย่าใช้ชื่อผู้ป่วย</p>
          </div>
        )}
      </div>
      <p className="text-sm text-stone-600 text-center mt-4">{NOTE}</p>
    </div>
  );
}
