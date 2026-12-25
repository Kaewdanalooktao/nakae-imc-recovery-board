// Game score. Derived ONLY from the *count* of saved assessments (participation)
// plus the Rising Star check. Nothing here writes back to clinical data.
import type { AchievementId, Assessment, Patient, Reward } from '../types';
import { MAX_ROUNDS } from '../clinical/barthel';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  th: string;
  description: string;
  color: string;
  icon: 'footprints' | 'flame' | 'shield' | 'star' | 'crown' | 'trending';
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'firstStep', title: 'First Step', th: 'ก้าวแรก', description: 'บันทึกการประเมินครั้งแรก', color: '#48A673', icon: 'footprints' },
  { id: 'keepMoving', title: 'Keep Moving', th: 'ก้าวต่อไป', description: 'ประเมินครบ 5 ครั้ง', color: '#3B9AD9', icon: 'flame' },
  { id: 'halfwayHero', title: 'Halfway Hero', th: 'ฮีโร่ครึ่งทาง', description: 'ประเมินครบ 10 ครั้ง', color: '#8A63D2', icon: 'shield' },
  { id: 'recoveryStar', title: 'Recovery Star', th: 'ดาวแห่งการฟื้นฟู', description: 'ประเมินครบ 15 ครั้ง', color: '#E0A325', icon: 'star' },
  { id: 'finalJourney', title: 'The Final Journey', th: 'การเดินทางครั้งสุดท้าย', description: 'ประเมินครบ 20 ครั้ง', color: '#D94F70', icon: 'crown' },
  { id: 'risingStar', title: 'Rising Star', th: 'ดาวรุ่ง', description: 'คะแนน ADL เพิ่มขึ้นจากค่าเริ่มต้น (จากผลประเมินจริง)', color: '#F08C3C', icon: 'trending' },
];

const COUNT_MILESTONES: [AchievementId, number][] = [
  ['firstStep', 1],
  ['keepMoving', 5],
  ['halfwayHero', 10],
  ['recoveryStar', 15],
  ['finalJourney', 20],
];

export function earnedAchievementIds(patient: Patient, assessments: Assessment[]): AchievementId[] {
  const n = assessments.length;
  const ids: AchievementId[] = COUNT_MILESTONES.filter(([, need]) => n >= need).map(([id]) => id);
  if (patient.initialADL !== null && assessments.some((a) => a.totalScore > (patient.initialADL as number))) {
    ids.push('risingStar');
  }
  return ids;
}

/** Recomputes a reward record, keeping original unlock timestamps for achievements still earned. */
export function computeReward(patient: Patient, assessments: Assessment[], previous?: Reward, now = new Date().toISOString()): Reward {
  const ids = earnedAchievementIds(patient, assessments);
  const prevMap = new Map(previous?.achievements.map((a) => [a.id, a.unlockedAt]));
  return {
    patientId: patient.patientId,
    earnedCoins: Math.min(MAX_ROUNDS, assessments.length),
    achievements: ids.map((id) => ({ id, unlockedAt: prevMap.get(id) ?? now })),
  };
}

export const LEVELS = ['ผู้เริ่มต้น', 'นักเดินทาง', 'นักสู้ใจแกร่ง', 'ดาวแห่งการฟื้นฟู', 'ฮีโร่นาแก'];

/** Character level = participation only (1 level per 5 coins). Never uses ADL. */
export function characterLevel(coins: number): { level: number; name: string; nextAt: number | null } {
  const level = Math.min(LEVELS.length, 1 + Math.floor(coins / 5));
  const nextAt = level >= LEVELS.length ? null : level * 5;
  return { level, name: LEVELS[level - 1], nextAt };
}
