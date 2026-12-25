// Persistence boundary. The app only talks to `DataRepository`, so the LocalStorage
// prototype can later be swapped for a Supabase implementation (see docs/supabase-schema.sql)
// without touching screens or clinical logic.
import type { AppDatabase } from '../types';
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
