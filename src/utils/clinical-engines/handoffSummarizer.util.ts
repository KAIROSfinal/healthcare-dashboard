export interface IncidentSummaryContext {
  patientId: string;
  triageCategory: string;
  heartRate: string;
  bloodPressure: string;
  spo2: string;
  ecgRhythm?: string;
  medicalNotes?: string;
  medicationsGiven?: string[];
  etaMinutes: number;
}

interface GeminiHandoffPart {
  text?: string;
}

interface GeminiHandoffCandidate {
  content?: {
    parts?: GeminiHandoffPart[];
  };
}

interface GeminiHandoffResponse {
  candidates?: GeminiHandoffCandidate[];
}

export async function generateGeminiHandoffBrief(
  ctx: IncidentSummaryContext,
): Promise<string> {
  const apiKey = typeof process !== 'undefined' && process.env ? process.env.GEMINI_API_KEY : undefined;

  if (apiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const prompt = `
You are an emergency medical director generating a concise, 40-word urgent handoff brief for the incoming trauma/resuscitation team.
Patient ID: ${ctx.patientId}
Triage: ${ctx.triageCategory}
Vitals: HR ${ctx.heartRate} bpm, BP ${ctx.bloodPressure}, SpO2 ${ctx.spo2}%
ECG Rhythm: ${ctx.ecgRhythm || 'Sinus'}
Paramedic Observations: ${ctx.medicalNotes || 'None'}
Medications In Transit: ${ctx.medicationsGiven?.join(', ') || 'None'}
ETA: ${ctx.etaMinutes} minutes

Format: Bullet-style action items highlighting primary concern, immediate interventions needed upon arrival, and required bay setup. No greetings or pleasantries.
`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 120 },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as GeminiHandoffResponse;
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text.trim();
      }
    } catch (err) {
      console.error('Gemini brief generator fallback triggered:', err);
    }
  }

  // 100% Free Deterministic SBAR Fallback
  const department =
    ctx.triageCategory === 'CARDIAC'
      ? 'Interventional Cardiology / Cath Lab Team'
      : ctx.triageCategory === 'STROKE'
      ? 'Neuro-Interventional & Stroke Code Team'
      : ctx.triageCategory === 'RESPIRATORY'
      ? 'Pulmonary Resuscitation & Airway Team'
      : ctx.triageCategory === 'PEDIATRIC'
      ? 'Pediatric Intensive Care Unit (PICU)'
      : 'Trauma Surgery / Resuscitation Bay Team';

  const ecgInfo = ctx.ecgRhythm ? ` | ECG: ${ctx.ecgRhythm}` : '';
  const medsInfo =
    ctx.medicationsGiven && ctx.medicationsGiven.length > 0
      ? `\n• IN-TRANSIT THERAPY: ${ctx.medicationsGiven.join(', ')}.`
      : '';
  const notesInfo = ctx.medicalNotes ? `\n• PARAMEDIC REPORT: ${ctx.medicalNotes}` : '';

  return `• CODE: High-acuity ${ctx.triageCategory} incident arriving in ${ctx.etaMinutes} min.\n• VITALS: HR ${ctx.heartRate} bpm, BP ${ctx.bloodPressure}, SpO2 ${ctx.spo2}%${ecgInfo}.${medsInfo}${notesInfo}\n• PROTOCOL: Immediate transfer to Resuscitation Bay 1; alert ${department}; prepare rapid infusion and advanced airway equipment.`;
}
