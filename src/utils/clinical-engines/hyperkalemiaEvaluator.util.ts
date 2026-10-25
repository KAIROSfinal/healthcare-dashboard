export type EcgHyperkalemiaStage =
  | 'STAGE_1_PEAKED_T'        // Peaked, symmetrical, narrow-base T waves (K+ ~ 5.5 - 6.5)
  | 'STAGE_2_PR_PROLONGATION' // PR interval lengthening, flattened P waves (K+ ~ 6.5 - 7.5)
  | 'STAGE_3_QRS_WIDENING'    // Widened QRS complex, bundle branch blocks (K+ ~ 7.5 - 8.5)
  | 'STAGE_4_SINE_WAVE'       // QRS-T fusion wave, extreme bradycardia (K+ > 8.5 mEq/L)
  | 'NORMAL_ECG';

export interface HyperkalemiaAssessmentInput {
  measuredPotassiumMeqL?: number;
  missedDialysisSessions: number;
  crushInjuryDurationHours?: number; // Rhabdomyolysis risk
  systolicBp: number;
  heartRate: number;
  ecgStage: EcgHyperkalemiaStage;
  qrsDurationMs?: number;
  patientWeightKg: number;
  capillaryGlucoseMgDl: number;
  calciumAdministered: boolean;
}

export interface HyperkalemiaTherapyPlan {
  severityTier: 'MILD_HYPERKALEMIA' | 'MODERATE_MEMBRANE_RISK' | 'CRITICAL_SINE_WAVE_ARREST' | 'INDETERMINATE';
  membraneStabilizer: {
    agent: string;
    dose: string;
    route: string;
    repeatInterval: string;
    mandatory: boolean;
  };
  intracellularShiftingRegimen: {
    insulinDextrose: string;
    albuterolNebulizer: string;
    sodiumBicarbonate: string;
  };
  dialysisUrgency: 'EMERGENT_STAT_DIALYSIS' | 'ROUTINE_SCHEDULE' | 'MONITOR_TREND' | 'INDETERMINATE';
  clinicalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateHyperkalemiaProtocol(input: HyperkalemiaAssessmentInput): HyperkalemiaTherapyPlan {
  if (
    !input ||
    !input.ecgStage ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate)
  ) {
    return {
      severityTier: 'INDETERMINATE',
      membraneStabilizer: {
        agent: 'None',
        dose: 'None',
        route: 'IV/IO',
        repeatInterval: 'None',
        mandatory: false,
      },
      intracellularShiftingRegimen: {
        insulinDextrose: 'None',
        albuterolNebulizer: 'None',
        sodiumBicarbonate: 'None',
      },
      dialysisUrgency: 'INDETERMINATE',
      clinicalDirectives: ['Awaiting ECG rhythm stage and heart rate telemetry.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite heartRate or ecgStage',
    };
  }

  const directives: string[] = [];
  const k = input.measuredPotassiumMeqL;
  const isSineWave = input.ecgStage === 'STAGE_4_SINE_WAVE';
  const isQrsWidened = input.ecgStage === 'STAGE_3_QRS_WIDENING' || (input.qrsDurationMs && input.qrsDurationMs >= 120);

  // 1. Severity Tiering
  let severityTier: HyperkalemiaTherapyPlan['severityTier'] = 'MILD_HYPERKALEMIA';
  let dialysisUrgency: HyperkalemiaTherapyPlan['dialysisUrgency'] = 'MONITOR_TREND';
  let requiresImmediateCalcium = false;

  if (isSineWave || (k && k >= 8.0) || input.heartRate < 45) {
    severityTier = 'CRITICAL_SINE_WAVE_ARREST';
    dialysisUrgency = 'EMERGENT_STAT_DIALYSIS';
    requiresImmediateCalcium = true;
    directives.push('🚨 SINE-WAVE CONDUCTION ARREST IMMINENT: Extreme QRS widening / bradycardia. Myocardial membrane collapse in progress.');
  } else if (isQrsWidened || input.ecgStage === 'STAGE_2_PR_PROLONGATION' || (k && k >= 6.5) || input.missedDialysisSessions >= 2) {
    severityTier = 'MODERATE_MEMBRANE_RISK';
    dialysisUrgency = 'EMERGENT_STAT_DIALYSIS';
    requiresImmediateCalcium = true;
    directives.push('HIGH-RISK CARDIAC INSTABILITY: QRS prolongation or loss of P waves. Immediate membrane stabilization indicated.');
  } else if ((k && k >= 5.5) || input.ecgStage === 'STAGE_1_PEAKED_T') {
    directives.push('MILD / MODERATE HYPERKALEMIA: Peaked T waves noted. Initiate intracellular shifting; monitor rhythm continuously.');
  }

  // 2. Membrane Stabilization (Step 1 of Hyperkalemia Resuscitation)
  // Calcium Chloride has 3x more elemental calcium than Gluconate, preferred in arrest/sine-wave
  const membraneStabilizer = {
    agent: isSineWave ? 'Calcium Chloride 10% (1g in 10 mL)' : 'Calcium Gluconate 10% (1g to 2g in 10-20 mL)',
    dose: isSineWave ? '1.0 g IV push over 2-5 minutes' : '1.0 - 2.0 g IV over 5-10 minutes',
    route: 'IV/IO',
    repeatInterval: 'Repeat dose in 5 minutes if QRS remains widened or rhythm does not narrow',
    mandatory: requiresImmediateCalcium,
  };

  if (requiresImmediateCalcium && !input.calciumAdministered) {
    directives.push(`ADMINISTER ${membraneStabilizer.agent} STAT: Restores myocardial resting membrane potential without altering serum potassium level.`);
  }

  // 3. Intracellular Shifting Regimen (Step 2 of Hyperkalemia Resuscitation)
  const dextroseCoverage = (input.capillaryGlucoseMgDl !== undefined && input.capillaryGlucoseMgDl < 250)
    ? '50 mL Dextrose 50% (D50W) IV push'
    : 'Dextrose held (Baseline Glucose ≥ 250 mg/dL)';

  const intracellularShiftingRegimen = {
    insulinDextrose: `Regular Insulin 10 Units IV bolus + ${dextroseCoverage}`,
    albuterolNebulizer: 'Albuterol 10 - 20 mg continuous nebulization (4x standard bronchodilator dose)',
    sodiumBicarbonate: isSineWave || input.systolicBp < 90
      ? 'Sodium Bicarbonate 8.4% (50 mEq / 50 mL) slow IV push over 5 mins'
      : 'Hold unless concomitant severe metabolic acidosis (pH < 7.10)',
  };

  // 4. Crush Injury / Dialysis Cautions
  if (input.crushInjuryDurationHours && input.crushInjuryDurationHours >= 2) {
    directives.push(`RHABDOMYOLYSIS PROTOCOL (Entrapment: ${input.crushInjuryDurationHours}h): Infuse Normal Saline at 1,000 mL/hr prior to extrication release.`);
  }

  directives.push('AVOID SUCCINYLCHOLINE: Absolute contraindication for rapid sequence intubation (causes catastrophic +0.5 to +1.0 mEq/L K+ spike). Use Rocuronium.');

  return {
    severityTier,
    membraneStabilizer,
    intracellularShiftingRegimen,
    dialysisUrgency,
    clinicalDirectives: directives,
    isIndeterminate: false,
  };
}
