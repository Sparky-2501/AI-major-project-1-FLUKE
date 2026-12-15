/** Run `npm run check` to see which parts of your local setup work. */
import '../src/dns.js';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config.js';
import { createLlm } from '../src/llm/index.js';
import { generateJson } from '../src/llm/generateJson.js';
import { questionSchema } from '../src/llm/schemas.js';
import { createEmbeddings } from '../src/hf/embeddings.js';

let failed = false;
async function step(name, run) {
  const started = Date.now();
  try {
    const info = await run();
    console.log(`PASS  ${name}${info ? `: ${info}` : ''} (${Date.now() - started} ms)`);
  } catch (err) {
    failed = true;
    console.log(`FAIL  ${name}: ${err.message}${err.details ? ` | ${err.details}` : ''}`);
  }
}

let config;
await step('Configuration (.env)', async () => {
  config = loadConfig();
});
if (config) {
  await step('MongoDB', async () => {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.disconnect();
  });
  await step(`LLM ${config.llm.provider} / ${config.llm.model} (first run can be slow)`, async () => {
    const out = await generateJson(createLlm(config.llm), {
      system: 'You are an interviewer.',
      prompt: 'Ask one React interview question.',
      schema: questionSchema,
    });
    return out.question;
  });
  if (config.hf.embeddingsProvider !== 'none') {
    await step(`Embeddings (${config.hf.embeddingsProvider}, first run downloads the model)`, async () => {
      const vector = await createEmbeddings(config.hf).embed('hello');
      return `${vector.length} dimensions`;
    });
  } else console.log('SKIP  Embeddings (EMBEDDINGS_PROVIDER=none)');
  console.log(
    config.hf.sttProvider === 'none'
      ? 'SKIP  Speech-to-text (STT_PROVIDER=none)'
      : 'NOTE  Speech-to-text is checked by sending a recording; see README',
  );
}
process.exit(failed ? 1 : 0);
