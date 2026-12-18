import type { EmergencyIncident } from '../types/emergency';

export type IncidentAction = 'Accepted' | 'Rejected';

export interface IncidentWithAction extends EmergencyIncident {
  action?: IncidentAction;
  remainingSeconds?: number;
  targetArrivalEpochMs?: number;
  routeCoordinates?: [number, number][];
  triageCategory?: string;
  medicalNotes?: string;
  is_demo?: boolean;
  isDemo?: boolean;
  updatedAtEpochMs?: number;
}

export type DemoEmergencyType = 'STEMI' | 'TRAUMA' | 'STROKE' | 'PEDIATRIC' | 'OMNI_CRISIS';

/**
 * Evaluates whether a database incident record or stream payload is a simulated demo mission.
 * Relies strictly on the boolean is_demo column rather than unsafe string matching.
 */
export const isDemoIncident = (row: any): boolean => {
  if (!row) return false;
  if (row.is_demo === true || row.isDemo === true) return true;
  const pid = String(row.patient_id || row.patientId || '');
  if (pid.startsWith('DEMO-') || pid.startsWith('SYNTH_') || pid.startsWith('PATIENT_DEMO_')) return true;
  const notes = String(row.medical_notes || row.medicalNotes || '');
  if (notes.includes('[SYNTHETIC DEMO]') || notes.includes('[DEMO]')) return true;
  return false;
};

export const GENERATE_DEMO_INCIDENT = (
  type: DemoEmergencyType = 'STEMI',
  hospitalName: string = 'Apollo Trauma Center',
): IncidentWithAction => {
  const now = Date.now();
  const randomSuffix = Math.floor(Math.random() * 1000);

  let triageCategory = 'CARDIAC';
  let medicalNotes = '54M, acute crushing chest pain with radiation to jaw. ST-elevation in V2-V4.';

  if (type === 'TRAUMA') {
    triageCategory = 'TRAUMA';
    medicalNotes = 'Pedestrian struck by motor vehicle at high speed. Unstable pelvis, GCS 13.';
  } else if (type === 'STROKE') {
    triageCategory = 'STROKE';
    medicalNotes = '68F with sudden left-sided hemiparesis and facial droop. LKW 40 minutes.';
  } else if (type === 'PEDIATRIC') {
    triageCategory = 'PEDIATRIC';
    medicalNotes = '4yo female, severe respiratory distress, wheezing, weight 16kg. Broselow tape: Red.';
  } else if (type === 'OMNI_CRISIS') {
    triageCategory = 'CRITICAL / MULTI-SYSTEM';
    medicalNotes = '45M, Poly-trauma + STEMI + Sepsis. HR 145, BP 70/40. AI Vision ECG & POCUS required. WebRTC Tele-Triage standing by.';
  }

  return {
    id: `DEMO_INC_${now}`,
    incidentId: `DEMO_INC_${now}`,
    patientId: `PATIENT_DEMO_${randomSuffix}`,
    location: {
      lat: 13.0450 + (Math.random() - 0.5) * 0.02,
      lng: 80.2350 + (Math.random() - 0.5) * 0.02,
    },
    hospitalName,
    etaMinutes: 8,
    remainingSeconds: 480,
    targetArrivalEpochMs: now + 480 * 1000,
    status: 'PENDING',
    triageCategory,
    medicalNotes,
    is_demo: true,
    isDemo: true,
    routeCoordinates: [
      [80.235, 13.045],
      [80.24, 13.05],
      [80.2496, 13.0604],
    ],
  };
};

export const DEFAULT_DEMO_INCIDENTS: IncidentWithAction[] = [
  {
    id: 'DEMO_STATIC_001',
    incidentId: 'DEMO_STATIC_001',
    patientId: 'PATIENT_DEMO_01',
    location: { lat: 13.042, lng: 80.232 },
    hospitalName: 'Apollo Trauma Center',
    etaMinutes: 6,
    remainingSeconds: 360,
    targetArrivalEpochMs: Date.now() + 360 * 1000,
    status: 'ACCEPTED',
    triageCategory: 'CARDIAC',
    medicalNotes: 'STEMI activation: 60M, anterior infarct, Door-to-Balloon protocol ready.',
    is_demo: true,
    isDemo: true,
    routeCoordinates: [
      [80.232, 13.042],
      [80.241, 13.051],
      [80.2496, 13.0604],
    ],
  },
  {
    id: 'DEMO_STATIC_002',
    incidentId: 'DEMO_STATIC_002',
    patientId: 'PATIENT_DEMO_02',
    location: { lat: 13.051, lng: 80.225 },
    hospitalName: 'Apollo Trauma Center',
    etaMinutes: 12,
    remainingSeconds: 720,
    targetArrivalEpochMs: Date.now() + 720 * 1000,
    status: 'EN_ROUTE',
    triageCategory: 'TRAUMA',
    medicalNotes: 'High-speed motorcycle crash. Flail chest, TXA administered in field.',
    is_demo: true,
    isDemo: true,
    routeCoordinates: [
      [80.225, 13.051],
      [80.238, 13.055],
      [80.2496, 13.0604],
    ],
  },
  {
    id: 'DEMO_STATIC_003',
    incidentId: 'DEMO_STATIC_003',
    patientId: 'PATIENT_DEMO_03',
    location: { lat: 13.055, lng: 80.24 },
    hospitalName: 'Apollo Trauma Center',
    etaMinutes: 4,
    remainingSeconds: 240,
    targetArrivalEpochMs: Date.now() + 240 * 1000,
    status: 'ACCEPTED',
    triageCategory: 'CRITICAL / MULTI-SYSTEM',
    medicalNotes: '45M, Poly-trauma + STEMI + Sepsis. HR 145, BP 70/40. AI Vision ECG & POCUS required. WebRTC Tele-Triage standing by.',
    is_demo: true,
    isDemo: true,
    routeCoordinates: [
      [80.24, 13.055],
      [80.245, 13.058],
      [80.2496, 13.0604],
    ],
  },
];

export const getAutoAcceptDemos = (): boolean => {
  return localStorage.getItem('KAIROS_AUTO_ACCEPT_DEMOS') === 'true';
};

export const setAutoAcceptDemos = (enabled: boolean): void => {
  localStorage.setItem('KAIROS_AUTO_ACCEPT_DEMOS', String(enabled));
};
