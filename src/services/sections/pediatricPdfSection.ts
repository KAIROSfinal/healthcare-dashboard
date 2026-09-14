import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendPediatricBroselowSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: pedsData } = await supabase
    .from('IncidentPediatricBroselow')
    .select('broselow_color, weight_kg, equipment, doses, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!pedsData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Pediatric Emergency Broselow Profile (${pedsData.broselow_color} Zone - ${pedsData.weight_kg} kg)`, 14, startY);

  const eq = pedsData.equipment;
  const d = pedsData.doses;

  const rows = [
    [
      `${pedsData.broselow_color} (${pedsData.weight_kg} kg)`,
      `${eq.cuffedEttSize} mm cuffed (depth ${eq.ettDepthCm} cm)`,
      eq.laryngoscopeBlade,
      d.epinephrineCardiacBolusMl,
      `${d.firstDefibJoules} J / ${d.secondDefibJoules} J`,
      d.normalSalineBolusMl,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Broselow Color', 'ETT Airway Sizing', 'Blade', 'Epi 1:10k', 'Defib Energy', '20 mL/kg Bolus']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
