/**
 * The one LLM interface the whole app uses:
 *   provider.chat({ system, messages, schema, temperature }) -> Promise<string>
 * To add another model host, write one file in ./providers and add it here.
 */
import { ollamaProvider } from './providers/ollama.js';
import { openAiCompatibleProvider } from './providers/openaiCompatible.js';

const providers = { ollama: ollamaProvider, 'openai-compatible': openAiCompatibleProvider };

export function createLlm(llmConfig, overrides = {}) {
  const factory = providers[llmConfig.provider];
  if (!factory) throw new Error(`Unknown LLM_PROVIDER "${llmConfig.provider}"`);
  return factory({ ...llmConfig, ...overrides });
}
