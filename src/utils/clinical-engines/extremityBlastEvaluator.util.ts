export type BlastInjuryWave = 'PRIMARY_OVERPRESSURE' | 'SECONDARY_SHRAPNEL' | 'TERTIARY_BLUNT_IMPACT' | 'QUATERNARY_BURNS_INHALATION';

export interface ExtremityBlastInput {
  injuryMechanism: 'BLAST_IMPROVISED_EXPLOSIVE' | 'HIGH_VOLTAGE_ELECTRICAL' | 'CRUSH_COMPARTMENT' | 'BALLISTIC_EXTREMITY';
  voltageVolts?: number; // > 1,000V is high voltage
  blastRadiusMeters?: number;
  compartmentSyndromeSigns: {
    painOutOfProportion: boolean;
    painWithPassiveStretch: boolean; // Most sensitive early sign
    tenseTurgidSwollenCompartment: boolean;
    paresthesiaOrNumbness: boolean;
    pallorOrCoolExtremity: boolean;
    pulselessnessLateSign: boolean;
  };
  circumferentialFullThicknessBurn: boolean; // Indicates immediate escharotomy if chest/limb compromised
  lossOfDistalDopplerFlow: boolean;
  urineColorPigmenturia: 'CLEAR' | 'AMBER' | 'TEA_COLORED_MYOGLOBIN' | 'PORT_WINE';
  patientWeightKg: number;
}

export interface ExtremityBlastGuidance {
  compartmentSyndromeProbability: 'LOW' | 'IMPENDING' | 'ACUTE_SURGICAL_EMERGENCY' | 'INDETERMINATE';
  blastLungOrTympanicRisk: boolean;
  emergentEscharotomyIndicated: boolean;
  electricalRhabdoFluidTargetMlPerHr: number;
  clinicalDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateExtremityBlast(input: ExtremityBlastInput): ExtremityBlastGuidance {
  if (
    !input ||
    !input.injuryMechanism ||
    !input.compartmentSyndromeSigns ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      compartmentSyndromeProbability: 'INDETERMINATE',
      blastLungOrTympanicRisk: false,
      emergentEscharotomyIndicated: false,
      electricalRhabdoFluidTargetMlPerHr: 0,
      clinicalDirectives: ['Awaiting injury mechanism and extremity examination findings.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive patientWeightKg, or missing injuryMechanism/compartmentSyndromeSigns',
    };
  }

  const directives: string[] = [];
  const cs = input?.compartmentSyndromeSigns || {} as any;

  // 1. Compartment Syndrome Risk Stratification
  let csProb: ExtremityBlastGuidance['compartmentSyndromeProbability'] = 'LOW';
  if (cs.pulselessnessLateSign || (cs.painWithPassiveStretch && cs.tenseTurgidSwollenCompartment)) {
    csProb = 'ACUTE_SURGICAL_EMERGENCY';
    directives.push('🚨 ACUTE COMPARTMENT SYNDROME CONFIRMED: Delta pressure critical. Pre-alert Orthopedic/Vascular Surgery for emergent multi-compartment fasciotomy.');
    if (cs.pulselessnessLateSign) {
      directives.push('LATE SIGN: Pulselessness indicates irreversible neuromuscular necrosis within 4-6 hours unless decompressed.');
    }
  } else if (cs.painOutOfProportion || cs.painWithPassiveStretch || cs.paresthesiaOrNumbness) {
    csProb = 'IMPENDING';
    directives.push('IMPENDING COMPARTMENT SYNDROME: Elevate extremity to heart level (NEVER above heart level, which decreases arterial perfusion gradient).');
  }

  // 2. Blast Overpressure Physics
  let blastLungRisk = false;
  if (input.injuryMechanism === 'BLAST_IMPROVISED_EXPLOSIVE') {
    blastLungRisk = (input.blastRadiusMeters !== undefined && input.blastRadiusMeters < 10);
    directives.push('PRIMARY BLAST INJURY SCREEN: Examine tympanic membranes (rupture occurs at 5 psi). Screen for Blast Lung / pulmonary contusion.');
  }

  // 3. High-Voltage Electrical & Pigmenturia Resuscitation
  let rhabdoRate = 200; // standard crystalloid maintenance
  if (input.injuryMechanism === 'HIGH_VOLTAGE_ELECTRICAL' || (input.voltageVolts && input.voltageVolts > 1000) || input.urineColorPigmenturia === 'TEA_COLORED_MYOGLOBIN') {
    rhabdoRate = Math.round(input.patientWeightKg * 10); // 10-15 mL/kg/hr target
    directives.push(`HIGH-VOLTAGE ELECTRICAL / RHABDOMYOLYSIS RESUSCITATION: Infuse crystalloid at ${rhabdoRate} mL/hr targeting urine output of 100 - 150 mL/hr to prevent tubular obstruction.`);
    directives.push('Continuous cardiac monitoring mandatory: Electrical current causes delayed malignant ventricular arrhythmias.');
  }

  // 4. Emergent Field Escharotomy
  const escharotomyIndicated = input.circumferentialFullThicknessBurn && (input.lossOfDistalDopplerFlow || cs.tenseTurgidSwollenCompartment);
  if (escharotomyIndicated) {
    directives.push('🚨 EMERGENCY ESCHAROTOMY INDICATED: Circumferential eschar preventing ventilation or limb perfusion. Incise mid-medial / mid-lateral lines through full-thickness burn to subcutaneous fat.');
  }

  return {
    compartmentSyndromeProbability: csProb,
    blastLungOrTympanicRisk: blastLungRisk,
    emergentEscharotomyIndicated: escharotomyIndicated,
    electricalRhabdoFluidTargetMlPerHr: rhabdoRate,
    clinicalDirectives: directives,
    isIndeterminate: false,
  };
}
