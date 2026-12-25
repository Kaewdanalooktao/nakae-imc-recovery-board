import { describe, expect, it } from 'vitest';
import { COURSES } from './training';
import { QUESTIONS, byId } from './questions';
import { botAnswer, deal, isRight, rng, standings } from './engine';

describe('question bank', () => {
  it('is complete and unambiguous', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(new Set(q.options).size, q.id).toBe(4);
      expect(q.why && q.src, q.id).toBeTruthy();
    }
  });
  it('covers every course', () => {
    for (const c of COURSES) {
      expect(c.test).toHaveLength(10);
      for (const id of [...c.test, ...c.lessons.map((l) => l.check)]) expect(byId(id), id).toBeTruthy();
    }
  });
});
describe('match', () => {
  it('deals the same quiz for the same seed, without repeats', () => {
    for (const n of [10, 20]) {
      const a = deal(5, n, 'brainhip');
      expect(a).toEqual(deal(5, n, 'brainhip'));
      expect(new Set(a.map((x) => x.q.id)).size).toBe(n);
      expect(a.every((x) => x.q.topic !== 'role')).toBe(true);
    }
  });
  it('bots hit about as often as their level says and never contradict themselves', () => {
    const r = rng(3);
    const a = deal(1, 1, 'all')[0];
    const res = Array.from({ length: 4000 }, () => botAnswer({ id: 'b', name: '', avatar: '', bot: 'hard' }, 0, a, r));
    expect(res.every((x) => x.ok === isRight(a, x.choice))).toBe(true);
    expect(res.filter((x) => x.ok).length / 4000).toBeCloseTo(0.85, 1);
  });
  it('ranks by right answers, then speed; a perfect game reaches station 20', () => {
    const P = (id: string) => ({ id, name: id, avatar: '' });
    const A = (pid: string, n: number, ms: number) => Array.from({ length: n }, (_, qi) => ({ pid, qi, choice: 0, ok: true, ms }));
    const s = standings([P('a'), P('b'), P('c')], [...A('a', 5, 900), ...A('b', 5, 100), ...A('c', 10, 5000)], 10);
    expect(s.map((x) => x.player.id)).toEqual(['c', 'b', 'a']);
    expect(s[0].pos).toBe(20);
  });
});
