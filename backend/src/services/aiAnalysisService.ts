import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { redact } from './redactionService';

export interface AIAnalysisResult {
  aiRiskScore: number;
  scamCategory: string;
  manipulationTactics: string[];
  plainExplanation: string;
  doSteps: string[];
  doNotSteps: string[];
}

const aiResponseSchema = z.object({
  aiRiskScore: z.number().min(0).max(100),
  scamCategory: z.string().min(1).max(120),
  manipulationTactics: z.array(z.string().max(200)).max(8).default([]),
  plainExplanation: z.string().min(1).max(2000),
  doSteps: z.array(z.string().max(300)).max(6).default([]),
  doNotSteps: z.array(z.string().max(300)).max(6).default([]),
});

const GEMINI_TIMEOUT_MS = 6000;
const GEMINI_MODEL = 'gemini-2.5-flash';

function buildPrompt(redactedText: string, language: 'en' | 'te', contextType: 'MESSAGE' | 'CALL'): string {
  const targetLang = language === 'te' ? 'Telugu (తెలుగు)' : 'plain, warm English';
  const sourceLabel = contextType === 'CALL' ? 'phone call transcript snippet' : 'SMS / WhatsApp / text message';

  return `You are ScamSathi AI, a digital scam protection assistant for elderly and first-time smartphone users in India.
Analyze the following REDACTED ${sourceLabel}. It may be written in English, Telugu, Tenglish (Telugu written in Latin letters), or Hinglish (Hindi written in Latin letters).

Important safety & privacy rules:
- Sensitive tokens like [NUMBER-REDACTED], [UPI-ID-REDACTED], [CARD-NUMBER-REDACTED], [AADHAAR-REDACTED], [ACCOUNT-NUMBER-REDACTED] were intentionally stripped for privacy; treat their presence as context (e.g., an OTP/payment reference) without guessing the original values.
- Never claim 100% certainty; assist the user to pause and verify independently.
- Watch closely for Indian scam patterns: OTP/PIN/CVV requests, Digital Arrest / fake police/CBI/customs calls, fake KYC expiry, AnyDesk/TeamViewer/QuickSupport remote access, electricity disconnection threats, UPI collect/QR scams, lottery/prize fees, fake WFH jobs, and family-in-distress impersonation.
- Write "plainExplanation", "doSteps", and "doNotSteps" in ${targetLang} using short, clear sentences suitable for an elderly reader.

Return ONLY valid JSON matching this exact structure:
{
  "aiRiskScore": <integer 0 to 100>,
  "scamCategory": "<short category name in English>",
  "manipulationTactics": ["<short tactic 1>", "<short tactic 2>"],
  "plainExplanation": "<2-3 sentence plain explanation in ${targetLang}>",
  "doSteps": ["<safe action 1 in ${targetLang}>", "<safe action 2>"],
  "doNotSteps": ["<what not to do 1 in ${targetLang}>", "<what not to do 2>"]
}

Redacted ${sourceLabel}:
"""
${redactedText.slice(0, 4000)}
"""`;
}

/**
 * Analyzes already-redacted text with Gemini 2.5 Flash.
 * Returns null on missing key, timeout (>6s), or any API/parse error so the caller can fall back cleanly.
 */
export async function analyzeWithGemini(
  text: string,
  language: 'en' | 'te' = 'en',
  contextType: 'MESSAGE' | 'CALL' = 'MESSAGE'
): Promise<AIAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || process.env.NODE_ENV === 'test') {
    return null;
  }

  // Defense-in-depth: ensure text is redacted even if a caller passes unredacted text
  const safeText = redact(text).trim();
  if (!safeText) return null;

  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = buildPrompt(safeText, language, contextType);

    const apiPromise = ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 600,
        abortSignal: controller.signal,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Gemini analysis timed out'));
      }, GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([apiPromise, timeoutPromise]);
    const rawJson = response.text?.trim();
    if (!rawJson) return null;

    const cleanedJson = rawJson.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = aiResponseSchema.parse(JSON.parse(cleanedJson));

    return {
      ...parsed,
      aiRiskScore: Math.round(Math.min(100, Math.max(0, parsed.aiRiskScore))),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini error';
    console.warn(`[aiAnalysisService] Falling back to rule engine (${message})`);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
