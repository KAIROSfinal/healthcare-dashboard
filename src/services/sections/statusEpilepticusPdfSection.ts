import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendStatusEpilepticusSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: sData } = await supabase
    .from('IncidentSeizureLog')
    .select('duration_minutes, status_stage, recommended_drug, recommended_dose, benzo_doses_delivered, is_refractory, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Status Epilepticus, t1/t2 Staging & Neuro-Escalation Ledger', 14, startY);

  const rows = [
    [
      `${sData.duration_minutes} Minutes (${sData.status_stage.replace(/_/g, ' ')})`,
      `${sData.benzo_doses_delivered} Dose(s) Pre-Hospital`,
      sData.recommended_drug,
      sData.recommended_dose,
      sData.is_refractory ? 'REFRACTORY (RSI / SECOND-LINE INDICATED)' : 'CONTROLLED',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Seizure Duration', 'Benzodiazepine Count', 'Escalation Drug', 'Administered Dose', 'Refractory Status']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
