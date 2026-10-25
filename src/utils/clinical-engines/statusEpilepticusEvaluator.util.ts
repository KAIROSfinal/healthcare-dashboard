export interface SeizureAssessmentInput {
  seizureDurationMinutes: number;
  seizureType:
    | 'GENERALIZED_TONIC_CLONIC'
    | 'FOCAL_WITH_IMPAIRMENT'
    | 'NON_CONVULSIVE_STATUS'
    | 'MYOCLONIC';
  patientWeightKg: number;
  benzodiazepineDosesGiven: number;
  bloodGlucoseMgDl: number;
  temperatureC: number;
  isPregnantOver20Weeks: boolean;
  isoniazidExposureSuspected: boolean;
  airwayProtected: boolean;
  endTidalCo2Mmhg?: number;
}

export interface SeizureResuscitationPlan {
  statusStage:
    | 'IMPENDING_STATUS_T1'
    | 'ESTABLISHED_STATUS'
    | 'REFRACTORY_STATUS_T2'
    | 'SUPER_REFRACTORY'
    | 'INDETERMINATE';
  activeDrugRecommendation: {
    line:
      | 'FIRST_LINE_BENZO'
      | 'SECOND_LINE_ASM'
      | 'THIRD_LINE_ANESTHETIC'
      | 'ANTIDOTE';
    agent: string;
    dose: string;
    route: 'IM' | 'IV' | 'IN' | 'IO';
    instructions: string;
  };
  metabolicEtiologyAlerts: string[];
  airwayRsiDirectives: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateStatusEpilepticus(
  input: SeizureAssessmentInput,
): SeizureResuscitationPlan {
  if (
    !input ||
    input.seizureDurationMinutes === undefined ||
    input.seizureDurationMinutes === null ||
    !Number.isFinite(input.seizureDurationMinutes) ||
    input.patientWeightKg === undefined ||
    input.patientWeightKg === null ||
    !Number.isFinite(input.patientWeightKg) ||
    input.patientWeightKg <= 0
  ) {
    return {
      statusStage: 'INDETERMINATE',
      activeDrugRecommendation: {
        line: 'FIRST_LINE_BENZO',
        agent: 'None',
        dose: 'None',
        route: 'IM',
        instructions: 'Awaiting seizure duration and patient weight.',
      },
      metabolicEtiologyAlerts: [],
      airwayRsiDirectives: ['Awaiting seizure duration and airway status.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite seizureDurationMinutes or patientWeightKg',
    };
  }

  const alerts: string[] = [];
  const airwayDirectives: string[] = [];
  const w = input.patientWeightKg;
  const mins = input.seizureDurationMinutes;

  if (input.bloodGlucoseMgDl !== undefined && input.bloodGlucoseMgDl < 60) {
    if (w < 40) {
      const d10Vol = Math.round(w * 5); // 5 mL/kg D10W (0.5 g/kg)
      alerts.push(
        `HYPOGLYCEMIC SEIZURE TRIGGER (${input.bloodGlucoseMgDl} mg/dL): Infuse Dextrose 10% (D10W) ${d10Vol} mL IV (5 mL/kg) or Glucagon 0.5-1.0 mg IM immediately. Avoid hypertonic D50W in pediatrics.`,
      );
    } else {
      alerts.push(
        `HYPOGLYCEMIC SEIZURE TRIGGER (${input.bloodGlucoseMgDl} mg/dL): Push 25g Dextrose (50 mL D50W IV) or Glucagon 1mg IM immediately.`,
      );
    }
  }

  if (input.isPregnantOver20Weeks) {
    alerts.push(
      'ECLAMPSIA CROSSOVER: Patient is pregnant ≥20 weeks. Administer 4-6g Magnesium Sulfate IV over 15-20 min as preferred agent over standard benzodiazepines.',
    );
  }

  if (input.isoniazidExposureSuspected) {
    alerts.push(
      'ISONIAZID (INH) TOXICITY SUSPECTED: Administer Pyridoxine (Vitamin B6) 5g IV (gram-for-gram equivalent) to restore GABA synthesis.',
    );
  }

  let statusStage: SeizureResuscitationPlan['statusStage'] =
    'IMPENDING_STATUS_T1';
  let line: SeizureResuscitationPlan['activeDrugRecommendation']['line'] =
    'FIRST_LINE_BENZO';
  let agent = 'Midazolam (Versed)';
  let dose = '';
  if (w > 40) {
    dose = '10 mg IM';
  } else {
    const pedsDose = Math.min(10, Math.max(0.5, parseFloat((w * 0.2).toFixed(1))));
    dose = `${pedsDose} mg IM (${pedsDose} mg = 0.2 mg/kg, max 10 mg)`;
  }
  const route: 'IM' | 'IV' | 'IN' | 'IO' = 'IM';
  const instructions =
    'Administer into anterolateral mid-thigh. Preferred first-line agent over IV lorazepam in pre-hospital setting.';

  if (mins >= 20 || (input.benzodiazepineDosesGiven !== undefined && input.benzodiazepineDosesGiven >= 2)) {
    statusStage = 'REFRACTORY_STATUS_T2';
    line = 'SECOND_LINE_ASM';
    agent = 'Levetiracetam (Keppra) or Fosphenytoin';
    const keppraDoseMg = Math.min(4500, Math.round(60 * w));
    dose = `Levetiracetam ${keppraDoseMg} mg IV infusion in 100 mL NS over 10 mins`;
    airwayDirectives.push(
      'REFRACTORY STATUS (t2): Prepare neuro-protective Rapid Sequence Intubation (RSI) using Ketamine/Propofol.',
    );
  } else if (mins >= 5) {
    statusStage = 'ESTABLISHED_STATUS';
  }

  if (!input.airwayProtected) {
    airwayDirectives.push(
      'Place patient in lateral recumbent position post-convulsion; apply high-flow normobaric oxygen via NRB.',
    );
  }

  if (input.endTidalCo2Mmhg && input.endTidalCo2Mmhg > 55) {
    airwayDirectives.push(
      `SEVERE RESPIRATORY ACIDOSIS (EtCO2 ${input.endTidalCo2Mmhg} mmHg): Initiate bag-valve-mask assisted ventilations.`,
    );
  }

  if (input.temperatureC !== undefined && input.temperatureC >= 39.0) {
    alerts.push(
      `MALIGNANT HYPERTHERMIA RISK (${input.temperatureC}°C): Ongoing motor status causes profound lactic acidosis and rhabdomyolysis. Active cooling indicated.`,
    );
  }

  return {
    statusStage,
    activeDrugRecommendation: {
      line,
      agent,
      dose,
      route,
      instructions,
    },
    metabolicEtiologyAlerts: alerts,
    airwayRsiDirectives: airwayDirectives,
    isIndeterminate: false,
  };
}
