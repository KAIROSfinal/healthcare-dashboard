export type BroselowColor =
  | 'GREY'
  | 'PINK'
  | 'RED'
  | 'PURPLE'
  | 'YELLOW'
  | 'WHITE'
  | 'BLUE'
  | 'ORANGE'
  | 'GREEN';

export interface PediatricZoneSpec {
  color: BroselowColor | 'INDETERMINATE' | 'OUT_OF_BOUNDS_NEONATAL' | 'OUT_OF_BOUNDS_ADULT';
  weightRangeKg: [number, number];
  nominalWeightKg: number;
  hexColor: string;
  equipment: {
    uncuffedEttSize: number;
    cuffedEttSize: number;
    ettDepthCm: number;
    laryngoscopeBlade: string;
    suctionCatheterFr: number;
    chestTubeFr: string;
    bvmMaskSize: string;
    bpCuffSize: string;
  };
  resuscitationDoses: {
    epinephrineCardiacBolusMl: string; // 1:10,000 (0.01 mg/kg = 0.1 mL/kg)
    amiodaroneFirstDoseMg: string;     // 5 mg/kg
    atropineMinDoseMg: string;        // 0.02 mg/kg (min 0.1 mg)
    adenosineFirstDoseMg: string;     // 0.1 mg/kg
    d10wBolusMl: string;              // 5 mL/kg (D10W for hypoglycemia)
    fentanylAnalgesiaMcg: string;     // 1 mcg/kg
    normalSalineBolusMl: string;      // 20 mL/kg
    firstDefibJoules: number;         // 2 J/kg
    secondDefibJoules: number;        // 4 J/kg
  };
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

export const BROSELOW_ZONES: Record<BroselowColor, PediatricZoneSpec> = {
  GREY: {
    color: 'GREY',
    weightRangeKg: [3, 5],
    nominalWeightKg: 4,
    hexColor: '#64748b',
    equipment: {
      uncuffedEttSize: 3.5,
      cuffedEttSize: 3.0,
      ettDepthCm: 9.5,
      laryngoscopeBlade: 'Miller 0 (Straight)',
      suctionCatheterFr: 6,
      chestTubeFr: '10-12 Fr',
      bvmMaskSize: 'Neonatal',
      bpCuffSize: 'Newborn',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '0.4 mL (0.04 mg)',
      amiodaroneFirstDoseMg: '20 mg',
      atropineMinDoseMg: '0.1 mg',
      adenosineFirstDoseMg: '0.4 mg',
      d10wBolusMl: '20 mL',
      fentanylAnalgesiaMcg: '4 mcg',
      normalSalineBolusMl: '80 mL',
      firstDefibJoules: 8,
      secondDefibJoules: 16,
    },
  },
  PINK: {
    color: 'PINK',
    weightRangeKg: [6, 7],
    nominalWeightKg: 6.5,
    hexColor: '#ec4899',
    equipment: {
      uncuffedEttSize: 3.5,
      cuffedEttSize: 3.0,
      ettDepthCm: 10.5,
      laryngoscopeBlade: 'Miller 1 (Straight)',
      suctionCatheterFr: 8,
      chestTubeFr: '12-14 Fr',
      bvmMaskSize: 'Infant',
      bpCuffSize: 'Infant',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '0.65 mL (0.065 mg)',
      amiodaroneFirstDoseMg: '32.5 mg',
      atropineMinDoseMg: '0.13 mg',
      adenosineFirstDoseMg: '0.65 mg',
      d10wBolusMl: '32.5 mL',
      fentanylAnalgesiaMcg: '6.5 mcg',
      normalSalineBolusMl: '130 mL',
      firstDefibJoules: 14,
      secondDefibJoules: 26,
    },
  },
  RED: {
    color: 'RED',
    weightRangeKg: [8, 9],
    nominalWeightKg: 8.5,
    hexColor: '#ef4444',
    equipment: {
      uncuffedEttSize: 4.0,
      cuffedEttSize: 3.5,
      ettDepthCm: 11.5,
      laryngoscopeBlade: 'Miller 1 (Straight)',
      suctionCatheterFr: 8,
      chestTubeFr: '14-16 Fr',
      bvmMaskSize: 'Toddler',
      bpCuffSize: 'Child Small',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '0.85 mL (0.085 mg)',
      amiodaroneFirstDoseMg: '42.5 mg',
      atropineMinDoseMg: '0.17 mg',
      adenosineFirstDoseMg: '0.85 mg',
      d10wBolusMl: '42.5 mL',
      fentanylAnalgesiaMcg: '8.5 mcg',
      normalSalineBolusMl: '170 mL',
      firstDefibJoules: 18,
      secondDefibJoules: 34,
    },
  },
  PURPLE: {
    color: 'PURPLE',
    weightRangeKg: [10, 11],
    nominalWeightKg: 10.5,
    hexColor: '#a855f7',
    equipment: {
      uncuffedEttSize: 4.5,
      cuffedEttSize: 4.0,
      ettDepthCm: 12.5,
      laryngoscopeBlade: 'Miller 1.5 / Mac 1',
      suctionCatheterFr: 8,
      chestTubeFr: '16-18 Fr',
      bvmMaskSize: 'Child',
      bpCuffSize: 'Child Medium',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '1.05 mL (0.105 mg)',
      amiodaroneFirstDoseMg: '52.5 mg',
      atropineMinDoseMg: '0.21 mg',
      adenosineFirstDoseMg: '1.05 mg',
      d10wBolusMl: '52.5 mL',
      fentanylAnalgesiaMcg: '10.5 mcg',
      normalSalineBolusMl: '210 mL',
      firstDefibJoules: 22,
      secondDefibJoules: 42,
    },
  },
  YELLOW: {
    color: 'YELLOW',
    weightRangeKg: [12, 14],
    nominalWeightKg: 13,
    hexColor: '#eab308',
    equipment: {
      uncuffedEttSize: 5.0,
      cuffedEttSize: 4.5,
      ettDepthCm: 13.5,
      laryngoscopeBlade: 'Miller 2 / Mac 2',
      suctionCatheterFr: 10,
      chestTubeFr: '18-20 Fr',
      bvmMaskSize: 'Child',
      bpCuffSize: 'Child Standard',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '1.3 mL (0.13 mg)',
      amiodaroneFirstDoseMg: '65 mg',
      atropineMinDoseMg: '0.26 mg',
      adenosineFirstDoseMg: '1.3 mg',
      d10wBolusMl: '65 mL',
      fentanylAnalgesiaMcg: '13 mcg',
      normalSalineBolusMl: '260 mL',
      firstDefibJoules: 26,
      secondDefibJoules: 52,
    },
  },
  WHITE: {
    color: 'WHITE',
    weightRangeKg: [15, 18],
    nominalWeightKg: 16.5,
    hexColor: '#f1f5f9',
    equipment: {
      uncuffedEttSize: 5.5,
      cuffedEttSize: 5.0,
      ettDepthCm: 14.5,
      laryngoscopeBlade: 'Mac 2 (Curved)',
      suctionCatheterFr: 10,
      chestTubeFr: '20-24 Fr',
      bvmMaskSize: 'Child Medium',
      bpCuffSize: 'Child Large',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '1.65 mL (0.165 mg)',
      amiodaroneFirstDoseMg: '82.5 mg',
      atropineMinDoseMg: '0.33 mg',
      adenosineFirstDoseMg: '1.65 mg',
      d10wBolusMl: '82.5 mL',
      fentanylAnalgesiaMcg: '16.5 mcg',
      normalSalineBolusMl: '330 mL',
      firstDefibJoules: 34,
      secondDefibJoules: 66,
    },
  },
  BLUE: {
    color: 'BLUE',
    weightRangeKg: [19, 23],
    nominalWeightKg: 21,
    hexColor: '#3b82f6',
    equipment: {
      uncuffedEttSize: 6.0,
      cuffedEttSize: 5.5,
      ettDepthCm: 16.0,
      laryngoscopeBlade: 'Mac 2 / Miller 2',
      suctionCatheterFr: 10,
      chestTubeFr: '24-28 Fr',
      bvmMaskSize: 'Pediatric Large',
      bpCuffSize: 'Small Adult',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '2.1 mL (0.21 mg)',
      amiodaroneFirstDoseMg: '105 mg',
      atropineMinDoseMg: '0.42 mg',
      adenosineFirstDoseMg: '2.1 mg',
      d10wBolusMl: '105 mL',
      fentanylAnalgesiaMcg: '21 mcg',
      normalSalineBolusMl: '420 mL',
      firstDefibJoules: 42,
      secondDefibJoules: 84,
    },
  },
  ORANGE: {
    color: 'ORANGE',
    weightRangeKg: [24, 29],
    nominalWeightKg: 26.5,
    hexColor: '#f97316',
    equipment: {
      uncuffedEttSize: 6.0,
      cuffedEttSize: 5.5,
      ettDepthCm: 17.5,
      laryngoscopeBlade: 'Mac 2 / Mac 3',
      suctionCatheterFr: 12,
      chestTubeFr: '28-32 Fr',
      bvmMaskSize: 'Small Adult',
      bpCuffSize: 'Adult',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '2.65 mL (0.265 mg)',
      amiodaroneFirstDoseMg: '132.5 mg',
      atropineMinDoseMg: '0.5 mg (Max)',
      adenosineFirstDoseMg: '2.65 mg',
      d10wBolusMl: '132.5 mL',
      fentanylAnalgesiaMcg: '26.5 mcg',
      normalSalineBolusMl: '530 mL',
      firstDefibJoules: 54,
      secondDefibJoules: 106,
    },
  },
  GREEN: {
    color: 'GREEN',
    weightRangeKg: [30, 36],
    nominalWeightKg: 33,
    hexColor: '#22c55e',
    equipment: {
      uncuffedEttSize: 6.5,
      cuffedEttSize: 6.0,
      ettDepthCm: 19.0,
      laryngoscopeBlade: 'Mac 3 (Curved)',
      suctionCatheterFr: 12,
      chestTubeFr: '28-32 Fr',
      bvmMaskSize: 'Standard Adult',
      bpCuffSize: 'Adult',
    },
    resuscitationDoses: {
      epinephrineCardiacBolusMl: '3.3 mL (0.33 mg)',
      amiodaroneFirstDoseMg: '165 mg',
      atropineMinDoseMg: '0.5 mg (Max)',
      adenosineFirstDoseMg: '3.3 mg',
      d10wBolusMl: '165 mL',
      fentanylAnalgesiaMcg: '33 mcg',
      normalSalineBolusMl: '660 mL',
      firstDefibJoules: 66,
      secondDefibJoules: 132,
    },
  },
};

export function resolveBroselowZone(weightKg: number): PediatricZoneSpec {
  if (
    weightKg === undefined ||
    weightKg === null ||
    !Number.isFinite(weightKg) ||
    weightKg <= 0
  ) {
    return {
      color: 'INDETERMINATE',
      weightRangeKg: [0, 0],
      nominalWeightKg: 0,
      hexColor: '#94a3b8',
      equipment: {
        uncuffedEttSize: 0,
        cuffedEttSize: 0,
        ettDepthCm: 0,
        laryngoscopeBlade: 'Awaiting weight',
        suctionCatheterFr: 0,
        chestTubeFr: 'Awaiting weight',
        bvmMaskSize: 'Awaiting weight',
        bpCuffSize: 'Awaiting weight',
      },
      resuscitationDoses: {
        epinephrineCardiacBolusMl: '0 mL',
        amiodaroneFirstDoseMg: '0 mg',
        atropineMinDoseMg: '0 mg',
        adenosineFirstDoseMg: '0 mg',
        d10wBolusMl: '0 mL',
        fentanylAnalgesiaMcg: '0 mcg',
        normalSalineBolusMl: '0 mL',
        firstDefibJoules: 0,
        secondDefibJoules: 0,
      },
      isIndeterminate: true,
      indeterminateReason: 'Missing or non-positive pediatric weightKg',
    };
  }

  // Strict physical bounds of the Broselow pediatric tape: 3 kg to 36 kg
  if (weightKg < 3) {
    return {
      color: 'OUT_OF_BOUNDS_NEONATAL',
      weightRangeKg: [0, 2.9],
      nominalWeightKg: weightKg,
      hexColor: '#94a3b8',
      equipment: {
        uncuffedEttSize: 0,
        cuffedEttSize: 0,
        ettDepthCm: 0,
        laryngoscopeBlade: 'Neonatal Resuscitation Protocol (NRP) Required',
        suctionCatheterFr: 0,
        chestTubeFr: 'NRP Protocol',
        bvmMaskSize: 'Neonatal',
        bpCuffSize: 'Preterm/Neonatal',
      },
      resuscitationDoses: {
        epinephrineCardiacBolusMl: 'NRP Protocol',
        amiodaroneFirstDoseMg: 'NRP Protocol',
        atropineMinDoseMg: 'NRP Protocol',
        adenosineFirstDoseMg: 'NRP Protocol',
        d10wBolusMl: 'NRP Protocol',
        fentanylAnalgesiaMcg: 'NRP Protocol',
        normalSalineBolusMl: 'NRP Protocol',
        firstDefibJoules: 0,
        secondDefibJoules: 0,
      },
      isIndeterminate: true,
      indeterminateReason: `Weight (${weightKg} kg) is below minimum Broselow tape calibration (3 kg). Transition to Neonatal Resuscitation Protocol (NRP).`,
    };
  }

  if (weightKg > 36) {
    return {
      color: 'OUT_OF_BOUNDS_ADULT',
      weightRangeKg: [36.1, 999],
      nominalWeightKg: weightKg,
      hexColor: '#94a3b8',
      equipment: {
        uncuffedEttSize: 0,
        cuffedEttSize: 0,
        ettDepthCm: 0,
        laryngoscopeBlade: 'Adult ACLS Protocol Required',
        suctionCatheterFr: 0,
        chestTubeFr: 'Adult Sizing',
        bvmMaskSize: 'Adult Medium/Large',
        bpCuffSize: 'Adult Standard/Large',
      },
      resuscitationDoses: {
        epinephrineCardiacBolusMl: '1 mg IV (1:10,000 10 mL)',
        amiodaroneFirstDoseMg: '300 mg IV bolus',
        atropineMinDoseMg: 'Adult Protocol',
        adenosineFirstDoseMg: '6 mg rapid IV push',
        d10wBolusMl: 'Adult Protocol',
        fentanylAnalgesiaMcg: 'Adult Protocol',
        normalSalineBolusMl: 'Adult Protocol',
        firstDefibJoules: 120,
        secondDefibJoules: 200,
      },
      isIndeterminate: true,
      indeterminateReason: `Weight (${weightKg} kg) exceeds maximum Broselow tape calibration (36 kg). Transition to standard Adult Resuscitation Protocol (ACLS).`,
    };
  }

  const entry = Object.values(BROSELOW_ZONES).find(
    (z) => weightKg >= z.weightRangeKg[0] && weightKg <= z.weightRangeKg[1],
  );
  const zone = entry ?? BROSELOW_ZONES.YELLOW;
  return {
    ...zone,
    isIndeterminate: false,
  };
}
