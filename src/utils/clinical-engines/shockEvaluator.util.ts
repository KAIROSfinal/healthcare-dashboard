export interface ShockInput {
  heartRate: number;
  systolicBp: number;
  respiratoryRate?: number;
  lactate?: number;
  etco2?: number;
  alteredMentalStatus?: boolean;
}

export interface ShockEvaluationResult {
  shockIndex: number;
  qSofaScore: number;
  triggerMtp: boolean;
  clinicalImpression: string;
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateShockAndMetabolicProfile(
  input: ShockInput,
): ShockEvaluationResult {
  if (
    !input ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate) ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp)
  ) {
    return {
      shockIndex: 0,
      qSofaScore: 0,
      triggerMtp: false,
      clinicalImpression: 'Indeterminate: Awaiting Hemodynamic Telemetry',
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite heartRate or systolicBp',
    };
  }

  const safeSbp = Math.max(1, input.systolicBp > 0 ? input.systolicBp : 1);
  const safeHr = Math.max(0, input.heartRate >= 0 ? input.heartRate : 0);
  const shockIndex = parseFloat((safeHr / safeSbp).toFixed(2));

  let qSofa = 0;
  if (input.systolicBp <= 100) qSofa += 1;
  if (input.respiratoryRate && input.respiratoryRate >= 22) qSofa += 1;
  if (input.alteredMentalStatus) qSofa += 1;

  const triggerMtp =
    shockIndex >= 1.0 || (input.lactate !== undefined && input.lactate >= 4.0);

  let clinicalImpression = 'Hemodynamically Compensated';
  if (input.heartRate === 0) {
    clinicalImpression = 'Cardiac Arrest / Pulseless (HR: 0 bpm)';
  } else if (shockIndex >= 1.0) {
    clinicalImpression = `Severe Hemodynamic Shock (SI: ${shockIndex})`;
  } else if (shockIndex >= 0.7) {
    clinicalImpression = `Compensated Shock Warning (SI: ${shockIndex})`;
  }

  return {
    shockIndex,
    qSofaScore: qSofa,
    triggerMtp,
    clinicalImpression,
    isIndeterminate: false,
  };
}
