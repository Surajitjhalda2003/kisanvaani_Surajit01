export interface PhotoAnalysis {
  observations: string[];
  confidence: 'low' | 'medium';
  limitations: string[];
  escalationRequired: true;
  provider: string;
}

export async function analyzeCropPhoto(
  bytes: Buffer,
  mimeType: string,
  language: 'en' | 'hi' | 'mr' | 'te' | 'ta',
): Promise<PhotoAnalysis | { error: string; configured: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_VISION_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || 'gemini-flash-lite-latest';
  if (!apiKey) return { error: 'Photo analysis is not configured. Use text or contact an expert.', configured: false };

  const languageNames = { en: 'English', hi: 'Hindi', mr: 'Marathi', te: 'Telugu', ta: 'Tamil' };
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            {
              text: `Analyze this crop photograph for possible visible observations only. Return JSON with fields observations (array), confidence ("low" or "medium"), and limitations (array). Do not diagnose conclusively, prescribe a chemical or dose, or claim certainty. Answer in ${languageNames[language]}.`,
            },
            { inlineData: { mimeType, data: bytes.toString('base64') } },
          ],
        }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 300 },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) return { error: 'Photo analysis provider failed. Please describe the symptoms or contact an expert.', configured: true };

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
  try {
    const parsed = JSON.parse(text || '{}') as Partial<PhotoAnalysis>;
    return {
      observations: Array.isArray(parsed.observations) ? parsed.observations.slice(0, 5).map(String) : [],
      confidence: parsed.confidence === 'medium' ? 'medium' : 'low',
      limitations: Array.isArray(parsed.limitations) ? parsed.limitations.slice(0, 5).map(String) : [
        'A photograph cannot confirm a diagnosis.',
      ],
      escalationRequired: true,
      provider: model,
    };
  } catch {
    return { error: 'Photo analysis returned unreadable output. Please contact an expert.', configured: true };
  }
}
