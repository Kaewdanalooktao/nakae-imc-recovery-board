import { useEffect, useRef, useState } from 'react';
import board from '../assets/quiz/board.webp';
import layout from '../assets/quiz/board.json';
import { STATIONS } from '../game/stations';
import { AVATARS } from './avatars';
import type { Player, Standing } from './engine';

/** Walks station by station so tokens follow the road instead of flying over the map. */
function useWalk(target: number) {
  const [at, setAt] = useState(target);
  useEffect(() => {
    if (at === target) return;
    const t = setTimeout(() => setAt(at + Math.sign(target - at)), 330);
    return () => clearTimeout(t);
  }, [at, target]);
  return at;
}
function Token({ player, pos, slot, total, active, me }: { player: Player; pos: number; slot: number; total: number; active: boolean; me: boolean }) {
  const at = useWalk(pos);
  const [x, y] = layout.spots[at];
  const a = AVATARS[player.avatar] ?? AVATARS.grandpa;
  const spread = total > 1 ? (slot - (total - 1) / 2) * Math.min(3.4, 16 / total) : 0;
  return (
    <div className={`quiz-token ${active ? 'is-active' : ''}`} style={{ left: `${x + spread}%`, top: `${y}%`, zIndex: Math.round(y) + (me ? 100 : 0), ['--c' as string]: a.color }}>
      {(me || active) && <span className="quiz-token-name">{player.name}</span>}
      <img key={at} src={a.img} alt="" className={at !== pos ? 'hop' : ''} />
    </div>
  );
}
export function Track({ rows, active, meId }: { rows: Standing[]; active?: string; meId?: string }) {
  // Keep every player's sideways slot fixed so ranks changing does not make tokens jump.
  const order = useRef<string[]>([]);
  for (const r of rows) if (!order.current.includes(r.player.id)) order.current.push(r.player.id);
  const ids = order.current.filter((id) => rows.some((r) => r.player.id === id));
  return (
    <div className="relative w-full select-none" style={{ aspectRatio: String(layout.ratio), containerType: "inline-size" }} role="img" aria-label={rows.map((r) => `${r.player.name} อยู่ด่าน ${r.pos} ${STATIONS[r.pos].name}`).join(', ')}>
      <img src={board} alt="" className="absolute inset-0 w-full h-full object-contain" draggable={false} />
      {layout.spots.map(([x, y], i) => <span key={i} className={`quiz-spot ${i === 20 ? 'is-goal' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>{i}</span>)}
      {ids.map((id, slot) => { const r = rows.find((q) => q.player.id === id)!; return <Token key={id} player={r.player} pos={r.pos} slot={slot} total={ids.length} active={active === id} me={meId === id} />; })}
    </div>
  );
}
