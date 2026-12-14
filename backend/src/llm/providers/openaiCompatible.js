import { AppError } from '../../utils/errors.js';

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Works with any hosted API that implements POST /chat/completions.
 * Set LLM_JSON_MODE=false if the host rejects response_format. One retry on rate limits and server errors.
 */
export function openAiCompatibleProvider({ baseUrl, apiKey, model, timeoutMs, jsonMode = true, retryDelayMs = 1500 }, fetchImpl = fetch) {
  if (!baseUrl || !apiKey) throw new Error('LLM_BASE_URL and LLM_API_KEY are required for openai-compatible');
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;

  return {
    name: 'openai-compatible',
    model,
    async chat({ system, messages, temperature = 0.4 }) {
      const init = {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          temperature,
          ...(jsonMode && { response_format: { type: 'json_object' } }),
          messages: [{ role: 'system', content: system }, ...messages],
        }),
      };
      let res;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
        } catch (err) {
          if (attempt === 0) {
            await sleep(retryDelayMs);
            continue;
          }
          throw new AppError(503, `Cannot reach the hosted model (${err.name})`, undefined, 'ai_unavailable');
        }
        if (res.ok || !RETRY_STATUSES.has(res.status) || attempt === 1) break;
        await sleep(retryDelayMs);
      }
      if (!res.ok) throw new AppError(503, `Hosted model error ${res.status}`, undefined, 'ai_unavailable');
      const data = await res.json();
      return data.choices?.[0]?.message?.content ?? '';
    },
  };
}
