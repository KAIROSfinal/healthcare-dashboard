export interface ApgarParameters {
  appearance: 0 | 1 | 2; // 0 = Blue/pale, 1 = Acrocyanotic, 2 = Completely pink
  pulse: 0 | 1 | 2;      // 0 = Absent, 1 = <100 bpm, 2 = >=100 bpm
  grimace: 0 | 1 | 2;    // 0 = Flaccid, 1 = Weak cry/grimace, 2 = Vigorous cry/sneeze
  activity: 0 | 1 | 2;   // 0 = Limp, 1 = Some flexion, 2 = Active motion
  respiration: 0 | 1 | 2;// 0 = Absent, 1 = Slow/irregular, 2 = Good, vigorous cry
}

export interface ObstetricAssessmentInput {
  gestationalAgeWeeks: number;
  deliveryOccurred: boolean;
  apgar1Min?: ApgarParameters;
  apgar5Min?: ApgarParameters;
  maternalSystolicBp: number;
  maternalDiastolicBp: number;
  maternalSeizureObserved: boolean;
  isNuchalCordOrProlapse: boolean;
  estimatedBloodLossMl: number;
}

export interface ObstetricAssessmentResult {
  apgar1Score: number | null;
  apgar5Score: number | null;
  neonatalResuscitationTiers: string[];
  maternalHypertensionTier: 'NORMOTENSIVE' | 'GESTATIONAL_HTN' | 'PREECLAMPSIA_SEVERE' | 'ECLAMPSIA' | 'INDETERMINATE';
  magnesiumSulfateDose: string;
  postpartumHemorrhageWarning: boolean;
  nicuStatPreAlertRequired: boolean;
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function computeApgarTotal(params: ApgarParameters): number {
  if (!params) return 0;
  const a = Number.isFinite(params.appearance) ? params.appearance : 0;
  const p = Number.isFinite(params.pulse) ? params.pulse : 0;
  const g = Number.isFinite(params.grimace) ? params.grimace : 0;
  const act = Number.isFinite(params.activity) ? params.activity : 0;
  const r = Number.isFinite(params.respiration) ? params.respiration : 0;
  return a + p + g + act + r;
}

export function evaluateObstetricProtocol(input: ObstetricAssessmentInput): ObstetricAssessmentResult {
  if (
    !input ||
    input.maternalSystolicBp === undefined ||
    input.maternalSystolicBp === null ||
    !Number.isFinite(input.maternalSystolicBp) ||
    input.maternalDiastolicBp === undefined ||
    input.maternalDiastolicBp === null ||
    !Number.isFinite(input.maternalDiastolicBp)
  ) {
    return {
      apgar1Score: null,
      apgar5Score: null,
      neonatalResuscitationTiers: [],
      maternalHypertensionTier: 'INDETERMINATE',
      magnesiumSulfateDose: 'Awaiting blood pressure assessment',
      postpartumHemorrhageWarning: false,
      nicuStatPreAlertRequired: false,
      emergencyDirectives: ['Awaiting maternal hemodynamic assessment (systolicBp, diastolicBp).'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite maternal blood pressure',
    };
  }

  const neonatalResuscitationTiers: string[] = [];
  const emergencyDirectives: string[] = [];
  
  const apgar1Score = input.apgar1Min ? computeApgarTotal(input.apgar1Min) : null;
  const apgar5Score = input.apgar5Min ? computeApgarTotal(input.apgar5Min) : null;

  // 1. Neonatal Resuscitation Program (NRP) Tiers
  if (input.deliveryOccurred && apgar1Score !== null) {
    if (apgar1Score <= 3) {
      neonatalResuscitationTiers.push('CRITICAL DEPRESSION (APGAR 0-3): Immediate PPV (Positive Pressure Ventilation) with room air (21%).');
      neonatalResuscitationTiers.push('If HR remains <60 bpm despite 30s effective PPV: Initiate chest compressions 3:1 ratio + Epinephrine 1:10,000 (0.02 mg/kg IV/IO).');
    } else if (apgar1Score <= 6) {
      neonatalResuscitationTiers.push('MODERATE DEPRESSION (APGAR 4-6): Clear airway, tactile stimulation, provide warm humidified CPAP if labored.');
    } else {
      neonatalResuscitationTiers.push('STABLE NEONATE (APGAR 7-10): Routine thermal care, skin-to-skin contact, clear secretions as needed.');
    }
  }

  // 2. Maternal Hypertensive Crisis & Eclampsia
  let maternalHypertensionTier: ObstetricAssessmentResult['maternalHypertensionTier'] = 'NORMOTENSIVE';
  let magnesiumSulfateDose = 'None indicated';

  const isSevereHtn = input.maternalSystolicBp >= 160 || input.maternalDiastolicBp >= 110;

  if (input.maternalSeizureObserved) {
    maternalHypertensionTier = 'ECLAMPSIA';
    magnesiumSulfateDose = '4g Magnesium Sulfate IV over 15-20 min loading dose, then 1-2g/hr infusion';
    emergencyDirectives.push('🚨 ECLAMPTIC CONVULSION OBSERVED: Administer 4g Magnesium Sulfate IV. Protect airway, left lateral tilt to reduce IVC compression.');
  } else if (isSevereHtn) {
    maternalHypertensionTier = 'PREECLAMPSIA_SEVERE';
    magnesiumSulfateDose = 'Consider 4g Magnesium Sulfate IV loading for seizure prophylaxis';
    emergencyDirectives.push('SEVERE PREECLAMPSIA: SBP >= 160 or DBP >= 110. Administer Labetalol 20mg IV or Hydralazine 5mg IV.');
  } else if (input.maternalSystolicBp >= 140 || input.maternalDiastolicBp >= 90) {
    maternalHypertensionTier = 'GESTATIONAL_HTN';
  }

  // 3. Obstetrical Disasters & Hemorrhage
  const postpartumHemorrhageWarning = input.estimatedBloodLossMl >= 500;
  if (postpartumHemorrhageWarning) {
    emergencyDirectives.push(`POSTPARTUM HEMORRHAGE (EBL: ${input.estimatedBloodLossMl} mL): Perform bimanual uterine fundal massage. Administer Oxytocin 10-20 units IV infusion.`);
  }

  if (input.isNuchalCordOrProlapse) {
    emergencyDirectives.push('🚨 UMBILICAL CORD PROLAPSE: Elevate presenting part manually off pulsating cord. Place mother in steep Trendelenburg or knee-chest position. Immediate emergent C-section.');
  }

  const nicuStatPreAlertRequired = (apgar1Score !== null && apgar1Score <= 6) || input.gestationalAgeWeeks < 34 || input.isNuchalCordOrProlapse;

  return {
    apgar1Score,
    apgar5Score,
    neonatalResuscitationTiers,
    maternalHypertensionTier,
    magnesiumSulfateDose,
    postpartumHemorrhageWarning,
    nicuStatPreAlertRequired,
    emergencyDirectives,
    isIndeterminate: false,
  };
}
