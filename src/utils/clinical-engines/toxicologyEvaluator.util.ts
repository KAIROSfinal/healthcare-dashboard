export interface ToxicExposureInput {
  substanceSuspected: string;
  ingestionOrExposureRoute: 'INGESTION' | 'INHALATION' | 'DERMAL' | 'INJECTION';
  timeSinceExposureHours: number;
  patientWeightKg: number;
  signsAndSymptoms: {
    salivationLacrimationUrination: boolean;
    miosisPinpointPupils: boolean;
    mydriasisDilatedPupils: boolean;
    diaphoresisExtreme: boolean;
    anhidrosisDrySkin: boolean;
    bradycardia: boolean;
    tachycardia: boolean;
    alteredMentalStatus: boolean;
    seizures: boolean;
  };
  etco2Mmhg?: number;
  qrsDurationMs?: number;
  coOximetrySpCoPercent?: number;
}

export interface AntidoteProtocolSpec {
  antidoteName: string;
  initialDose: string;
  infusionOrRepeatInstructions: string;
  hazmatDeconRequired: boolean;
  clinicalGuidance: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateToxicologyProfile(
  input: ToxicExposureInput,
): AntidoteProtocolSpec {
  if (!input || !input.signsAndSymptoms || Object.keys(input.signsAndSymptoms).length === 0) {
    return {
      antidoteName: 'Indeterminate: Awaiting Toxicology Assessment',
      initialDose: 'None',
      infusionOrRepeatInstructions:
        'Continuous telemetry, fluid expansion, Poison Control consultation.',
      hazmatDeconRequired: false,
      clinicalGuidance: [
        'Examine pupils, skin, vitals, and mental status for toxidrome pattern.',
        'Check blood glucose immediately.',
      ],
      isIndeterminate: true,
      indeterminateReason: 'Missing or empty signsAndSymptoms assessment',
    };
  }
  const s = input.signsAndSymptoms;

  // 1. Organophosphate / Nerve Agent Toxidrome (SLUDGE / DUMBELS)
  if (
    s.salivationLacrimationUrination &&
    s.miosisPinpointPupils &&
    (s.bradycardia || s.diaphoresisExtreme)
  ) {
    return {
      antidoteName: 'Atropine Sulfate + Pralidoxime (2-PAM)',
      initialDose: 'Atropine 2 - 4 mg IV push stat',
      infusionOrRepeatInstructions:
        'Double Atropine dose every 3 - 5 minutes until pulmonary secretions clear.',
      hazmatDeconRequired: input.ingestionOrExposureRoute === 'DERMAL',
      clinicalGuidance: [
        'Level B/C Hazmat PPE mandatory prior to patient contact.',
        'Ready Pralidoxime (2-PAM) 1 - 2 g IV over 30 min.',
        'Target bronchorrhea cessation, not tachycardia.',
      ],
      isIndeterminate: false,
    };
  }

  // 2. Opioid Toxidrome
  if (s.miosisPinpointPupils && input.etco2Mmhg && Number.isFinite(input.etco2Mmhg) && input.etco2Mmhg > 50) {
    return {
      antidoteName: 'Naloxone (Narcan)',
      initialDose: '0.4 - 2.0 mg IV/IN/IM',
      infusionOrRepeatInstructions:
        'Titrate to restore spontaneous ventilation, not full consciousness.',
      hazmatDeconRequired: false,
      clinicalGuidance: [
        'Avoid triggering sudden violent agitated withdrawal.',
        'Ventilate via BVM with high-flow oxygen prior to administration.',
      ],
      isIndeterminate: false,
    };
  }

  // 3. Cyanide / Smoke Inhalation
  if (
    /cyanide|smoke|fire/i.test(input.substanceSuspected || '') ||
    (input.coOximetrySpCoPercent && Number.isFinite(input.coOximetrySpCoPercent) && input.coOximetrySpCoPercent > 15)
  ) {
    return {
      antidoteName: 'Hydroxocobalamin (Cyanokit)',
      initialDose: '5.0 g IV infusion over 15 minutes',
      infusionOrRepeatInstructions:
        'May repeat second 5.0 g dose if severe lactic acidosis or shock persists.',
      hazmatDeconRequired: false,
      clinicalGuidance: [
        'Administer 100% high-flow oxygen via NRB immediately.',
        'Expect benign transient dark red chromaturia.',
      ],
      isIndeterminate: false,
    };
  }

  // Default Supportive Care
  return {
    antidoteName: 'Supportive Resuscitation / Activated Charcoal if < 1h',
    initialDose: '50 g PO/NG Activated Charcoal if airway protected',
    infusionOrRepeatInstructions:
      'Continuous telemetry, fluid expansion, Poison Control consultation.',
    hazmatDeconRequired: false,
    clinicalGuidance: [
      'Maintain continuous 12-lead ECG monitoring for QRS or QTc prolongation.',
      'Check blood glucose immediately.',
    ],
    isIndeterminate: false,
  };
}
