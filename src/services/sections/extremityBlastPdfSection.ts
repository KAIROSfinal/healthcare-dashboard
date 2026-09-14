import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendExtremityBlastSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: eData } = await supabase
    .from('IncidentExtremityBlastLog')
    .select('mechanism, compartment_probability, escharotomy_indicated, fluid_rate_ml_hr, pigmenturia_present, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!eData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Extremity Compartment Syndrome, Electrical Rhabdo & Blast Ledger', 14, startY);

  const rows = [
    [
      eData.mechanism.replace(/_/g, ' '),
      eData.compartment_probability.replace(/_/g, ' '),
      eData.escharotomy_indicated ? 'EMERGENT ESCHAROTOMY INDICATED' : 'CIRCUMFERENCE CLEAR',
      `${eData.fluid_rate_ml_hr} mL/hr (${eData.pigmenturia_present ? 'Myoglobinuria Positive' : 'Normal Output'})`,
      'ELEVATION AT HEART LEVEL ONLY',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Injury Mechanism', 'Compartment Syndrome Stage', 'Escharotomy Status', 'Rhabdomyolysis Fluid Target', 'Limb Positioning Order']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [159, 18, 57], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
