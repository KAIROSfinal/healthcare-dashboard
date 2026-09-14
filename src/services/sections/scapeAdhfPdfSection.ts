import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendScapeAdhfSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: sData } = await supabase
    .from('IncidentScapeAdhfLog')
    .select('phenotype, edema_severity, b_line_count, peep_setting_cm_h2o, nitrate_strategy, frothy_sputum, map, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Sympathetic Crashing Acute Pulmonary Edema (SCAPE) & NIPPV Ledger', 14, startY);

  const rows = [
    [
      sData.phenotype.replace(/_/g, ' '),
      `${sData.map} mmHg (MAP)`,
      `${sData.b_line_count} B-Lines (${sData.frothy_sputum ? 'Pink Froth+' : 'Alveolar Edema'})`,
      `${sData.peep_setting_cm_h2o} cmH2O PEEP (NIPPV)`,
      sData.nitrate_strategy.replace(/_/g, ' '),
      'FUROSEMIDE WITHHELD (ACUTE PHASE)',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Phenotype', 'Mean Arterial Pressure', 'POCUS B-Line Burden', 'NIPPV PEEP', 'Nitrate Strategy', 'Diuretic Status']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [159, 18, 57], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
