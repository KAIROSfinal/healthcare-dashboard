import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendSpineExtricationSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: sData } = await supabase
    .from('IncidentSpineMotionLog')
    .select('smr_indicated, nexus_cleared, recommended_device, extrication_type, midline_tenderness, neuro_deficit, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Spinal Motion Restriction (SMR), NEXUS & Extrication Ledger', 14, startY);

  const rows = [
    [
      sData.smr_indicated ? 'SMR IMMOBILIZATION REQUIRED' : 'CLINICALLY CLEARED (NO SMR)',
      sData.nexus_cleared ? 'NEGATIVE (ALL 5 ABSENT)' : 'POSITIVE (FAILED NEXUS)',
      sData.recommended_device.replace(/_/g, ' '),
      sData.midline_tenderness ? 'BONY TENDERNESS PRESENT' : 'NO MIDLINE TENDERNESS',
      sData.neuro_deficit ? 'DEFICIT DETECTED (CORD ALERT)' : 'NEUROLOGICALLY INTACT',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['SMR Status', 'NEXUS Criteria', 'Packaging Technique', 'Midline Spine Exam', 'Neurologic Examination']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
