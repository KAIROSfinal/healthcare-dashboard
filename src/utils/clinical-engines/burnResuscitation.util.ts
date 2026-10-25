export interface BurnAssessmentInput {
  weightKg: number;
  timeSinceBurnHours: number; // Hours elapsed since thermal injury
  burnPercentages: {
    head: number;        // Max 9% (Rule of Nines)
    chest: number;       // Max 9%
    abdomen: number;     // Max 9%
    upperBack: number;   // Max 9%
    lowerBack: number;   // Max 9%
    leftArm: number;     // Max 9%
    rightArm: number;    // Max 9%
    leftLeg: number;     // Max 18%
    rightLeg: number;    // Max 18%
    perineum: number;    // Max 1%
  };
  inhalationInjurySuspected: boolean;
}

export interface BurnResuscitationPlan {
  totalTbsaPercent: number;
  total24HourLactatedRingersMl: number;
  first8HourTotalMl: number;
  remainingFirst8HourMl: number;
  first8HourRateMlPerHour: number;
  next16HourRateMlPerHour: number;
  warnings: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function calculateParklandFormula(input: BurnAssessmentInput): BurnResuscitationPlan {
  if (
    !input ||
    input.weightKg === undefined ||
    input.weightKg === null ||
    !Number.isFinite(input.weightKg) ||
    input.weightKg <= 0 ||
    !input.burnPercentages
  ) {
    return {
      totalTbsaPercent: 0,
      total24HourLactatedRingersMl: 0,
      first8HourTotalMl: 0,
      remainingFirst8HourMl: 0,
      first8HourRateMlPerHour: 0,
      next16HourRateMlPerHour: 0,
      warnings: ['Awaiting valid weight (> 0 kg) and burn surface area mapping.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive weightKg or missing burnPercentages',
    };
  }

  const p = input?.burnPercentages || ({} as any);
  const warnings: string[] = [];
  const safeWeight = input.weightKg;

  // Total Body Surface Area (TBSA) % (2nd & 3rd degree burns only, clamped between 0 and 100)
  const totalTbsaPercent = Math.min(
    100,
    Math.max(
      0,
      (p.head || 0) + (p.chest || 0) + (p.abdomen || 0) + (p.upperBack || 0) + (p.lowerBack || 0) +
      (p.leftArm || 0) + (p.rightArm || 0) + (p.leftLeg || 0) + (p.rightLeg || 0) + (p.perineum || 0)
    )
  );

  if (safeWeight < 30) {
    warnings.push(
      'PEDIATRIC BURN PROTOCOL (Weight <30 kg): Parkland calculations must be supplemented with Dextrose-containing maintenance fluids (e.g. D5LR via Holliday-Segar rule) to prevent hypoglycemia and hyponatremic seizures.',
    );
  }

  if (totalTbsaPercent < 10) {
    warnings.push('TBSA < 10%: Standard maintenance IV fluids usually sufficient; formal Parkland formula may over-resuscitate.');
  }

  if (input.inhalationInjurySuspected) {
    warnings.push('INHALATION INJURY: Increased airway edema risk. Prepare early endotracheal intubation. Fluid requirements may exceed standard Parkland calculations by 30-50%.');
  }

  // Consensus Parkland/Baxter Formula: 4 mL * Weight (kg) * % TBSA (Lactated Ringer's)
  const total24HourLactatedRingersMl = Math.round(4 * safeWeight * totalTbsaPercent);
  
  // 50% delivered in first 8 hours post-injury (NOT post-arrival)
  const first8HourTotalMl = Math.round(total24HourLactatedRingersMl / 2);
  const hoursRemainingInFirstWindow = Math.max(0.5, 8 - (input.timeSinceBurnHours || 0));
  
  const remainingFirst8HourMl = first8HourTotalMl;
  const first8HourRateMlPerHour = Math.round(remainingFirst8HourMl / hoursRemainingInFirstWindow);
  const next16HourRateMlPerHour = Math.round(first8HourTotalMl / 16);

  if (input.timeSinceBurnHours >= 8) {
    warnings.push('TIMELINE ALERT: Injury occurred >8 hours ago. Transition immediately to second-phase maintenance fluid rate.');
  }

  return {
    totalTbsaPercent,
    total24HourLactatedRingersMl,
    first8HourTotalMl,
    remainingFirst8HourMl,
    first8HourRateMlPerHour,
    next16HourRateMlPerHour,
    warnings,
    isIndeterminate: false,
  };
}
