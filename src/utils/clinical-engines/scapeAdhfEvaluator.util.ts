export interface ScapeAdhfInput {
  systolicBp: number;
  diastolicBp: number;
  heartRate: number;
  respiratoryRate: number;
  spo2Percent: number;
  symptomOnsetMinutes: number;
  pocusLungZones: {
    anteriorLeftBLines: number;
    anteriorRightBLines: number;
    lateralLeftBLines: number;
    lateralRightBLines: number;
  };
  frothySputumPresent: boolean;
  diaphoresisExtreme: boolean;
  accessoryMuscleUse: boolean;
  patientWeightKg: number;
}

export interface ScapeResuscitationPlan {
  clinicalPhenotype:
    | 'SCAPE_HYPERADRENERGIC'
    | 'DECOMPENSATED_ADHF_HYPERVOLEMIC'
    | 'CARDIOGENIC_SHOCK'
    | 'INDETERMINATE';
  meanArterialPressure: number;
  bLineBurdenTotal: number;
  pulmonaryEdemaSeverity:
    | 'MILD_INTERSTITIAL'
    | 'MODERATE_ALVEOLAR'
    | 'CRITICAL_FLASH_EDEMA'
    | 'INDETERMINATE';
  nippvParameters: {
    recommendedMode: 'CPAP' | 'BIPAP';
    initialPeepCmH2o: number;
    targetFiO2Percent: number;
    toleranceConsideration: string;
  };
  nitrateDosingLadder: {
    strategy:
      | 'HIGH_DOSE_RAPID_AFTERLOAD_REDUCTION'
      | 'CONVENTIONAL_TITRATION'
      | 'CONTRAINDICATED';
    bolusOption: string;
    infusionOption: string;
    titrationTargetSbpMmhg: string;
  };
  diureticRecommendation: {
    furosemideIndicated: boolean;
    justification: string;
  };
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateScapeAdhfProtocol(
  input: ScapeAdhfInput,
): ScapeResuscitationPlan {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.diastolicBp === undefined ||
    input.diastolicBp === null ||
    !Number.isFinite(input.diastolicBp)
  ) {
    return {
      clinicalPhenotype: 'INDETERMINATE',
      meanArterialPressure: 0,
      bLineBurdenTotal: 0,
      pulmonaryEdemaSeverity: 'INDETERMINATE',
      nippvParameters: {
        recommendedMode: 'CPAP',
        initialPeepCmH2o: 5,
        targetFiO2Percent: 100,
        toleranceConsideration: 'Awaiting hemodynamic assessment',
      },
      nitrateDosingLadder: {
        strategy: 'CONTRAINDICATED',
        bolusOption: 'None',
        infusionOption: 'None',
        titrationTargetSbpMmhg: 'None',
      },
      diureticRecommendation: {
        furosemideIndicated: false,
        justification: 'Awaiting hemodynamic assessment',
      },
      emergencyDirectives: ['Awaiting blood pressure telemetry for SCAPE/ADHF stratification.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite systolicBp or diastolicBp',
    };
  }

  const directives: string[] = [];
  const sbp = input.systolicBp;
  const dbp = input.diastolicBp;
  const map = Math.round((2 * dbp + sbp) / 3);
  const p = input?.pocusLungZones || {
    anteriorLeftBLines: 0,
    anteriorRightBLines: 0,
    lateralLeftBLines: 0,
    lateralRightBLines: 0,
  };
  const bLineBurdenTotal =
    (p.anteriorLeftBLines || 0) +
    (p.anteriorRightBLines || 0) +
    (p.lateralLeftBLines || 0) +
    (p.lateralRightBLines || 0);

  let edemaSeverity: ScapeResuscitationPlan['pulmonaryEdemaSeverity'] =
    'MILD_INTERSTITIAL';
  if (bLineBurdenTotal >= 15 || input.frothySputumPresent) {
    edemaSeverity = 'CRITICAL_FLASH_EDEMA';
    directives.push(
      '🚨 FLASH ALVEOLAR FLOODING: Confluent B-lines ("white lung") with pink frothy secretions. Imminent respiratory exhaustion.',
    );
  } else if (bLineBurdenTotal >= 8) {
    edemaSeverity = 'MODERATE_ALVEOLAR';
  }

  let phenotype: ScapeResuscitationPlan['clinicalPhenotype'] =
    'DECOMPENSATED_ADHF_HYPERVOLEMIC';

  if (input.systolicBp < 90) {
    phenotype = 'CARDIOGENIC_SHOCK';
    directives.push(
      '⛔ CARDIOGENIC SHOCK: SBP < 90 mmHg. Vasodilators strictly contraindicated. Initiate inotropic support (Dobutamine / Norepinephrine).',
    );
  } else if (input.systolicBp >= 160 && (input.symptomOnsetMinutes !== undefined && input.symptomOnsetMinutes <= 120)) {
    phenotype = 'SCAPE_HYPERADRENERGIC';
    directives.push(
      'SYMATHETIC CRASHING PULMONARY EDEMA (SCAPE): Hyperadrenergic afterload crisis. Standard low-dose SL nitroglycerin is insufficient.',
    );
  } else if (input.systolicBp >= 140) {
    phenotype = 'DECOMPENSATED_ADHF_HYPERVOLEMIC';
  }

  const initialPeep = phenotype === 'SCAPE_HYPERADRENERGIC' ? 10 : 8;
  const nippvParameters: ScapeResuscitationPlan['nippvParameters'] = {
    recommendedMode: (input.respiratoryRate !== undefined && input.respiratoryRate > 30) ? 'BIPAP' : 'CPAP',
    initialPeepCmH2o: initialPeep,
    targetFiO2Percent: 100,
    toleranceConsideration:
      'Coach patient calmly through tight mask seal; early PEEP shifts fluid from alveoli into pulmonary lymphatics.',
  };

  directives.push(
    `INITIATE CPAP/BiPAP IMMEDIATELY: Start PEEP at ${initialPeep} cmH2O (titrate up to 12-14 cmH2O if SBP persists > 160 mmHg).`,
  );

  let nitrateStrategy: ScapeResuscitationPlan['nitrateDosingLadder']['strategy'] =
    'CONVENTIONAL_TITRATION';
  let bolusOption = 'Sublingual Nitroglycerin 0.4 mg every 5 min';
  let infusionOption = 'Start at 20 - 40 mcg/min';

  if (phenotype === 'CARDIOGENIC_SHOCK') {
    nitrateStrategy = 'CONTRAINDICATED';
    bolusOption = 'None';
    infusionOption = 'None';
  } else if (phenotype === 'SCAPE_HYPERADRENERGIC') {
    nitrateStrategy = 'HIGH_DOSE_RAPID_AFTERLOAD_REDUCTION';
    bolusOption = 'Nitroglycerin 400 - 800 mcg IV bolus push over 1-2 min';
    infusionOption = 'Start IV infusion at 100 mcg/min';
    directives.push(
      'HIGH-DOSE NITRATES INDICATED: Target systemic vascular resistance (SVR) reduction. Maintain SBP target 130 - 150 mmHg.',
    );
  }

  const nitrateDosingLadder = {
    strategy: nitrateStrategy,
    bolusOption,
    infusionOption,
    titrationTargetSbpMmhg: '130 - 150 mmHg',
  };

  const diureticRecommendation = {
    furosemideIndicated:
      phenotype === 'DECOMPENSATED_ADHF_HYPERVOLEMIC' &&
      input.symptomOnsetMinutes !== undefined &&
      input.symptomOnsetMinutes > 360,
    justification:
      phenotype === 'SCAPE_HYPERADRENERGIC'
        ? 'DEFER LOOP DIURETICS: SCAPE is an acute vascular fluid redistribution, not total hypervolemia.'
        : 'Consider Furosemide 40-80 mg IV only if chronic fluid overload is dominant.',
  };

  if (
    !diureticRecommendation.furosemideIndicated &&
    phenotype === 'SCAPE_HYPERADRENERGIC'
  ) {
    directives.push(
      'HOLD FUROSEMIDE: Do not administer loop diuretics during hyperadrenergic flash phase.',
    );
  }

  return {
    clinicalPhenotype: phenotype,
    meanArterialPressure: map,
    bLineBurdenTotal,
    pulmonaryEdemaSeverity: edemaSeverity,
    nippvParameters,
    nitrateDosingLadder,
    diureticRecommendation,
    emergencyDirectives: directives,
    isIndeterminate: false,
  };
}
