import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);

import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDb } from './db.js';
import { createLlm } from './llm/index.js';
import { createEmbeddings } from './hf/embeddings.js';
import { createStt } from './hf/stt.js';
import { seedBank } from './modules/questions/bank.js';
import { Note } from './modules/admin/note.model.js';

const config = loadConfig();
const llm = createLlm(config.llm);
const verifier = config.llm.verifierModel ? createLlm(config.llm, { model: config.llm.verifierModel }) : llm;

const app = createApp({
  config,
  llm,
  verifier,
  embeddings: createEmbeddings(config.hf),
  stt: createStt(config.hf),
});

await connectDb(config.mongoUri);
await seedBank();
// A restart can interrupt note processing; mark those notes so the admin can upload them again.
await Note.updateMany(
  { status: 'processing' },
  { status: 'failed', error: 'The server restarted while processing. Delete this note and upload it again.' },
);

const server = app.listen(config.port, () => {
  console.log(`Fluke API on port ${config.port}  (LLM: ${llm.name} / ${llm.model})`);
});

const shutdown = () => {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
