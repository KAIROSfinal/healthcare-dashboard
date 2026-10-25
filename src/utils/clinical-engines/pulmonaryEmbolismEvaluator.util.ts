export interface PeAssessmentInput {
  patientWeightKg: number;
  systolicBp: number;
  heartRate: number;
  spo2: number;
  wellsRiskFactors: {
    clinicalSignsDvt: boolean;             // +3.0 (Unilateral leg swelling)
    peMostLikelyDiagnosis: boolean;        // +3.0
    tachycardiaOver100: boolean;           // +1.5
    immobilizationOrSurgery4Weeks: boolean;// +1.5
    priorDvtPe: boolean;                   // +1.5
    hemoptysis: boolean;                   // +1.0
    activeMalignancy: boolean;             // +1.0
  };
  pocusEchoFindings: {
    mcConnellSignPresent: boolean;         // RV free-wall akinesia with spared apex
    rvLvRatioGreaterOrEqualToOne: boolean; // RV dilation > LV
    septalFlatteningDSign: boolean;       // Left ventricular D-sign in diastole
    ivcDistendedNonCollapsing: boolean;    // Plethoric IVC > 2.1 cm, < 50% collapsibility
  };
  ecgFindings: {
    s1q3t3PatternPresent: boolean;
    tWaveInversionsV1V4: boolean;
    newRightBundleBranchBlock: boolean;
  };
  absoluteLyticContraindicationsPresent: boolean; // Prior ICH, active internal bleeding, recent CNS surgery
}

export interface PeClinicalResult {
  wellsScoreTotal: number;
  pePreTestProbability: 'LOW' | 'INTERMEDIATE' | 'HIGH' | 'INDETERMINATE';
  hemodynamicSubtype: 'MASSIVE_HIGH_RISK' | 'SUBMASSIVE_INTERMEDIATE_HIGH' | 'LOW_RISK' | 'INDETERMINATE';
  systemicThrombolysisIndicated: boolean;
  thrombolyticRegimen: {
    agent: string;
    bolusDose: string;
    infusionDose: string;
    heparinHoldingProtocol: string;
  };
  rightVentricularFailureDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluatePulmonaryEmbolismProtocol(input: PeAssessmentInput): PeClinicalResult {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate)
  ) {
    return {
      wellsScoreTotal: 0,
      pePreTestProbability: 'INDETERMINATE',
      hemodynamicSubtype: 'INDETERMINATE',
      systemicThrombolysisIndicated: false,
      thrombolyticRegimen: {
        agent: 'None (Indeterminate: Awaiting Hemodynamic Telemetry)',
        bolusDose: 'None',
        infusionDose: 'None',
        heparinHoldingProtocol: 'Awaiting hemodynamic assessment',
      },
      rightVentricularFailureDirectives: [
        'Awaiting hemodynamic vitals (SBP, HR) for PE stratification.',
      ],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite systolicBp or heartRate',
    };
  }

  const directives: string[] = [];
  const w = input?.wellsRiskFactors || {} as any;
  const echo = input?.pocusEchoFindings || {} as any;

  // 1. Wells Score Calculation
  let wellsScore = 0;
  if (w.clinicalSignsDvt) wellsScore += 3.0;
  if (w.peMostLikelyDiagnosis) wellsScore += 3.0;
  if (w.tachycardiaOver100 || input.heartRate > 100) wellsScore += 1.5;
  if (w.immobilizationOrSurgery4Weeks) wellsScore += 1.5;
  if (w.priorDvtPe) wellsScore += 1.5;
  if (w.hemoptysis) wellsScore += 1.0;
  if (w.activeMalignancy) wellsScore += 1.0;

  let probability: PeClinicalResult['pePreTestProbability'] = 'LOW';
  if (wellsScore > 6.0) probability = 'HIGH';
  else if (wellsScore >= 2.0) probability = 'INTERMEDIATE';

  // 2. Hemodynamic Subtyping (AHA / ESC Guidelines)
  // Massive = Persistent SBP < 90 mmHg or vasopressors required (Obstructive Shock)
  // Submassive = Normotensive (SBP >= 90) but RV strain on POCUS (RV > LV, McConnell's sign, or D-sign)
  let subtype: PeClinicalResult['hemodynamicSubtype'] = 'LOW_RISK';
  const rvStrainDetected = echo.mcConnellSignPresent || echo.rvLvRatioGreaterOrEqualToOne || echo.septalFlatteningDSign;

  if (input.systolicBp < 90) {
    subtype = 'MASSIVE_HIGH_RISK';
    directives.push('🚨 MASSIVE PE / OBSTRUCTIVE SHOCK: SBP < 90 mmHg. High pre-hospital mortality risk.');
  } else if (rvStrainDetected) {
    subtype = 'SUBMASSIVE_INTERMEDIATE_HIGH';
    directives.push('SUBMASSIVE PE: Normotensive with clear echocardiographic acute cor pulmonale / RV overload.');
  }

  // 3. Systemic Thrombolytic Indication (Alteplase / Tenecteplase)
  const lyticsIndicated = subtype === 'MASSIVE_HIGH_RISK' && !input.absoluteLyticContraindicationsPresent;

  let thrombolyticRegimen = {
    agent: 'None (Anticoagulation with Heparin only)',
    bolusDose: 'None',
    infusionDose: 'None',
    heparinHoldingProtocol: 'Initiate standard Heparin 80 U/kg bolus + 18 U/kg/hr infusion',
  };

  if (lyticsIndicated) {
    thrombolyticRegimen = {
      agent: 'Alteplase (tPA) or Tenecteplase (TNK)',
      bolusDose: 'Alteplase 50 mg IV push over 2 minutes (Emergency cardiac arrest / peri-arrest dose) OR Tenecteplase weight-adjusted',
      infusionDose: 'Alternative: Alteplase 100 mg IV infusion over 2 hours',
      heparinHoldingProtocol: 'Hold therapeutic Heparin during tPA infusion; resume when aPTT < 2x normal baseline',
    };
    directives.push('SYSTEMIC LYSIS PRESCRIBED: Administer Alteplase 50mg IV bolus for unheralded obstructive arrest or persistent SBP < 90.');
  } else if (input.absoluteLyticContraindicationsPresent && subtype === 'MASSIVE_HIGH_RISK') {
    directives.push('LYTIC CONTRAINDICATION: Active intracranial/internal bleeding risk. Alert PERT team for emergent surgical embolectomy or catheter-directed suction thrombectomy.');
  }

  // 4. RV Failure Fluid Caution
  directives.push('AVOID FLUID OVERLOAD: The failing right ventricle is overstretched. Limit crystalloids to max 250 - 500 mL bolus. If MAP < 65, initiate Norepinephrine early rather than excessive fluids.');

  return {
    wellsScoreTotal: parseFloat(wellsScore.toFixed(1)),
    pePreTestProbability: probability,
    hemodynamicSubtype: subtype,
    systemicThrombolysisIndicated: lyticsIndicated,
    thrombolyticRegimen,
    rightVentricularFailureDirectives: directives,
    isIndeterminate: false,
  };
}
