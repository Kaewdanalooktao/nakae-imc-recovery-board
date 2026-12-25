import { PACKS, QUESTIONS, type Pack, type Question } from './questions';

export type BotLevel = 'easy' | 'normal' | 'hard';
export const BOT_LEVELS: Record<BotLevel, { name: string; hit: number }> = { easy: { name: 'ง่าย', hit: 0.45 }, normal: { name: 'ปานกลาง', hit: 0.65 }, hard: { name: 'เก่ง', hit: 0.85 } };
export interface Player { id: string; name: string; avatar: string; bot?: BotLevel }
export interface Answer { pid: string; qi: number; choice: number; ok: boolean; ms: number }
/** Board positions 0–20 are shared by everyone; a perfect game always ends at station 20. */
export const GOAL = 20;
export const TIME_LIMIT = 30;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(list: readonly T[], r: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export interface Asked { q: Question; /** order[k] = original option index shown at place k; 0 is right */ order: number[] }
/** Same seed, same quiz – every device in a room builds an identical list. */
export function deal(seed: number, count: number, pack: Pack): Asked[] {
  const r = rng(seed);
  const topics = PACKS.find((p) => p.id === pack)?.topics ?? PACKS[0].topics;
  const main = shuffle(QUESTIONS.filter((q) => topics.includes(q.topic)), r);
  const rest = shuffle(QUESTIONS.filter((q) => q.topic !== 'role' && !topics.includes(q.topic)), r);
  return [...main, ...rest].slice(0, count).map((q) => ({ q, order: shuffle([0, 1, 2, 3], r) }));
}
export const dealIds = (ids: string[], seed: number): Asked[] => {
  const r = rng(seed);
  return shuffle(ids, r).map((id) => ({ q: QUESTIONS.find((x) => x.id === id)!, order: shuffle([0, 1, 2, 3], r) }));
};
export const isRight = (a: Asked, choice: number) => choice >= 0 && a.order[choice] === 0;

export function botAnswer(bot: Player, qi: number, a: Asked, r: () => number = Math.random): Answer {
  const ok = r() < BOT_LEVELS[bot.bot!].hit;
  const right = a.order.indexOf(0);
  const choice = ok ? right : (right + 1 + Math.floor(r() * 3)) % 4;
  return { pid: bot.id, qi, choice, ok, ms: Math.round(2500 + r() * 9000) };
}

export interface Standing { player: Player; correct: number; ms: number; pos: number; rank: number }
export function standings(players: Player[], log: Answer[], perPlayer: number): Standing[] {
  const rows = players.map((player) => {
    const mine = log.filter((a) => a.pid === player.id && a.ok);
    return { player, correct: mine.length, ms: mine.reduce((s, a) => s + a.ms, 0), pos: Math.min(GOAL, Math.round((mine.length * GOAL) / perPlayer)), rank: 0 };
  });
  // more right answers first; equal scores are split by who was quicker
  rows.sort((a, b) => b.correct - a.correct || a.ms - b.ms);
  rows.forEach((x, i) => (x.rank = i + 1));
  return rows;
}
