import { describe, expect, it } from 'vitest';
import { BARTHEL_ITEMS, DEFAULT_BANDS, defaultCriteria, interpret, validateBands, validateScores } from '../clinical/barthel';
import {
  addAssessment, addPatient, checkAssessment, deleteLatestAssessment, emptyDb, getReward, parseImport,
  patientAssessments, reviseAssessment, todayISO, updateCriteria, type AssessmentInput, type PatientInput,
} from './operations';
import { characterLevel } from '../game/rewards';
import { defaultCharacter } from '../game/characters';
import type { AppDatabase, BarthelKey } from '../types';

const allMax = Object.fromEntries(BARTHEL_ITEMS.map((i) => [i.key, i.max])) as Record<BarthelKey, number>;
const allZero = Object.fromEntries(BARTHEL_ITEMS.map((i) => [i.key, 0])) as Record<BarthelKey, number>;

/** Scores that sum to `total` by filling items in order. */
function scoresFor(total: number) {
  const s = { ...allZero };
  let left = total;
  for (const i of BARTHEL_ITEMS) {
    const v = Math.min(i.max, left);
    s[i.key] = v;
    left -= v;
  }
  return s;
}

const patient = (id = 'IMC-001', initialADL: number | null = null): PatientInput => ({
  patientId: id, hospital: 'รพ.นครพนม', diagnosis: 'Stroke', symptoms: 'อ่อนแรงซีกขวา',
  onsetDate: '2026-01-01', dischargeDate: '2026-01-10', followupStartDate: '2026-01-11', followupEndDate: '',
  initialADL, characterSettings: defaultCharacter(),
});

function day(n: number) {
  return `2026-02-${String(n).padStart(2, '0')}`;
}

function assess(db: AppDatabase, total: number, date: string, id = 'IMC-001') {
  const input: AssessmentInput = { patientId: id, scores: scoresFor(total), assessmentDate: date, assessor: 'PT01', note: '' };
  return addAssessment(db, input);
}

describe('Barthel scoring', () => {
  it('max total is 20 and min is 0', () => {
    expect(validateScores(allMax).total).toBe(20);
    expect(validateScores(allZero).total).toBe(0);
  });
  it('rejects incomplete, out-of-range and negative scores', () => {
    expect(validateScores({ feeding: 2 }).complete).toBe(false);
    expect(validateScores({ ...allMax, transfer: 4 }).invalid).toContain('transfer');
    expect(validateScores({ ...allMax, bathing: -1 }).invalid).toContain('bathing');
    expect(validateScores({ ...allMax, feeding: 1.5 }).invalid).toContain('feeding');
  });
  it('interprets with agency bands', () => {
    const c = defaultCriteria();
    expect(interpret(4, c).label).toContain('พึ่งพาโดยสมบูรณ์');
    expect(interpret(5, c).label).toContain('ค่อนข้างมาก');
    expect(interpret(11, c).label).toBe('พึ่งพาปานกลาง');
    expect(interpret(12, c).label).toBe('ไม่ต้องพึ่งพา');
  });
  it('validates band continuity', () => {
    expect(validateBands(DEFAULT_BANDS)).toEqual([]);
    expect(validateBands([{ ...DEFAULT_BANDS[0], max: 5 }, ...DEFAULT_BANDS.slice(1)]).length).toBeGreaterThan(0);
  });
});

describe('Recovery journey', () => {
  it('spec example: ADL 4 → 7, coin per round, coins kept when ADL drops', () => {
    let db = addPatient(emptyDb(), patient(), 'PT01');
    let r = assess(db, 4, day(1));
    db = r.db;
    expect(r.toStation).toBe(4);
    expect(db.patients[0].initialADL).toBe(4);
    r = assess(db, 7, day(8));
    db = r.db;
    expect(r.fromStation).toBe(4);
    expect(r.toStation).toBe(7);
    expect(getReward(db, 'IMC-001').earnedCoins).toBe(2);
    expect(r.newAchievements).toContain('risingStar');
    r = assess(db, 3, day(15));
    db = r.db;
    expect(db.patients[0].currentADL).toBe(3);
    expect(getReward(db, 'IMC-001').earnedCoins).toBe(3);
    expect(getReward(db, 'IMC-001').achievements.map((a) => a.id)).toContain('risingStar');
  });

  it('caps at 20 rounds with milestone achievements and level 5', () => {
    let db = addPatient(emptyDb(), patient(), 'PT01');
    for (let i = 1; i <= 20; i++) db = assess(db, 6, day(i)).db;
    const rw = getReward(db, 'IMC-001');
    expect(rw.earnedCoins).toBe(20);
    expect(rw.achievements.map((a) => a.id).sort()).toEqual(['finalJourney', 'firstStep', 'halfwayHero', 'keepMoving', 'recoveryStar']);
    expect(characterLevel(rw.earnedCoins).level).toBe(5);
    expect(() => assess(db, 6, day(21))).toThrow();
    expect(patientAssessments(db, 'IMC-001')).toHaveLength(20);
  });

  it('blocks future dates, out-of-order dates and missing assessor', () => {
    let db = addPatient(emptyDb(), patient(), 'PT01');
    db = assess(db, 5, day(10)).db;
    const base = { patientId: 'IMC-001', scores: scoresFor(6), note: '' };
    expect(checkAssessment(db, { ...base, assessmentDate: day(5), assessor: 'PT01' }).errors.length).toBe(1);
    expect(checkAssessment(db, { ...base, assessmentDate: '2999-01-01', assessor: 'PT01' }).errors.length).toBe(1);
    expect(checkAssessment(db, { ...base, assessmentDate: todayISO(), assessor: ' ' }).errors.length).toBe(1);
    expect(checkAssessment(db, { ...base, scores: scoresFor(15), assessmentDate: todayISO(), assessor: 'x' }).warnings.length).toBe(1);
  });

  it('revisions keep history; only latest may be deleted', () => {
    let db = addPatient(emptyDb(), patient(), 'PT01');
    db = assess(db, 5, day(1)).db;
    db = assess(db, 8, day(2)).db;
    const first = patientAssessments(db, 'IMC-001')[0];
    db = reviseAssessment(db, first.assessmentId, { patientId: 'IMC-001', scores: scoresFor(6), assessmentDate: day(1), assessor: 'PT01', note: '' }, 'กรอกผิดข้อ 3', 'PT02');
    const revised = patientAssessments(db, 'IMC-001')[0];
    expect(revised.totalScore).toBe(6);
    expect(revised.revisions[0].previous.totalScore).toBe(5);
    expect(db.patients[0].initialADL).toBe(6);
    db = deleteLatestAssessment(db, 'IMC-001', 'บันทึกผิดคน', 'PT01');
    expect(patientAssessments(db, 'IMC-001')).toHaveLength(1);
    expect(db.patients[0].currentADL).toBe(6);
    expect(db.audit.some((a) => a.action.includes('ลบผลประเมิน'))).toBe(true);
  });

  it('limits to 10 patients and round-trips JSON export/import', () => {
    let db = emptyDb();
    for (let i = 1; i <= 10; i++) db = addPatient(db, patient(`IMC-${String(i).padStart(3, '0')}`), 'PT01');
    expect(() => addPatient(db, { ...patient('IMC-010') }, 'PT01')).toThrow();
    db = assess(db, 9, day(3), 'IMC-004').db;
    const back = parseImport(JSON.stringify(db));
    expect(back.patients).toHaveLength(10);
    expect(back.assessments[0].totalScore).toBe(9);
    const tampered = JSON.parse(JSON.stringify(db));
    tampered.assessments[0].totalScore = 19;
    expect(() => parseImport(JSON.stringify(tampered))).toThrow();
  });

  it('criteria changes are versioned and old assessments keep their snapshot', () => {
    let db = addPatient(emptyDb(), patient(), 'PT01');
    db = assess(db, 10, day(1)).db;
    const bands = DEFAULT_BANDS.map((b) => ({ ...b }));
    bands[2] = { ...bands[2], max: 12 };
    bands[3] = { ...bands[3], min: 13 };
    db = updateCriteria(db, bands, '', 'หัวหน้างาน', 'ปรับตามแนวทางใหม่');
    expect(db.criteriaHistory).toHaveLength(2);
    expect(patientAssessments(db, 'IMC-001')[0].criteriaVersion).toBe(1);
  });
});
