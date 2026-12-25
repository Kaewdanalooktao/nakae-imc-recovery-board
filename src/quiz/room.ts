// Online rooms over Supabase Realtime. Nothing is stored: names and answers only pass between the
// devices in the room. The device that opened the room decides everything and sends out the full state.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../data/cloud';
import { AVATARS } from './avatars';
import { TIME_LIMIT, deal, isRight, newSeed, type Answer, type Player } from './engine';
import type { Pack } from './questions';

export const MAX_PLAYERS = 8;
export const ROUNDS = 10;
export interface RoomState { phase: 'lobby' | 'ask' | 'reveal' | 'done'; i: number; seed: number; pack: Pack; players: Player[]; log: Answer[]; answered: string[]; host: string }
export type Link = 'connecting' | 'open' | 'missing' | 'lost' | 'full';

const clean = (p: Partial<Player>, id: string): Player => ({
  id, name: String(p.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'ผู้เล่น', avatar: typeof p.avatar === 'string' && p.avatar in AVATARS ? p.avatar : 'grandpa',
});
export const roomCode = () => String(10000 + Math.floor(Math.random() * 90000));

export function useRoom(code: string, me: Player, hosting: boolean) {
  const [state, setState] = useState<RoomState | null>(hosting ? { phase: 'lobby', i: 0, seed: newSeed(), pack: 'all', players: [me], log: [], answered: [], host: me.id } : null);
  const [link, setLink] = useState<Link>('connecting');
  const ref = useRef(state);
  const chan = useRef<RealtimeChannel | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const present = () => {
    const ch = chan.current;
    const others = Object.entries(ch?.presenceState<Partial<Player>>() ?? {}).filter(([id]) => id !== me.id).map(([id, v]) => clean(v[0] ?? {}, id));
    return [me, ...others.slice(0, MAX_PLAYERS - 1)];
  };

  /** Host only: change the state and tell everyone. */
  const put = useCallback((next: RoomState) => {
    ref.current = next;
    setState(next);
    void chan.current?.send({ type: 'broadcast', event: 'state', payload: next });
  }, []);
  const reveal = useCallback(() => {
    const s = ref.current;
    if (s?.phase !== 'ask') return;
    clearTimeout(timer.current);
    put({ ...s, phase: 'reveal' });
  }, [put]);
  const take = useCallback(
    (a: { pid: string; i: number; choice: number; ms: number }) => {
      const s = ref.current;
      if (!s || s.phase !== 'ask' || a.i !== s.i || s.answered.includes(a.pid) || !s.players.some((p) => p.id === a.pid)) return;
      const asked = deal(s.seed, ROUNDS, s.pack)[s.i];
      const ms = Math.min(TIME_LIMIT * 1000, Math.max(0, Number(a.ms) || 0));
      const next = { ...s, answered: [...s.answered, a.pid], log: [...s.log, { pid: a.pid, qi: s.i, choice: a.choice, ok: isRight(asked, a.choice), ms }] };
      put(next);
      if (next.answered.length >= next.players.length) setTimeout(reveal, 500);
    },
    [put, reveal],
  );

  useEffect(() => {
    const ch = supabase.channel(`imcquiz-${code}`, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    chan.current = ch;
    let wait: ReturnType<typeof setTimeout>;
    if (hosting) {
      ch.on('presence', { event: 'sync' }, () => {
        const s = ref.current!;
        const here = Object.entries(ch.presenceState<Partial<Player>>()).map(([id, v]) => clean(v[0] ?? {}, id));
        if (!here.some((p) => p.id === me.id)) return;
        if (s.phase === 'lobby') {
          const others = here.filter((p) => p.id !== me.id).slice(0, MAX_PLAYERS - 1);
          put({ ...s, players: [me, ...others] });
        } else {
          // someone left mid-game: keep their score but do not wait for them
          const gone = s.players.filter((p) => !here.some((h) => h.id === p.id)).map((p) => p.id);
          const waiting = s.players.filter((p) => !gone.includes(p.id) && !s.answered.includes(p.id));
          put(s);
          if (s.phase === 'ask' && !waiting.length) reveal();
        }
      });
      ch.on('broadcast', { event: 'ans' }, ({ payload }) => take(payload));
      ch.on('broadcast', { event: 'hi' }, () => put(ref.current!));
    } else {
      ch.on('broadcast', { event: 'state' }, ({ payload }) => {
        clearTimeout(wait);
        const s = payload as RoomState;
        if (!s || !Array.isArray(s.players) || !Array.isArray(s.log)) return;
        const next = { ...s, players: s.players.slice(0, MAX_PLAYERS).map((p) => clean(p, String(p.id))) };
        ref.current = next;
        setState(next);
        setLink(next.players.some((p) => p.id === me.id) ? 'open' : next.phase === 'lobby' && next.players.length < MAX_PLAYERS ? 'connecting' : 'full');
      });
      ch.on('presence', { event: 'sync' }, () => {
        const host = ref.current?.host;
        if (host && ref.current?.phase !== 'done' && !(host in ch.presenceState())) setLink('lost');
      });
    }
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ name: me.name, avatar: me.avatar });
        if (hosting) setLink('open');
        else {
          void ch.send({ type: 'broadcast', event: 'hi', payload: {} });
          wait = setTimeout(() => !ref.current && setLink('missing'), 7000);
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setLink('lost');
    });
    return () => {
      clearTimeout(wait);
      clearTimeout(timer.current);
      chan.current = null;
      void supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const ask = (i: number, s: RoomState) => {
    put({ ...s, phase: 'ask', i, answered: [] });
    clearTimeout(timer.current);
    timer.current = setTimeout(reveal, (TIME_LIMIT + 2) * 1000);
  };
  return {
    state, link,
    setPack: (pack: Pack) => put({ ...ref.current!, pack }),
    start: () => ask(0, { ...ref.current!, seed: newSeed(), log: [] }),
    next: () => { const s = ref.current!; if (s.i + 1 >= ROUNDS) put({ ...s, phase: 'done' }); else ask(s.i + 1, s); },
    again: () => put({ ...ref.current!, phase: 'lobby', i: 0, log: [], answered: [], players: present() }),
    answer: (choice: number, ms: number) => {
      const a = { pid: me.id, i: ref.current!.i, choice, ms };
      if (hosting) take(a);
      else void chan.current?.send({ type: 'broadcast', event: 'ans', payload: a });
    },
  };
}
