export interface DkaHhsAssessmentInput {
  bloodGlucoseMgDl: number;
  serumKetonesMmolL?: number;        // Capillary beta-hydroxybutyrate (≥ 3.0 mmol/L suggests DKA)
  potassiumMeqL?: number;             // Critical: Must be >= 3.3 mEq/L before IV insulin
  sodiumMeqL?: number;
  venousOrArterialPh?: number;        // < 7.30 = DKA
  bicarbonateMeqL?: number;          // < 18 mEq/L = DKA
  alteredMentalStatus: boolean;
  kussmaulBreathingObserved: boolean;// Deep, rapid compensatory hyperventilation
  patientWeightKg: number;
  fluidsAdministeredMl: number;
}

export interface DkaHhsClinicalResult {
  metabolicSyndrome: 'DKA_MILD' | 'DKA_MODERATE' | 'DKA_SEVERE' | 'HHS' | 'MIXED_DKA_HHS' | 'UNCOMPLICATED_HYPERGLYCEMIA' | 'INDETERMINATE';
  effectiveSerumOsmolality: number | null; // 2*Na + Glucose/18 (Normal: 275 - 295 mOsm/kg; HHS > 320)
  correctedSodiumMeqL: number | null;     // Measured Na + 0.016 * (Glucose - 100)
  insulinSafetyGateCleared: boolean;      // False if K < 3.3 mEq/L or unmeasured in field
  potassiumAlertLevel: 'CRITICAL_HYPOKALEMIA_HOLD_INSULIN' | 'SAFE_TO_SUPPLEMENT' | 'HYPERKALEMIA_HOLD_K' | 'UNKNOWN_DEFER_INSULIN';
  rehydrationProtocol: {
    fluidType: string;
    firstHourRateMlPerHour: number;
    subsequentRateMlPerHour: number;
    totalDeficitEstLiters: number;
  };
  clinicalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateDkaHhsProtocol(input: DkaHhsAssessmentInput): DkaHhsClinicalResult {
  if (
    !input ||
    input.bloodGlucoseMgDl === undefined ||
    input.bloodGlucoseMgDl === null ||
    !Number.isFinite(input.bloodGlucoseMgDl) ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      metabolicSyndrome: 'INDETERMINATE',
      effectiveSerumOsmolality: null,
      correctedSodiumMeqL: null,
      insulinSafetyGateCleared: false,
      potassiumAlertLevel: 'UNKNOWN_DEFER_INSULIN',
      rehydrationProtocol: {
        fluidType: '0.9% Normal Saline / Plasmalyte',
        firstHourRateMlPerHour: 0,
        subsequentRateMlPerHour: 0,
        totalDeficitEstLiters: 0,
      },
      clinicalDirectives: ['Awaiting blood glucose and patient weight telemetry.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite bloodGlucoseMgDl or patientWeightKg',
    };
  }

  const directives: string[] = [];
  const glu = input.bloodGlucoseMgDl;
  const w = input.patientWeightKg;

  // 1. Corrected Sodium & Effective Serum Osmolality
  let correctedSodium: number | null = null;
  let effectiveOsmolality: number | null = null;

  if (input.sodiumMeqL !== undefined && Number.isFinite(input.sodiumMeqL)) {
    correctedSodium = parseFloat((input.sodiumMeqL + 0.016 * Math.max(0, glu - 100)).toFixed(1));
    effectiveOsmolality = Math.round(2 * input.sodiumMeqL + glu / 18);
  }

  // 2. Syndrome Classification
  let syndrome: DkaHhsClinicalResult['metabolicSyndrome'] = 'UNCOMPLICATED_HYPERGLYCEMIA';
  const hasKetosis = (input.serumKetonesMmolL && input.serumKetonesMmolL >= 3.0) || input.kussmaulBreathingObserved;
  const isAcidemic = (input.venousOrArterialPh && input.venousOrArterialPh < 7.30) || (input.bicarbonateMeqL && input.bicarbonateMeqL < 18);
  const isHhsOsmolar = (effectiveOsmolality && effectiveOsmolality > 320) || (glu >= 600 && !hasKetosis);

  if (isHhsOsmolar && hasKetosis && isAcidemic) {
    syndrome = 'MIXED_DKA_HHS';
    directives.push('🚨 MIXED DKA / HHS CRISIS: Profound hyperosmolality accompanied by high-anion-gap ketoacidosis.');
  } else if (isHhsOsmolar) {
    syndrome = 'HHS';
    directives.push('HYPEROSMOLAR HYPERGLYCEMIC STATE (HHS): Severe dehydration deficit (~100-200 mL/kg). High thrombotic risk.');
  } else if (hasKetosis || isAcidemic) {
    if (input.venousOrArterialPh && input.venousOrArterialPh < 7.0) {
      syndrome = 'DKA_SEVERE';
      directives.push('SEVERE DKA (pH < 7.0): Severe acidemia. Risk of myocardial depression and refractory peripheral vasodilation.');
    } else if (input.venousOrArterialPh && input.venousOrArterialPh < 7.20) {
      syndrome = 'DKA_MODERATE';
    } else {
      syndrome = 'DKA_MILD';
    }
  }

  // 3. Pre-Hospital Insulin Safety Gate (POTASSIUM DEPENDENCE)
  let insulinGate = false;
  let kAlert: DkaHhsClinicalResult['potassiumAlertLevel'] = 'UNKNOWN_DEFER_INSULIN';

  if (input.potassiumMeqL !== undefined && Number.isFinite(input.potassiumMeqL)) {
    if (input.potassiumMeqL < 3.3) {
      kAlert = 'CRITICAL_HYPOKALEMIA_HOLD_INSULIN';
      insulinGate = false;
      directives.push('⛔ ABSOLUTE CONTRAINDICATION: K+ < 3.3 mEq/L. WITHHOLD INSULIN. Infuse Potassium Chloride first to prevent fatal asystole.');
    } else if (input.potassiumMeqL < 5.3) {
      kAlert = 'SAFE_TO_SUPPLEMENT';
      insulinGate = true;
    } else {
      kAlert = 'HYPERKALEMIA_HOLD_K';
      insulinGate = true;
    }
  } else {
    directives.push('PRE-HOSPITAL SAFETY RULE: Serum potassium unknown. Defer IV regular insulin bolus until laboratory confirmation.');
  }

  // 4. Volume Deficit & Rehydration Calculations
  const deficitLiters = syndrome === 'HHS' || syndrome === 'MIXED_DKA_HHS' 
    ? parseFloat(((150 * w) / 1000).toFixed(1))
    : parseFloat(((100 * w) / 1000).toFixed(1));

  const rehydrationProtocol = {
    fluidType: correctedSodium && correctedSodium >= 145 ? '0.45% Normal Saline' : '0.9% Normal Saline / Plasmalyte',
    firstHourRateMlPerHour: Math.min(1500, Math.round(15 * w)),
    subsequentRateMlPerHour: Math.round((w * 4)),
    totalDeficitEstLiters: deficitLiters,
  };

  return {
    metabolicSyndrome: syndrome,
    effectiveSerumOsmolality: effectiveOsmolality,
    correctedSodiumMeqL: correctedSodium,
    insulinSafetyGateCleared: insulinGate,
    potassiumAlertLevel: kAlert,
    rehydrationProtocol,
    clinicalDirectives: directives,
    isIndeterminate: false,
  };
}
