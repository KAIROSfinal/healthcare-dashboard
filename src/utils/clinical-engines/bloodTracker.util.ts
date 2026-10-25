export interface BloodUnitInput {
  productType: 'PRBC_O_NEG' | 'PRBC_O_POS' | 'FFP' | 'PLATELETS' | 'CRYO' | 'WHOLE_BLOOD';
  unitSerialNumber?: string;
  volumeMl: number;
  warmerTempC?: number;
  reactionObserved?: boolean;
}

export interface TransfusionSummary {
  totalUnitsTransfused: number;
  totalVolumeMl: number;
  prbcCount: number;
  ffpCount: number;
  plateletCount: number;
  isBalancedRatio: boolean; // 1:1:1 Hemostatic Resuscitation ratio target
  isHypothermiaRisk: boolean;
  transfusionRatioText: string;
  safetyAlerts: string[];
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export function evaluateTransfusionMetrics(units: BloodUnitInput[]): TransfusionSummary {
  if (!units || !Array.isArray(units)) {
    return {
      totalUnitsTransfused: 0,
      totalVolumeMl: 0,
      prbcCount: 0,
      ffpCount: 0,
      plateletCount: 0,
      isBalancedRatio: false,
      isHypothermiaRisk: false,
      transfusionRatioText: 'Indeterminate: Awaiting blood log',
      safetyAlerts: ['Awaiting valid blood unit transfusion log array.'],
      isIndeterminate: true,
      indeterminateReason: 'Units must be an array',
    };
  }

  const safetyAlerts: string[] = [];
  const safeUnits = units;
  let totalVolumeMl = 0;
  let prbcCount = 0;
  let ffpCount = 0;
  let plateletCount = 0;
  let hasSuboptimalTemp = false;

  safeUnits.forEach((u) => {
    totalVolumeMl += Number.isFinite(u.volumeMl) ? u.volumeMl : 0;
    if (u.productType.includes('PRBC')) prbcCount += 1;
    if (u.productType === 'FFP') ffpCount += 1;
    if (u.productType === 'PLATELETS') plateletCount += 1;
    if (u.productType === 'WHOLE_BLOOD') {
      prbcCount += 1;
      ffpCount += 1;
      plateletCount += 1;
    }

    if (u.warmerTempC !== undefined && (u.warmerTempC < 36.0 || u.warmerTempC > 42.0)) {
      hasSuboptimalTemp = true;
    }

    if (u.reactionObserved) {
      safetyAlerts.push('EMERGENCY: Transfusion reaction observed in field. Stop transfusion immediately.');
    }
  });

  const totalUnitsTransfused = safeUnits.length;
  const isHypothermiaRisk = hasSuboptimalTemp;

  if (hasSuboptimalTemp) {
    safetyAlerts.push('WARMER ALERT: Blood delivery temperature outside 36-41°C target. Risk of induced hypothermia.');
  }

  // Check 1:1:1 balanced ratio (Damage Control Resuscitation)
  const isBalancedRatio = prbcCount > 0 && Math.abs(prbcCount - ffpCount) <= 1;
  const transfusionRatioText = `${prbcCount} PRBC : ${ffpCount} FFP : ${plateletCount} PLT`;

  if (prbcCount >= 3 && ffpCount === 0) {
    safetyAlerts.push('COAGULOPATHY WARNING: High PRBC volume without plasma. Risk of dilutional coagulopathy.');
  }

  return {
    totalUnitsTransfused,
    totalVolumeMl,
    prbcCount,
    ffpCount,
    plateletCount,
    isBalancedRatio,
    isHypothermiaRisk,
    transfusionRatioText,
    safetyAlerts,
    isIndeterminate: false,
  };
}
