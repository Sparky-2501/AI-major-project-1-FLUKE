import mongoose from 'mongoose';
import request from 'supertest';
import { inject } from 'vitest';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { connectDb } from '../../src/db.js';
import { fakeLlm } from './fakeLlm.js';

export async function startTestApp(overrides = {}, extraEnv = {}) {
  const config = loadConfig({ NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40), ...extraEnv });
  const llm = fakeLlm();
  const app = createApp({ config, llm, ...overrides });
  await connectDb(inject('mongoUri'));
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()));
  return { app, llm, config, stop: () => mongoose.disconnect() };
}

let counter = 0;
export async function signup(app) {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ name: 'Test User', email: `user${counter}-${Date.now()}@example.com`, password: 'password123' });
  return { Authorization: `Bearer ${res.body.token}` };
}

export const resumeText = Buffer.from(
  'Test User\nSkills: React, Node.js, Express, MongoDB, JWT\nProjects: Scar - multi warehouse inventory sync system with optimistic locking.',
);
