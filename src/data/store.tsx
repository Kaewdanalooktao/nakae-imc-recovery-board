import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AchievementId, AppDatabase } from '../types';
import { clearCloudCache, loadCloudCache, repository, saveCloudCache, saveConflictCopy } from './repository';
import { batchEmpty, batchSize, diff, emptyBase, isStaff, loginEmail, loginName, pull, push, supabase, type Base } from './cloud';
import { emptyDb } from './operations';

/** local = this device only; synced/saving/offline describe the shared database. */
export type CloudStatus = 'local' | 'connecting' | 'synced' | 'saving' | 'offline';
export interface CloudInfo {
  status: CloudStatus;
  email: string | null;
  /** False until we know whether an Admin is signed in on this device. */
  ready: boolean;
  /** Records saved here that the shared database does not have yet. */
  waiting: number;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  /** Patients that were recorded on this device before signing in. */
  localPatients: number;
  /** Moves records made before signing in to the shared database, then clears them from this device. */
  uploadLocal: () => Promise<void>;
  clearLocal: () => void;
}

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
  cloud: CloudInfo;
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

  // --- Shared database ---------------------------------------------------------
  const [status, setStatus] = useState<CloudStatus>('local');
  const [email, setEmail] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [ready, setReady] = useState(false);
  const [localTick, setLocalTick] = useState(0);
  const uidRef = useRef<string | null>(null);
  const baseRef = useRef<Base>(emptyBase());
  const busy = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback((next: AppDatabase) => {
    dbRef.current = next;
    setDb(next);
  }, []);
  const persist = useCallback((next: AppDatabase) => {
    if (uidRef.current) saveCloudCache(uidRef.current, { db: next, base: baseRef.current });
    else repository.save(next);
  }, []);

  /** Sends local changes, then loads the latest shared data. Never drops an edit made meanwhile. */
  const sync = useCallback((): Promise<void> => {
    if (busy.current) return busy.current;
    const uid = uidRef.current;
    if (!uid) return Promise.resolve();
    const run = async () => {
      try {
        for (let i = 0; i < 5; i++) {
          const sent = dbRef.current;
          const batch = diff(baseRef.current, sent);
          if (!batchEmpty(batch)) {
            setStatus('saving');
            try {
              await push(batch);
            } catch (e) {
              const msg = (e as { message?: string }).message ?? '';
              if (msg !== 'conflict') throw e;
              saveConflictCopy(sent);
              toast('มีคนแก้ข้อมูลเดียวกันจากอีกเครื่อง จึงใช้ข้อมูลล่าสุดในฐานข้อมูล กรุณาตรวจสอบและบันทึกรายการของคุณอีกครั้ง', 'error');
            }
          }
          const fresh = await pull(dbRef.current.settings);
          if (uidRef.current !== uid) return;
          baseRef.current = fresh.base;
          if (dbRef.current === sent) {
            show({ ...fresh.db, settings: sent.settings });
            persist(dbRef.current);
            setWaiting(0);
            setStatus('synced');
            return;
          }
          // edited while we were talking to the server: keep the edit and go round again
          persist(dbRef.current);
        }
      } catch (e) {
        console.warn('sync failed', e);
        if (uidRef.current !== uid) return;
        setWaiting(batchSize(diff(baseRef.current, dbRef.current)));
        setStatus('offline');
      }
    };
    busy.current = run().finally(() => (busy.current = null));
    return busy.current;
  }, [persist, show, toast]);

  const enter = useCallback(
    async (uid: string, mail: string) => {
      const cached = loadCloudCache(uid);
      baseRef.current = cached?.base ?? emptyBase();
      uidRef.current = uid;
      setEmail(loginName(mail));
      setStatus('connecting');
      // Nothing cached: start from an empty view (not this device's own records) until the pull arrives.
      show(cached?.db ?? { ...emptyDb(), criteriaHistory: emptyDb().criteriaHistory, settings: dbRef.current.settings });
      if (!cached) {
        try {
          const fresh = await pull(dbRef.current.settings);
          if (uidRef.current !== uid) return;
          baseRef.current = fresh.base;
          show(fresh.db);
          persist(fresh.db);
          setStatus('synced');
        } catch (e) {
          console.warn(e);
          uidRef.current = null;
          setEmail(null);
          setStatus('local');
          show(repository.load());
          toast('เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาลองใหม่', 'error');
        }
        return;
      }
      await sync();
    },
    [persist, show, sync, toast],
  );

  const leave = useCallback(async () => {
    const uid = uidRef.current;
    uidRef.current = null;
    baseRef.current = emptyBase();
    if (uid) clearCloudCache(uid);
    await supabase.auth.signOut({ scope: 'local' });
    setEmail(null);
    setWaiting(0);
    setStatus('local');
    setPending(null);
    show(repository.load());
  }, [show]);

  const signIn = useCallback(
    async (mail: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(mail), password });
      if (error) return /invalid login/i.test(error.message) ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่';
      try {
        if (!(await isStaff(data.user.id))) {
          await supabase.auth.signOut({ scope: 'local' });
          return 'บัญชีนี้ไม่มีสิทธิ์ Admin';
        }
      } catch {
        await supabase.auth.signOut({ scope: 'local' });
        return 'ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาลองใหม่';
      }
      await enter(data.user.id, data.user.email ?? mail);
      return null;
    },
    [enter],
  );

  const signOut = useCallback(async () => {
    await sync();
    if (uidRef.current && !batchEmpty(diff(baseRef.current, dbRef.current))) {
      toast('ยังมีข้อมูลที่ไม่ได้ส่งขึ้นฐานข้อมูล กรุณาต่ออินเทอร์เน็ตก่อนออกจากระบบ', 'error');
      return;
    }
    await leave();
    toast('ออกจากระบบแล้ว', 'info');
  }, [leave, sync, toast]);

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        const user = data.session?.user;
        if (!user || uidRef.current) return;
        void enter(user.id, user.email ?? '');
        // Access may have been withdrawn since the last visit; offline we keep the saved copy.
        isStaff(user.id).then((ok) => { if (!ok) void leave(); }, () => undefined);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
    const wake = () => {
      if (uidRef.current && document.visibilityState === 'visible') void sync();
    };
    const every = setInterval(wake, 60000);
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    return () => {
      clearInterval(every);
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
    };
  }, [enter, leave, sync]);

  const commit = useCallback(
    (next: AppDatabase) => {
      try {
        persist(next);
      } catch (e) {
        toast('บันทึกลงอุปกรณ์ไม่สำเร็จ (พื้นที่เต็ม?) กรุณาส่งออกไฟล์สำรอง', 'error');
        throw e;
      }
      show(next);
      if (uidRef.current) {
        const n = batchSize(diff(baseRef.current, next));
        setWaiting(n);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void sync(), 400);
      }
    },
    [persist, show, sync, toast],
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
      if (!uidRef.current && e.key && e.key.startsWith('nakae-imc-recovery-board')) {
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

  const localPatients = useMemo(() => (email ? repository.load().patients.length : 0), [email, localTick]);
  const cloud = useMemo<CloudInfo>(
    () => ({
      status, email, ready, waiting, signIn, signOut, syncNow: sync, localPatients,
      clearLocal: () => { repository.save(emptyDb()); setLocalTick((n) => n + 1); },
      uploadLocal: async () => {
        if (dbRef.current.patients.length) return toast('ฐานข้อมูลมีผู้ป่วยอยู่แล้ว จึงไม่นำข้อมูลในเครื่องไปทับ', 'error');
        const own = repository.load();
        commit({ ...own, criteriaHistory: own.criteriaHistory, settings: dbRef.current.settings });
        clearTimeout(timer.current);
        await sync();
        // Only clear this device once the server is known to hold every record.
        if (uidRef.current && own.patients.every((p) => baseRef.current.patients[p.patientId]) && batchEmpty(diff(baseRef.current, dbRef.current))) {
          repository.save(emptyDb());
          setLocalTick((n) => n + 1);
          toast('ย้ายข้อมูลขึ้นฐานข้อมูลแล้ว');
        } else toast('ยังส่งข้อมูลไม่ครบ ข้อมูลเดิมยังอยู่ในเครื่องนี้', 'error');
      },
    }),
    [status, email, ready, waiting, signIn, signOut, sync, localPatients, commit, toast],
  );

  const value = useMemo<StoreValue>(
    () => ({
      db,
      cloud,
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
    [db, cloud, apply, commit, pending, toasts, toast, confirm, confirmState, closeConfirm],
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
