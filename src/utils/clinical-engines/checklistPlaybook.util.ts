export interface PlaybookTask {
  taskId: string;
  taskLabel: string;
  department: 'TRAUMA' | 'CARDIOLOGY' | 'RADIOLOGY' | 'BLOOD_BANK' | 'NURSING';
}

export function generatePlaybookTasks(
  triageCategory: string,
  isCritical: boolean,
): PlaybookTask[] {
  const common: PlaybookTask[] = [
    {
      taskId: 'BED_ASSIGNED',
      taskLabel: 'Isolate Resuscitation Bay',
      department: 'NURSING',
    },
    {
      taskId: 'IV_LINES_READY',
      taskLabel: 'Prep Rapid Infuser & Saline',
      department: 'NURSING',
    },
  ];

  switch (triageCategory?.toUpperCase()) {
    case 'CARDIAC':
      return [
        ...common,
        {
          taskId: 'ECG_STANDBY',
          taskLabel: '12-Lead ECG Machine at Bedside',
          department: 'CARDIOLOGY',
        },
        {
          taskId: 'CATH_LAB_ALERT',
          taskLabel: 'Notify Interventional Cath Lab Team',
          department: 'CARDIOLOGY',
        },
        {
          taskId: 'ASPIRIN_HEPARIN',
          taskLabel: 'Weight-Based Anticoagulants Ready',
          department: 'NURSING',
        },
      ];

    case 'TRAUMA':
      return [
        ...common,
        {
          taskId: 'BLOOD_RELEASE',
          taskLabel: 'Reserve 2 Units O-Neg PRBCs',
          department: 'BLOOD_BANK',
        },
        {
          taskId: 'FAST_ULTRASOUND',
          taskLabel: 'eFAST Ultrasound Cart Docked',
          department: 'TRAUMA',
        },
        {
          taskId: 'CT_POLICE_CLEAR',
          taskLabel: 'Clear CT Scanner for Stat Trauma Pan-Scan',
          department: 'RADIOLOGY',
        },
        ...(isCritical
          ? [
              {
                taskId: 'SURGEON_STANDBY' as const,
                taskLabel: 'Stat General Surgery Consult Paged',
                department: 'TRAUMA' as const,
              },
            ]
          : []),
      ];

    case 'STROKE':
      return [
        ...common,
        {
          taskId: 'STROKE_CODE_PAGED',
          taskLabel: 'Page On-Call Neurologist',
          department: 'NURSING',
        },
        {
          taskId: 'HEAD_CT_PRIORITY',
          taskLabel: 'Clear Non-Contrast Head CT',
          department: 'RADIOLOGY',
        },
        {
          taskId: 'TNK_TPA_CHECK',
          taskLabel: 'Thrombolytic Eligibility Dosing Calculated',
          department: 'NURSING',
        },
      ];

    default:
      return [
        ...common,
        {
          taskId: 'TRIAGE_VITALS_CART',
          taskLabel: 'Biometric Monitor Labeled',
          department: 'NURSING',
        },
      ];
  }
}
