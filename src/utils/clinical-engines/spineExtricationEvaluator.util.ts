export interface SpineAssessmentInput {
  patientAge: number;
  nexusCriteria: {
    focalNeurologicDeficit: boolean;
    midlineCervicalSpineTenderness: boolean;
    alteredLevelOfConsciousness: boolean;
    intoxicationEvidence: boolean;
    distractingPainfulInjury: boolean;
  };
  canadianCSpineRiskFactors: {
    dangerousMechanism: boolean;
    paresthesiasInExtremities: boolean;
    ableToActivelyRotateNeck45Deg: boolean;
  };
  extricationContext:
    | 'RAPID_UNSTABLE_EXTRICATION'
    | 'CONTROLLED_SPINAL_PACKAGING'
    | 'AMBULATORY_SELF_EXTRICATION';
}

export interface SpineClinicalDecision {
  smrIndicated: boolean;
  canadianRuleApplicable: boolean;
  nexusCleared: boolean;
  recommendedImmobilizationDevice:
    | 'CERVICAL_COLLAR_VACUUM_MATTRESS'
    | 'SOFT_COLLAR_SMR'
    | 'NO_IMMOBILIZATION_CLEARED'
    | 'INDETERMINATE';
  extricationDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateSpineProtocol(
  input: SpineAssessmentInput,
): SpineClinicalDecision {
  if (
    !input ||
    !input.nexusCriteria ||
    input.patientAge === undefined ||
    input.patientAge === null ||
    !Number.isFinite(input.patientAge)
  ) {
    return {
      smrIndicated: true,
      canadianRuleApplicable: false,
      nexusCleared: false,
      recommendedImmobilizationDevice: 'INDETERMINATE',
      extricationDirectives: ['Awaiting NEXUS criteria and spinal assessment. Maintain manual in-line stabilization.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing nexusCriteria or patientAge',
    };
  }

  const directives: string[] = [];
  const n = input.nexusCriteria;
  const c = input?.canadianCSpineRiskFactors || {} as any;

  const nexusCleared =
    !n.focalNeurologicDeficit &&
    !n.midlineCervicalSpineTenderness &&
    !n.alteredLevelOfConsciousness &&
    !n.intoxicationEvidence &&
    !n.distractingPainfulInjury;

  const highRiskCanadian =
    input.patientAge >= 65 ||
    Boolean(c.dangerousMechanism) ||
    Boolean(c.paresthesiasInExtremities);
  const lowRiskCanRotate = Boolean(c.ableToActivelyRotateNeck45Deg);

  let smrIndicated = true;
  let device: SpineClinicalDecision['recommendedImmobilizationDevice'] =
    'CERVICAL_COLLAR_VACUUM_MATTRESS';

  if (nexusCleared && (lowRiskCanRotate || !highRiskCanadian)) {
    smrIndicated = false;
    device = 'NO_IMMOBILIZATION_CLEARED';
    directives.push(
      'SPINE CLINICALLY CLEARED: All NEXUS criteria negative and active 45-degree cervical rotation demonstrated. Cervical collar withheld.',
    );
  } else {
    smrIndicated = true;
    directives.push(
      'SELECTIVE SPINAL MOTION RESTRICTION (SMR) INDICATED: Patient fails NEXUS / Canadian criteria.',
    );
    if (n.midlineCervicalSpineTenderness)
      directives.push('Midline bony cervical spine tenderness detected.');
    if (n.focalNeurologicDeficit)
      directives.push(
        '🚨 FOCAL NEURO DEFICIT (Dermatomal/Myotomal loss): High suspicion of acute spinal cord injury.',
      );
  }

  if (input.extricationContext === 'RAPID_UNSTABLE_EXTRICATION') {
    directives.push(
      'RAPID VEHICULAR EXTRICATION: Patient unstable or scene hazardous. Minimize rotational axial movement; prioritize immediate airway access.',
    );
  } else if (input.extricationContext === 'CONTROLLED_SPINAL_PACKAGING') {
    directives.push(
      'CONTROLLED VACUUM PACKAGING: Preferred over rigid long backboard. Backboard usage limited to extrication only (remove immediately on stretcher to prevent tissue ischemia).',
    );
  }

  return {
    smrIndicated,
    canadianRuleApplicable: true,
    nexusCleared,
    recommendedImmobilizationDevice: device,
    extricationDirectives: directives,
    isIndeterminate: false,
  };
}
