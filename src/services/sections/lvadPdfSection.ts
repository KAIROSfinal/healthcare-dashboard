import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendLvadSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: mcsData } = await supabase
    .from('IncidentLvadTelemetry')
    .select('device_type, doppler_map, flow_lpm, speed_rpm, mechanical_status, compressions_permitted, suction_event, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!mcsData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Mechanical Circulatory Support (LVAD / ECMO) Resuscitation Ledger', 14, startY);

  const rows = [
    [
      mcsData.device_type.replace(/_/g, ' '),
      `${mcsData.doppler_map} mmHg (Manual Doppler)`,
      `${mcsData.flow_lpm} L/min (${mcsData.speed_rpm} RPM)`,
      mcsData.mechanical_status.replace(/_/g, ' '),
      mcsData.compressions_permitted ? 'PERMITTED (CONFIRMED PUMP FAILURE)' : 'STRICTLY WITHHELD',
      mcsData.suction_event ? 'SUCTION EVENT (VOLUME BOLUS GIVEN)' : 'ADEQUATE PRELOAD',
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Device Model', 'Doppler MAP', 'Flow & Speed', 'Pump Status', 'CPR Directive', 'Inflow Suction']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
