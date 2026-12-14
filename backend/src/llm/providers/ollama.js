import { AppError } from '../../utils/errors.js';

export function ollamaProvider({ ollamaUrl, model, numCtx, timeoutMs }, fetchImpl = fetch) {
  return {
    name: 'ollama',
    model,
    /** Quick reachability check for the status page. */
    async ping() {
      try {
        return (await fetchImpl(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(3000) })).ok;
      } catch {
        return false;
      }
    },
    async chat({ system, messages, schema, temperature = 0.4 }) {
      let res;
      try {
        res = await fetchImpl(`${ollamaUrl}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            model,
            stream: false,
            format: schema, // Ollama constrains the reply to this JSON schema
            messages: [{ role: 'system', content: system }, ...messages],
            options: { temperature, num_ctx: numCtx },
          }),
        });
      } catch (err) {
        throw new AppError(
          503,
          err.name === 'TimeoutError'
            ? `Ollama did not answer within ${timeoutMs / 1000}s. The model is probably too slow or still loading. Try a smaller LLM_MODEL or raise LLM_TIMEOUT_MS.`
            : `Cannot reach Ollama at ${ollamaUrl}. Is "ollama serve" running?`,
          undefined,
          'ai_unavailable',
        );
      }
      if (!res.ok) {
        const body = await res.text();
        throw new AppError(503, `Ollama error ${res.status}: ${body.slice(0, 200)}`, undefined, 'ai_unavailable');
      }
      const data = await res.json();
      return data.message?.content ?? '';
    },
  };
}
