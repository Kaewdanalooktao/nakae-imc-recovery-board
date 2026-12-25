import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AchievementId, AppDatabase } from '../types';
import { repository } from './repository';

export interface PendingJourney {
  patientId: string;
  from: number | null;
  to: number;
  round: number;
  newAchievements: AchievementId[];
  levelBefore: number;
  levelAfter: number;
}

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmText?: string;
  danger?: boolean;
  /** Ask for a free-text reason (required). */
  reasonLabel?: string;
  /** User must type this exact text to confirm. */
  typeToConfirm?: string;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (r: { ok: boolean; reason: string }) => void;
}

interface StoreValue {
  db: AppDatabase;
  /** Runs a pure DB operation, persists it and reports errors. Returns true on success. */
  apply: (op: (db: AppDatabase) => AppDatabase, successText?: string) => boolean;
  replaceDb: (db: AppDatabase) => void;
  pending: PendingJourney | null;
  setPending: (p: PendingJourney | null) => void;
  toasts: Toast[];
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  confirm: (o: ConfirmOptions) => Promise<{ ok: boolean; reason: string }>;
  confirmState: ConfirmState | null;
  closeConfirm: (r: { ok: boolean; reason: string }) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(() => repository.load());
  const dbRef = useRef(db);
  const [pending, setPending] = useState<PendingJourney | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);

  const commit = useCallback(
    (next: AppDatabase) => {
      try {
        repository.save(next);
      } catch (e) {
        toast('บันทึกลงอุปกรณ์ไม่สำเร็จ (พื้นที่เต็ม?) กรุณาส่งออกไฟล์สำรอง', 'error');
        throw e;
      }
      dbRef.current = next;
      setDb(next);
    },
    [toast],
  );

  const apply = useCallback(
    (op: (db: AppDatabase) => AppDatabase, successText?: string) => {
      try {
        commit(op(dbRef.current));
        if (successText) toast(successText, 'success');
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด', 'error');
        return false;
      }
    },
    [commit, toast],
  );

  // Keep tabs in sync if the same app is open twice.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('nakae-imc-recovery-board')) {
        const fresh = repository.load();
        dbRef.current = fresh;
        setDb(fresh);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<{ ok: boolean; reason: string }>((resolve) => setConfirmState({ ...o, resolve })),
    [],
  );
  const closeConfirm = useCallback(
    (r: { ok: boolean; reason: string }) => {
      confirmState?.resolve(r);
      setConfirmState(null);
    },
    [confirmState],
  );

  const value = useMemo<StoreValue>(
    () => ({
      db,
      apply,
      replaceDb: commit,
      pending,
      setPending,
      toasts,
      toast,
      dismissToast: (id) => setToasts((t) => t.filter((x) => x.id !== id)),
      confirm,
      confirmState,
      closeConfirm,
    }),
    [db, apply, commit, pending, toasts, toast, confirm, confirmState, closeConfirm],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const v = useContext(StoreContext);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

// --- Hash router (keeps current page across refresh) --------------------------
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash.replace(/^#/, '') || '/');
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash.replace(/^#/, '') || '/');
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.split('?')[0].split('/').filter(Boolean);
}

export function navigate(path: string) {
  window.location.hash = path;
}
