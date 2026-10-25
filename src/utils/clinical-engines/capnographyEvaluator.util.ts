export interface VentilatorInput {
  patientId: string;
  ventMode: string;
  airwayType: string;
  tidalVolume: number;
  respiratoryRate: number;
  peep: number;
  pip: number;
  fio2: number;
  etco2: number;
  patternOverride?: 'NORMAL' | 'SHARK_FIN' | 'FLATLINE';
}

export interface CapnogramStreamResult {
  etco2: number;
  pattern:
    | 'NORMAL'
    | 'SHARK_FIN_BRONCHOSPASM'
    | 'EXTUBATION_FLATLINE'
    | 'HYPOVENTILATION'
    | 'HYPERVENTILATION'
    | 'INDETERMINATE';
  samples: number[];
  drivingPressure: number;
  isHighPressureAlarm: boolean;
  isExtubationRisk: boolean;
  clinicalAlerts: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function generateAndEvaluateVentilatorTelemetry(
  input: VentilatorInput,
): CapnogramStreamResult {
  if (
    !input ||
    input.etco2 === undefined ||
    input.etco2 === null ||
    !Number.isFinite(input.etco2)
  ) {
    return {
      etco2: 0,
      pattern: 'INDETERMINATE',
      samples: new Array(120).fill(0),
      drivingPressure: 0,
      isHighPressureAlarm: false,
      isExtubationRisk: false,
      clinicalAlerts: ['Awaiting capnography telemetry (EtCO2 missing).'],
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-finite etco2',
    };
  }

  const clinicalAlerts: string[] = [];
  const pip = Number(input.pip ?? 20);
  const peep = Number(input.peep ?? 5);
  const drivingPressure = pip - peep;
  const isHighPressureAlarm = input.pip >= 35;
  const isExtubationRisk =
    input.etco2 <= 10 || input.patternOverride === 'FLATLINE';

  if (isHighPressureAlarm) {
    clinicalAlerts.push(
      `HIGH PIP ALARM (${input.pip} cmH2O): Risk of barotrauma or tension pneumothorax.`,
    );
  }

  if (drivingPressure > 15) {
    clinicalAlerts.push(
      `Elevated Driving Pressure (${drivingPressure} cmH2O): Poor lung compliance.`,
    );
  }

  let pattern: CapnogramStreamResult['pattern'] = 'NORMAL';

  if (isExtubationRisk) {
    pattern = 'EXTUBATION_FLATLINE';
    clinicalAlerts.push(
      'CRITICAL: Loss of EtCO2 (<10 mmHg). Verify ETT placement / rule out displacement.',
    );
  } else if (
    input.patternOverride === 'SHARK_FIN' ||
    (input.etco2 > 45 && input.pip >= 30)
  ) {
    pattern = 'SHARK_FIN_BRONCHOSPASM';
    clinicalAlerts.push(
      'Shark-Fin Capnogram: Severe expiratory bronchospasm / obstructive airflow limitation.',
    );
  } else if (input.etco2 > 45) {
    pattern = 'HYPOVENTILATION';
    clinicalAlerts.push(
      `Hypercapnia / Hypoventilation (EtCO2: ${input.etco2} mmHg).`,
    );
  } else if (input.etco2 < 30) {
    pattern = 'HYPERVENTILATION';
    clinicalAlerts.push(
      `Hypocapnia (EtCO2: ${input.etco2} mmHg). Avoid hyperventilation in TBI.`,
    );
  }

  const samples: number[] = [];
  const targetEtco2 = pattern === 'EXTUBATION_FLATLINE' ? 0 : input.etco2;

  for (let i = 0; i < 120; i++) {
    const t = i / 120;
    let val = 0;

    if (pattern === 'EXTUBATION_FLATLINE') {
      val = 0;
    } else if (t < 0.2) {
      val = 0;
    } else if (t >= 0.2 && t < 0.35) {
      const progress = (t - 0.2) / 0.15;
      if (pattern === 'SHARK_FIN_BRONCHOSPASM') {
        val = targetEtco2 * Math.pow(progress, 2.2);
      } else {
        val = targetEtco2 * Math.sin(progress * (Math.PI / 2));
      }
    } else if (t >= 0.35 && t < 0.75) {
      const plateauProgress = (t - 0.35) / 0.4;
      if (pattern === 'SHARK_FIN_BRONCHOSPASM') {
        val =
          targetEtco2 * 0.7 + targetEtco2 * 0.3 * Math.pow(plateauProgress, 1.5);
      } else {
        val = targetEtco2 * (0.95 + 0.05 * plateauProgress);
      }
    } else if (t >= 0.75 && t < 0.8) {
      const downProgress = (t - 0.75) / 0.05;
      val = targetEtco2 * (1 - downProgress);
    } else {
      val = 0;
    }

    samples.push(parseFloat(val.toFixed(1)));
  }

  return {
    etco2: input.etco2,
    pattern,
    samples,
    drivingPressure,
    isHighPressureAlarm,
    isExtubationRisk,
    clinicalAlerts,
    isIndeterminate: false,
  };
}
