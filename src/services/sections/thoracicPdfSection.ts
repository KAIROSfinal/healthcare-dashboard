import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendThoracicSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: tData } = await supabase
    .from('IncidentThoracicDecompression')
    .select('affected_side, breath_sounds, lung_sliding_pocus, intervention_performed, rush_of_air_documented, blood_loss_ml, massive_hemothorax, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Thoracic Trauma, Pleural Sonography & Decompression Ledger', 14, startY);

  const rows = [
    [
      `${tData.affected_side} Hemithorax`,
      tData.lung_sliding_pocus ? 'Lung Sliding Positive (Seashore Sign)' : 'Absent Lung Sliding (Pneumothorax Barcode)',
      tData.breath_sounds,
      tData.intervention_performed.replace(/_/g, ' '),
      tData.rush_of_air_documented ? 'CONFIRMED' : 'NONE',
      `${tData.blood_loss_ml} mL (${tData.massive_hemothorax ? 'MASSIVE HEMOTHORAX' : 'STABLE'})`,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Hemithorax', 'POCUS Sliding', 'Acoustics', 'Procedure', 'Air Rush', 'Outflow Blood']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [159, 18, 57], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
