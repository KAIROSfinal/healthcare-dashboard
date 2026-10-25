import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendBurnSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: burnData } = await supabase
    .from('IncidentBurnResuscitation')
    .select('weight_kg, tbsa_percent, inhalation_injury, first_8_hour_rate_ml_per_hour, total_24_hour_lactated_ringers_ml, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!burnData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Parkland Burn Resuscitation & Fluid Calculation Ledger', 14, startY);

  const rows = [
    [
      `${burnData.weight_kg ?? 70} kg`,
      `${burnData.tbsa_percent}%`,
      burnData.inhalation_injury ? 'POSITIVE (AIRWAY AT RISK)' : 'NEGATIVE',
      `${burnData.first_8_hour_rate_ml_per_hour} mL/hr`,
      `${burnData.total_24_hour_lactated_ringers_ml} mL`,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Patient Weight', 'Total Body Surface Area (TBSA)', 'Inhalation Injury', 'First 8-Hr LR Rate', 'Total 24-Hr Parkland Volume']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
