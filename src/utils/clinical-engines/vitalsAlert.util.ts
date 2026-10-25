export interface VitalsPayload {
  heartRate: string;
  bloodPressure: string;
  spo2: string;
  respiratoryRate?: string;
}

export interface VitalsAlert {
  isCritical: boolean;
  score: number;
  alerts: string[];
  severity: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'INDETERMINATE';
  suggestedAction: string;
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateVitals(vitals: VitalsPayload): VitalsAlert {
  const hr = vitals?.heartRate !== undefined ? parseInt(vitals.heartRate, 10) : NaN;
  const spo2 = vitals?.spo2 !== undefined ? parseInt(vitals.spo2, 10) : NaN;

  const [systolicStr, diastolicStr] = (vitals?.bloodPressure || '').split('/');
  const systolic = systolicStr !== undefined && systolicStr !== '' ? parseInt(systolicStr, 10) : NaN;
  const diastolic = diastolicStr ? parseInt(diastolicStr, 10) : undefined;

  if (
    !vitals ||
    (isNaN(hr) && isNaN(spo2) && isNaN(systolic))
  ) {
    return {
      isCritical: false,
      score: 0,
      alerts: ['Awaiting telemetry stream / vital signs data.'],
      severity: 'INDETERMINATE',
      suggestedAction: 'Connect patient telemetry monitors.',
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-parseable vitals payload',
    };
  }

  const alerts: string[] = [];
  let score = 0;
  let isCritical = false;

  if (!isNaN(hr)) {
    if (hr >= 130) {
      alerts.push(`Critical Tachycardia (${hr} bpm)`);
      score += 3;
      isCritical = true;
    } else if (hr >= 110) {
      alerts.push(`Moderate Tachycardia (${hr} bpm)`);
      score += 2;
    } else if (hr >= 100) {
      alerts.push(`Mild Tachycardia (${hr} bpm)`);
      score += 1;
    } else if (hr < 45) {
      alerts.push(`Critical Bradycardia (${hr} bpm)`);
      score += 3;
      isCritical = true;
    } else if (hr < 55) {
      alerts.push(`Moderate Bradycardia (${hr} bpm)`);
      score += 1;
    }
  }

  if (!isNaN(spo2)) {
    if (spo2 < 88) {
      alerts.push(`Severe Hypoxia (${spo2}%)`);
      score += 3;
      isCritical = true;
    } else if (spo2 < 92) {
      alerts.push(`Moderate Hypoxia (${spo2}%)`);
      score += 2;
    } else if (spo2 < 95) {
      alerts.push(`Mild Hypoxia (${spo2}%)`);
      score += 1;
    }
  }

  if (!isNaN(systolic)) {
    if (systolic >= 200 || (diastolic && diastolic >= 120)) {
      alerts.push(`Hypertensive Crisis (${vitals.bloodPressure} mmHg)`);
      score += 3;
      isCritical = true;
    } else if (systolic >= 180) {
      alerts.push(`Hypertensive Stage 2 (${vitals.bloodPressure} mmHg)`);
      score += 2;
    } else if (systolic <= 80) {
      alerts.push(
        `Severe Hypotension / Septic Shock Risk (${vitals.bloodPressure} mmHg)`,
      );
      score += 3;
      isCritical = true;
    } else if (systolic <= 90) {
      alerts.push(`Hypotension Warning (${vitals.bloodPressure} mmHg)`);
      score += 2;
    }
  }

  let severity: 'NORMAL' | 'WARNING' | 'CRITICAL' = 'NORMAL';
  let suggestedAction = 'Continue active telemetry observation.';

  if (isCritical || score >= 4) {
    severity = 'CRITICAL';
    suggestedAction =
      'Prep Trauma Bay & Resuscitation Team immediately. Ready intubation kit.';
  } else if (alerts.length > 0 || score >= 2) {
    severity = 'WARNING';
    suggestedAction = 'Prepare supplemental O2 and intravenous fluid lines.';
  }

  return {
    isCritical,
    score,
    alerts,
    severity,
    suggestedAction,
    isIndeterminate: false,
  };
}
