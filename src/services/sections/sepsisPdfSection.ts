import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendSepsisSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: sepsisData } = await supabase
    .from('IncidentSepsisTelemetry')
    .select('mean_arterial_pressure, qsofa_score, sepsis_tier, vasopressor_indicated, first_line_pressor_rate, fluids_given_ml, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sepsisData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pre-Hospital Sepsis, qSOFA & Hemodynamic Vasopressor Resuscitation', 14, startY);

  const rows = [
    [
      `${sepsisData.mean_arterial_pressure} mmHg (MAP)`,
      `${sepsisData.qsofa_score} / 3`,
      sepsisData.sepsis_tier.replace(/_/g, ' '),
      `${sepsisData.fluids_given_ml} mL Crystalloid`,
      sepsisData.vasopressor_indicated
        ? `Norepinephrine Infusion: ${sepsisData.first_line_pressor_rate}`
        : 'Fluid Responsive (No Vasopressors)',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Mean Arterial Pressure', 'qSOFA Score', 'Sepsis Classification', 'Fluid Resuscitation', 'Vasopressor Status']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
