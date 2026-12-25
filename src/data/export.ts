import type { AppDatabase } from '../types';
import { BARTHEL_ITEMS } from '../clinical/barthel';
import { STATUS_LABEL, getReward, patientAssessments, patientStatus, todayISO } from './operations';

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csv(rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens Thai text correctly
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

export function assessmentsCSV(db: AppDatabase, patientId?: string) {
  const header = ['patientId', 'roundNumber', 'assessmentDate', ...BARTHEL_ITEMS.map((i) => i.key), 'totalScore', 'dependencyLevel', 'criteriaVersion', 'assessor', 'note', 'revisions', 'createdAt'];
  const rows = db.assessments
    .filter((a) => !patientId || a.patientId === patientId)
    .sort((a, b) => a.patientId.localeCompare(b.patientId) || a.roundNumber - b.roundNumber)
    .map((a) => [a.patientId, a.roundNumber, a.assessmentDate, ...BARTHEL_ITEMS.map((i) => a[i.key]), a.totalScore, a.dependencyLevel, a.criteriaVersion, a.assessor, a.note, a.revisions.length, a.createdAt]);
  return csv([header, ...rows]);
}

export function patientsCSV(db: AppDatabase) {
  const header = ['patientId', 'hospital', 'diagnosis', 'symptoms', 'onsetDate', 'dischargeDate', 'followupStartDate', 'followupEndDate', 'initialADL', 'currentADL', 'change', 'assessments', 'status', 'earnedCoins', 'achievements', 'device'];
  const rows = db.patients.map((p) => {
    const list = patientAssessments(db, p.patientId);
    const r = getReward(db, p.patientId);
    return [
      p.patientId, p.hospital, p.diagnosis, p.symptoms, p.onsetDate, p.dischargeDate, p.followupStartDate, p.followupEndDate,
      p.initialADL, p.currentADL, p.initialADL !== null && p.currentADL !== null ? p.currentADL - p.initialADL : '',
      list.length, STATUS_LABEL[patientStatus(p, list.length)], r.earnedCoins, r.achievements.map((a) => a.id).join(' '), p.characterSettings.device,
    ];
  });
  return csv([header, ...rows]);
}

export function exportJSON(db: AppDatabase) {
  download(`nakae-imc-backup-${todayISO()}.json`, JSON.stringify({ ...db, exportedAt: new Date().toISOString() }, null, 2), 'application/json');
}
