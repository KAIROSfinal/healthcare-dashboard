export interface AnaphylaxisAirwayInput {
  patientWeightKg: number;
  triggerSuspected: string;
  symptoms: {
    stridorOrHoarseness: boolean;
    tongueOrUvularEdema: boolean;
    bronchospasmWheezing: boolean;
    diffuseUrticariaAngioedema: boolean;
    hypotensionCollapse: boolean;
    refractoryGastrointestinalCramping: boolean;
  };
  systolicBp: number;
  heartRate: number;
  spo2: number;
  lemonScore: {
    lookExternallyAbnormal: boolean;      // Facial trauma, beard, severe swelling
    evaluate332Restricted: boolean;       // Mouth opening < 3 fingers, hyoid-mental < 3 fingers
    mallampatiHighGrade: boolean;         // Class III or IV
    obstructionPresent: boolean;          // Foreign body, epiglottitis, laryngeal edema
    neckMobilityImpaired: boolean;        // C-collar, ankylosing spondylitis
  };
  epinephrineDosesAdministered: number;
}

export interface AnaphylaxisGuidanceResult {
  anaphylaxisSeverity: 'MILD_ALLERGIC' | 'MODERATE_ANAPHYLAXIS' | 'SEVERE_AIRWAY_COLLAPSE' | 'INDETERMINATE';
  lemonTotalScore: number;
  airwayDifficultyTier: 'NORMAL' | 'POTENTIALLY_DIFFICULT' | 'CRITICAL_SURGICAL_AIRWAY_BACKUP' | 'INDETERMINATE';
  epinephrineRecommendation: {
    doseMg: number;
    doseMl: string;
    route: 'IM_ANTEROLATERAL_THIGH' | 'IV_PUSH_DOSE_INFUSION';
    frequency: string;
  };
  adjunctTherapies: {
    antihistamineH1H2: string;
    corticosteroid: string;
    bronchodilator: string;
  };
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateAnaphylaxisAirwayProtocol(input: AnaphylaxisAirwayInput): AnaphylaxisGuidanceResult {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate) ||
    !input.symptoms ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      anaphylaxisSeverity: 'INDETERMINATE',
      lemonTotalScore: 0,
      airwayDifficultyTier: 'INDETERMINATE',
      epinephrineRecommendation: {
        doseMg: 0,
        doseMl: 'None',
        route: 'IM_ANTEROLATERAL_THIGH',
        frequency: 'Awaiting assessment',
      },
      adjunctTherapies: {
        antihistamineH1H2: 'None',
        corticosteroid: 'None',
        bronchodilator: 'None',
      },
      emergencyDirectives: ['Awaiting airway and anaphylaxis symptom assessment.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive patientWeightKg, or missing core vitals/symptoms',
    };
  }

  const directives: string[] = [];
  const s = input?.symptoms || {} as any;
  const w = input.patientWeightKg;

  // 1. LEMON Airway Difficulty Calculation (0 to 5)
  const l = input?.lemonScore || {} as any;
  let lemonTotalScore = 0;
  if (l.lookExternallyAbnormal) lemonTotalScore += 1;
  if (l.evaluate332Restricted) lemonTotalScore += 1;
  if (l.mallampatiHighGrade) lemonTotalScore += 1;
  if (l.obstructionPresent || s.tongueOrUvularEdema) lemonTotalScore += 1;
  if (l.neckMobilityImpaired) lemonTotalScore += 1;

  let airwayTier: AnaphylaxisGuidanceResult['airwayDifficultyTier'] = 'NORMAL';
  if (lemonTotalScore >= 3 || s.tongueOrUvularEdema) {
    airwayTier = 'CRITICAL_SURGICAL_AIRWAY_BACKUP';
    directives.push('🚨 CRITICAL AIRWAY ALERT: High-grade supraglottic angioedema / LEMON ≥ 3. Prepare video laryngoscope, bougie, and emergency surgical cricothyroidotomy kit.');
  } else if (lemonTotalScore >= 1) {
    airwayTier = 'POTENTIALLY_DIFFICULT';
  }

  // 2. Anaphylaxis Severity Tiering
  let severity: AnaphylaxisGuidanceResult['anaphylaxisSeverity'] = 'MILD_ALLERGIC';
  if (s.stridorOrHoarseness || s.tongueOrUvularEdema || input.systolicBp < 90 || s.hypotensionCollapse) {
    severity = 'SEVERE_AIRWAY_COLLAPSE';
    directives.push('ANAPHYLACTIC SHOCK: Severe cardiovascular collapse / airway impingement.');
  } else if (s.bronchospasmWheezing || s.diffuseUrticariaAngioedema) {
    severity = 'MODERATE_ANAPHYLAXIS';
  }

  // 3. Epinephrine Dosing Calculations (1:1,000 / 1 mg/mL IM)
  const isPediatric = w < 30;
  const imEpiDoseMg = isPediatric ? Math.min(0.3, Math.max(0.15, parseFloat((w * 0.01).toFixed(2)))) : (w > 50 ? 0.5 : 0.3);
  const imEpiDoseMl = `${imEpiDoseMg} mL (1:1,000 / 1 mg/mL)`;

  const epinephrineRecommendation: AnaphylaxisGuidanceResult['epinephrineRecommendation'] = {
    doseMg: imEpiDoseMg,
    doseMl: imEpiDoseMl,
    route: input.epinephrineDosesAdministered >= 2 && input.systolicBp < 90 ? 'IV_PUSH_DOSE_INFUSION' : 'IM_ANTEROLATERAL_THIGH',
    frequency: 'Repeat every 5 to 15 minutes as needed for refractory shock or laryngeal edema',
  };

  if (input.epinephrineDosesAdministered >= 2 && input.systolicBp < 90) {
    directives.push('REFRACTORY ANAPHYLAXIS (≥2 IM doses given): Transition to Epinephrine IV infusion (0.1 - 0.5 mcg/kg/min) or push-dose Epinephrine.');
  } else {
    directives.push(`ADMINISTER EPINEPHRINE IM: ${imEpiDoseMl} immediately into anterolateral mid-thigh. Do not delay for secondary antihistamines.`);
  }

  const adjunctTherapies = {
    antihistamineH1H2: isPediatric ? 'Diphenhydramine 1 mg/kg IV/IM (max 50 mg)' : 'Diphenhydramine 50 mg IV/IM + Famotidine 20 mg IV',
    corticosteroid: isPediatric ? 'Methylprednisolone 2 mg/kg IV (max 60 mg)' : 'Methylprednisolone 125 mg IV or Dexamethasone 10 mg IV',
    bronchodilator: 'Albuterol 2.5 - 5.0 mg + Ipratropium 0.5 mg via continuous nebulization',
  };

  return {
    anaphylaxisSeverity: severity,
    lemonTotalScore,
    airwayDifficultyTier: airwayTier,
    epinephrineRecommendation,
    adjunctTherapies,
    emergencyDirectives: directives,
    isIndeterminate: false,
  };
}
