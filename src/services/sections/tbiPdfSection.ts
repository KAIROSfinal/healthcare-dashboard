import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendTbiSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: tbiData } = await supabase
    .from('IncidentTbiEvaluation')
    .select('gcs_total, severity_category, anisocoria_detected, herniation_suspected, target_parameters, osmotherapy_recommended, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tbiData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pre-Hospital Traumatic Brain Injury (TBI) & Intracranial Pressure Evaluation', 14, startY);

  const rows = [
    [
      `GCS ${tbiData.gcs_total} / 15 (${tbiData.severity_category})`,
      tbiData.anisocoria_detected ? 'ANISOCORIA (PUPIL ASYMMETRY)' : 'SYMMETRIC & REACTIVE',
      tbiData.herniation_suspected ? 'UNCAL HERNIATION SUSPECTED' : 'NO HERNIATION SIGNS',
      tbiData.target_parameters?.targetSbpMmhg || '≥ 90 mmHg',
      tbiData.osmotherapy_recommended ? '3% NaCl 250mL BOLUS' : 'MAINTENANCE',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['GCS Total', 'Pupillary Assessment', 'Herniation Risk', 'EPIC SBP Target', 'Osmotherapy']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [67, 56, 202], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
