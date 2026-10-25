export interface EndocrineCrisisInput {
  systolicBp: number;
  diastolicBp: number;
  heartRate: number;
  temperatureC: number;
  knownHistory: {
    addisonsOrChronicSteroidUse: boolean;
    hypothyroidismHashimotos: boolean;
    gravesOrHyperthyroidism: boolean;
  };
  clinicalFindings: {
    hyperpigmentationOrSaltCraving: boolean;
    profoundLethargyOrHypothermia: boolean;
    atrialFibrillationOrExtremeTachycardia: boolean;
    markedAgitationDeliriumOrPsychosis: boolean;
    severeNauseaVomitingAbdominalPain: boolean;
    nonPittingPeriorbitalMyxedema: boolean;
  };
  capillaryGlucoseMgDl: number;
}

export interface EndocrineResuscitationPlan {
  primaryCrisisType:
    | 'ACUTE_ADRENAL_CRISIS'
    | 'MYXEDEMA_COMA'
    | 'THYROID_STORM'
    | 'UNDIFFERENTIATED_ENDOCRINE'
    | 'INDETERMINATE';
  burchWartofskyScore: number | null;
  corticosteroidRegimen: {
    agent: string;
    dose: string;
    route: string;
    diagnosticIntegrityNote: string;
  };
  adjunctivePharmacology: {
    thionamidesAndIodineSequence?: string;
    betaBlockadeGuidance?: string;
    levothyroxineT3Guidance?: string;
    dextroseAndVolumeExpansion: string;
  };
  vasopressorReceptorWarning: string;
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateEndocrineCrisis(
  input: EndocrineCrisisInput,
): EndocrineResuscitationPlan {
  if (
    !input ||
    input.systolicBp === undefined ||
    input.systolicBp === null ||
    !Number.isFinite(input.systolicBp) ||
    input.heartRate === undefined ||
    input.heartRate === null ||
    !Number.isFinite(input.heartRate) ||
    input.temperatureC === undefined ||
    input.temperatureC === null ||
    !Number.isFinite(input.temperatureC)
  ) {
    return {
      primaryCrisisType: 'INDETERMINATE',
      burchWartofskyScore: null,
      corticosteroidRegimen: {
        agent: 'None',
        dose: 'None',
        route: 'IV/IO',
        diagnosticIntegrityNote: 'Awaiting endocrine assessment telemetry.',
      },
      adjunctivePharmacology: {
        dextroseAndVolumeExpansion: 'Awaiting assessment',
      },
      vasopressorReceptorWarning: 'Awaiting hemodynamic and endocrine vitals.',
      emergencyDirectives: ['Awaiting core vitals (BP, HR, Temp) for endocrine evaluation.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite vitals (systolicBp, heartRate, or temperatureC)',
    };
  }

  const directives: string[] = [];
  const h = (input?.knownHistory || {}) as any;
  const f = (input?.clinicalFindings || {}) as any;
  const temp = input?.temperatureC ?? 37.0;
  const hr = input?.heartRate ?? 80;

  let bwps: number | null = null;
  if (h.gravesOrHyperthyroidism || (temp >= 38.0 && hr >= 120)) {
    let score = 0;
    if (temp >= 40.0) score += 30;
    else if (temp >= 39.0) score += 20;
    else if (temp >= 38.0) score += 10;
    else if (temp >= 37.5) score += 5;

    if (hr >= 140) score += 25;
    else if (hr >= 120) score += 15;
    else if (hr >= 100) score += 5;

    if (f.markedAgitationDeliriumOrPsychosis) score += 20;
    if (f.severeNauseaVomitingAbdominalPain) score += 10;

    bwps = score;
  }

  let crisisType: EndocrineResuscitationPlan['primaryCrisisType'] =
    'UNDIFFERENTIATED_ENDOCRINE';

  if (bwps !== null && bwps >= 45) {
    crisisType = 'THYROID_STORM';
    directives.push(
      `🚨 THYROID STORM DIAGNOSED (BWPS Score: ${bwps} ≥ 45): Hypermetabolic crisis. High-output heart failure risk.`,
    );
  } else if (
    temp < 35.5 &&
    (h.hypothyroidismHashimotos ||
      f.nonPittingPeriorbitalMyxedema ||
      f.profoundLethargyOrHypothermia)
  ) {
    crisisType = 'MYXEDEMA_COMA';
    directives.push(
      '🚨 MYXEDEMA COMA DETECTED: Hypothermia + altered mentation + bradycardia/hypotension. High alveolar hypoventilation risk.',
    );
  } else if (
    h.addisonsOrChronicSteroidUse ||
    (input.systolicBp < 90 &&
      (f.hyperpigmentationOrSaltCraving ||
        f.severeNauseaVomitingAbdominalPain ||
        input.capillaryGlucoseMgDl < 70))
  ) {
    crisisType = 'ACUTE_ADRENAL_CRISIS';
    directives.push(
      '🚨 ACUTE ADRENAL CRISIS CONFIRMED: Mineralocorticoid + glucocorticoid collapse. Vasopressor-refractory shock.',
    );
  }

  let corticosteroid = {
    agent: 'Hydrocortisone (Solu-Cortef)',
    dose: '100 mg IV push stat',
    route: 'IV/IO',
    diagnosticIntegrityNote:
      'Standard stress dose. Alternative: Dexamethasone 4mg IV if cortisol assay is needed.',
  };

  if (crisisType === 'MYXEDEMA_COMA') {
    corticosteroid = {
      agent: 'Hydrocortisone',
      dose: '100 mg IV push',
      route: 'IV/IO',
      diagnosticIntegrityNote:
        'MANDATORY: Administer hydrocortisone BEFORE thyroid hormone.',
    };
    directives.push(
      'Corticosteroid priority: Giving thyroid replacement before adrenal coverage triggers fatal metabolic shock.',
    );
  } else if (crisisType === 'THYROID_STORM') {
    corticosteroid = {
      agent: 'Hydrocortisone',
      dose: '100 mg IV every 8 hours',
      route: 'IV/IO',
      diagnosticIntegrityNote:
        'Glucocorticoids block peripheral T4-to-T3 conversion.',
    };
  }

  let thionamideIodineSequence: string | undefined;
  let betaBlockade: string | undefined;
  let levothyroxine: string | undefined;

  if (crisisType === 'THYROID_STORM') {
    thionamideIodineSequence =
      'STEP 1: PTU 500-1000 mg. STEP 2 (WAIT ≥ 1 HR): Potassium Iodide.';
    betaBlockade = 'Propranolol 1-2 mg slow IV push over 10 min.';
    directives.push(
      'PHARMACOLOGIC SEQUENCING: Administer PTU/Methimazole at least 60 minutes BEFORE Iodine to prevent organification surge.',
    );
  }

  if (crisisType === 'MYXEDEMA_COMA') {
    levothyroxine =
      'Levothyroxine (T4) 200 - 400 mcg IV push + Liothyronine (T3) 5 - 20 mcg IV.';
  }

  const dextroseAndVolume =
    (input.capillaryGlucoseMgDl !== undefined && input.capillaryGlucoseMgDl < 70)
      ? 'D50W 50 mL IV push + D5NS at 150-250 mL/hr'
      : 'Normal Saline (0.9% NaCl) 1,000 mL bolus';

  const vasopressorWarning =
    crisisType === 'ACUTE_ADRENAL_CRISIS'
      ? 'VASOPRESSORS ARE INEFFECTIVE WITHOUT CORTICOSTEROIDS: Alpha/beta adrenergic receptors require cortisol.'
      : 'Maintain MAP >= 65 mmHg.';

  return {
    primaryCrisisType: crisisType,
    burchWartofskyScore: bwps,
    corticosteroidRegimen: corticosteroid,
    adjunctivePharmacology: {
      thionamidesAndIodineSequence: thionamideIodineSequence,
      betaBlockadeGuidance: betaBlockade,
      levothyroxineT3Guidance: levothyroxine,
      dextroseAndVolumeExpansion: dextroseAndVolume,
    },
    vasopressorReceptorWarning: vasopressorWarning,
    emergencyDirectives: directives,
    isIndeterminate: false,
  };
}
