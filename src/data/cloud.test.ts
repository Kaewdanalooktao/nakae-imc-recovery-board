import { describe, expect, it } from 'vitest';
import { addAssessment, addPatient, deletePatient, emptyDb } from './operations';
import { batchEmpty, batchSize, diff, emptyBase, fromRows, loginEmail, loginName } from './cloud';
import { defaultCharacter } from '../game/characters';

const input = { patientId: 'IMC-001', hospital: 'รพ.นครพนม', diagnosis: 'Stroke', symptoms: '', onsetDate: '2026-01-01', dischargeDate: '', followupStartDate: '2026-01-02', followupEndDate: '', initialADL: null, characterSettings: defaultCharacter() };
const scores = { feeding: 1, grooming: 1, transfer: 1, toiletUse: 1, mobility: 1, dressing: 1, stairs: 1, bathing: 1, bowels: 1, bladder: 1 };
const seeded = () => {
  let db = addPatient(emptyDb(), input, 'PT');
  db = addAssessment(db, { patientId: 'IMC-001', assessmentDate: '2026-01-05', scores, assessor: 'PT', note: '' } as never).db;
  return db;
};
/** Pretend server: turns a pushed batch into table rows. */
const rows = (b: ReturnType<typeof diff>) => ({
  patients: (b.patients as any[]).map((p) => ({ patient_id: p.patientId, hospital: p.hospital, diagnosis: p.diagnosis, symptoms: p.symptoms, onset_date: p.onsetDate, discharge_date: p.dischargeDate || null, followup_start_date: p.followupStartDate, followup_end_date: null, initial_adl: p.initialADL, initial_adl_source: p.initialADLSource, character_settings: p.characterSettings, created_at: p.createdAt.replace('Z', '+00:00'), updated_at: p.updatedAt.replace('Z', '+00:00'), row_version: 1 })),
  assessments: (b.assessments as any[]).map((a) => ({ assessment_id: a.assessmentId, patient_id: a.patientId, round_number: a.roundNumber, assessment_date: a.assessmentDate, ...scores, toilet_use: a.toiletUse, total_score: 10, dependency_level: a.dependencyLevel, criteria_version: a.criteriaVersion, assessor: a.assessor, note: a.note, revisions: a.revisions, created_at: a.createdAt, row_version: 1 })),
  criteria: b.criteria.map((c) => ({ version: c.version, bands: c.bands, source: c.source, changed_at: c.changedAt, changed_by: c.changedBy, reason: c.reason })),
  audit: b.audit.map((a) => ({ id: a.id, ts: a.ts, action: a.action, patient_id: a.patientId ?? null, detail: a.detail, by_name: a.by ?? null })),
});

describe('cloud sync', () => {
  it('round-trips without leaving phantom changes', () => {
    const db = seeded();
    const b = diff(emptyBase(), db);
    expect(batchSize(b)).toBe(2);
    const back = fromRows(rows(b), db.settings);
    expect(batchEmpty(diff(back.base, back.db))).toBe(true);
    expect(back.db.patients[0].currentADL).toBe(10);
    expect(back.db.rewards[0].earnedCoins).toBe(1);
    expect(batchEmpty(diff(back.base, db))).toBe(true);
  });
  it('sends only what changed, with the version it was based on', () => {
    const db = seeded();
    const { base } = fromRows(rows(diff(emptyBase(), db)), db.settings);
    const edited = { ...db, patients: db.patients.map((p) => ({ ...p, hospital: 'รพ.นาแก' })) };
    const b = diff(base, edited);
    expect(b.patients).toHaveLength(1);
    expect((b.patients[0] as any).base).toBe(1);
    expect(b.assessments).toHaveLength(0);
    const removed = diff(base, deletePatient(db, 'IMC-001', 'PT'));
    expect(removed.deletePatients).toEqual([{ id: 'IMC-001', base: 1 }]);
    expect(removed.deleteAssessments).toHaveLength(1);
  });
});

describe('sign-in name', () => {
  it('accepts a user name or an email', () => {
    expect(loginEmail(' Somchai ')).toBe('somchai@imcboard.local');
    expect(loginEmail('a@b.com')).toBe('a@b.com');
    expect(loginName('somchai@imcboard.local')).toBe('somchai');
  });
});
