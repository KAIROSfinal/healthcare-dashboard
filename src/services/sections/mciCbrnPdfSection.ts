import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendMciCbrnSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: mData } = await supabase
    .from('IncidentMciTriageLog')
    .select('triage_tag, priority, cbrn_type, decon_status, cleared_for_transport, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!mData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Disaster Mass Casualty (START) & CBRN Decontamination Ledger', 14, startY);

  const rows = [
    [
      mData.triage_tag.replace(/_/g, ' '),
      `Priority ${mData.priority}`,
      mData.cbrn_type.replace(/_/g, ' '),
      mData.decon_status.replace(/_/g, ' '),
      mData.cleared_for_transport ? 'VERIFIED (TRANSIT APPROVED)' : 'QUARANTINED AT DECON',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Triage Tag', 'Evacuation Priority', 'CBRN Exposure Class', 'Decontamination Status', 'Receiving Facility Safety']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
