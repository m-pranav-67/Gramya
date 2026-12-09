const { GoogleGenAI } = require('@google/genai');

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_TIMEOUT_MS = 20000;

/**
 * Calls Google Gemini API using the official @google/genai SDK.
 * Supports multi-turn contents and function/tool declarations.
 * Never exposes API keys or internal prompts in error messages.
 */
async function callGemini({ contents, systemInstruction, functionDeclarations = [] }, deps = {}) {
  const apiKey = deps.apiKey ?? process.env.GEMINI_API_KEY;
  const model = deps.model ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!apiKey || apiKey === 'your_key_here') {
    return {
      available: false,
      geminiUsed: false,
      reason: 'GEMINI_API_KEY is not configured.',
    };
  }

  try {
    const ai = deps.aiClient || new GoogleGenAI({ apiKey });

    const config = {
      temperature: 0.2,
      systemInstruction,
    };

    if (functionDeclarations.length > 0) {
      config.tools = [{ functionDeclarations }];
    }

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini API request timed out')), timeoutMs)
    );

    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents,
        config,
      }),
      timeoutPromise,
    ]);

    const functionCalls = response?.functionCalls || [];
    const text = response?.text || '';

    if (functionCalls.length === 0 && !text) {
      return {
        available: false,
        geminiUsed: false,
        reason: 'Malformed or empty response from Gemini API.',
      };
    }

    return {
      available: true,
      geminiUsed: true,
      model,
      text: text.trim(),
      functionCalls,
      candidates: response?.candidates || [],
    };
  } catch (err) {
    const msg = err?.message || 'Unknown Gemini API error';
    const isRateLimit = msg.includes('429') || msg.toLowerCase().includes('quota');
    return {
      available: false,
      geminiUsed: false,
      reason: isRateLimit
        ? 'Gemini API rate limit or quota exceeded.'
        : `Gemini API unavailable: ${msg}`,
    };
  }
}

module.exports = {
  callGemini,
  DEFAULT_MODEL,
};
