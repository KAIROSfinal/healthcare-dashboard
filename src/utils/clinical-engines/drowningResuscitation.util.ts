export type SzpilmanGrade = 
  | 'GRADE_1_COUGH_NO_RHALES' 
  | 'GRADE_2_RHALES_FEW' 
  | 'GRADE_3_ACUTE_PULMONARY_EDEMA' 
  | 'GRADE_4_PULMONARY_EDEMA_HYPOTENSION' 
  | 'GRADE_5_RESPIRATORY_ARREST' 
  | 'GRADE_6_CARDIOPULMONARY_ARREST';

export interface DrowningAssessmentInput {
  submersionDurationMinutes: number;
  waterTemperatureCategory: 'ICY_COLD_UNDER_6C' | 'COLD_6_TO_15C' | 'WARM_OVER_15C';
  coughPresent: boolean;
  lungAuscultation: 'CLEAR' | 'BASILAR_RHALES' | 'DIFFUSE_FLOODING' | 'SILENT';
  radialPulsePalpable: boolean;
  carotidPulsePalpable: boolean;
  systolicBp: number;
  heartRate: number;
  respiratoryRate: number;
  spo2Percent: number;
  coreTemperatureC: number;
  foamyTrachealSecretions: boolean;
  gcsTotal: number;
  patientWeightKg: number;
}

export interface DrowningResuscitationPlan {
  szpilmanGrade: SzpilmanGrade | 'INDETERMINATE';
  mortalityRiskPercentage: number;
  airwayStrategy: {
    recommendedMode: 'OXYGEN_BLOWBY' | 'CPAP_HIGH_PEEP' | 'ENDOTRACHEAL_INTUBATION_RSI' | 'APGAR_STYLE_RESCUE_VENTILATION';
    peepCmH2o: number;
    suctioningDirective: string;
  };
  cardiacArrestProtocolAdjustment: string;
  hypothermicNeuroprotectionNote: string;
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateDrowningProtocol(input: DrowningAssessmentInput): DrowningResuscitationPlan {
  if (
    !input ||
    input.carotidPulsePalpable === undefined ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate)
  ) {
    return {
      szpilmanGrade: 'INDETERMINATE',
      mortalityRiskPercentage: 0,
      airwayStrategy: {
        recommendedMode: 'OXYGEN_BLOWBY',
        peepCmH2o: 0,
        suctioningDirective: 'Awaiting drowning assessment telemetry.',
      },
      cardiacArrestProtocolAdjustment: 'Awaiting vital signs and pulse assessment.',
      hypothermicNeuroprotectionNote: 'Awaiting water temperature and submersion timeline.',
      emergencyDirectives: ['Awaiting pulse, heart rate, and respiratory status for Szpilman classification.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing carotidPulsePalpable or non-finite heartRate',
    };
  }

  const directives: string[] = [];
  let grade: SzpilmanGrade = 'GRADE_1_COUGH_NO_RHALES';
  let mortality = 0.6;
  let recommendedMode: DrowningResuscitationPlan['airwayStrategy']['recommendedMode'] = 'OXYGEN_BLOWBY';
  let peep = 5;

  // 1. Szpilman Clinical Classification Hierarchy
  if (!input.carotidPulsePalpable || input.heartRate === 0) {
    grade = 'GRADE_6_CARDIOPULMONARY_ARREST';
    mortality = 93.0;
    recommendedMode = 'ENDOTRACHEAL_INTUBATION_RSI';
    peep = 10;
    directives.push('🚨 SZPILMAN GRADE 6: Submersion Cardiac Arrest. Immediate ventilations prioritized.');
  } else if (input.respiratoryRate === 0 || input.lungAuscultation === 'SILENT') {
    grade = 'GRADE_5_RESPIRATORY_ARREST';
    mortality = 44.0;
    recommendedMode = 'APGAR_STYLE_RESCUE_VENTILATION';
    peep = 8;
    directives.push('SZPILMAN GRADE 5: Respiratory Arrest with palpable central pulse. Deliver immediate rescue breaths.');
  } else if (input.lungAuscultation === 'DIFFUSE_FLOODING' && input.systolicBp < 90) {
    grade = 'GRADE_4_PULMONARY_EDEMA_HYPOTENSION';
    mortality = 19.4;
    recommendedMode = 'ENDOTRACHEAL_INTUBATION_RSI';
    peep = 10;
    directives.push('SZPILMAN GRADE 4: Severe non-cardiogenic pulmonary edema with hypotensive shock.');
  } else if (input.lungAuscultation === 'DIFFUSE_FLOODING' && input.systolicBp >= 90) {
    grade = 'GRADE_3_ACUTE_PULMONARY_EDEMA';
    mortality = 5.2;
    recommendedMode = 'CPAP_HIGH_PEEP';
    peep = 8;
    directives.push('SZPILMAN GRADE 3: Acute pulmonary edema without systemic hypotension. NIPPV/CPAP indicated.');
  } else if (input.lungAuscultation === 'BASILAR_RHALES') {
    grade = 'GRADE_2_RHALES_FEW';
    mortality = 0.6;
    recommendedMode = 'OXYGEN_BLOWBY';
    peep = 5;
  } else {
    grade = 'GRADE_1_COUGH_NO_RHALES';
    mortality = 0.0;
    recommendedMode = 'OXYGEN_BLOWBY';
    peep = 0;
  }

  // 2. Airway & Foam Management Rules
  let suctionGuidance = 'DO NOT vigorously suction proteinaceous foam. Suction only vomitus or mechanical particulate debris.';
  if (input.foamyTrachealSecretions) {
    directives.push('DO NOT INTERRUPT VENTILATION TO SUCTION FOAM: Copious foam is an emulsion of air, water, and denatured surfactant. Positive pressure drives foam back across the alveolar membrane.');
    suctionGuidance = 'Suction oropharynx ONLY if emesis/solid debris occludes laryngeal view. Drive alveolar foam down with PEEP.';
  }

  // 3. Arrest Resuscitation (Asphyxial vs Cardiac)
  let arrestAdjustment = 'Standard ACLS / PALS';
  if (grade === 'GRADE_6_CARDIOPULMONARY_ARREST') {
    arrestAdjustment = 'ABC Protocol: Deliver 5 initial rescue breaths BEFORE chest compressions. Resuscitation ratio 30:2 (or 15:2 pediatrics). Continuous focus on oxygenation.';
    directives.push('ASPHYXIAL ARREST PRIORITY: Hypoxemia is the primary cause of arrest. High-fraction FiO2 ventilation is mandatory.');
  }

  // 4. Cold-Water Submersion Neuroprotection Window
  let neuroprotection = 'Standard resuscitation termination criteria apply.';
  if (input.waterTemperatureCategory === 'ICY_COLD_UNDER_6C' && input.submersionDurationMinutes < 60) {
    neuroprotection = 'PROLONGED NEUROPROTECTIVE WINDOW (<6°C, <60 min): Hypothermia significantly reduces cerebral oxygen demand. Initiate aggressive ACLS / ECMO transport.';
    directives.push('NEUROPROTECTION: Cold water immersion delays irreversible ischemic brain death. Continue CPR until rewarmed in hospital.');
  }

  return {
    szpilmanGrade: grade,
    mortalityRiskPercentage: mortality,
    airwayStrategy: {
      recommendedMode,
      peepCmH2o: peep,
      suctioningDirective: suctionGuidance,
    },
    cardiacArrestProtocolAdjustment: arrestAdjustment,
    hypothermicNeuroprotectionNote: neuroprotection,
    emergencyDirectives: directives,
    isIndeterminate: false,
  };
}
