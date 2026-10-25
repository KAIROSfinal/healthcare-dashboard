export interface AbgInput {
  ph: number;
  pco2: number;
  po2: number;
  hco3: number;
  baseExcess: number;
  sodium?: number;
  potassium?: number;
  chloride?: number;
  ionizedCalcium?: number;
}

export interface AbgAssessment {
  anionGap: number | null;
  acidBasePrimary: string;
  isLethalDiamondActive: boolean;
  calciumAlert: boolean;
  potassiumAlert: boolean;
  clinicalRecommendations: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateArterialBloodGas(input: AbgInput): AbgAssessment {
  if (
    !input ||
    input.ph === undefined ||
    input.ph === null ||
    !Number.isFinite(input.ph) ||
    input.pco2 === undefined ||
    input.pco2 === null ||
    !Number.isFinite(input.pco2) ||
    input.hco3 === undefined ||
    input.hco3 === null ||
    !Number.isFinite(input.hco3)
  ) {
    return {
      anionGap: null,
      acidBasePrimary: 'INDETERMINATE',
      isLethalDiamondActive: false,
      calciumAlert: false,
      potassiumAlert: false,
      clinicalRecommendations: ['Awaiting point-of-care ABG lab analysis.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite core ABG parameters (ph, pco2, or hco3)',
    };
  }

  const recommendations: string[] = [];
  let acidBasePrimary = 'NORMAL';
  let calciumAlert = false;
  let potassiumAlert = false;

  // 1. Primary Acid-Base Disturbance Classification
  if (input.ph < 7.35) {
    if (input.hco3 < 22 && input.pco2 > 45) {
      acidBasePrimary = 'MIXED_ACIDOSIS';
      recommendations.push('Severe Combined Acidosis (Metabolic + Respiratory hypoventilation).');
    } else if (input.hco3 < 22) {
      acidBasePrimary = 'METABOLIC_ACIDOSIS';
      recommendations.push(`Primary Metabolic Acidosis (Base Deficit: ${input.baseExcess} mEq/L).`);
    } else {
      acidBasePrimary = 'RESPIRATORY_ACIDOSIS';
      recommendations.push(`Primary Respiratory Acidosis (pCO2: ${input.pco2} mmHg). Increase ventilation.`);
    }
  } else if (input.ph > 7.45) {
    if (input.hco3 > 26) {
      acidBasePrimary = 'METABOLIC_ALKALOSIS';
    } else {
      acidBasePrimary = 'RESPIRATORY_ALKALOSIS';
    }
  }

  // 2. Anion Gap Calculation: Na - (Cl + HCO3) (Normal: 8 - 12 mEq/L)
  let anionGap: number | null = null;
  if (input.sodium !== undefined && input.chloride !== undefined) {
    anionGap = parseFloat((input.sodium - (input.chloride + input.hco3)).toFixed(1));
    if (anionGap > 14) {
      recommendations.push(`High Anion Gap Metabolic Acidosis (HAGMA: ${anionGap} mEq/L). Rule out MUDPILES / severe lactate.`);
    }
  }

  // 3. Ionized Calcium & Trauma Lethal Diamond Check
  if (input.ionizedCalcium !== undefined) {
    if (input.ionizedCalcium < 1.0) {
      calciumAlert = true;
      recommendations.push(`CRITICAL HYPOCALCEMIA (${input.ionizedCalcium} mmol/L): Risk of severe coagulopathy & hypotension. Administer 1g Calcium Chloride IV.`);
    } else if (input.ionizedCalcium < 1.15) {
      recommendations.push(`Mild Hypocalcemia (${input.ionizedCalcium} mmol/L). Monitor following blood transfusions.`);
    }
  }

  // 4. Potassium Toxicity / Dysrhythmia Screen
  if (input.potassium !== undefined) {
    if (input.potassium >= 6.0) {
      potassiumAlert = true;
      recommendations.push(`SEVERE HYPERKALEMIA (${input.potassium} mEq/L): Sine-wave arrest risk. Ready Calcium Gluconate & Albuterol/Insulin-D50.`);
    } else if (input.potassium < 3.0) {
      recommendations.push(`Hypokalemia (${input.potassium} mEq/L): Ventricular ectopy risk.`);
    }
  }

  // Lethal Diamond: Acidosis (pH < 7.25 or Base Deficit < -6) + Hypocalcemia (iCa < 1.0)
  const isLethalDiamondActive = (input.ph < 7.25 || input.baseExcess <= -6) && calciumAlert;

  if (isLethalDiamondActive) {
    recommendations.unshift('⚠️ TRAUMA LETHAL DIAMOND CONVERGENCE: Severe Acidosis combined with Hypocalcemia. Immediate aggressive correction required.');
  }

  return {
    anionGap,
    acidBasePrimary,
    isLethalDiamondActive,
    calciumAlert,
    potassiumAlert,
    clinicalRecommendations: recommendations,
    isIndeterminate: false,
  };
}
