export interface TbiAssessmentInput {
  patientAge: number;
  gcsEye: number;
  gcsVerbal: number;
  gcsMotor: number;
  pupils: {
    leftPupilMm: number;
    rightPupilMm: number;
    leftReactive: boolean;
    rightReactive: boolean;
  };
  systolicBp: number;
  spo2: number;
  etco2?: number;
  cushingTriadSigns?: {
    bradycardia: boolean;
    hypertensionWidePulsePressure: boolean;
    irregularRespirations: boolean;
  };
}

export interface TbiEvaluationResult {
  gcsTotal: number;
  severityCategory: 'MILD_TBI' | 'MODERATE_TBI' | 'SEVERE_TBI' | 'INDETERMINATE';
  anisocoriaDetected: boolean;
  herniationSuspected: boolean;
  targetParameters: {
    minSystolicBp: number;
    targetSpo2Percent: number;
    targetEtco2Mmhg: string;
  };
  epicProtocolViolations: string[];
  osmotherapyRecommended: boolean;
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateTbiProtocol(
  input: TbiAssessmentInput,
): TbiEvaluationResult {
  if (
    !input ||
    input.gcsEye === undefined ||
    input.gcsEye === null ||
    !Number.isFinite(input.gcsEye) ||
    input.gcsVerbal === undefined ||
    input.gcsVerbal === null ||
    !Number.isFinite(input.gcsVerbal) ||
    input.gcsMotor === undefined ||
    input.gcsMotor === null ||
    !Number.isFinite(input.gcsMotor) ||
    input.patientAge === undefined ||
    input.patientAge === null ||
    !Number.isFinite(input.patientAge) ||
    input.patientAge <= 0
  ) {
    return {
      gcsTotal: 0,
      severityCategory: 'INDETERMINATE',
      anisocoriaDetected: false,
      herniationSuspected: false,
      targetParameters: {
        minSystolicBp: 90,
        targetSpo2Percent: 95,
        targetEtco2Mmhg: '35 - 40 mmHg (Standard)',
      },
      epicProtocolViolations: ['Awaiting neurological assessment (GCS undetermined).'],
      osmotherapyRecommended: false,
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite GCS components (Eye, Verbal, or Motor) or missing patientAge',
    };
  }

  const gcsTotal = Math.max(
    3,
    Math.min(15, input.gcsEye + input.gcsVerbal + input.gcsMotor),
  );

  let severity: TbiEvaluationResult['severityCategory'] = 'MILD_TBI';
  if (gcsTotal <= 8) severity = 'SEVERE_TBI';
  else if (gcsTotal <= 12) severity = 'MODERATE_TBI';

  const violations: string[] = [];
  let minTargetSbp = 90;
  if (input.patientAge >= 50) {
    minTargetSbp = 110;
  } else if (input.patientAge < 1) {
    minTargetSbp = 65;
  } else if (input.patientAge <= 5) {
    minTargetSbp = 75;
  } else if (input.patientAge <= 12) {
    minTargetSbp = 80;
  } else {
    minTargetSbp = 90;
  }

  if (input.systolicBp !== undefined && Number.isFinite(input.systolicBp) && input.systolicBp < minTargetSbp) {
    violations.push(
      `CRITICAL HYPOTENSION (SBP: ${input.systolicBp} mmHg < target ${minTargetSbp} mmHg). Infuse isotonic crystalloids or push-dose vasopressors.`,
    );
  }

  if (input.spo2 !== undefined && Number.isFinite(input.spo2) && input.spo2 < 90) {
    violations.push(
      `HYPOXIA DETECTED (SpO2: ${input.spo2}% < 90%). Provide high-flow normobaric oxygen immediately.`,
    );
  }

  if (input.etco2 !== undefined && Number.isFinite(input.etco2)) {
    if (input.etco2 < 35) {
      violations.push(
        `IATROGENIC HYPERVENTILATION (EtCO2: ${input.etco2} mmHg < 35 mmHg). Slow ventilations to prevent cerebral ischemia.`,
      );
    } else if (input.etco2 > 45) {
      violations.push(
        `HYPOVENTILATION (EtCO2: ${input.etco2} mmHg > 45 mmHg). Risk of vasodilation and intracranial pressure surge.`,
      );
    }
  }

  const pupils = input?.pupils || {
    leftPupilMm: 3,
    rightPupilMm: 3,
    leftReactive: true,
    rightReactive: true,
  };
  const pupilDiff = Math.abs(
    (pupils.leftPupilMm ?? 3) - (pupils.rightPupilMm ?? 3),
  );
  const anisocoria =
    pupilDiff >= 1.5 ||
    (!pupils.leftReactive && pupils.rightReactive) ||
    (pupils.leftReactive && !pupils.rightReactive);

  const cushing =
    Boolean(input.cushingTriadSigns?.bradycardia) &&
    Boolean(input.cushingTriadSigns?.hypertensionWidePulsePressure);

  const herniationSuspected = anisocoria || cushing;

  return {
    gcsTotal,
    severityCategory: severity,
    anisocoriaDetected: anisocoria,
    herniationSuspected,
    targetParameters: {
      minSystolicBp: minTargetSbp,
      targetSpo2Percent: 95,
      targetEtco2Mmhg: herniationSuspected
        ? '30 - 35 mmHg (Herniation)'
        : '35 - 40 mmHg (Standard)',
    },
    epicProtocolViolations: violations,
    osmotherapyRecommended: herniationSuspected,
    isIndeterminate: false,
  };
}
