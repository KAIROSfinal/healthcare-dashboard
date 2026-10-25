export type ReboaAorticZone = 'ZONE_1' | 'ZONE_3' | 'NONE';

export interface ReboaAssessmentInput {
  injuryLocation:
    | 'ABDOMINAL_SUBDIAPHRAGMATIC'
    | 'PELVIC_FRACTURE'
    | 'JUNCTIONAL_GROIN';
  initialSystolicBp: number;
  initialHeartRate: number;
  arterialAccessSite:
    | 'RIGHT_COMMON_FEMORAL'
    | 'LEFT_COMMON_FEMORAL'
    | 'RADIAL_FAILED';
  sheathSizeFr: number;
  zoneSelected: ReboaAorticZone;
  balloonInflated: boolean;
  inflationVolumeMl: number;
  inflationTimestampIso?: string;
  distalPulseLossConfirmed: boolean;
}

export interface ReboaClinicalGuidance {
  targetZone: ReboaAorticZone | 'INDETERMINATE';
  balloonStatus: 'DEFLATED' | 'FULL_OCCLUSION' | 'PARTIAL_REBOA_P_REBOA' | 'INDETERMINATE';
  elapsedOcclusionMinutes: number;
  maxSafeIschemicMinutes: number;
  isIschemicTimeExceeded: boolean;
  hemodynamicResponseDeltaSbp: string;
  deflationProtocol: string[];
  emergencyDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateReboaProtocol(
  input: ReboaAssessmentInput,
  currentPostInflationSbp?: number,
): ReboaClinicalGuidance {
  if (
    !input ||
    !input.injuryLocation ||
    input.initialSystolicBp === undefined ||
    input.initialSystolicBp === null ||
    !Number.isFinite(input.initialSystolicBp)
  ) {
    return {
      targetZone: 'INDETERMINATE',
      balloonStatus: 'INDETERMINATE',
      elapsedOcclusionMinutes: 0,
      maxSafeIschemicMinutes: 30,
      isIschemicTimeExceeded: false,
      hemodynamicResponseDeltaSbp: 'Awaiting hemodynamic assessment',
      deflationProtocol: [],
      emergencyDirectives: ['Awaiting injury location and initial systolic blood pressure.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing injuryLocation or non-finite initialSystolicBp',
    };
  }

  const directives: string[] = [];
  const deflationProtocol: string[] = [];

  let targetZone: ReboaAorticZone = input.zoneSelected;
  if (targetZone === 'NONE') {
    if (
      input.injuryLocation === 'PELVIC_FRACTURE' ||
      input.injuryLocation === 'JUNCTIONAL_GROIN'
    ) {
      targetZone = 'ZONE_3';
    } else {
      targetZone = 'ZONE_1';
    }
  }

  const maxSafeIschemicMinutes = targetZone === 'ZONE_1' ? 30 : 60;

  let elapsedMinutes = 0;
  if (input.balloonInflated && input.inflationTimestampIso) {
    const startMs = new Date(input.inflationTimestampIso).getTime();
    elapsedMinutes = Math.max(0, Math.floor((Date.now() - startMs) / 60000));
  }

  const isIschemicTimeExceeded =
    input.balloonInflated && elapsedMinutes >= maxSafeIschemicMinutes;

  if (isIschemicTimeExceeded) {
    directives.push(
      `🚨 CRITICAL AORTIC OCCLUSION TIME EXCEEDED (${elapsedMinutes} min ≥ ${maxSafeIschemicMinutes} min). Imminent risk of irreversible gut necrosis and reperfusion shock.`,
    );
  }

  let status: ReboaClinicalGuidance['balloonStatus'] = 'DEFLATED';
  if (input.balloonInflated) {
    status =
      input.inflationVolumeMl >= 10
        ? 'FULL_OCCLUSION'
        : 'PARTIAL_REBOA_P_REBOA';
    if (!input.distalPulseLossConfirmed) {
      directives.push(
        'WARNING: Distal arterial pulse still palpable post-inflation. Possible inadequate balloon sealing or catheter malposition.',
      );
    }
  }

  const deltaSbp =
    currentPostInflationSbp !== undefined
      ? `${currentPostInflationSbp - input.initialSystolicBp >= 0 ? '+' : ''}${currentPostInflationSbp - input.initialSystolicBp} mmHg`
      : 'Awaiting post-inflation SBP';

  deflationProtocol.push(
    'DO NOT perform rapid, single-step balloon deflation. Splanchnic wash-out triggers catastrophic vasodilation.',
  );
  deflationProtocol.push(
    'Ensure MTP blood cooler #1 is infusing and SBP > 90 mmHg before initiating trial deflation.',
  );
  deflationProtocol.push(
    'Wean balloon volume by 0.5 - 1.0 mL every 2-3 minutes while monitoring MAP in real time.',
  );

  if (targetZone === 'ZONE_1') {
    directives.push(
      'ZONE 1 ACTIVE: Full occlusion of visceral and renal vasculature. Expedite direct OR transit for damage control laparotomy.',
    );
  } else if (targetZone === 'ZONE_3') {
    directives.push(
      'ZONE 3 ACTIVE: Distal infrarenal aortic occlusion. Selective pelvic/junctional hemorrhage control.',
    );
  }

  return {
    targetZone,
    balloonStatus: status,
    elapsedOcclusionMinutes: elapsedMinutes,
    maxSafeIschemicMinutes,
    isIschemicTimeExceeded,
    hemodynamicResponseDeltaSbp: deltaSbp,
    deflationProtocol,
    emergencyDirectives: directives,
    isIndeterminate: false,
  };
}
