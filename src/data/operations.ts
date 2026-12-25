// Pure, testable database operations. Every function returns a NEW AppDatabase.
// Clinical rules enforced here (not only in the UI):
//  - scores validated per item, totals computed by the system (never typed in)
//  - max 20 rounds, rounds are sequential, dates not in the future / not before previous round
//  - edits keep a full revision history; only the latest round may be deleted (with reason, audited)
import type {
  AchievementId, AppDatabase, Assessment, AssessmentSnapshot, AuditEntry, BarthelScores, CriteriaBand, Patient,
} from '../types';
import {
  BARTHEL_KEYS, LARGE_CHANGE_THRESHOLD, MAX_ROUNDS, defaultCriteria, interpret, validateBands, validateScores,
} from '../clinical/barthel';
import { characterLevel, computeReward } from '../game/rewards';
import { defaultCharacter } from '../game/characters';

export const MAX_PATIENTS = 10;
export const PATIENT_IDS = Array.from({ length: MAX_PATIENTS }, (_, i) => `IMC-${String(i + 1).padStart(3, '0')}`);

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function emptyDb(): AppDatabase {
  return {
    schemaVersion: 1,
    patients: [],
    assessments: [],
    rewards: [],
    criteriaHistory: [defaultCriteria()],
    audit: [],
    settings: { graphicsQuality: 'auto', showAllLabels: true, lastAssessor: '', lastPatientId: null },
  };
}

export function activeCriteria(db: AppDatabase) {
  return db.criteriaHistory[db.criteriaHistory.length - 1];
}

export function patientAssessments(db: AppDatabase, patientId: string): Assessment[] {
  return db.assessments.filter((a) => a.patientId === patientId).sort((a, b) => a.roundNumber - b.roundNumber);
}

export function getReward(db: AppDatabase, patientId: string) {
  return db.rewards.find((r) => r.patientId === patientId) ?? { patientId, earnedCoins: 0, achievements: [] };
}

export type PatientStatus = 'pending' | 'active' | 'completed';
export const STATUS_LABEL: Record<PatientStatus, string> = {
  pending: 'รอเริ่มติดตาม',
  active: 'กำลังติดตาม',
  completed: 'สิ้นสุดการติดตาม',
};

export function patientStatus(p: Patient, assessmentCount: number, today = todayISO()): PatientStatus {
  if (assessmentCount >= MAX_ROUNDS) return 'completed';
  if (p.followupEndDate && today > p.followupEndDate) return 'completed';
  if (p.followupStartDate && today >= p.followupStartDate) return 'active';
  return assessmentCount > 0 ? 'active' : 'pending';
}

/** Highest station ever reached from real records (used only to colour map stations). */
export function maxReachedStation(p: Patient, list: Assessment[]): number | null {
  const vals = list.map((a) => a.totalScore);
  if (p.initialADL !== null) vals.push(p.initialADL);
  return vals.length ? Math.max(...vals) : null;
}

function audit(db: AppDatabase, entry: Omit<AuditEntry, 'id' | 'ts'>): AppDatabase {
  return { ...db, audit: [...db.audit, { id: uid('log'), ts: new Date().toISOString(), ...entry }].slice(-1000) };
}

/** Re-derives currentADL / round-1 baseline / reward for one patient from the stored assessments. */
function recompute(db: AppDatabase, patientId: string): AppDatabase {
  const list = patientAssessments(db, patientId);
  const patients = db.patients.map((p) => {
    if (p.patientId !== patientId) return p;
    let initialADL = p.initialADL;
    let initialADLSource = p.initialADLSource;
    if (list.length && (initialADLSource === 'round1' || initialADL === null)) {
      initialADL = list[0].totalScore;
      initialADLSource = 'round1';
    } else if (!list.length && initialADLSource === 'round1') {
      initialADL = null;
      initialADLSource = null;
    }
    const currentADL = list.length ? list[list.length - 1].totalScore : initialADL;
    return { ...p, initialADL, initialADLSource, currentADL };
  });
  const patient = patients.find((p) => p.patientId === patientId);
  const others = db.rewards.filter((r) => r.patientId !== patientId);
  const rewards = patient
    ? [...others, computeReward(patient, list, db.rewards.find((r) => r.patientId === patientId))]
    : others;
  return { ...db, patients, rewards };
}

// --- Patients ----------------------------------------------------------------

export type PatientInput = Omit<Patient, 'currentADL' | 'createdAt' | 'updatedAt' | 'initialADLSource'>;

export function validatePatient(input: PatientInput, db: AppDatabase, isNew: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (!PATIENT_IDS.includes(input.patientId)) e.patientId = 'หมายเลขผู้ป่วยต้องเป็น IMC-001 ถึง IMC-010';
  if (isNew && db.patients.some((p) => p.patientId === input.patientId)) e.patientId = 'หมายเลขนี้ถูกใช้แล้ว';
  if (isNew && db.patients.length >= MAX_PATIENTS) e.patientId = `ลงทะเบียนได้สูงสุด ${MAX_PATIENTS} ราย`;
  if (!input.hospital.trim()) e.hospital = 'กรุณาระบุโรงพยาบาลแม่ข่าย';
  if (!input.diagnosis.trim()) e.diagnosis = 'กรุณาระบุการวินิจฉัยโรค';
  if (!input.onsetDate) e.onsetDate = 'กรุณาระบุวันที่เริ่มป่วย';
  if (!input.followupStartDate) e.followupStartDate = 'กรุณาระบุวันเริ่มต้นติดตาม';
  const today = todayISO();
  if (input.onsetDate && input.onsetDate > today) e.onsetDate = 'วันที่เริ่มป่วยต้องไม่เป็นวันในอนาคต';
  if (input.dischargeDate && input.onsetDate && input.dischargeDate < input.onsetDate)
    e.dischargeDate = 'วันที่ D/C ต้องไม่ก่อนวันที่เริ่มป่วย';
  if (input.followupStartDate && input.onsetDate && input.followupStartDate < input.onsetDate)
    e.followupStartDate = 'วันเริ่มติดตามต้องไม่ก่อนวันที่เริ่มป่วย';
  if (input.followupEndDate && input.followupStartDate && input.followupEndDate < input.followupStartDate)
    e.followupEndDate = 'วันสิ้นสุดติดตามต้องไม่ก่อนวันเริ่มติดตาม';
  if (input.initialADL !== null && (!Number.isInteger(input.initialADL) || input.initialADL < 0 || input.initialADL > 20))
    e.initialADL = 'คะแนน ADL ต้องเป็นจำนวนเต็ม 0–20';
  return e;
}

export function addPatient(db: AppDatabase, input: PatientInput, by: string): AppDatabase {
  const errors = validatePatient(input, db, true);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  const now = new Date().toISOString();
  const patient: Patient = {
    ...input,
    characterSettings: input.characterSettings ?? defaultCharacter(),
    initialADLSource: input.initialADL !== null ? 'registration' : null,
    currentADL: input.initialADL,
    createdAt: now,
    updatedAt: now,
  };
  let next: AppDatabase = { ...db, patients: [...db.patients, patient].sort((a, b) => a.patientId.localeCompare(b.patientId)) };
  next = recompute(next, patient.patientId);
  return audit(next, { action: 'ลงทะเบียนผู้ป่วย', patientId: patient.patientId, detail: `ลงทะเบียน ${patient.patientId}`, by });
}

export function updatePatient(db: AppDatabase, input: PatientInput, by: string): AppDatabase {
  const existing = db.patients.find((p) => p.patientId === input.patientId);
  if (!existing) throw new Error('ไม่พบผู้ป่วย');
  const errors = validatePatient(input, db, false);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  const hasAssessments = db.assessments.some((a) => a.patientId === input.patientId);
  // Baseline coming from round 1 cannot be overwritten from the registration form.
  const lockBaseline = existing.initialADLSource === 'round1' && hasAssessments;
  const changes: string[] = [];
  (['hospital', 'diagnosis', 'symptoms', 'onsetDate', 'dischargeDate', 'followupStartDate', 'followupEndDate'] as const).forEach((k) => {
    if (existing[k] !== input[k]) changes.push(`${k}: "${existing[k]}" → "${input[k]}"`);
  });
  if (!lockBaseline && existing.initialADL !== input.initialADL)
    changes.push(`initialADL: ${existing.initialADL ?? '-'} → ${input.initialADL ?? '-'}`);
  const updated: Patient = {
    ...existing,
    ...input,
    initialADL: lockBaseline ? existing.initialADL : input.initialADL,
    initialADLSource: lockBaseline ? 'round1' : input.initialADL !== null ? 'registration' : null,
    updatedAt: new Date().toISOString(),
  };
  let next: AppDatabase = { ...db, patients: db.patients.map((p) => (p.patientId === updated.patientId ? updated : p)) };
  next = recompute(next, updated.patientId);
  return changes.length
    ? audit(next, { action: 'แก้ไขข้อมูลผู้ป่วย', patientId: updated.patientId, detail: changes.join('; '), by })
    : next;
}

export function updateCharacter(db: AppDatabase, patientId: string, settings: Patient['characterSettings']): AppDatabase {
  return {
    ...db,
    patients: db.patients.map((p) => (p.patientId === patientId ? { ...p, characterSettings: settings, updatedAt: new Date().toISOString() } : p)),
  };
}

export function deletePatient(db: AppDatabase, patientId: string, by: string): AppDatabase {
  const n = db.assessments.filter((a) => a.patientId === patientId).length;
  const next: AppDatabase = {
    ...db,
    patients: db.patients.filter((p) => p.patientId !== patientId),
    assessments: db.assessments.filter((a) => a.patientId !== patientId),
    rewards: db.rewards.filter((r) => r.patientId !== patientId),
    settings: db.settings.lastPatientId === patientId ? { ...db.settings, lastPatientId: null } : db.settings,
  };
  return audit(next, { action: 'ลบผู้ป่วย', patientId, detail: `ลบผู้ป่วยและผลประเมิน ${n} ครั้ง`, by });
}

// --- Assessments -------------------------------------------------------------

export interface AssessmentInput {
  patientId: string;
  scores: Partial<Record<keyof BarthelScores, number | null>>;
  assessmentDate: string;
  assessor: string;
  note: string;
}

export interface Check {
  errors: string[];
  warnings: string[];
  total: number | null;
}

/** Validates an assessment before save. `editingId` = assessment being revised. */
export function checkAssessment(db: AppDatabase, input: AssessmentInput, editingId?: string): Check {
  const errors: string[] = [];
  const warnings: string[] = [];
  const patient = db.patients.find((p) => p.patientId === input.patientId);
  if (!patient) return { errors: ['ไม่พบผู้ป่วย'], warnings, total: null };
  const v = validateScores(input.scores);
  if (v.missing.length) errors.push(`ยังไม่ได้เลือกคะแนน ${v.missing.length} ข้อ`);
  if (v.invalid.length) errors.push('พบคะแนนเกินช่วงหรือไม่ถูกต้อง');
  if (!input.assessmentDate) errors.push('กรุณาระบุวันที่ประเมิน');
  if (!input.assessor.trim()) errors.push('กรุณาระบุชื่อหรือรหัสผู้ประเมิน');

  const list = patientAssessments(db, input.patientId);
  const editing = editingId ? list.find((a) => a.assessmentId === editingId) : undefined;
  if (!editingId && list.length >= MAX_ROUNDS) errors.push(`ประเมินครบ ${MAX_ROUNDS} ครั้งแล้ว`);

  const idx = editing ? list.indexOf(editing) : list.length;
  const prev = idx > 0 ? list[idx - 1] : undefined;
  const nextA = editing ? list[idx + 1] : undefined;
  if (input.assessmentDate) {
    if (input.assessmentDate > todayISO()) errors.push('วันที่ประเมินต้องไม่เป็นวันในอนาคต');
    if (prev && input.assessmentDate < prev.assessmentDate)
      errors.push(`วันที่ประเมินต้องไม่ก่อนครั้งที่ ${prev.roundNumber} (${prev.assessmentDate})`);
    if (nextA && input.assessmentDate > nextA.assessmentDate)
      errors.push(`วันที่ประเมินต้องไม่หลังครั้งที่ ${nextA.roundNumber} (${nextA.assessmentDate})`);
    const sameDay = list.filter((a) => a.assessmentDate === input.assessmentDate && a.assessmentId !== editingId);
    if (sameDay.length)
      warnings.push(`มีผลประเมินวันที่ ${input.assessmentDate} อยู่แล้ว (ครั้งที่ ${sameDay.map((a) => a.roundNumber).join(', ')}) – ตรวจสอบว่าไม่ใช่การบันทึกซ้ำ`);
    if (patient.onsetDate && input.assessmentDate < patient.onsetDate) warnings.push('วันที่ประเมินอยู่ก่อนวันที่เริ่มป่วย');
    if (patient.followupStartDate && input.assessmentDate < patient.followupStartDate) warnings.push('วันที่ประเมินอยู่ก่อนวันเริ่มต้นติดตาม');
    if (patient.followupEndDate && input.assessmentDate > patient.followupEndDate) warnings.push('วันที่ประเมินอยู่หลังวันสิ้นสุดการติดตาม');
  }
  if (v.total !== null && prev && Math.abs(v.total - prev.totalScore) >= LARGE_CHANGE_THRESHOLD)
    warnings.push(`คะแนนเปลี่ยนแปลงจากครั้งก่อน ${v.total - prev.totalScore > 0 ? '+' : ''}${v.total - prev.totalScore} คะแนน (≥ ${LARGE_CHANGE_THRESHOLD}) – กรุณาตรวจสอบความถูกต้อง`);
  return { errors, warnings, total: v.total };
}

function scoresOf(input: AssessmentInput): BarthelScores {
  return Object.fromEntries(BARTHEL_KEYS.map((k) => [k, input.scores[k] as number])) as BarthelScores;
}

export interface AddResult {
  db: AppDatabase;
  assessment: Assessment;
  fromStation: number | null;
  toStation: number;
  newAchievements: AchievementId[];
  levelBefore: number;
  levelAfter: number;
}

export function addAssessment(db: AppDatabase, input: AssessmentInput): AddResult {
  const check = checkAssessment(db, input);
  if (check.errors.length || check.total === null) throw new Error(check.errors[0] ?? 'ข้อมูลไม่ถูกต้อง');
  const list = patientAssessments(db, input.patientId);
  const patient = db.patients.find((p) => p.patientId === input.patientId)!;
  // Guard against accidental double-submit (identical date + scores within 5 s).
  const last = list[list.length - 1];
  const scores = scoresOf(input);
  if (last && last.assessmentDate === input.assessmentDate && Date.now() - new Date(last.createdAt).getTime() < 5000 && BARTHEL_KEYS.every((k) => last[k] === scores[k]))
    throw new Error('ตรวจพบการบันทึกซ้ำ – ผลประเมินนี้ถูกบันทึกไปแล้ว');
  const criteria = activeCriteria(db);
  const assessment: Assessment = {
    ...scores,
    assessmentId: uid('asm'),
    patientId: input.patientId,
    roundNumber: list.length + 1,
    assessmentDate: input.assessmentDate,
    totalScore: check.total,
    dependencyLevel: interpret(check.total, criteria).label,
    criteriaVersion: criteria.version,
    assessor: input.assessor.trim(),
    note: input.note.trim(),
    createdAt: new Date().toISOString(),
    revisions: [],
  };
  const before = getReward(db, input.patientId);
  let next: AppDatabase = {
    ...db,
    assessments: [...db.assessments, assessment],
    settings: { ...db.settings, lastAssessor: assessment.assessor },
  };
  next = recompute(next, input.patientId);
  next = audit(next, {
    action: 'บันทึกผลประเมิน ADL',
    patientId: input.patientId,
    detail: `ครั้งที่ ${assessment.roundNumber}: ${assessment.totalScore}/20 (${assessment.dependencyLevel})`,
    by: assessment.assessor,
  });
  const after = getReward(next, input.patientId);
  const beforeIds = new Set(before.achievements.map((a) => a.id));
  return {
    db: next,
    assessment,
    fromStation: patient.currentADL,
    toStation: assessment.totalScore,
    newAchievements: after.achievements.map((a) => a.id).filter((id) => !beforeIds.has(id)),
    levelBefore: characterLevel(before.earnedCoins).level,
    levelAfter: characterLevel(after.earnedCoins).level,
  };
}

function snapshot(a: Assessment): AssessmentSnapshot {
  const s = Object.fromEntries(BARTHEL_KEYS.map((k) => [k, a[k]])) as BarthelScores;
  return { ...s, assessmentDate: a.assessmentDate, totalScore: a.totalScore, dependencyLevel: a.dependencyLevel, assessor: a.assessor, note: a.note };
}

export function reviseAssessment(db: AppDatabase, assessmentId: string, input: AssessmentInput, reason: string, revisedBy: string): AppDatabase {
  const existing = db.assessments.find((a) => a.assessmentId === assessmentId);
  if (!existing) throw new Error('ไม่พบผลประเมิน');
  if (!reason.trim()) throw new Error('กรุณาระบุเหตุผลการแก้ไข');
  if (!revisedBy.trim()) throw new Error('กรุณาระบุผู้แก้ไข');
  const check = checkAssessment(db, { ...input, patientId: existing.patientId }, assessmentId);
  if (check.errors.length || check.total === null) throw new Error(check.errors[0] ?? 'ข้อมูลไม่ถูกต้อง');
  const criteria = activeCriteria(db);
  const updated: Assessment = {
    ...existing,
    ...scoresOf(input),
    assessmentDate: input.assessmentDate,
    assessor: input.assessor.trim(),
    note: input.note.trim(),
    totalScore: check.total,
    dependencyLevel: interpret(check.total, criteria).label,
    criteriaVersion: criteria.version,
    revisions: [...existing.revisions, { revisedAt: new Date().toISOString(), revisedBy: revisedBy.trim(), reason: reason.trim(), previous: snapshot(existing) }],
  };
  let next: AppDatabase = { ...db, assessments: db.assessments.map((a) => (a.assessmentId === assessmentId ? updated : a)) };
  next = recompute(next, existing.patientId);
  return audit(next, {
    action: 'แก้ไขผลประเมิน ADL',
    patientId: existing.patientId,
    detail: `ครั้งที่ ${existing.roundNumber}: ${existing.totalScore} → ${updated.totalScore} เหตุผล: ${reason.trim()}`,
    by: revisedBy.trim(),
  });
}

export function deleteLatestAssessment(db: AppDatabase, patientId: string, reason: string, by: string): AppDatabase {
  const list = patientAssessments(db, patientId);
  const last = list[list.length - 1];
  if (!last) throw new Error('ไม่มีผลประเมินให้ลบ');
  if (!reason.trim()) throw new Error('กรุณาระบุเหตุผลการลบ');
  let next: AppDatabase = { ...db, assessments: db.assessments.filter((a) => a.assessmentId !== last.assessmentId) };
  next = recompute(next, patientId);
  return audit(next, {
    action: 'ลบผลประเมิน ADL (บันทึกผิดพลาด)',
    patientId,
    detail: `ครั้งที่ ${last.roundNumber} วันที่ ${last.assessmentDate} คะแนน ${last.totalScore} – เหตุผล: ${reason.trim()} | ข้อมูลเดิม: ${JSON.stringify(snapshot(last))}`,
    by,
  });
}

// --- Criteria ----------------------------------------------------------------

export function updateCriteria(db: AppDatabase, bands: CriteriaBand[], source: string, changedBy: string, reason: string): AppDatabase {
  const errors = validateBands(bands);
  if (errors.length) throw new Error(errors[0]);
  if (!changedBy.trim()) throw new Error('กรุณาระบุผู้เปลี่ยนแปลงเกณฑ์');
  if (!reason.trim()) throw new Error('กรุณาระบุเหตุผลการเปลี่ยนแปลงเกณฑ์');
  const cur = activeCriteria(db);
  const nextCriteria = {
    version: cur.version + 1,
    bands: [...bands].sort((a, b) => a.min - b.min).map((b) => ({ ...b, label: b.label.trim() })),
    source: source.trim() || cur.source,
    changedAt: new Date().toISOString(),
    changedBy: changedBy.trim(),
    reason: reason.trim(),
  };
  const next = { ...db, criteriaHistory: [...db.criteriaHistory, nextCriteria] };
  return audit(next, { action: 'เปลี่ยนเกณฑ์แปลผล ADL', detail: `เวอร์ชัน ${cur.version} → ${nextCriteria.version}: ${reason.trim()}`, by: changedBy.trim() });
}

// --- Import ------------------------------------------------------------------

export function parseImport(json: string): AppDatabase {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('ไฟล์ไม่ใช่ JSON ที่ถูกต้อง');
  }
  const d = data as Partial<AppDatabase>;
  if (!d || d.schemaVersion !== 1 || !Array.isArray(d.patients) || !Array.isArray(d.assessments))
    throw new Error('รูปแบบไฟล์สำรองไม่ถูกต้อง (ต้องเป็นไฟล์ที่ส่งออกจากระบบนี้)');
  if (d.patients.length > MAX_PATIENTS) throw new Error(`ไฟล์มีผู้ป่วยเกิน ${MAX_PATIENTS} ราย`);
  for (const a of d.assessments) {
    const v = validateScores(a);
    if (!v.complete || v.total !== a.totalScore) throw new Error(`ผลประเมิน ${a.patientId} ครั้งที่ ${a.roundNumber} มีคะแนนไม่ถูกต้อง`);
    if (!d.patients.some((p) => p.patientId === a.patientId)) throw new Error(`พบผลประเมินของผู้ป่วยที่ไม่มีในระบบ (${a.patientId})`);
  }
  const base = emptyDb();
  let db: AppDatabase = {
    schemaVersion: 1,
    patients: d.patients.map((p) => ({ ...p, characterSettings: { ...defaultCharacter(), ...p.characterSettings }, initialADLSource: p.initialADLSource ?? (p.initialADL !== null ? 'registration' : null) })),
    assessments: d.assessments.map((a) => ({ ...a, revisions: a.revisions ?? [], note: a.note ?? '' })),
    rewards: Array.isArray(d.rewards) ? d.rewards : [],
    criteriaHistory: Array.isArray(d.criteriaHistory) && d.criteriaHistory.length ? d.criteriaHistory : base.criteriaHistory,
    audit: Array.isArray(d.audit) ? d.audit : [],
    settings: { ...base.settings, ...(d.settings ?? {}) },
  };
  for (const p of db.patients) db = recompute(db, p.patientId);
  return db;
}
