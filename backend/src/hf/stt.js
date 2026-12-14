import { AppError } from '../utils/errors.js';
import { decodeWav } from './wav.js';

/** Returns null when disabled, otherwise { transcribe(buffer, mimeType) -> string }. */
export function createStt(hf, fetchImpl = fetch) {
  if (hf.sttProvider === 'none') return null;

  if (hf.sttProvider === 'hf-local') {
    const model = hf.sttModel || 'Xenova/whisper-base.en';
    let pipe;
    return {
      async transcribe(buffer) {
        const audio = decodeWav(buffer);
        pipe ||= import('@huggingface/transformers').then((t) => t.pipeline('automatic-speech-recognition', model));
        const result = await (await pipe)(audio, { chunk_length_s: 30, stride_length_s: 5 });
        return result.text.trim();
      },
    };
  }

  if (hf.sttProvider === 'hf-api') {
    const model = hf.sttModel || 'openai/whisper-large-v3';
    return {
      async transcribe(buffer, mimeType) {
        const res = await fetchImpl(`${hf.apiBase}/${model}`, {
          method: 'POST',
          headers: { authorization: `Bearer ${hf.token}`, 'content-type': mimeType },
          body: buffer,
          signal: AbortSignal.timeout(120000),
        });
        if (!res.ok) throw new AppError(503, `Hugging Face speech-to-text error ${res.status}`);
        return String((await res.json()).text || '').trim();
      },
    };
  }
  throw new Error(`Unknown STT_PROVIDER "${hf.sttProvider}"`);
}
