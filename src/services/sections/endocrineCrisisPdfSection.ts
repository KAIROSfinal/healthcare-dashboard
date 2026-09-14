import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendEndocrineCrisisSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: endoData } = await supabase
    .from('IncidentEndocrineCrisisLog')
    .select('primary_crisis_type, bwps_score, steroid_administered, steroid_agent, temperature_c, glucose_mg_dl, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!endoData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Endocrine Crisis, Thyroid Storm & Adrenal Stress Resuscitation Ledger', 14, startY);

  const rows = [
    [
      endoData.primary_crisis_type.replace(/_/g, ' '),
      endoData.bwps_score !== null ? `BWPS ${endoData.bwps_score} (Thyroid Storm)` : 'Adrenal / Metabolic Collapse',
      `${endoData.temperature_c}°C • ${endoData.glucose_mg_dl} mg/dL`,
      endoData.steroid_administered ? `Delivered (${endoData.steroid_agent})` : 'NOT GIVEN (PENDING)',
      endoData.steroid_administered ? 'RECEPTORS RESPONSIVE' : 'VASOPRESSORS DOWNREGULATED',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Crisis Category', 'Diagnostic Scale', 'Temp & Glucose', 'Corticosteroid Coverage', 'Adrenergic Receptor Status']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
