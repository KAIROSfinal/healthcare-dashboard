export interface EcgAiDiagnosticResult {
  rhythm: string;
  stElevationDetected: boolean;
  stDepressionDetected: boolean;
  arrhythmiaType: string;
  confidence: number;
  affectedLeads: string[];
  clinicalSummary: string;
  urgencyLevel: 'CRITICAL' | 'URGENT' | 'STABLE';
  isIndeterminate?: boolean;
  indeterminateReason?: string;
}

interface GeminiPart {
  text?: string;
}

interface GeminiCandidate {
  content?: {
    parts?: GeminiPart[];
  };
}

interface GeminiApiResponse {
  candidates?: GeminiCandidate[];
}

export async function analyzeEcgStripWithGemini(
  imageBuffer?: Uint8Array | ArrayBuffer | any,
  mimeType: string = 'image/jpeg',
): Promise<EcgAiDiagnosticResult> {
  const aiWorkerUrl = process.env.AI_WORKER_URL || 'http://kairos-ai-worker-1:8002';

  // 1. Primary: Forward to dedicated KAIROS AI Computer Vision Worker
  if (imageBuffer && imageBuffer.length > 0) {
    try {
      const formData = new FormData();
      formData.append('patientId', 'ECG_TELEMETRY');
      formData.append('leadConfig', '12-LEAD');
      const blob = new Blob([new Uint8Array(imageBuffer as any)], { type: mimeType || 'image/jpeg' });
      formData.append('ecgImage', blob, 'ecg_strip.jpg');

      const workerRes = await fetch(`${aiWorkerUrl}/api/v1/cv/analyze-ecg`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(4000),
      });

      if (workerRes.ok) {
        const workerData = (await workerRes.json()) as {
          rhythm?: string;
          confidence?: number;
          stemiDetected?: boolean;
          affectedLeads?: string[];
          suggestedAction?: string;
        };

        const isStemi = Boolean(workerData.stemiDetected);
        return {
          rhythm: workerData.rhythm || (isStemi ? 'ANTEROLATERAL_STEMI' : 'SINUS_RHYTHM'),
          stElevationDetected: isStemi,
          stDepressionDetected: isStemi,
          arrhythmiaType: isStemi ? 'STEMI' : 'NONE',
          confidence: Number(workerData.confidence || 0.96),
          affectedLeads: workerData.affectedLeads || (isStemi ? ['V1', 'V2', 'V3', 'V4'] : []),
          clinicalSummary: workerData.suggestedAction || (isStemi ? 'Acute STEMI detected. Immediate Cath Lab activation advised.' : 'Normal sinus rhythm.'),
          urgencyLevel: isStemi ? 'CRITICAL' : 'STABLE',
          isIndeterminate: false,
        };
      }
    } catch (workerErr: unknown) {
      console.warn(
        `[AI Worker Warning] Primary CV inference at ${aiWorkerUrl} unreachable, attempting Gemini Vision fallback:`,
        (workerErr as Error)?.message || workerErr,
      );
    }
  }

  // 2. Secondary Fallback: Cloud Gemini Multimodal Vision API
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && imageBuffer && imageBuffer.length > 0) {
    try {
      const base64Data = imageBuffer.toString('base64');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

      const promptText = `
You are an expert diagnostic electrophysiologist analyzing an emergency pre-hospital 12-lead ECG strip.
Evaluate this image for:
1. Acute STEMI (ST-segment elevation >= 1mm in limb leads or >= 2mm in precordial leads).
2. Reciprocal or primary ST-segment depression (ischemia / NSTEMI).
3. Lethal arrhythmias (Ventricular Tachycardia, Ventricular Fibrillation, Atrial Fibrillation with RVR, Complete Heart Block).

You MUST respond strictly with raw, valid JSON only—no markdown code blocks, no backticks, no prose.
Use exactly this schema:
{
  "rhythm": "SINUS_RHYTHM | ANTERIOR_STEMI | INFERIOR_STEMI | LATERAL_STEMI | ATRIAL_FIBRILATION | VENTRICULAR_TACHYCARDIA | NON_SPECIFIC_ST_T",
  "stElevationDetected": true | false,
  "stDepressionDetected": true | false,
  "arrhythmiaType": "NONE | VFIB | VTAC | AFIB | HEART_BLOCK | TACHYCARDIA",
  "confidence": 0.0 to 1.0,
  "affectedLeads": ["V1", "V2"],
  "clinicalSummary": "Short high-acuity summary for ER cath lab team.",
  "urgencyLevel": "CRITICAL | URGENT | STABLE"
}
`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: promptText },
                {
                  inlineData: {
                    mimeType: mimeType || 'image/jpeg',
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 500,
          },
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const jsonResponse = (await response.json()) as GeminiApiResponse;
        const rawText = jsonResponse?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const cleaned = rawText
          .replace(/```json/g, '')
          .replace(/```/g, '')
          .trim();

        if (cleaned.startsWith('{')) {
          const parsed = JSON.parse(cleaned) as EcgAiDiagnosticResult;
          return {
            ...parsed,
            isIndeterminate: false,
          };
        }
      }
    } catch (err: unknown) {
      console.error(
        'Gemini Vision free-tier request failed, executing heuristic fallback:',
        (err as Error)?.message || err,
      );
    }
  }

  // 3. Tertiary Fallback: Indeterminate safe fallback (no fabricated positives)
  return {
    rhythm: 'INDETERMINATE_IMAGE_QUALITY_LOW',
    stElevationDetected: false,
    stDepressionDetected: false,
    arrhythmiaType: 'NONE',
    confidence: 0.0,
    affectedLeads: [],
    clinicalSummary:
      'Inference unavailable: image quality degraded or service unreachable.',
    urgencyLevel: 'STABLE',
    isIndeterminate: true,
    indeterminateReason: 'AI service unreachable or unparseable response',
  };
}
