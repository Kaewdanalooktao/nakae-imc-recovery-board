import { useMemo } from 'react';
import { useStore } from './store';
import { activeCriteria, getReward, maxReachedStation, patientAssessments, patientStatus } from './operations';
import { interpret } from '../clinical/barthel';
import { characterLevel } from '../game/rewards';
import type { AppDatabase } from '../types';

export function patientView(db: AppDatabase, patientId: string) {
  const patient = db.patients.find((p) => p.patientId === patientId) ?? null;
  if (!patient) return null;
  const assessments = patientAssessments(db, patientId);
  const reward = getReward(db, patientId);
  const criteria = activeCriteria(db);
  const band = patient.currentADL !== null ? interpret(patient.currentADL, criteria) : null;
  const latest = assessments[assessments.length - 1] ?? null;
  return {
    patient,
    assessments,
    latest,
    reward,
    criteria,
    band,
    status: patientStatus(patient, assessments.length),
    level: characterLevel(reward.earnedCoins),
    maxReached: maxReachedStation(patient, assessments),
    change: patient.initialADL !== null && patient.currentADL !== null ? patient.currentADL - patient.initialADL : null,
  };
}

export type PatientView = NonNullable<ReturnType<typeof patientView>>;

export function usePatientView(patientId: string | undefined) {
  const { db } = useStore();
  return useMemo(() => (patientId ? patientView(db, patientId) : null), [db, patientId]);
}

export function useAllViews() {
  const { db } = useStore();
  return useMemo(() => db.patients.map((p) => patientView(db, p.patientId)!).filter(Boolean), [db]);
}
