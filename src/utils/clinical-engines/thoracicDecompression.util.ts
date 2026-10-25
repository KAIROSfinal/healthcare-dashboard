export type ThoracicInterventionType =
  | 'NEEDLE_THORACOSTOMY'
  | 'FINGER_THORACOSTOMY'
  | 'TUBE_THORACOSTOMY'
  | 'CHEST_SEAL_VENTED'
  | 'NONE';

export interface ThoracicAssessmentInput {
  affectedSide: 'LEFT' | 'RIGHT' | 'BILATERAL';
  breathSounds: 'ABSENT' | 'DIMINISHED' | 'EQUAL' | 'CRACKLES';
  subcutaneousEmphysema: boolean;
  trachealDeviation: boolean;
  lungSlidingPresentOnPocus: boolean;
  cardiovascularCollapse: boolean;
  isPositivePressureVentilated: boolean;
  interventionPerformed: ThoracicInterventionType;
  catheterLengthInches?: number;
  postDecompressionRushOfAir: boolean;
  initialBloodDrainageMl?: number;
}

export interface ThoracicDecompressionResult {
  tensionPneumothoraxConfirmed: boolean;
  massiveHemothoraxSuspected: boolean;
  recommendedTechnique: ThoracicInterventionType | 'INDETERMINATE';
  anatomicalTargetSite: string;
  reTensioningRisk: 'LOW' | 'MODERATE' | 'EXTREME';
  clinicalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateThoracicProtocol(
  input: ThoracicAssessmentInput,
): ThoracicDecompressionResult {
  if (!input || !input.affectedSide || !input.breathSounds) {
    return {
      tensionPneumothoraxConfirmed: false,
      massiveHemothoraxSuspected: false,
      recommendedTechnique: 'INDETERMINATE',
      anatomicalTargetSite: 'Awaiting thoracic assessment',
      reTensioningRisk: 'LOW',
      clinicalDirectives: ['Awaiting affected side and breath sounds auscultation.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing affectedSide or breathSounds',
    };
  }

  const directives: string[] = [];
  const tensionPneumothoraxConfirmed =
    (input.breathSounds === 'ABSENT' || input.breathSounds === 'DIMINISHED') &&
    (!input.lungSlidingPresentOnPocus ||
      input.trachealDeviation ||
      input.cardiovascularCollapse);

  const bloodDrainage = input.initialBloodDrainageMl || 0;
  const massiveHemothoraxSuspected = bloodDrainage >= 1000;

  let recommendedTechnique: ThoracicInterventionType = 'NEEDLE_THORACOSTOMY';
  let anatomicalTargetSite =
    '4th/5th Intercostal Space, Anterior Axillary Line (Preferred)';

  if (input.isPositivePressureVentilated) {
    recommendedTechnique = 'FINGER_THORACOSTOMY';
    anatomicalTargetSite =
      '5th Intercostal Space anterior to mid-axillary line on affected side';
    directives.push(
      'VENTILATED TRAUMA: Finger thoracostomy preferred over needle decompression to avoid catheter kinking.',
    );
  } else {
    recommendedTechnique = 'NEEDLE_THORACOSTOMY';
    if (input.catheterLengthInches && input.catheterLengthInches < 3.25) {
      directives.push(
        'CATHETER WARNING: Standard 1.5-2" needles fail to penetrate chest wall in >50% of adults. Use ≥ 3.25" catheter.',
      );
    }
  }

  if (tensionPneumothoraxConfirmed) {
    directives.push(
      `🚨 TENSION PNEUMOTHORAX CONFIRMED (${input.affectedSide} HEMITHORAX): Immediate decompression mandatory prior to transport.`,
    );
    directives.push(
      `Anatomical Target: ${anatomicalTargetSite}. Direct needle immediately over top of rib to avoid intercostal neurovascular bundle.`,
    );
  }

  if (input.postDecompressionRushOfAir) {
    directives.push(
      'Audit Confirmation: Audible rush of air documented upon pleural penetration. Successful tension relief.',
    );
  }

  if (massiveHemothoraxSuspected) {
    directives.push(
      `🩸 MASSIVE HEMOTHORAX ALERT (Initial Outflow: ${bloodDrainage} mL): Indication for emergent exploratory thoracotomy in trauma bay.`,
    );
  }

  let reTensioningRisk: ThoracicDecompressionResult['reTensioningRisk'] = 'LOW';
  if (input.interventionPerformed === 'NEEDLE_THORACOSTOMY') {
    reTensioningRisk = input.isPositivePressureVentilated
      ? 'EXTREME'
      : 'MODERATE';
    directives.push(
      'Monitor catheter patency closely. Needle thoracostomies have high occlusion/dislodgment rates (up to 30%).',
    );
  }

  return {
    tensionPneumothoraxConfirmed,
    massiveHemothoraxSuspected,
    recommendedTechnique,
    anatomicalTargetSite,
    reTensioningRisk,
    clinicalDirectives: directives,
    isIndeterminate: false,
  };
}
