// Shared database (Supabase). Pure diff/convert helpers first, network calls after.
// The key below is a *publishable* key: it is meant to be in the page. Access is decided by
// row-level security on the server (only accounts listed in imcboard_staff can read or write).
import { createClient } from '@supabase/supabase-js';
import type { AppDatabase, Assessment, AuditEntry, InterpretationCriteria, Patient } from '../types';
import { emptyDb, parseImport } from './operations';

const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://dusdtksazktyaafyeblj.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_Kd5hb3iSc40MV9G4ejy-fw_uRK1dY9A';
export const supabase = createClient(URL, KEY, { auth: { storageKey: 'nakae-imc-auth', detectSessionInUrl: false } });

/** Staff may sign in with a plain user name; the account itself is stored as name@imcboard.local. */
export const USER_DOMAIN = '@imcboard.local';
export const loginEmail = (name: string) => {
  const n = name.trim().toLowerCase();
  return n.includes('@') ? n : n + USER_DOMAIN;
};
export const loginName = (email: string) => (email.endsWith(USER_DOMAIN) ? email.slice(0, -USER_DOMAIN.length) : email);

type Known = Record<string, { v: number; json: string }>;
/** What the server held the last time we talked to it. */
export interface Base {
  patients: Known;
  assessments: Known;
  criteria: number[];
  audit: string[];
}
export const emptyBase = (): Base => ({ patients: {}, assessments: {}, criteria: [], audit: [] });

const iso = (s: string | null | undefined) => (s ? new Date(s).toISOString() : '');
const sorted = (o: unknown): unknown =>
  Array.isArray(o) ? o.map(sorted)
    : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)]))
      : o;
const canon = (o: unknown) => JSON.stringify(sorted(o));

export function patientPayload(p: Patient) {
  const { currentADL: _derived, ...rest } = p;
  return { ...rest, createdAt: iso(p.createdAt), updatedAt: iso(p.updatedAt) };
}
export function assessmentPayload(a: Assessment) {
  const { totalScore: _derived, ...rest } = a;
  return { ...rest, createdAt: iso(a.createdAt) };
}

export interface Batch {
  deleteAssessments: { id: string; base: number }[];
  deletePatients: { id: string; base: number }[];
  patients: unknown[];
  assessments: unknown[];
  criteria: InterpretationCriteria[];
  audit: AuditEntry[];
}

/** Changes made here since the last sync. */
export function diff(base: Base, db: AppDatabase): Batch {
  const changed = <T,>(list: T[], known: Known, id: (x: T) => string, payload: (x: T) => object) =>
    list.flatMap((x) => {
      const p = payload(x);
      const k = known[id(x)];
      return k && k.json === canon(p) ? [] : [{ ...p, base: k?.v ?? 0 }];
    });
  const gone = (known: Known, ids: string[]) => Object.entries(known).filter(([id]) => !ids.includes(id)).map(([id, k]) => ({ id, base: k.v }));
  return {
    deleteAssessments: gone(base.assessments, db.assessments.map((a) => a.assessmentId)),
    deletePatients: gone(base.patients, db.patients.map((p) => p.patientId)),
    patients: changed(db.patients, base.patients, (p) => p.patientId, patientPayload),
    assessments: changed(db.assessments, base.assessments, (a) => a.assessmentId, assessmentPayload),
    criteria: db.criteriaHistory.filter((c) => !base.criteria.includes(c.version)),
    audit: db.audit.filter((a) => !base.audit.includes(a.id)),
  };
}

export const batchSize = (b: Batch) => b.deleteAssessments.length + b.deletePatients.length + b.patients.length + b.assessments.length;
export const batchEmpty = (b: Batch) => batchSize(b) + b.criteria.length + b.audit.length === 0;

/* eslint-disable @typescript-eslint/no-explicit-any */
export function fromRows(rows: { patients: any[]; assessments: any[]; criteria: any[]; audit: any[] }, settings: AppDatabase['settings']): { db: AppDatabase; base: Base } {
  const patients: Patient[] = rows.patients.map((r) => ({
    patientId: r.patient_id, hospital: r.hospital, diagnosis: r.diagnosis, symptoms: r.symptoms,
    onsetDate: r.onset_date, dischargeDate: r.discharge_date ?? '', followupStartDate: r.followup_start_date, followupEndDate: r.followup_end_date ?? '',
    initialADL: r.initial_adl, initialADLSource: r.initial_adl_source, currentADL: null,
    characterSettings: r.character_settings, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
  }));
  const assessments: Assessment[] = rows.assessments.map((r) => ({
    assessmentId: r.assessment_id, patientId: r.patient_id, roundNumber: r.round_number, assessmentDate: r.assessment_date,
    feeding: r.feeding, grooming: r.grooming, transfer: r.transfer, toiletUse: r.toilet_use, mobility: r.mobility,
    dressing: r.dressing, stairs: r.stairs, bathing: r.bathing, bowels: r.bowels, bladder: r.bladder,
    totalScore: r.total_score, dependencyLevel: r.dependency_level, criteriaVersion: r.criteria_version,
    assessor: r.assessor, note: r.note, revisions: r.revisions, createdAt: iso(r.created_at),
  }));
  const criteria: InterpretationCriteria[] = rows.criteria.map((r) => ({
    version: r.version, bands: r.bands, source: r.source, changedAt: iso(r.changed_at), changedBy: r.changed_by, reason: r.reason,
  }));
  const audit: AuditEntry[] = rows.audit.map((r) => ({
    id: r.id, ts: iso(r.ts), action: r.action, detail: r.detail, ...(r.patient_id ? { patientId: r.patient_id } : {}), ...(r.by_name ? { by: r.by_name } : {}),
  }));
  const db = parseImport(JSON.stringify({
    ...emptyDb(), patients, assessments, audit, settings, ...(criteria.length ? { criteriaHistory: criteria } : {}),
  }));
  // The base is taken from the *normalised* records, so an untouched record never looks changed.
  const known = <T,>(list: T[], id: (x: T) => string, payload: (x: T) => object, versions: Map<string, number>): Known =>
    Object.fromEntries(list.map((x) => [id(x), { v: versions.get(id(x))!, json: canon(payload(x)) }]));
  return {
    db,
    base: {
      patients: known(db.patients, (p) => p.patientId, patientPayload, new Map(rows.patients.map((r) => [r.patient_id, r.row_version]))),
      assessments: known(db.assessments, (a) => a.assessmentId, assessmentPayload, new Map(rows.assessments.map((r) => [r.assessment_id, r.row_version]))),
      criteria: criteria.map((c) => c.version),
      audit: audit.map((a) => a.id),
    },
  };
}

export async function pull(settings: AppDatabase['settings']) {
  const [p, a, c, l] = await Promise.all([
    supabase.from('imcboard_patients').select('*').order('patient_id'),
    supabase.from('imcboard_assessments').select('*').order('patient_id').order('round_number'),
    supabase.from('imcboard_criteria').select('*').order('version'),
    supabase.from('imcboard_audit').select('*').order('ts', { ascending: false }).limit(1000),
  ]);
  const err = p.error ?? a.error ?? c.error ?? l.error;
  if (err) throw err;
  return fromRows({ patients: p.data!, assessments: a.data!, criteria: c.data!, audit: l.data!.slice().reverse() }, settings);
}

export async function push(b: Batch) {
  const { error } = await supabase.rpc('imcboard_push', { batch: b });
  if (error) throw error;
}

export async function isStaff(uid: string) {
  const { data, error } = await supabase.from('imcboard_staff').select('user_id').eq('user_id', uid);
  if (error) throw error;
  return data.length > 0;
}
