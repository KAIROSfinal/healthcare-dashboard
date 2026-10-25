export interface StrokeEvaluationInput {
  lastKnownWell?: string;
  facialDroop: boolean;
  armDrift: boolean;
  abnormalSpeech: boolean;
  visualDisturbance: boolean;
  aphasia: boolean;
  neglect: boolean;
  bloodGlucose?: number;
  evaluatorNotes?: string;
}

export interface StrokeEvaluationResult {
  cpssScore: number;
  vanPositive: boolean;
  lvoRisk: 'LOW' | 'HIGH' | 'INDETERMINATE';
  thrombolyticWindow: boolean;
  isHypoglycemiaMimic: boolean;
  timeSinceLkwMinutes: number | null;
  clinicalSummary: string;
  priorityAlerts: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateStrokeScales(
  input: StrokeEvaluationInput,
): StrokeEvaluationResult {
  if (
    !input ||
    (input.facialDroop === undefined &&
      input.armDrift === undefined &&
      input.abnormalSpeech === undefined &&
      input.visualDisturbance === undefined &&
      input.aphasia === undefined &&
      input.neglect === undefined &&
      input.lastKnownWell === undefined)
  ) {
    return {
      cpssScore: 0,
      vanPositive: false,
      lvoRisk: 'INDETERMINATE',
      thrombolyticWindow: false,
      isHypoglycemiaMimic: false,
      timeSinceLkwMinutes: null,
      clinicalSummary: 'Indeterminate: Awaiting CPSS neurological assessment',
      priorityAlerts: [
        'Awaiting neurological assessment (CPSS / cortical signs undetermined).',
      ],
      isIndeterminate: true,
      indeterminateReason: 'Missing CPSS neurological parameters',
    };
  }

  const priorityAlerts: string[] = [];

  let cpssScore = 0;
  if (input.facialDroop) cpssScore += 1;
  if (input.armDrift) cpssScore += 1;
  if (input.abnormalSpeech) cpssScore += 1;

  const hasMotorWeakness = Boolean(input.armDrift);
  const hasCorticalSigns = Boolean(
    input.visualDisturbance || input.aphasia || input.neglect,
  );
  const vanPositive = hasMotorWeakness && hasCorticalSigns;
  const lvoRisk: 'LOW' | 'HIGH' = vanPositive ? 'HIGH' : 'LOW';

  let timeSinceLkwMinutes: number | null = null;
  let thrombolyticWindow = false;

  if (input.lastKnownWell) {
    const lkwDate = new Date(input.lastKnownWell);
    const diffMs = Date.now() - lkwDate.getTime();
    timeSinceLkwMinutes = Math.max(0, Math.floor(diffMs / 60000));
    thrombolyticWindow = timeSinceLkwMinutes <= 270;
  }

  const isHypoglycemiaMimic = !!(
    input.bloodGlucose &&
    Number.isFinite(input.bloodGlucose) &&
    input.bloodGlucose < 60
  );

  if (isHypoglycemiaMimic) {
    priorityAlerts.push(
      `STROKE MIMIC ALERT: Hypoglycemia (${input.bloodGlucose} mg/dL). Administer D50 before code activation.`,
    );
  }

  if (cpssScore >= 1) {
    priorityAlerts.push(
      `CPSS Positive (${cpssScore}/3): 72%+ probability of acute ischemic stroke.`,
    );
  }

  if (vanPositive) {
    priorityAlerts.push(
      `VAN POSITIVE (LVO SUSPECTED): High cortical involvement. Stat CTA & Thrombectomy suite preparation required.`,
    );
  }

  if (thrombolyticWindow) {
    priorityAlerts.push(
      `THROMBOLYSIS CANDIDATE: Patient is within 4.5-hour IV tPA / Tenecteplase window (${
        timeSinceLkwMinutes ?? 0
      }m post-onset).`,
    );
  }

  const clinicalSummary = `CPSS: ${cpssScore}/3 | VAN: ${
    vanPositive ? 'POS (LVO)' : 'NEG'
  } | LKW: ${
    timeSinceLkwMinutes !== null ? `${timeSinceLkwMinutes}m ago` : 'Unknown'
  } | Glucose: ${
    input.bloodGlucose && Number.isFinite(input.bloodGlucose)
      ? `${input.bloodGlucose} mg/dL`
      : 'Unchecked'
  }`;

  return {
    cpssScore,
    vanPositive,
    lvoRisk,
    thrombolyticWindow,
    isHypoglycemiaMimic,
    timeSinceLkwMinutes,
    clinicalSummary,
    priorityAlerts,
    isIndeterminate: false,
  };
}
