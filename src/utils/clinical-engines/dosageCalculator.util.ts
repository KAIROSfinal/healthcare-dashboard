export interface DosageRecommendation {
  medication: string;
  indication: string;
  adultDose: string;
  pediatricDosePerKg?: string;
  pediatricDoseFactor?: number;
  unit?: string;
  maxPediatricDose?: number;
  maxDose?: string;
  route: 'IV' | 'IO' | 'IM' | 'IN';
  provenance?: string;
}

export const EMERGENCY_FORMULARY: Record<string, DosageRecommendation> = {
  EPINEPHRINE_CARDIAC: {
    medication: 'Epinephrine (1:10,000)',
    indication: 'Cardiac Arrest (VF/pVT/Asystole/PEA)',
    adultDose: '1.0 mg IV/IO every 3-5 min',
    pediatricDosePerKg: '0.01 mg/kg (0.1 mL/kg)',
    pediatricDoseFactor: 0.01,
    unit: 'mg (0.1 mL/kg)',
    maxPediatricDose: 1.0,
    maxDose: '1.0 mg',
    route: 'IV',
    provenance: 'AHA PALS 2020 Guidelines',
  },
  EPINEPHRINE_ANAPHYLAXIS: {
    medication: 'Epinephrine (1:1,000)',
    indication: 'Severe Anaphylaxis / Bronchospasm',
    adultDose: '0.3 - 0.5 mg IM',
    pediatricDosePerKg: '0.01 mg/kg IM',
    pediatricDoseFactor: 0.01,
    unit: 'mg',
    maxPediatricDose: 0.5,
    maxDose: '0.5 mg',
    route: 'IM',
    provenance: 'WAO / NIAID Anaphylaxis Guidelines',
  },
  AMIODARONE: {
    medication: 'Amiodarone',
    indication: 'Refractory VF / Pulseless VT',
    adultDose: '300 mg bolus, then 150 mg second dose',
    pediatricDosePerKg: '5 mg/kg bolus',
    pediatricDoseFactor: 5,
    unit: 'mg',
    maxPediatricDose: 300,
    maxDose: '300 mg first dose',
    route: 'IV',
    provenance: 'AHA PALS 2020 Guidelines',
  },
  NALOXONE: {
    medication: 'Naloxone (Narcan)',
    indication: 'Suspected Opioid Toxicity / Respiratory Depression',
    adultDose: '0.4 - 2.0 mg IV/IM/IN',
    pediatricDosePerKg: '0.1 mg/kg (if <20 kg)',
    pediatricDoseFactor: 0.1,
    unit: 'mg',
    maxPediatricDose: 2.0,
    maxDose: '2.0 mg',
    route: 'IN',
    provenance: 'AAP / PALS Opioid Antidote Guidelines',
  },
  ADENOSINE: {
    medication: 'Adenosine',
    indication: 'Paroxysmal Supraventricular Tachycardia (PSVT)',
    adultDose: '6 mg rapid IV push, then 12 mg if no conversion',
    pediatricDosePerKg: '0.1 mg/kg (max 6 mg)',
    pediatricDoseFactor: 0.1,
    unit: 'mg',
    maxPediatricDose: 6.0,
    maxDose: '12 mg',
    route: 'IV',
    provenance: 'AHA PALS 2020 Guidelines',
  },
};

export interface DoseCalculationResult {
  recommendedDose: string;
  route: string;
  safetyWarning?: string;
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function calculateDoseForWeight(
  medicationKey: string,
  weightKg: number,
): DoseCalculationResult {
  const protocol = EMERGENCY_FORMULARY[medicationKey];
  if (!protocol) {
    return {
      recommendedDose: 'Protocol not found',
      route: 'IV',
      isIndeterminate: true,
      indeterminateReason: `Unknown medication protocol: ${medicationKey}`,
    };
  }

  if (
    weightKg === undefined ||
    weightKg === null ||
    !Number.isFinite(weightKg) ||
    weightKg <= 0
  ) {
    return {
      recommendedDose: 'Indeterminate: Awaiting valid patient weight',
      route: protocol.route,
      safetyWarning: 'Patient weight must be known before administering weight-based medications.',
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive weightKg',
    };
  }

  if (weightKg >= 40) {
    return {
      recommendedDose: protocol.adultDose,
      route: protocol.route,
      isIndeterminate: false,
    };
  }

  // Pediatric dosing
  if (protocol.pediatricDoseFactor !== undefined && protocol.pediatricDosePerKg) {
    const rawDose = weightKg * protocol.pediatricDoseFactor;
    const cappedDose = protocol.maxPediatricDose !== undefined
      ? Math.min(protocol.maxPediatricDose, rawDose)
      : rawDose;

    let doseDisplay = '';
    if (medicationKey === 'EPINEPHRINE_CARDIAC') {
      const units = cappedDose.toFixed(2);
      doseDisplay = `${units} units (${units} mg)`;
    } else if (medicationKey === 'AMIODARONE') {
      doseDisplay = `${Math.round(cappedDose)} mg (5 mg/kg)`;
    } else if (medicationKey === 'NALOXONE') {
      doseDisplay = `${cappedDose.toFixed(1)} mg (0.1 mg/kg)`;
    } else if (medicationKey === 'ADENOSINE') {
      doseDisplay = `${cappedDose.toFixed(1)} mg (0.1 mg/kg)`;
    } else {
      doseDisplay = `${cappedDose.toFixed(2)} ${protocol.unit ?? 'mg'}`;
    }

    return {
      recommendedDose: `Pediatric Dose: ${protocol.pediatricDosePerKg} (Total calculated: ${doseDisplay}) - Verify Broselow Tape.`,
      route: protocol.route,
      safetyWarning: 'Double nurse check required for pediatric administration.',
      isIndeterminate: false,
    };
  }

  return {
    recommendedDose: protocol.adultDose,
    route: protocol.route,
    isIndeterminate: false,
  };
}
