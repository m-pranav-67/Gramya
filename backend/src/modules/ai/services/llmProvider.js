/**
 * Modular external LLM provider.
 * Configurable via LLM_API_KEY, LLM_API_URL, LLM_MODEL.
 * Gracefully signals unavailability so the Copilot falls back to rule-based explanations.
 */
async function generateLLMExplanation({ question, intent, verifiedData }, deps = {}) {
  const apiKey = deps.apiKey ?? process.env.LLM_API_KEY;
  const apiUrl =
    deps.apiUrl ?? process.env.LLM_API_URL ?? 'https://api.openai.com/v1/chat/completions';
  const model = deps.model ?? process.env.LLM_MODEL ?? 'gpt-4o-mini';

  if (!apiKey) {
    return { available: false, reason: 'LLM_API_KEY not configured' };
  }

  const systemPrompt =
    'You are KALAI360 Operations Copilot. Explain the verified ERP data clearly and concisely. NEVER invent Order IDs, quantities, costs, or schedules not present in the provided JSON.';

  try {
    const fetchFn = deps.fetch || fetch;
    const response = await fetchFn(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Question: ${question}\nIntent: ${intent}\nVerified ERP Data: ${JSON.stringify(
              verifiedData
            )}`,
          },
        ],
        temperature: 0.2,
      }),
    });

    if (response.status === 429) {
      return { available: false, reason: 'LLM rate limit exceeded' };
    }

    if (!response.ok) {
      return { available: false, reason: `LLM HTTP error: ${response.status}` };
    }

    const json = await response.json();
    const content = json?.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
      return { available: false, reason: 'Invalid LLM response structure' };
    }

    return { available: true, text: content.trim(), model };
  } catch (err) {
    return { available: false, reason: err.message };
  }
}

module.exports = {
  generateLLMExplanation,
};
