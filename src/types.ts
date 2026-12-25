// ---------------------------------------------------------------------------
// Data model. Clinical data (Patient, Assessment, InterpretationCriteria) is kept
// strictly apart from game data (Reward). Game data is always *derived* from
// saved assessments and never feeds back into clinical scores.
// Field names mirror the planned Supabase/PostgreSQL schema (docs/supabase-schema.sql).
// ---------------------------------------------------------------------------

export type DeviceType = 'independent' | 'cane' | 'quadCane' | 'walker' | 'wheelchair';
export type CharacterPreset =
  | 'grandpa'
  | 'grandma'
  | 'middleMan'
  | 'middleWoman'
  | 'traveler'
  | 'workingWoman';
export type Gender = 'male' | 'female';
export type HairStyle = 'bald' | 'short' | 'bun' | 'long' | 'ponytail' | 'hat' | 'conehat' | 'none';
export type Outfit = 'adventurer' | 'monk' | 'nurse' | 'villager' | 'tribal';

export interface CharacterSettings {
  preset: CharacterPreset;
  gender: Gender;
  hairStyle: HairStyle;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  skinTone: string;
  glasses: boolean;
  mustache: boolean;
  backpack: boolean;
  cape: boolean;
  /** Clothing set; defaults to the RPG adventurer outfit. */
  outfit?: Outfit;
  /** Tribal outfit details: woven trim, shoulder cloth (pha biang) and headband colours. */
  trim?: string;
  sash?: string;
  headband?: string;
  /** Baby white elephant companion (shown unless explicitly false). */
  pet?: boolean;
  device: DeviceType;
}

export interface Patient {
  patientId: string; // IMC-001 … IMC-010
  hospital: string;
  diagnosis: string;
  symptoms: string;
  onsetDate: string; // ISO yyyy-mm-dd
  dischargeDate: string;
  followupStartDate: string;
  followupEndDate: string;
  /** Baseline ADL. Entered at registration (e.g. from referral) or set from round 1. */
  initialADL: number | null;
  /** 'registration' = typed from referral at registration; 'round1' = mirrors assessment round 1. */
  initialADLSource: 'registration' | 'round1' | null;
  /** Always the total of the latest saved assessment (or initialADL if none). Never typed in directly. */
  currentADL: number | null;
  characterSettings: CharacterSettings;
  createdAt: string;
  updatedAt: string;
}

export type BarthelKey =
  | 'feeding'
  | 'grooming'
  | 'transfer'
  | 'toiletUse'
  | 'mobility'
  | 'dressing'
  | 'stairs'
  | 'bathing'
  | 'bowels'
  | 'bladder';

export type BarthelScores = Record<BarthelKey, number>;

export interface AssessmentSnapshot extends BarthelScores {
  assessmentDate: string;
  totalScore: number;
  dependencyLevel: string;
  assessor: string;
  note: string;
}

export interface AssessmentRevision {
  revisedAt: string;
  revisedBy: string;
  reason: string;
  /** Values *before* this revision was applied. */
  previous: AssessmentSnapshot;
}

export interface Assessment extends AssessmentSnapshot {
  assessmentId: string;
  patientId: string;
  roundNumber: number; // 1–20
  criteriaVersion: number;
  createdAt: string;
  revisions: AssessmentRevision[];
}

export type AchievementId =
  | 'firstStep'
  | 'keepMoving'
  | 'halfwayHero'
  | 'recoveryStar'
  | 'finalJourney'
  | 'risingStar';

export interface Reward {
  patientId: string;
  earnedCoins: number;
  achievements: { id: AchievementId; unlockedAt: string }[];
}

export interface CriteriaBand {
  min: number;
  max: number;
  label: string;
  color: string;
}

export interface InterpretationCriteria {
  version: number;
  bands: CriteriaBand[];
  source: string;
  changedAt: string;
  changedBy: string;
  reason: string;
}

export interface AuditEntry {
  id: string;
  ts: string;
  action: string;
  patientId?: string;
  detail: string;
  by?: string;
}

export interface AppSettings {
  graphicsQuality: 'auto' | 'high' | 'low';
  showAllLabels: boolean;
  lastAssessor: string;
  lastPatientId: string | null;
}

export interface AppDatabase {
  schemaVersion: 1;
  patients: Patient[];
  assessments: Assessment[];
  rewards: Reward[];
  criteriaHistory: InterpretationCriteria[]; // last = active
  audit: AuditEntry[];
  settings: AppSettings;
}
