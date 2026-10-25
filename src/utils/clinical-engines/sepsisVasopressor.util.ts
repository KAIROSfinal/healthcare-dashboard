export interface SepsisScreenInput {
  systolicBp: number;
  diastolicBp: number;
  respiratoryRate: number;
  heartRate: number;
  temperatureC: number;
  alteredMentalStatus: boolean;
  suspectedInfectionSource:
    | 'PULMONARY'
    | 'URINARY'
    | 'ABDOMINAL'
    | 'SKIN_SOFT_TISSUE'
    | 'CNS'
    | 'UNKNOWN';
  fluidsAdministeredMl: number;
  patientWeightKg: number;
  lactateMmolL?: number;
}

export interface SepsisResuscitationGuidance {
  qSofaScore: number;
  septicShockSuspected: boolean;
  refractoryHypotension: boolean;
  targetTotalFluidMl: number;
  remainingFluidDeficitMl: number;
  firstLinePressor: {
    agent: string;
    initialRate: string;
    titrationTarget: string;
  };
  clinicalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateSepsisAndVasopressors(
  input: SepsisScreenInput,
): SepsisResuscitationGuidance {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.diastolicBp === undefined ||
    input.diastolicBp === null ||
    !Number.isFinite(input.diastolicBp) ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate) ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      qSofaScore: 0,
      septicShockSuspected: false,
      refractoryHypotension: false,
      targetTotalFluidMl: 0,
      remainingFluidDeficitMl: 0,
      firstLinePressor: {
        agent: 'Norepinephrine (Levophed)',
        initialRate: 'None (Awaiting vitals)',
        titrationTarget: 'Titrate to MAP >= 65 mmHg',
      },
      clinicalDirectives: ['Awaiting core vitals (BP, HR) and patient weight for sepsis stratification.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite vitals (systolicBp, diastolicBp, heartRate) or patientWeightKg',
    };
  }

  const directives: string[] = [];

  let qSofa = 0;
  if (input.systolicBp <= 100) qSofa += 1;
  if (input.respiratoryRate !== undefined && input.respiratoryRate >= 22) qSofa += 1;
  if (input.alteredMentalStatus) qSofa += 1;

  let sirs = 0;
  if (input.temperatureC !== undefined && (input.temperatureC > 38.0 || input.temperatureC < 36.0)) sirs += 1;
  if (input.heartRate > 90) sirs += 1;
  if (input.respiratoryRate !== undefined && input.respiratoryRate > 20) sirs += 1;

  const map = Math.round((2 * input.diastolicBp + input.systolicBp) / 3);
  const targetTotalFluidMl = Math.round(30 * input.patientWeightKg);
  const fluidsGiven = input.fluidsAdministeredMl || 0;
  const remainingFluidDeficitMl = Math.max(
    0,
    targetTotalFluidMl - fluidsGiven,
  );

  let septicShockSuspected = false;
  let refractoryHypotension = false;

  const isPediatric = input.patientWeightKg < 40;
  const targetMap = isPediatric ? 55 : 65;
  const requiredFluidTrial = isPediatric ? Math.round(20 * input.patientWeightKg) : 1000;

  if (map < targetMap && fluidsGiven >= requiredFluidTrial) {
    refractoryHypotension = true;
    septicShockSuspected = true;
    directives.push(
      `🚨 REFRACTORY SEPTIC SHOCK: MAP < ${targetMap} mmHg despite crystalloid bolus. Initiate first-line Norepinephrine/Epinephrine infusion.`,
    );
  } else if (
    qSofa >= 2 ||
    (sirs >= 2 && input.suspectedInfectionSource !== 'UNKNOWN')
  ) {
    directives.push(
      isPediatric
        ? 'PEDIATRIC SEPSIS ALERT: High mortality risk. Complete titrated 10-20 mL/kg crystalloid load with frequent perfusion re-assessment.'
        : 'SEPSIS ALERT: High in-hospital mortality risk (qSOFA ≥ 2). Complete 30 mL/kg crystalloid load.',
    );
  }

  return {
    qSofaScore: qSofa,
    septicShockSuspected,
    refractoryHypotension,
    targetTotalFluidMl,
    remainingFluidDeficitMl,
    firstLinePressor: {
      agent: 'Norepinephrine (Levophed)',
      initialRate: '2 - 5 mcg/min (0.02 - 0.05 mcg/kg/min)',
      titrationTarget: 'Titrate every 2-5 mins to target MAP >= 65 mmHg',
    },
    clinicalDirectives: directives,
    isIndeterminate: false,
  };
}
