export type McsDeviceType = 'HEARTMATE_3' | 'HEARTWARE_HVAD' | 'VA_ECMO' | 'VV_ECMO' | 'TOTAL_ARTIFICIAL_HEART';

export type LvadAlarmSeverity = 'RED_HIGH_URGENCY' | 'YELLOW_LOW_FLOW' | 'BATTERY_CRITICAL' | 'NONE';

export interface LvadEcmocInput {
  deviceType: McsDeviceType;
  dopplerMeanArterialPressure: number; // Manual Doppler opening pressure (Target: 70 - 85 mmHg)
  pumpParameters: {
    pumpSpeedRpm: number;            // e.g. HM3: 5000 - 6000 RPM
    pumpFlowLpm: number;             // Normal: 3.5 - 6.0 L/min (< 2.5 is critical low flow)
    pulsatilityIndexPi: number;      // HM3 PI (Normal: 4.0 - 7.0; < 3.0 indicates hypovolemia/suction)
    pumpPowerWatts: number;          // Sudden rise indicates pump thrombosis
  };
  activeAlarms: LvadAlarmSeverity;
  patientResponsive: boolean;
  humHeardOnPrecordialAuscultation: boolean; // Confirms impeller rotation
  isSuctionEventSuspected: boolean; // Sudden hypotension + low flow + low PI
  isPumpThrombosisSuspected: boolean; // High power + hemoglobinuria/dark urine
}

export interface McsResuscitationPlan {
  deviceType: McsDeviceType;
  mapStatus: 'HYPOTENSIVE_SHOCK' | 'OPTIMAL' | 'HYPERTENSIVE_AFTERLOAD_CRISIS' | 'INDETERMINATE';
  mechanicalStatus: 'PUMP_ACTIVE' | 'PUMP_STOPPED_ALARM' | 'SUCTION_COLLAPSE' | 'INDETERMINATE';
  compressionsPermitted: boolean;
  targetMapRangeMmhg: [number, number];
  primaryInterventions: string[];
  alarmsAndWarnings: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateLvadEcmocProtocol(input: LvadEcmocInput): McsResuscitationPlan {
  if (
    !input ||
    !input.deviceType ||
    input.dopplerMeanArterialPressure === undefined ||
    input.dopplerMeanArterialPressure === null ||
    !Number.isFinite(input.dopplerMeanArterialPressure) ||
    input.humHeardOnPrecordialAuscultation === undefined
  ) {
    return {
      deviceType: input?.deviceType ?? 'HEARTMATE_3',
      mapStatus: 'INDETERMINATE',
      mechanicalStatus: 'INDETERMINATE',
      compressionsPermitted: false,
      targetMapRangeMmhg: [70, 85],
      primaryInterventions: ['Awaiting mechanical circulatory support telemetry and precordial auscultation.'],
      alarmsAndWarnings: ['Awaiting MCS device telemetry and Doppler MAP.'],
      isIndeterminate: true,
      indeterminateReason: 'Missing deviceType, dopplerMeanArterialPressure, or humHeardOnPrecordialAuscultation',
    };
  }

  const warnings: string[] = [];
  const interventions: string[] = [];
  const map = input.dopplerMeanArterialPressure;
  const p = input?.pumpParameters || {} as any;

  // 1. Doppler MAP Hemodynamic Assessment
  let mapStatus: McsResuscitationPlan['mapStatus'] = 'OPTIMAL';
  if (map < 65) {
    mapStatus = 'HYPOTENSIVE_SHOCK';
    warnings.push(`HYPOTENSIVE MCS COLLAPSE (Doppler MAP: ${map} mmHg < 65 mmHg). Inadequate cerebral/end-organ perfusion.`);
  } else if (map > 90) {
    mapStatus = 'HYPERTENSIVE_AFTERLOAD_CRISIS';
    warnings.push(`AFTERLOAD EXCESS (Doppler MAP: ${map} mmHg > 90 mmHg). High afterload decreases LVAD forward flow, increasing thrombosis and stroke risk.`);
  }

  // 2. Mechanical Status & Impeller Verification
  let mechanicalStatus: McsResuscitationPlan['mechanicalStatus'] = 'PUMP_ACTIVE';
  if (!input.humHeardOnPrecordialAuscultation || (p.pumpFlowLpm !== undefined && p.pumpFlowLpm < 1.0)) {
    mechanicalStatus = 'PUMP_STOPPED_ALARM';
    warnings.push('🚨 PUMP FAILURE: No mechanical hum on auscultation or zero flow. Immediately check system controller, driveline connection, and swap backup batteries/controller.');
  } else if (input.isSuctionEventSuspected || (p.pulsatilityIndexPi !== undefined && p.pulsatilityIndexPi < 3.0 && p.pumpFlowLpm !== undefined && p.pumpFlowLpm < 3.0)) {
    mechanicalStatus = 'SUCTION_COLLAPSE';
    warnings.push('⚠️ LVAD SUCTION EVENT IDENTIFIED: Severe ventricular underfilling causing left ventricular collapse against the inflow cannula.');
  }

  // 3. Chest Compression Safety Protocol
  let compressionsPermitted = false;
  if (!input.patientResponsive && !input.humHeardOnPrecordialAuscultation && map < 50) {
    compressionsPermitted = true;
    interventions.push('EMERGENCY CPR PERMITTED: Pump is definitively stopped, patient is unresponsive, and perfusing flow is absent.');
  } else {
    compressionsPermitted = false;
    interventions.push('WITHHOLD CHEST COMPRESSIONS: Mechanical hum present or Doppler MAP ≥ 50 mmHg. Compressions risk inflow/outflow cannula disruption.');
  }

  // 4. Clinical Interventions Plan
  if (mechanicalStatus === 'SUCTION_COLLAPSE') {
    interventions.push('Administer 500 - 1000 mL Normal Saline bolus rapidly (Preload restoration relieves suction).');
    interventions.push('Avoid aggressive diuresis or pure vasopressor loading without volume.');
  }

  if (mapStatus === 'HYPERTENSIVE_AFTERLOAD_CRISIS') {
    interventions.push('Administer titrated IV hydralazine (5-10 mg) or sublingual captopril to lower MAP to 70-85 mmHg.');
  }

  if (input.isPumpThrombosisSuspected || (p.pumpPowerWatts !== undefined && p.pumpPowerWatts > 10.0)) {
    warnings.push('PUMP THROMBOSIS SUSPECTED: Power spikes > 10W. Prepare systemic heparinization; notify MCS surgical center immediately.');
  }

  return {
    deviceType: input.deviceType,
    mapStatus,
    mechanicalStatus,
    compressionsPermitted,
    targetMapRangeMmhg: [70, 85],
    primaryInterventions: interventions,
    alarmsAndWarnings: warnings,
    isIndeterminate: false,
  };
}
