export interface AcsAssessmentInput {
  patientWeightKg: number;
  systolicBp: number;
  heartRate: number;
  ecgFindings: {
    stElevationInferiorLeads: boolean; // II, III, aVF (RCA/LCx territory)
    stElevationRightSidedV4R: boolean; // RV Infarction pathognomonic sign
    stDepressionAnteriorV1V3: boolean; // Posterior STEMI mirror image
    stElevationPosteriorV7V9: boolean; // True posterior wall involvement
    stElevationAnteriorSeptal: boolean; // V1 - V4 (LAD territory)
    stElevationLateralLeads: boolean;  // I, aVL, V5, V6
    newLeftBundleBranchBlock: boolean; // Sgarbossa criteria candidate
  };
  symptoms: {
    onsetHoursAgo: number;
    diaphoresisSevere: boolean;
    cardiogenicShockSigns: boolean; // Cold/clammy, SBP < 90
    priorIntracranialHemorrhage: boolean; // Lytic contraindication
  };
  medicationsAdministered: {
    aspirinGiven: boolean; // 324 mg chewable
    nitroglycerinGiven: boolean;
    heparinBolusUnitsGiven?: number;
  };
}

export interface AcsGuidanceResult {
  stemiTerritory: string;
  isRightVentricularInfarct: boolean;
  isPosteriorWallStemi: boolean;
  nitroglycerinContraindicated: boolean;
  cathLabStatActivationIndicated: boolean;
  antiplateletTherapyPlan: {
    aspirinDose: string;
    p2y12InhibitorRecommended: string; // Ticagrelor vs Clopidogrel
    anticoagulantDose: string;          // Unfractionated Heparin 60 U/kg
  };
  criticalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateAcsProtocol(input: AcsAssessmentInput): AcsGuidanceResult {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate) ||
    !input.ecgFindings ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      stemiTerritory: 'INDETERMINATE',
      isRightVentricularInfarct: false,
      isPosteriorWallStemi: false,
      nitroglycerinContraindicated: true,
      cathLabStatActivationIndicated: false,
      antiplateletTherapyPlan: {
        aspirinDose: 'None (Awaiting assessment)',
        p2y12InhibitorRecommended: 'None',
        anticoagulantDose: 'None',
      },
      criticalDirectives: ['Awaiting 12-lead ECG findings and vital signs.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive patientWeightKg, or missing core vitals/ecgFindings',
    };
  }

  const directives: string[] = [];
  const ef = (input?.ecgFindings || {}) as any;
  const w = input.patientWeightKg;

  // 1. Right Ventricular (RV) Infarction Assessment
  const isRightVentricularInfarct = ef.stElevationRightSidedV4R || (ef.stElevationInferiorLeads && input.systolicBp < 100);
  
  // 2. Posterior Wall STEMI Assessment
  const isPosteriorWallStemi = ef.stElevationPosteriorV7V9 || (ef.stDepressionAnteriorV1V3 && ef.stElevationInferiorLeads);

  // 3. Absolute Nitroglycerin Contraindication Guardrail
  const nitroglycerinContraindicated = isRightVentricularInfarct || input.systolicBp < 100 || input.heartRate < 50;

  if (nitroglycerinContraindicated) {
    directives.push('🚨 ABSOLUTE CONTRAINDICATION: Nitroglycerin / Nitrates STRICTLY FORBIDDEN. High risk of preload collapse and fatal cardiogenic shock.');
    if (isRightVentricularInfarct) {
      directives.push('RV INFARCT IDENTIFIED (V4R+): Preload-dependent right ventricle. Infuse 250 - 500 mL Normal Saline bolus for hypotension.');
    }
  }

  // 4. Territory Mapping
  const territories: string[] = [];
  if (ef.stElevationInferiorLeads) territories.push('INFERIOR (RCA/LCx)');
  if (isRightVentricularInfarct) territories.push('RIGHT VENTRICULAR (V4R+)');
  if (isPosteriorWallStemi) territories.push('POSTERIOR WALL (V7-V9)');
  if (ef.stElevationAnteriorSeptal) territories.push('ANTERIOR-SEPTAL (LAD)');
  if (ef.stElevationLateralLeads) territories.push('HIGH LATERAL (LCx/Diagonal)');
  if (ef.newLeftBundleBranchBlock) territories.push('NEW LBBB (STEMI-EQUIVALENT)');

  const stemiTerritory = territories.length > 0 ? territories.join(' + ') : 'NOMI / UNSTABLE ANGINA';
  const cathLabStatActivationIndicated = territories.length > 0;

  if (cathLabStatActivationIndicated) {
    directives.push(`🚨 STAT CATH LAB PRE-ALERT: ${stemiTerritory} identified. Bypass ED triage directly to Interventional Cath Suite.`);
  }

  // 5. Weight-Based Antiplatelet & Anticoagulant Resuscitation Plan
  const heparinUnits = Math.min(4000, Math.round(60 * w)); // Max 4,000 U bolus
  const antiplateletTherapyPlan = {
    aspirinDose: input?.medicationsAdministered?.aspirinGiven ? 'Administered (324 mg)' : '324 mg chewable PO stat',
    p2y12InhibitorRecommended: 'Ticagrelor 180 mg PO loading dose (or Clopidogrel 600 mg if on anticoagulants)',
    anticoagulantDose: `Heparin 60 units/kg IV bolus (${heparinUnits} units IV)`,
  };

  if (!input?.medicationsAdministered?.aspirinGiven) {
    directives.push('Aspirin 324 mg chewable indicated immediately (non-enteric coated).');
  }

  if (input?.symptoms?.cardiogenicShockSigns || input.systolicBp < 90) {
    directives.push('CARDIOGENIC SHOCK: Ready Norepinephrine infusion (0.05-0.2 mcg/kg/min) or push-dose vasopressors. Avoid Beta-blockers.');
  }

  return {
    stemiTerritory,
    isRightVentricularInfarct,
    isPosteriorWallStemi,
    nitroglycerinContraindicated,
    cathLabStatActivationIndicated,
    antiplateletTherapyPlan,
    criticalDirectives: directives,
    isIndeterminate: false,
  };
}
