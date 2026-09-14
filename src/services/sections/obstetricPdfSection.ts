import autoTable from 'jspdf-autotable';
import type jsPDF from 'jspdf';
import { supabase } from '../../lib/supabase';

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function appendObstetricSection(
  doc: ExtendedJsPDF,
  patientId: string,
  startY: number,
): Promise<number> {
  const { data: obData } = await supabase
    .from('IncidentObstetricDelivery')
    .select('gestational_age_weeks, delivery_occurred, apgar_1_score, apgar_5_score, maternal_systolic_bp, maternal_diastolic_bp, maternal_hypertension_tier, magnesium_sulfate_dose, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!obData) return startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pre-Hospital Obstetric Delivery & Neonatal APGAR Resuscitation', 14, startY);

  const rows = [
    [
      `${obData.gestational_age_weeks} Weeks Gestation`,
      obData.delivery_occurred ? `Delivered in Transit (APGAR ${obData.apgar_1_score ?? '--'}/10)` : 'Labor in Transit (Pre-Delivery)',
      `${obData.maternal_systolic_bp}/${obData.maternal_diastolic_bp} mmHg`,
      obData.maternal_hypertension_tier.replace(/_/g, ' '),
      obData.magnesium_sulfate_dose,
    ],
  ];

  autoTable(doc, {
    startY: startY + 3,
    head: [['Gestational Age', 'Delivery & APGAR', 'Maternal BP', 'Hypertensive Category', 'Magnesium Protocol']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [219, 39, 119], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  return (doc.lastAutoTable?.finalY ?? startY + 20) + 6;
}
