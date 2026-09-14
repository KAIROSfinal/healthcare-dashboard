import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendAcsSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: acsData } = await supabase
    .from('IncidentAcsEvaluation')
    .select('stemi_territory, is_right_ventricular_infarct, is_posterior_wall_stemi, nitro_contraindicated, aspirin_given, heparin_recommended_dose, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!acsData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pre-Hospital Acute Coronary Syndrome, OMI & Antiplatelet Ledger', 14, startY);

  const rows = [
    [
      acsData.stemi_territory,
      acsData.is_right_ventricular_infarct ? 'POSITIVE (V4R+) - FLUID DEPENDENT' : 'NEGATIVE',
      acsData.is_posterior_wall_stemi ? 'POSTERIOR WALL STEMI' : 'ANTERIOR/INFERIOR',
      acsData.nitro_contraindicated ? 'CONTRAINDICATED (NO NITRATES)' : 'PERMITTED',
      `${acsData.aspirin_given ? 'ASA 324mg Given' : 'ASA Pending'} | ${acsData.heparin_recommended_dose}`,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Occlusion Territory (OMI)', 'Right Ventricular (V4R)', 'Posterior Wall', 'Nitrate Safety', 'Antithrombotic Regimen']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
