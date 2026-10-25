export interface HypothermiaInput {
  coreTemperatureC: number;
  measurementSite: 'ESOPHAGEAL' | 'TYMPANIC' | 'RECTAL' | 'BLADDER' | 'AXILLARY';
  shiveringPresent: boolean;
  isPostCardiacArrestRosc: boolean;
  cardiacRhythm?: string;
  rewarmingMethodActive?: string;
}

export interface HypothermiaAssessment {
  swissStage: 'HT_I_MILD' | 'HT_II_MODERATE' | 'HT_III_SEVERE' | 'HT_IV_ARREST' | 'NORMOTHERMIC' | 'HYPERTHERMIC' | 'INDETERMINATE';
  targetTempRangeC: [number, number];
  ventricularFibrillationRisk: 'LOW' | 'MODERATE' | 'EXTREME';
  defibEnergyAdjustment: string;
  rewarmingRateMaxCPerHour: number;
  afterdropRisk: boolean;
  clinicalRecommendations: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateHypothermiaProtocol(input: HypothermiaInput): HypothermiaAssessment {
  if (
    !input ||
    input.coreTemperatureC === undefined ||
    input.coreTemperatureC === null ||
    !Number.isFinite(input.coreTemperatureC)
  ) {
    return {
      swissStage: 'INDETERMINATE',
      targetTempRangeC: [36.5, 37.5],
      ventricularFibrillationRisk: 'LOW',
      defibEnergyAdjustment: 'Standard 200J-360J',
      rewarmingRateMaxCPerHour: 1.5,
      afterdropRisk: false,
      clinicalRecommendations: ['Awaiting core temperature telemetry measurement.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite coreTemperatureC',
    };
  }

  const recommendations: string[] = [];
  const temp = input.coreTemperatureC;

  let swissStage: HypothermiaAssessment['swissStage'] = 'NORMOTHERMIC';
  let vfRisk: HypothermiaAssessment['ventricularFibrillationRisk'] = 'LOW';
  let defibEnergyAdjustment = 'Standard 200J-360J';
  let afterdropRisk = false;

  // Post-Cardiac Arrest Neuroprotection (TTM Target 32.0 - 36.0 C)
  if (input.isPostCardiacArrestRosc) {
    recommendations.push('TTM PROTOCOL ACTIVE: Maintain target temperature 32.0 - 36.0°C. Prevent pyrexia / fever strictly (T > 37.5°C).');
    if (temp > 37.5) {
      recommendations.push('FEVER ALERT: Reperfusion injury risk. Apply ice packs to axillae/groin and infuse cold IV normal saline (4°C).');
    }
  }

  // Swiss Staging of Accidental Hypothermia
  if (temp >= 38.0) {
    swissStage = 'HYPERTHERMIC';
    recommendations.push('Hyperthermia / Heat Stroke suspected. Active evaporative cooling indicated.');
  } else if (temp >= 35.0 && temp < 36.0) {
    swissStage = 'HT_I_MILD';
    recommendations.push('Mild Hypothermia (35-36°C): Impairs primary hemostasis. Passive external rewarming with warm blankets.');
  } else if (temp >= 32.0 && temp < 35.0) {
    swissStage = 'HT_II_MODERATE';
    vfRisk = 'MODERATE';
    afterdropRisk = true;
    recommendations.push('Moderate Hypothermia (32-35°C): Impaired consciousness, loss of shivering. Active external warming (forced-air warming blankets).');
    recommendations.push('Handle patient gently: Rough movement or sudden jostling can trigger refractory Ventricular Fibrillation.');
  } else if (temp >= 28.0 && temp < 32.0) {
    swissStage = 'HT_III_SEVERE';
    vfRisk = 'EXTREME';
    afterdropRisk = true;
    defibEnergyAdjustment = 'Deliver max 3 shocks; withhold repeated antiarrhythmics until core temp > 30°C.';
    recommendations.push('Severe Hypothermia (28-32°C): High VF arrest threshold. Infuse warmed IV crystalloids (38-42°C).');
    recommendations.push('Withhold ACLS medications (Epinephrine/Amiodarone) until core temp exceeds 30°C due to liver metabolism failure.');
  } else if (temp < 28.0) {
    swissStage = 'HT_IV_ARREST';
    vfRisk = 'EXTREME';
    defibEnergyAdjustment = 'Single shock attempt; initiate continuous CPR; expedite ECMO / ECLS rewarming.';
    recommendations.push('Critical Hypothermia (<28°C) / Apparent Death: "No one is dead until warm and dead." Prolonged CPR indicated.');
    recommendations.push('Divert to ECMO/ECLS Extracorporeal Life Support Center for active internal rewarming.');
  }

  return {
    swissStage,
    targetTempRangeC: input.isPostCardiacArrestRosc ? [32.0, 36.0] : [36.5, 37.5],
    ventricularFibrillationRisk: vfRisk,
    defibEnergyAdjustment,
    rewarmingRateMaxCPerHour: 1.5, // Avoid rapid peripheral vasodilation & core afterdrop
    afterdropRisk,
    clinicalRecommendations: recommendations,
    isIndeterminate: false,
  };
}
