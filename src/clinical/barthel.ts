// Barthel ADL Index (20-point version). Pure clinical logic – no game code here.
import type { BarthelKey, BarthelScores, CriteriaBand, InterpretationCriteria } from '../types';

export interface BarthelOption {
  score: number;
  text: string;
}

export interface BarthelItem {
  key: BarthelKey;
  no: number;
  en: string;
  th: string;
  max: number;
  options: BarthelOption[];
}

export const BARTHEL_ITEMS: BarthelItem[] = [
  {
    key: 'feeding', no: 1, en: 'Feeding', th: 'การรับประทานอาหาร', max: 2,
    options: [
      { score: 0, text: 'ไม่สามารถตักอาหารเข้าปากได้ ต้องมีคนป้อน' },
      { score: 1, text: 'ตักอาหารเองได้แต่ต้องมีคนช่วยเตรียมหรือตัดอาหาร' },
      { score: 2, text: 'ตักอาหารและช่วยตัวเองได้เป็นปกติ' },
    ],
  },
  {
    key: 'grooming', no: 2, en: 'Grooming', th: 'การล้างหน้า หวีผม แปรงฟัน โกนหนวด', max: 1,
    options: [
      { score: 0, text: 'ต้องการความช่วยเหลือ' },
      { score: 1, text: 'ทำเองได้ รวมทั้งกรณีเตรียมอุปกรณ์ไว้ให้' },
    ],
  },
  {
    key: 'transfer', no: 3, en: 'Transfer', th: 'การลุกนั่งจากที่นอนหรือเตียงไปเก้าอี้', max: 3,
    options: [
      { score: 0, text: 'ไม่สามารถนั่งได้ หรือต้องใช้คนสองคนช่วยยก' },
      { score: 1, text: 'ต้องการความช่วยเหลืออย่างมาก' },
      { score: 2, text: 'ต้องการความช่วยเหลือเล็กน้อยหรือดูแลความปลอดภัย' },
      { score: 3, text: 'ทำได้เอง' },
    ],
  },
  {
    key: 'toiletUse', no: 4, en: 'Toilet Use', th: 'การใช้ห้องน้ำ', max: 2,
    options: [
      { score: 0, text: 'ช่วยตัวเองไม่ได้' },
      { score: 1, text: 'ทำเองได้บางส่วน ต้องการความช่วยเหลือบางอย่าง' },
      { score: 2, text: 'ช่วยตัวเองได้ดี' },
    ],
  },
  {
    key: 'mobility', no: 5, en: 'Mobility', th: 'การเคลื่อนที่ภายในห้องหรือบ้าน', max: 3,
    options: [
      { score: 0, text: 'เคลื่อนที่ไปไหนไม่ได้' },
      { score: 1, text: 'ใช้รถเข็นเคลื่อนที่ได้เอง' },
      { score: 2, text: 'เดินหรือเคลื่อนที่โดยมีคนช่วย' },
      { score: 3, text: 'เดินหรือเคลื่อนที่ได้เอง' },
    ],
  },
  {
    key: 'dressing', no: 6, en: 'Dressing', th: 'การสวมใส่เสื้อผ้า', max: 2,
    options: [
      { score: 0, text: 'ต้องมีคนสวมใส่ให้' },
      { score: 1, text: 'ช่วยตัวเองได้ประมาณ 50%' },
      { score: 2, text: 'ช่วยตัวเองได้ดี' },
    ],
  },
  {
    key: 'stairs', no: 7, en: 'Stairs', th: 'การขึ้นลงบันได 1 ชั้น', max: 2,
    options: [
      { score: 0, text: 'ไม่สามารถทำได้' },
      { score: 1, text: 'ต้องการคนช่วย' },
      { score: 2, text: 'ขึ้นลงได้เอง' },
    ],
  },
  {
    key: 'bathing', no: 8, en: 'Bathing', th: 'การอาบน้ำ', max: 1,
    options: [
      { score: 0, text: 'ต้องมีคนช่วย' },
      { score: 1, text: 'อาบน้ำเองได้' },
    ],
  },
  {
    key: 'bowels', no: 9, en: 'Bowels', th: 'การกลั้นการถ่ายอุจจาระ', max: 2,
    options: [
      { score: 0, text: 'กลั้นไม่ได้ หรือต้องสวนอุจจาระเป็นประจำ' },
      { score: 1, text: 'กลั้นไม่ได้บางครั้ง' },
      { score: 2, text: 'กลั้นได้เป็นปกติ' },
    ],
  },
  {
    key: 'bladder', no: 10, en: 'Bladder', th: 'การกลั้นปัสสาวะ', max: 2,
    options: [
      { score: 0, text: 'กลั้นไม่ได้ หรือดูแลสายสวนเองไม่ได้' },
      { score: 1, text: 'กลั้นไม่ได้บางครั้ง' },
      { score: 2, text: 'กลั้นได้เป็นปกติ' },
    ],
  },
];

export const BARTHEL_KEYS = BARTHEL_ITEMS.map((i) => i.key);
export const BARTHEL_MAX_TOTAL = BARTHEL_ITEMS.reduce((s, i) => s + i.max, 0); // 20
export const MAX_ROUNDS = 20;

export type PartialScores = Partial<Record<BarthelKey, number | null>>;

export interface ScoreValidation {
  complete: boolean;
  missing: BarthelKey[];
  invalid: BarthelKey[];
  total: number | null;
}

/** Validates every item against its own allowed options and sums only when all 10 are valid. */
export function validateScores(scores: PartialScores): ScoreValidation {
  const missing: BarthelKey[] = [];
  const invalid: BarthelKey[] = [];
  let sum = 0;
  for (const item of BARTHEL_ITEMS) {
    const v = scores[item.key];
    if (v === undefined || v === null) {
      missing.push(item.key);
      continue;
    }
    if (!Number.isInteger(v) || v < 0 || v > item.max || !item.options.some((o) => o.score === v)) {
      invalid.push(item.key);
      continue;
    }
    sum += v;
  }
  const complete = missing.length === 0 && invalid.length === 0;
  return { complete, missing, invalid, total: complete ? sum : null };
}

export function totalScore(scores: BarthelScores): number {
  const v = validateScores(scores);
  if (!v.complete || v.total === null) throw new Error('คะแนนไม่ครบหรือไม่ถูกต้อง');
  return v.total;
}

// --- Interpretation (agency-defined, configurable) -------------------------

export const DEFAULT_CRITERIA_SOURCE =
  'เกณฑ์ที่หน่วยงานกำหนด – โครงการฟื้นฟูผู้ป่วยระยะกลาง (IMC) โรงพยาบาลนาแก';

export const DEFAULT_BANDS: CriteriaBand[] = [
  { min: 0, max: 4, label: 'พึ่งพาโดยสมบูรณ์ (กลุ่มติดเตียง)', color: '#E05A5A' },
  { min: 5, max: 8, label: 'พึ่งพาค่อนข้างมาก/รุนแรง (กลุ่มติดบ้าน)', color: '#F08C3C' },
  { min: 9, max: 11, label: 'พึ่งพาปานกลาง', color: '#E0A325' },
  { min: 12, max: 20, label: 'ไม่ต้องพึ่งพา', color: '#2F855A' },
];

export function defaultCriteria(now = new Date().toISOString()): InterpretationCriteria {
  return {
    version: 1,
    bands: DEFAULT_BANDS.map((b) => ({ ...b })),
    source: DEFAULT_CRITERIA_SOURCE,
    changedAt: now,
    changedBy: 'ระบบ (ค่าเริ่มต้น)',
    reason: 'ค่าเริ่มต้นตามเกณฑ์โครงการ',
  };
}

/** Bands must be contiguous, non-overlapping, and cover 0–20 exactly. Returns error messages. */
export function validateBands(bands: CriteriaBand[]): string[] {
  const errors: string[] = [];
  if (bands.length === 0) return ['ต้องมีอย่างน้อย 1 ระดับ'];
  const sorted = [...bands].sort((a, b) => a.min - b.min);
  if (sorted[0].min !== 0) errors.push('ระดับแรกต้องเริ่มที่ 0 คะแนน');
  if (sorted[sorted.length - 1].max !== BARTHEL_MAX_TOTAL)
    errors.push(`ระดับสุดท้ายต้องสิ้นสุดที่ ${BARTHEL_MAX_TOTAL} คะแนน`);
  sorted.forEach((b, i) => {
    if (!b.label.trim()) errors.push(`ระดับที่ ${i + 1}: ต้องระบุชื่อระดับ`);
    if (!Number.isInteger(b.min) || !Number.isInteger(b.max)) errors.push(`ระดับที่ ${i + 1}: คะแนนต้องเป็นจำนวนเต็ม`);
    if (b.min > b.max) errors.push(`ระดับที่ ${i + 1}: คะแนนต่ำสุดมากกว่าคะแนนสูงสุด`);
    if (i > 0 && b.min !== sorted[i - 1].max + 1)
      errors.push(`ช่วงคะแนนระหว่างระดับที่ ${i} และ ${i + 1} ต้องต่อเนื่องกัน (ไม่ซ้อนทับ/ไม่เว้นช่วง)`);
  });
  return errors;
}

export function interpret(total: number, criteria: InterpretationCriteria): CriteriaBand {
  const band = criteria.bands.find((b) => total >= b.min && total <= b.max);
  return band ?? { min: total, max: total, label: 'ไม่อยู่ในเกณฑ์', color: '#888888' };
}

/** Heuristic warnings shown to the assessor before saving – never blocks on its own. */
export const LARGE_CHANGE_THRESHOLD = 5;
