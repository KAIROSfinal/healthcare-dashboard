export type StartTriageTag = 'BLACK_EXPECTANT' | 'RED_IMMEDIATE' | 'YELLOW_DELAYED' | 'GREEN_MINOR';
export type CbrnZone = 'HOT_CONTAMINATED' | 'WARM_DECON' | 'COLD_SUPPORT';

export interface MciPatientInput {
  canWalk: boolean;
  spontaneousBreathing: boolean;
  repositionedAirwayBreathing: boolean;
  respiratoryRate: number;
  radialPulsePresent: boolean;
  capillaryRefillSeconds: number;
  followsSimpleCommands: boolean;
  cbrnExposureType: 'CHEMICAL_VESICANT' | 'NERVE_AGENT' | 'RADIOLOGICAL_DIRTY_BOMB' | 'BIOLOGICAL' | 'NONE';
  decontaminationStatus: 'NOT_DECONTAMINATED' | 'GROSS_DECON_COMPLETE' | 'SECONDARY_DECON_VERIFIED';
}

export interface MciTriageResult {
  triageTag: StartTriageTag | 'INDETERMINATE';
  evacuationPriority: number; // 1 (Highest) to 4 (Lowest)
  lifeSavingInterventionRequired: string[];
  cbrnClearanceForTransport: boolean;
  hospitalSurgeAlertLevel: 'CODE_ORANGE_MASS_CASUALTY' | 'CODE_HAZMAT' | 'STANDARD';
  safetyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateStartTriage(input: MciPatientInput): MciTriageResult {
  if (
    !input ||
    input.canWalk === undefined ||
    input.spontaneousBreathing === undefined
  ) {
    return {
      triageTag: 'INDETERMINATE',
      evacuationPriority: 0,
      lifeSavingInterventionRequired: [],
      cbrnClearanceForTransport: false,
      hospitalSurgeAlertLevel: 'STANDARD',
      safetyDirectives: ['Awaiting primary triage assessment (ambulation and spontaneous breathing).'],
      isIndeterminate: true,
      indeterminateReason: 'Missing core START triage parameters (canWalk or spontaneousBreathing)',
    };
  }

  const lsi: string[] = [];
  const directives: string[] = [];

  // 1. START Triage Flow
  let tag: StartTriageTag = 'GREEN_MINOR';
  let priority = 4;

  if (input.canWalk) {
    tag = 'GREEN_MINOR';
    priority = 4;
  } else if (!input.spontaneousBreathing) {
    if (input.repositionedAirwayBreathing) {
      tag = 'RED_IMMEDIATE';
      priority = 1;
      lsi.push('Airway positioning (NPA/OPA) opened airway: Secure open airway immediately.');
    } else {
      tag = 'BLACK_EXPECTANT';
      priority = 5;
    }
  } else {
    // Breathing spontaneously without intervention
    const isRapidBreathing = (input.respiratoryRate !== undefined && (input.respiratoryRate > 30 || input.respiratoryRate < 10));
    const isPerfusionCompromised = !input.radialPulsePresent || (input.capillaryRefillSeconds !== undefined && input.capillaryRefillSeconds > 2);
    const isMentalStatusCompromised = !input.followsSimpleCommands;

    if (isRapidBreathing || isPerfusionCompromised || isMentalStatusCompromised) {
      tag = 'RED_IMMEDIATE';
      priority = 1;
      if (isPerfusionCompromised) lsi.push('Control catastrophic external hemorrhage (Apply Windlass Tourniquet / Hemostatic Gauze).');
      if (isRapidBreathing) lsi.push('Assess for tension pneumothorax or chest seal requirement.');
    } else {
      tag = 'YELLOW_DELAYED';
      priority = 2;
    }
  }

  // 2. CBRN & Decontamination Validation
  let cbrnCleared = true;
  if (input.cbrnExposureType !== 'NONE') {
    if (input.decontaminationStatus === 'NOT_DECONTAMINATED') {
      cbrnCleared = false;
      directives.push('⛔ HAZMAT HOLD: Patient is contaminated. Entry to ambulance or hospital ER strictly prohibited before gross decontamination in Warm Zone.');
    } else if (input.decontaminationStatus === 'GROSS_DECON_COMPLETE') {
      directives.push('GROSS DECON COMPLETE: Strip clothing (removes 80-90% of particulate burden); patient cleared for transit in dedicated hazmat containment envelope.');
    }
  }

  const alertLevel = input.cbrnExposureType !== 'NONE'
    ? 'CODE_HAZMAT'
    : priority === 1 ? 'CODE_ORANGE_MASS_CASUALTY' : 'STANDARD';

  return {
    triageTag: tag,
    evacuationPriority: priority,
    lifeSavingInterventionRequired: lsi,
    cbrnClearanceForTransport: cbrnCleared,
    hospitalSurgeAlertLevel: alertLevel,
    safetyDirectives: directives,
    isIndeterminate: false,
  };
}
