import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendReboaSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: rData } = await supabase
    .from('IncidentReboaLog')
    .select('aortic_zone, sheath_size_fr, access_site, balloon_inflated, inflation_volume_ml, inflation_timestamp, max_safe_minutes, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!rData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Resuscitative Endovascular Balloon Occlusion of the Aorta (REBOA) Ledger', 14, startY);

  const rows = [
    [
      rData.aortic_zone,
      rData.balloon_inflated ? `INFLATED (${rData.inflation_volume_ml} mL)` : 'DEFLATED CATHETER',
      `${rData.sheath_size_fr} Fr (${rData.access_site.replace(/_/g, ' ')})`,
      `${rData.max_safe_minutes} Minutes Safe Window`,
      'CONTROLLED WEANING ONLY (MTP ACTIVE)',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Aortic Zone', 'Balloon Occlusion State', 'Vascular Access Sheath', 'Max Ischemic Window', 'Deflation Safety Order']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [136, 19, 55], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
