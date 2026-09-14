import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendHyperkalemiaSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: kData } = await supabase
    .from('IncidentHyperkalemiaLog')
    .select('potassium_meq_l, missed_dialysis_sessions, ecg_stage, qrs_duration_ms, severity_tier, calcium_administered, membrane_agent, dialysis_urgency, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!kData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Acute Hyperkalemia, Dialysis Emergency & Membrane Stabilization Ledger', 14, startY);

  const rows = [
    [
      kData.potassium_meq_l ? `${kData.potassium_meq_l} mEq/L` : 'Unknown / Clinical',
      kData.ecg_stage.replace(/_/g, ' '),
      kData.qrs_duration_ms ? `${kData.qrs_duration_ms} ms` : 'N/A',
      kData.calcium_administered ? `Delivered (${kData.membrane_agent})` : 'NOT GIVEN (PENDING)',
      kData.dialysis_urgency.replace(/_/g, ' '),
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Potassium Level', 'ECG Conduction Stage', 'QRS Duration', 'Cardiac Calcium', 'Dialysis Urgency']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
