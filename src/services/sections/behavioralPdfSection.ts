import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendBehavioralSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: bData } = await supabase
    .from('IncidentBehavioralSedation')
    .select('rass_score, agitation_tier, primary_chemical_restraint, recommended_dose, route, prone_avoided, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!bData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pre-Hospital Behavioral Crisis, RASS & Chemical Restraint Ledger', 14, startY);

  const rows = [
    [
      `RASS ${bData.rass_score > 0 ? `+${bData.rass_score}` : bData.rass_score} (${bData.agitation_tier})`,
      `${bData.primary_chemical_restraint} (${bData.recommended_dose})`,
      bData.route,
      bData.prone_avoided ? 'VERIFIED (PRONE AVOIDED)' : 'COMPRESSION RISK NOTED',
      'CONTINUOUS EtCO2 & SpO2 ACTIVE',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['RASS Score / Acuity', 'Chemical Agent & Dose', 'Route', 'Positional Restraint Safety', 'Monitoring Mandate']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [194, 65, 12], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
