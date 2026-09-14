import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendToxicologySection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: toxData } = await supabase
    .from('IncidentToxicologyLog')
    .select('substance, route, hours_ago, toxidrome, primary_antidote, starting_dose, hazmat_decon_required, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!toxData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Toxicological Ingestion, Toxidrome & Antidote Resuscitation Ledger', 14, startY);

  const rows = [
    [
      toxData.substance,
      `${toxData.route} (~${toxData.hours_ago}h ago)`,
      toxData.toxidrome,
      `${toxData.primary_antidote} (${toxData.starting_dose})`,
      toxData.hazmat_decon_required ? 'REQUIRED (DECON LEVEL B/C)' : 'STANDARD PRECAUTIONS',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Suspected Agent', 'Route & Timeline', 'Toxidrome Classification', 'Antidote & Dosage', 'Hazmat Decon']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
