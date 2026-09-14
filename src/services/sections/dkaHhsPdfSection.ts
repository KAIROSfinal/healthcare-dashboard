import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendDkaHhsSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: dkaData } = await supabase
    .from('IncidentDkaHhsLog')
    .select('blood_glucose, serum_ketones, potassium, metabolic_syndrome, effective_osmolality, corrected_sodium, insulin_gate_cleared, initial_fluid_rate_ml_per_hr, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!dkaData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Diabetic Ketoacidosis (DKA) / HHS & Potassium Insulin Safety Ledger', 14, startY);

  const rows = [
    [
      dkaData.metabolic_syndrome.replace(/_/g, ' '),
      `${dkaData.blood_glucose} mg/dL (Ketones: ${dkaData.serum_ketones} mmol/L)`,
      `${dkaData.potassium} mEq/L (${dkaData.insulin_gate_cleared ? 'CLEARED' : 'INSULIN HELD'})`,
      dkaData.effective_osmolality ? `${dkaData.effective_osmolality} mOsm/kg` : 'N/A',
      `${dkaData.initial_fluid_rate_ml_per_hr} mL/hr Isotonic Crystalloid`,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Metabolic Syndrome', 'Glycemia & Ketones', 'Potassium & Insulin Gate', 'Serum Osmolality', 'In-Transit Rehydration']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
