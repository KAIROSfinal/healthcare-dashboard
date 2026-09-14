import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendPulmonaryEmbolismSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: peData } = await supabase
    .from('IncidentPulmonaryEmbolism')
    .select('wells_score, subtype, mcconnell_sign, d_sign_present, thrombolysis_indicated, lytic_regimen, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!peData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Massive Pulmonary Embolism, RV Strain & Thrombolytic Resuscitation Ledger', 14, startY);

  const rows = [
    [
      `Wells ${peData.wells_score} (${peData.wells_score > 6.0 ? 'HIGH' : 'INTERMEDIATE'})`,
      peData.subtype.replace(/_/g, ' '),
      peData.mcconnell_sign ? 'POSITIVE (McConnell Sign)' : 'ABSENT',
      peData.d_sign_present ? 'POSITIVE (D-Sign)' : 'ABSENT',
      peData.thrombolysis_indicated ? `SYSTEMIC LYSIS (${peData.lytic_regimen})` : 'THERAPEUTIC HEPARIN',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Wells Score', 'AHA Subtype', 'McConnell POCUS', 'Septal D-Sign', 'Reperfusion Regimen']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
