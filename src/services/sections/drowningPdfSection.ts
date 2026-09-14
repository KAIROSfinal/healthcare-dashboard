import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendDrowningSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: dData } = await supabase
    .from('IncidentDrowningLog')
    .select('szpilman_grade, mortality_risk_percentage, submersion_minutes, water_temperature_category, core_temperature_c, peep_cm_h2o, airway_mode, foamy_airway_present, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!dData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Acute Submersion, Drowning & Szpilman Pulmonary Resuscitation Ledger', 14, startY);

  const rows = [
    [
      dData.szpilman_grade.replace(/_/g, ' '),
      `${dData.submersion_minutes} min in ${dData.water_temperature_category.replace(/_/g, ' ')} (Core: ${dData.core_temperature_c}°C)`,
      `${dData.mortality_risk_percentage}%`,
      `${dData.airway_mode.replace(/_/g, ' ')} (PEEP: ${dData.peep_cm_h2o} cmH2O)`,
      dData.foamy_airway_present ? 'FOAMY SURFACTANT WASHOUT (SUCTION WITHHELD)' : 'NO TRACHEAL FOAM',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Szpilman Grade', 'Submersion Duration & Temp', 'Mortality Probability', 'Ventilation & PEEP', 'Surfactant Foam Protocol']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
