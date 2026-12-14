import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { chunkText } from '../../src/modules/admin/chunk.js';
import { isOffTopic } from '../../src/hf/tagger.js';
import { fakeLlm } from '../helpers/fakeLlm.js';
import { seedQuestions } from '../../src/modules/questions/seed.js';

const env = {
  NODE_ENV: 'test',
  JWT_SECRET: 'x'.repeat(40),
  ADMIN_PATH: 'backstage-9x',
  ADMIN_PASSWORD: 'a-long-admin-password',
  ADMIN_JWT_SECRET: 'y'.repeat(40),
};
const config = loadConfig(env);
const app = createApp({ config, llm: fakeLlm() });

describe('admin config', () => {
  it('rejects weak or unsafe settings', () => {
    expect(() => loadConfig({ ...env, ADMIN_PASSWORD: 'short' })).toThrow('ADMIN_PASSWORD');
    expect(() => loadConfig({ ...env, ADMIN_PATH: 'me' })).toThrow('ADMIN_PATH');
    expect(() => loadConfig({ ...env, ADMIN_PATH: 'has space!' })).toThrow('ADMIN_PATH');
    expect(() => loadConfig({ ...env, ADMIN_JWT_SECRET: env.JWT_SECRET })).toThrow('ADMIN_JWT_SECRET');
  });
  it('is off when no path is set', async () => {
    const off = createApp({ config: loadConfig({ ...env, ADMIN_PATH: '' }), llm: fakeLlm() });
    expect((await request(off).post('/api/backstage-9x/login').send({ password: env.ADMIN_PASSWORD })).status).toBe(404);
  });
});

describe('admin login', () => {
  const login = (password) => request(app).post('/api/backstage-9x/login').send({ password });

  it('accepts only the right password', async () => {
    expect((await login('wrong')).status).toBe(401);
    const ok = await login(env.ADMIN_PASSWORD);
    expect(ok.status).toBe(200);
    expect(jwt.verify(ok.body.token, env.ADMIN_JWT_SECRET, { audience: 'fluke-admin' }).role).toBe('admin');
  });

  it('keeps notes routes closed without an admin token, including to normal users', async () => {
    const user = jwt.sign({ sub: 'a'.repeat(24) }, config.jwtSecret);
    expect((await request(app).get('/api/backstage-9x/notes')).status).toBe(401);
    expect((await request(app).get('/api/backstage-9x/notes').set('Authorization', `Bearer ${user}`)).status).toBe(401);
    const forged = jwt.sign({ role: 'admin' }, config.jwtSecret, { audience: 'fluke-admin' });
    expect((await request(app).get('/api/backstage-9x/notes').set('Authorization', `Bearer ${forged}`)).status).toBe(401);
  });

  it('a normal user token cannot log in as admin and an admin token is not a user session', async () => {
    const adminToken = jwt.sign({ role: 'admin' }, env.ADMIN_JWT_SECRET, { audience: 'fluke-admin' });
    expect((await request(app).get('/api/me').set('Authorization', `Bearer ${adminToken}`)).status).toBe(401);
  });
});

describe('chunking', () => {
  it('keeps chunks near the size limit with overlap and loses no paragraph', () => {
    const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i}. ${'word '.repeat(40)}`).join('\n\n');
    const chunks = chunkText(text, 500, 80);
    expect(chunks.length).toBeGreaterThan(5);
    expect(Math.max(...chunks.map((c) => c.length))).toBeLessThanOrEqual(500 + 80 + 2);
    for (let i = 0; i < 30; i += 1) expect(chunks.some((c) => c.includes(`Paragraph ${i}.`))).toBe(true);
  });
  it('splits one huge paragraph and ignores empty input', () => {
    expect(chunkText('x'.repeat(2500), 900, 100).length).toBeGreaterThan(2);
    expect(chunkText('   \n\n  ')).toEqual([]);
  });
});

describe('topic tagging', () => {
  // Seed questions embed as a one-hot vector for their subject; test questions name a subject.
  const subjects = [...new Set(seedQuestions.map((q) => q.topic))];
  const hot = (subject, weight = 1) => subjects.map((s) => (s === subject ? weight : 0.05));
  const embeddings = {
    embed: async (text) => {
      const seed = seedQuestions.find((q) => q.text === text);
      if (seed) return hot(seed.topic);
      const [, subject] = text.match(/^about (\w+)/) || [];
      if (subject) return hot(subject);
      return subjects.map((s, i) => (s === 'dbms' ? 0.5 : 0.45 + i * 0.001)); // ambiguous
    },
  };

  it('flags clear drift to another subject', async () => {
    expect(await isOffTopic(embeddings, 'about react hooks', 'dbms')).toBe(true);
  });
  it('accepts a question that matches the requested subject', async () => {
    expect(await isOffTopic(embeddings, 'about react hooks', 'react')).toBe(false);
  });
  it('accepts an ambiguous question rather than rejecting on a small difference', async () => {
    expect(await isOffTopic(embeddings, 'something vague', 'os')).toBe(false);
  });
});
