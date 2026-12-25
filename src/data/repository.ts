// Persistence boundary. The app only talks to `DataRepository`, so the LocalStorage
// prototype can later be swapped for a Supabase implementation (see docs/supabase-schema.sql)
// without touching screens or clinical logic.
import type { AppDatabase } from '../types';
import type { Base } from './cloud';
import { emptyDb, parseImport } from './operations';

export interface DataRepository {
  load(): AppDatabase;
  save(db: AppDatabase): void;
}

const KEY = 'nakae-imc-recovery-board/v1';

export class LocalStorageRepository implements DataRepository {
  load(): AppDatabase {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return emptyDb();
      return parseImport(raw);
    } catch (err) {
      console.error('โหลดข้อมูลไม่สำเร็จ', err);
      // Keep the unreadable copy so nothing is silently lost.
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) localStorage.setItem(`${KEY}/corrupt-${Date.now()}`, raw);
      } catch {
        /* ignore */
      }
      return emptyDb();
    }
  }

  save(db: AppDatabase) {
    localStorage.setItem(KEY, JSON.stringify(db));
  }
}

export const repository: DataRepository = new LocalStorageRepository();

// --- Copy of the shared database while a staff account is signed in ------------
export interface CloudCache {
  db: AppDatabase;
  base: Base;
}
const CLOUD_KEY = (uid: string) => `nakae-imc-cloud/${uid}`;
export function loadCloudCache(uid: string): CloudCache | null {
  try {
    const raw = localStorage.getItem(CLOUD_KEY(uid));
    if (!raw) return null;
    const c = JSON.parse(raw) as CloudCache;
    return { db: parseImport(JSON.stringify(c.db)), base: c.base };
  } catch {
    return null;
  }
}
export function saveCloudCache(uid: string, c: CloudCache) {
  localStorage.setItem(CLOUD_KEY(uid), JSON.stringify(c));
}
/** Leaves no shared patient data on this computer after signing out. */
export function clearCloudCache(uid: string) {
  localStorage.removeItem(CLOUD_KEY(uid));
  localStorage.removeItem('nakae-imc-conflict');
  Object.keys(localStorage).filter((k) => k.startsWith('nakae-imc-draft/')).forEach((k) => localStorage.removeItem(k));
}
export function saveConflictCopy(db: AppDatabase) {
  localStorage.setItem('nakae-imc-conflict', JSON.stringify(db));
}

// --- Drafts (unsaved assessment forms survive page changes) -------------------
const DRAFT_KEY = (patientId: string) => `nakae-imc-draft/${patientId}`;

export function loadDraft<T>(patientId: string): T | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY(patientId));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveDraft(patientId: string, draft: unknown) {
  try {
    localStorage.setItem(DRAFT_KEY(patientId), JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

export function clearDraft(patientId: string) {
  try {
    localStorage.removeItem(DRAFT_KEY(patientId));
  } catch {
    /* ignore */
  }
}
