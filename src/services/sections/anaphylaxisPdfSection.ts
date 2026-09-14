import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendAnaphylaxisSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: aData } = await supabase
    .from('IncidentAnaphylaxisAirway')
    .select('trigger, severity, lemon_score, airway_difficulty_tier, epinephrine_dose_given, doses_administered, angioedema_present, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!aData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Anaphylactic Shock, LEMON Airway & Epinephrine Resuscitation Ledger', 14, startY);

  const rows = [
    [
      aData.trigger,
      aData.severity.replace(/_/g, ' '),
      `LEMON ${aData.lemon_score}/5 (${aData.airway_difficulty_tier.replace(/_/g, ' ')})`,
      `${aData.doses_administered} Dose(s) IM (${aData.epinephrine_dose_given})`,
      aData.angioedema_present ? 'POSITIVE SUPRAGLOTTIC EDEMA' : 'NO AIRWAY EDEMA',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Suspected Antigen', 'Anaphylaxis Severity', 'Airway Difficulty Tier', 'Epinephrine Administrations', 'Angioedema Status']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [190, 24, 93], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
