export type RassScore = -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4;

export interface BehavioralAssessmentInput {
  rassScore: RassScore;
  patientWeightKg: number;
  hyperactiveDeliriumSuspected: boolean; // Hyperthermia, extreme strength, diaphoresis, insensitivity to pain
  proneRestraintAvoided: boolean;
  signsOfCombativeBehavior: {
    physicalViolence: boolean;
    verbalAggression: boolean;
    selfHarmRisk: boolean;
    hyperthermiaOver38C: boolean;
  };
  priorSubstancesReported?: string;
}

export interface SedationProtocolSpec {
  rassScore: RassScore;
  agitationTier: 'COMBATIVE_VIOLENT' | 'VERY_AGITATED' | 'AGITATED' | 'CALM' | 'SEDATED' | 'INDETERMINATE';
  primaryChemicalRestraint: string;
  recommendedDose: string;
  route: 'IM' | 'IV' | 'IN';
  respiratoryDepressionRisk: 'LOW' | 'MODERATE' | 'CRITICAL';
  postSedationMonitoring: string[];
  safetyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateBehavioralCrisisProtocol(input: BehavioralAssessmentInput): SedationProtocolSpec {
  const monitoring: string[] = [
    'Continuous SpO2 and waveform capnography (EtCO2) mandatory immediately following chemical restraint.',
    'Monitor 12-lead ECG for QTc prolongation post-antipsychotic administration.',
    'Re-evaluate RASS score every 5 minutes until RASS 0 to -1 is reached.',
  ];

  if (
    !input ||
    input.rassScore === undefined ||
    input.rassScore === null ||
    !Number.isFinite(input.rassScore) ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      rassScore: 0,
      agitationTier: 'INDETERMINATE',
      primaryChemicalRestraint: 'Awaiting Behavioral Assessment',
      recommendedDose: 'None',
      route: 'IM',
      respiratoryDepressionRisk: 'LOW',
      postSedationMonitoring: monitoring,
      safetyDirectives: ['RASS score or valid patient weight (> 0) missing. Verify assessment before chemical restraint.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite rassScore or non-positive patientWeightKg',
    };
  }

  const w = input.patientWeightKg;
  const directives: string[] = [];

  let agitationTier: SedationProtocolSpec['agitationTier'] = 'CALM';
  let primaryChemicalRestraint = 'Verbal De-escalation / Environmental Dimming';
  let recommendedDose = 'None';
  let route: 'IM' | 'IV' | 'IN' = 'IM';
  let respRisk: SedationProtocolSpec['respiratoryDepressionRisk'] = 'LOW';

  // 1. Position Safety Guardrail
  if (!input.proneRestraintAvoided) {
    directives.push('🚨 CRITICAL SAFETY ALERT: NEVER place patient in a PRONE position or compress the thorax. High risk of positional asphyxia and sudden cardiac arrest.');
  }

  // 2. RASS-Based Tier Classification
  if (input.rassScore >= 4 || input.hyperactiveDeliriumSuspected) {
    agitationTier = 'COMBATIVE_VIOLENT';
    respRisk = 'MODERATE';
    primaryChemicalRestraint = 'Ketamine (Dissociative Dosing)';
    const ketamineDoseMg = Math.min(500, Math.round(4 * w)); // 4 - 5 mg/kg IM
    recommendedDose = `${ketamineDoseMg} mg IM (4 mg/kg) or ${Math.round(1.5 * w)} mg IV`;
    route = 'IM';

    directives.push('EXCITED DELIRIUM / COMBATIVE (RASS +4): Severe hypermetabolic breakdown risk. Rapid dissociation indicated.');
    directives.push('Administer Ketamine IM via large muscle mass (vastus lateralis / deltoid) with dedicated team restraint.');
    directives.push('Check blood glucose immediately post-sedation to exclude profound hypoglycemia.');
  } else if (input.rassScore === 3) {
    agitationTier = 'VERY_AGITATED';
    respRisk = 'MODERATE';
    primaryChemicalRestraint = 'Midazolam (Versed) + Haloperidol (Haldol)';
    recommendedDose = `Midazolam 5.0 mg IM + Haloperidol 5.0 mg IM`;
    route = 'IM';

    directives.push('VERY AGITATED (RASS +3): Pulling lines, aggressive resistance. Dual-mechanism synergy protocol indicated.');
  } else if (input.rassScore >= 1) {
    agitationTier = 'AGITATED';
    respRisk = 'LOW';
    primaryChemicalRestraint = 'Midazolam (IN or IM)';
    recommendedDose = 'Midazolam 2.5 - 5.0 mg Intranasal (IN) or Oral De-escalation';
    route = 'IN';

    directives.push('MILD / MODERATE AGITATION: Attempt mucosal atomization (IN) to preserve therapeutic rapport.');
  } else if (input.rassScore <= -1) {
    agitationTier = 'SEDATED';
    respRisk = input.rassScore <= -4 ? 'CRITICAL' : 'MODERATE';
    primaryChemicalRestraint = 'Sedation Active (No further agents indicated)';
    recommendedDose = 'Hold medications';

    if (input.rassScore <= -4) {
      directives.push('DEEP SEDATION / UNRESPONSIVE: Position patient in recovery position, inspect airway patency, prepare BVM.');
    }
  }

  return {
    rassScore: input.rassScore,
    agitationTier,
    primaryChemicalRestraint,
    recommendedDose,
    route,
    respiratoryDepressionRisk: respRisk,
    postSedationMonitoring: monitoring,
    safetyDirectives: directives,
    isIndeterminate: false,
  };
}
