import { AppError } from '../utils/errors.js';

export function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Returns null when disabled, otherwise { embed(text) -> number[] }. */
export function createEmbeddings(hf, fetchImpl = fetch) {
  if (hf.embeddingsProvider === 'none') return null;

  if (hf.embeddingsProvider === 'hf-local') {
    const model = hf.embeddingsModel || 'Xenova/all-MiniLM-L6-v2';
    let pipe;
    return {
      async embed(text) {
        pipe ||= import('@huggingface/transformers').then((t) => t.pipeline('feature-extraction', model));
        const output = await (await pipe)(text, { pooling: 'mean', normalize: true });
        return Array.from(output.data);
      },
    };
  }

  if (hf.embeddingsProvider === 'hf-api') {
    const model = hf.embeddingsModel || 'sentence-transformers/all-MiniLM-L6-v2';
    return {
      async embed(text) {
        const res = await fetchImpl(`${hf.apiBase}/${model}/pipeline/feature-extraction`, {
          method: 'POST',
          headers: { authorization: `Bearer ${hf.token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ inputs: text }),
          signal: AbortSignal.timeout(60000),
        });
        if (!res.ok) throw new AppError(503, `Hugging Face embeddings error ${res.status}`);
        return res.json();
      },
    };
  }
  throw new Error(`Unknown EMBEDDINGS_PROVIDER "${hf.embeddingsProvider}"`);
}
