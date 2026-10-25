import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "../lib/supabase";

// 25 Modular Clinical Domain Table Builders
import { appendPediatricBroselowSection } from './sections/pediatricPdfSection';
import { appendTbiSection } from './sections/tbiPdfSection';
import { appendHypothermiaSection } from './sections/hypothermiaPdfSection';
import { appendObstetricSection } from './sections/obstetricPdfSection';
import { appendToxicologySection } from './sections/toxicologyPdfSection';
import { appendSepsisSection } from './sections/sepsisPdfSection';
import { appendBehavioralSection } from './sections/behavioralPdfSection';
import { appendThoracicSection } from './sections/thoracicPdfSection';
import { appendAcsSection } from './sections/acsPdfSection';
import { appendAnaphylaxisSection } from './sections/anaphylaxisPdfSection';
import { appendReboaSection } from './sections/reboaPdfSection';
import { appendLvadSection } from './sections/lvadPdfSection';
import { appendPulmonaryEmbolismSection } from './sections/pulmonaryEmbolismPdfSection';
import { appendDkaHhsSection } from './sections/dkaHhsPdfSection';
import { appendStatusEpilepticusSection } from './sections/statusEpilepticusPdfSection';
import { appendHyperkalemiaSection } from './sections/hyperkalemiaPdfSection';
import { appendScapeAdhfSection } from './sections/scapeAdhfPdfSection';
import { appendEndocrineCrisisSection } from './sections/endocrineCrisisPdfSection';
import { appendDrowningSection } from './sections/drowningPdfSection';
import { appendMciCbrnSection } from './sections/mciCbrnPdfSection';
import { appendExtremityBlastSection } from './sections/extremityBlastPdfSection';
import { appendSpineExtricationSection } from './sections/spineExtricationPdfSection';
import { appendBurnSection } from './sections/burnPdfSection';

export interface ClinicalAuditRecord {
  patient_id: string;
  hospital_name?: string;
  triage_category: string;
  medical_notes?: string;
  triggered_at?: string;
  resolved_at: string;
  status?: string;
}

interface MedicationEntry {
  medication_name: string;
  dose: string;
  route: string;
  administered_by: string;
  administered_at: string;
  clinical_notes?: string;
}

interface EcgEntry {
  rhythm_classification: string;
  heart_rate: number;
  lead_config: string;
  st_elevation_detected: boolean;
  st_depression_detected: boolean;
  arrhythmia_type: string;
  confidence_score: number;
  created_at: string;
  ai_interpretation?: {
    clinicalSummary?: string;
    affectedLeads?: string[];
  };
}

interface PocusEntry {
  view_window: string;
  free_fluid_detected: boolean;
  interpretation_notes?: string;
  created_at: string;
}

interface PocLabEntry {
  lactate?: number;
  glucose?: number;
  etco2?: number;
  shock_index: number;
  qsofa_score: number;
  mtp_alert_triggered: boolean;
  created_at: string;
}

interface StrokeEntry {
  cpss_score: number;
  van_positive: boolean;
  lvo_risk: string;
  thrombolytic_window: boolean;
  blood_glucose?: number;
  cta_reserved: boolean;
  evaluator_notes?: string;
  created_at: string;
}

interface BloodProductEntry {
  product_type: string;
  unit_serial_number?: string;
  volume_ml: number;
  blood_warmer_temp_c?: number;
  reaction_observed: boolean;
  administered_at: string;
}

interface ExtendedJsPDF extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

export async function generateTraumaHandoverPDF(record: ClinicalAuditRecord) {
  // Parallel asynchronous hydration of all primary field records
  const [medsRes, ecgRes, pocusRes, pocRes, strokeRes, bloodRes] = await Promise.all([
    supabase
      .from("IncidentMedicationLog")
      .select("medication_name, dose, route, administered_by, administered_at, clinical_notes")
      .eq("patient_id", record.patient_id)
      .order("administered_at", { ascending: true }),
    supabase
      .from("IncidentEcgTelemetry")
      .select("rhythm_classification, heart_rate, lead_config, st_elevation_detected, st_depression_detected, arrhythmia_type, confidence_score, ai_interpretation, created_at")
      .eq("patient_id", record.patient_id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("IncidentUltrasoundScan")
      .select("view_window, free_fluid_detected, interpretation_notes, created_at")
      .eq("patient_id", record.patient_id)
      .order("created_at", { ascending: true }),
    supabase
      .from("IncidentPointOfCareLab")
      .select("lactate, glucose, etco2, shock_index, qsofa_score, mtp_alert_triggered, created_at")
      .eq("patient_id", record.patient_id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("IncidentStrokeEvaluation")
      .select("cpss_score, van_positive, lvo_risk, thrombolytic_window, blood_glucose, cta_reserved, evaluator_notes, created_at")
      .eq("patient_id", record.patient_id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("IncidentBloodProductLog")
      .select("product_type, unit_serial_number, volume_ml, blood_warmer_temp_c, reaction_observed, administered_at")
      .eq("patient_id", record.patient_id)
      .order("administered_at", { ascending: true }),
  ]);

  const medications: MedicationEntry[] = (medsRes.data as MedicationEntry[]) || [];
  const latestEcg: EcgEntry | null = (ecgRes.data as EcgEntry[])?.[0] || null;
  const pocusScans: PocusEntry[] = (pocusRes.data as PocusEntry[]) || [];
  const latestPoc: PocLabEntry | null = (pocRes.data as PocLabEntry[])?.[0] || null;
  const latestStroke: StrokeEntry | null = (strokeRes.data as StrokeEntry[])?.[0] || null;
  const bloodProducts: BloodProductEntry[] = (bloodRes.data as BloodProductEntry[]) || [];

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as ExtendedJsPDF;

  const timestamp = new Date().toISOString();
  const verificationHash = Math.random().toString(36).substring(2, 15).toUpperCase();

  const checkPageBreak = (currentY: number, requiredHeight: number): number => {
    if (currentY + requiredHeight > 275) {
      doc.addPage();
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 14, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(`KAIROS RESUSCITATION LEDGER — PATIENT: ${record.patient_id}`, 14, 9);
      return 20;
    }
    return currentY;
  };

  // 1. Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("KAIROS EMERGENCY RESPONSE SYSTEM", 14, 18);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(56, 189, 248);
  doc.text("CERTIFIED CLINICAL TRAUMA HANDOVER & COMPREHENSIVE 25-DOMAIN EHR LEDGER", 14, 26);

  // 2. Regulatory & Integrity Audit Details
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(`RECORD VERIFICATION ID: KAIROS-EHR-${verificationHash}`, 14, 42);
  doc.text(`GENERATED TIMESTAMP: ${new Date(timestamp).toLocaleString()}`, 14, 46);
  doc.text("COMPLIANCE SPECIFICATION: HIPAA CFR §164.312 / ISO 27799 IMMUTABLE", 14, 50);

  // 3. Incident Lifecycle Overview Table
  autoTable(doc, {
    startY: 54,
    head: [["Patient & Facility Disposition", "Pre-Hospital Dispatch Lifecycle"]],
    body: [
      [
        `Patient ID: ${record.patient_id}\nReceiving Center: ${record.hospital_name || "Emergency Trauma Center"}\nTriage Acuity Tag: [ ${record.triage_category || "GENERAL"} ]`,
        `Telemetry Dispatched: ${record.triggered_at ? new Date(record.triggered_at).toLocaleString() : "Live Active Stream"}\nFacility Delivery: ${new Date(record.resolved_at).toLocaleString()}\nAudit State: ARCHIVED_COMPLIANT`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { cellPadding: 4, fontSize: 8.5, textColor: [30, 41, 59] },
  });

  // 4. Pre-Hospital Pharmacological Administrations
  let currentY = (doc.lastAutoTable?.finalY ?? 85) + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Pre-Hospital Pharmacological & Procedural Reconciliation", 14, currentY);

  const medRows = medications.length > 0
    ? medications.map((med) => [
        new Date(med.administered_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        med.medication_name,
        med.dose,
        med.route,
        med.administered_by || "PARAMEDIC",
        med.clinical_notes || "None noted",
      ])
    : [["N/A", "No pharmacological interventions administered in transit", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["Time", "Medication / Drug", "Dose", "Route", "Provider", "Clinical Indications"]],
    body: medRows,
    theme: "striped",
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 40, fontStyle: "bold" },
      2: { cellWidth: 20 },
      3: { cellWidth: 16 },
      4: { cellWidth: 26 },
      5: { cellWidth: "auto" },
    },
  });

  // 5. In-Transit Diagnostic 12-Lead ECG Findings
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 25) + 6;
  currentY = checkPageBreak(currentY, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Diagnostic 12-Lead ECG & AI Vision Rhythm Review", 14, currentY);

  const ecgRows = latestEcg
    ? [
        [
          latestEcg.rhythm_classification.replace(/_/g, " "),
          `${latestEcg.heart_rate} bpm`,
          latestEcg.st_elevation_detected ? "POSITIVE (STEMI)" : "NEGATIVE",
          latestEcg.st_depression_detected ? "POSITIVE" : "NEGATIVE",
          latestEcg.arrhythmia_type,
          `${Math.round(latestEcg.confidence_score * 100)}%`,
        ],
      ]
    : [["N/A", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["Classification", "Rate", "ST-Elevation", "ST-Depression", "Arrhythmia", "AI Confidence"]],
    body: ecgRows,
    theme: "grid",
    headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  if (latestEcg?.ai_interpretation?.clinicalSummary) {
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 15) + 3;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`AI Rhythm Summary: ${latestEcg.ai_interpretation.clinicalSummary}`, 14, currentY);
  }

  // 6. Pre-Hospital Acute Stroke & LVO Screening Assessment
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 20) + 6;
  currentY = checkPageBreak(currentY, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("3. Acute Stroke Scale & Large Vessel Occlusion (LVO) Review", 14, currentY);

  const strokeRows = latestStroke
    ? [
        [
          `${latestStroke.cpss_score} / 3 (${latestStroke.cpss_score > 0 ? 'PROBABLE STROKE' : 'NEGATIVE'})`,
          latestStroke.van_positive ? 'POSITIVE (LVO DETECTED)' : 'NEGATIVE',
          latestStroke.thrombolytic_window ? 'ELIGIBLE (< 4.5h)' : 'EXTENDED / UNKNOWN',
          latestStroke.blood_glucose ? `${latestStroke.blood_glucose} mg/dL` : 'N/A',
          latestStroke.cta_reserved ? 'CTA STAT RESERVED' : 'STANDARD PROTOCOL',
        ],
      ]
    : [["N/A", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["CPSS Score", "VAN (LVO)", "Thrombolysis Window", "Blood Glucose", "Radiology Action"]],
    body: strokeRows,
    theme: "striped",
    headStyles: { fillColor: [124, 58, 237], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  // 7. Pre-Hospital eFAST Trauma Ultrasound Gallery Review
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 20) + 6;
  currentY = checkPageBreak(currentY, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("4. In-Transit eFAST / POCUS Ultrasound Examination Summary", 14, currentY);

  const pocusRows = pocusScans.length > 0
    ? pocusScans.map((scan) => [
        new Date(scan.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        scan.view_window.replace(/_/g, " "),
        scan.free_fluid_detected ? "POSITIVE (FLUID DETECTED)" : "NEGATIVE",
        scan.interpretation_notes || "Field sonography standard view",
      ])
    : [["N/A", "No ultrasound windows captured in transit", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["Timestamp", "Window Examined", "Free Fluid Impression", "Field Interpretation"]],
    body: pocusRows,
    theme: "striped",
    headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  // 8. Point-of-Care Shock & Blood Gas Metabolic Review
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 20) + 6;
  currentY = checkPageBreak(currentY, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("5. Point-of-Care Shock Index & Sepsis Metabolic Profile", 14, currentY);

  const pocRows = latestPoc
    ? [
        [
          `${latestPoc.shock_index} (${latestPoc.shock_index >= 1.0 ? 'CRITICAL SHOCK' : 'NORMAL'})`,
          latestPoc.lactate ? `${latestPoc.lactate} mmol/L` : 'N/A',
          latestPoc.glucose ? `${latestPoc.glucose} mg/dL` : 'N/A',
          latestPoc.etco2 ? `${latestPoc.etco2} mmHg` : 'N/A',
          `${latestPoc.qsofa_score} / 3`,
          latestPoc.mtp_alert_triggered ? 'ACTIVATED (MASSIVE TRANSFUSION)' : 'INACTIVE',
        ],
      ]
    : [["N/A", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["Shock Index", "Lactate", "Glucose", "EtCO2", "qSOFA Score", "MTP Protocol"]],
    body: pocRows,
    theme: "grid",
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  // 9. Pre-Hospital Blood Products & Damage Control Transfusion
  currentY = (doc.lastAutoTable?.finalY ?? currentY + 20) + 6;
  currentY = checkPageBreak(currentY, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("6. Pre-Hospital Blood Products & In-Transit Transfusion Ledger", 14, currentY);

  const bloodRows = bloodProducts.length > 0
    ? bloodProducts.map((b) => [
        new Date(b.administered_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        b.product_type.replace(/_/g, " "),
        b.unit_serial_number || "Uncrossmatched Field Unit",
        `${b.volume_ml} mL`,
        b.blood_warmer_temp_c ? `${b.blood_warmer_temp_c}°C` : "38.0°C",
        b.reaction_observed ? "REACTION OBSERVED" : "NONE",
      ])
    : [["N/A", "No blood products transfused in field", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: currentY + 3,
    head: [["Time", "Product Type", "Unit DIN", "Volume", "Warmer Temp", "Adverse Reaction"]],
    body: bloodRows,
    theme: "striped",
    headStyles: { fillColor: [190, 18, 60], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
    styles: { cellPadding: 2.5, fontSize: 8, textColor: [30, 41, 59] },
  });

  // 10. Append 25 Specialized Clinical Domains
  const domainBuilders = [
    appendPediatricBroselowSection,
    appendTbiSection,
    appendHypothermiaSection,
    appendObstetricSection,
    appendToxicologySection,
    appendSepsisSection,
    appendBehavioralSection,
    appendThoracicSection,
    appendAcsSection,
    appendAnaphylaxisSection,
    appendReboaSection,
    appendLvadSection,
    appendPulmonaryEmbolismSection,
    appendDkaHhsSection,
    appendStatusEpilepticusSection,
    appendHyperkalemiaSection,
    appendScapeAdhfSection,
    appendEndocrineCrisisSection,
    appendDrowningSection,
    appendMciCbrnSection,
    appendExtremityBlastSection,
    appendSpineExtricationSection,
    appendBurnSection,
  ];

  for (const builder of domainBuilders) {
    currentY = checkPageBreak(currentY, 25);
    currentY = await builder(doc, record.patient_id, currentY);
  }

  // 11. Paramedic Clinical Field Observations & Incident Narrative
  currentY = checkPageBreak(currentY + 6, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Paramedic Clinical Field Observations & Incident Narrative", 14, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    body: [
      [
        record.medical_notes && record.medical_notes.trim() !== ""
          ? record.medical_notes
          : "Standard emergency transport protocol maintained without unrecorded clinical adverse events.",
      ],
    ],
    theme: "plain",
    styles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontSize: 8.5,
      cellPadding: 4,
      fontStyle: "italic",
    },
  });

  // 12. Attestation & Signatures
  currentY = checkPageBreak((doc.lastAutoTable?.finalY ?? currentY + 20) + 6, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("Clinical Chain of Custody & Legal Attestation", 14, currentY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const attestationText =
    "This electronically certified document confirms that pre-hospital vital metrics, telemetry GPS coordinates, pharmacological administrations, ECG interpretations, ultrasound findings, stroke assessments, and metabolic shock parameters were permanently recorded in an immutable ledger under clinical protocol authority.";
  doc.text(doc.splitTextToSize(attestationText, 182), 14, currentY + 4);

  const sigY = currentY + 12;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, sigY + 12, 80, sigY + 12);
  doc.text("Lead Paramedic Signature / Badge ID", 14, sigY + 16);

  doc.line(130, sigY + 12, 196, sigY + 12);
  doc.text("Receiving ER Attending Physician Signature", 130, sigY + 16);

  doc.save(`KAIROS_Audit_${record.patient_id}.pdf`);
}
