import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendHypothermiaSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: tempData } = await supabase
    .from('IncidentHypothermiaTelemetry')
    .select('core_temperature_c, measurement_site, swiss_stage, is_post_rosc, rewarming_method, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tempData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Targeted Temperature Management (TTM) & Core Hypothermia Ledger', 14, startY);

  const rows = [
    [
      `${tempData.core_temperature_c.toFixed(1)} °C (${tempData.measurement_site})`,
      tempData.swiss_stage.replace(/_/g, ' '),
      tempData.is_post_rosc ? 'ACTIVE POST-ROSC (32-36°C)' : 'ACCIDENTAL HYPOTHERMIA',
      tempData.rewarming_method ? tempData.rewarming_method.replace(/_/g, ' ') : 'Warmed IV Fluids (40°C)',
      tempData.core_temperature_c < 32.0 ? 'ELEVATED (WITHHOLD REPEATED ACLS MEDS < 30°C)' : 'LOW RISK',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Core Temperature', 'Swiss Staging', 'Protocol Mode', 'Active Rewarming', 'Dysrhythmia Risk']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
