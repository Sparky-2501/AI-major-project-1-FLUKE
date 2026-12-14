/** Real HTTP requests against the routes that never touch the database. */
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { fakeLlm } from '../helpers/fakeLlm.js';
import { decodeWav } from '../../src/hf/wav.js';
import { findContent } from '../../src/modules/content/sources.js';

const config = loadConfig({ NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40) });
const auth = { Authorization: `Bearer ${jwt.sign({ sub: 'a'.repeat(24) }, config.jwtSecret)}` };
const stt = { transcribe: async () => 'I would use an index' };
const app = createApp({ config, llm: fakeLlm(), stt });

function wav(rate, channels, samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * 2, 28);
  head.writeUInt16LE(channels * 2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

describe('routes', () => {
  it('answers health checks and unknown routes', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });

  it.each(['/api/me', '/api/resume', '/api/interviews', '/api/roadmaps', '/api/exams', '/api/content', '/api/topics'])(
    '%s requires login',
    async (path) => {
      expect((await request(app).get(path)).status).toBe(401);
    },
  );

  it('validates input before doing any work', async () => {
    expect((await request(app).post('/api/auth/signup').send({ email: 'bad' })).status).toBe(400);
    const exam = { kind: 'cs', topics: ['nope'], level: 'easy', count: 5, durationMinutes: 5 };
    expect((await request(app).post('/api/exams').set(auth).send(exam)).status).toBe(400);
  });

  it('has no route that serves notes or sheets', async () => {
    expect((await request(app).get('/api/cs/sheets').set(auth)).status).toBe(404);
    expect((await request(app).get('/api/notes').set(auth)).status).toBe(404);
  });

  it('transcribes audio and refuses video', async () => {
    const send = (type) =>
      request(app).post('/api/speech/transcribe').set(auth).attach('audio', wav(16000, 1, [0, 1]), { filename: 'a', contentType: type });
    expect((await send('audio/wav')).body.text).toBe('I would use an index');
    expect((await send('video/webm')).status).toBe(415);
  });
});

describe('production behaviour', () => {
  const prod = { NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40), MONGO_URI: 'mongodb+srv://u:p@cluster.mongodb.net/fluke', CORS_ORIGIN: 'https://fluke.example.com' };

  it('refuses to start in production with local addresses', () => {
    expect(() => loadConfig({ ...prod, MONGO_URI: 'mongodb://127.0.0.1:27017/fluke' })).toThrow('MONGO_URI');
    expect(() => loadConfig({ ...prod, CORS_ORIGIN: 'http://localhost:5173' })).toThrow('CORS_ORIGIN');
  });
  it('trusts one proxy by default in production only', () => {
    expect(loadConfig(prod).trustProxy).toBe(1);
    expect(loadConfig({ ...prod, TRUST_PROXY: '2' }).trustProxy).toBe(2);
    expect(loadConfig({ NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40) }).trustProxy).toBe(false);
  });
  it('reports status without needing a login', async () => {
    const res = await request(app).get('/api/status');
    expect(res.body).toEqual({ api: true, db: false, llm: null });
  });
  it('gives machine-readable codes for unknown routes and bad JSON', async () => {
    expect((await request(app).get('/api/nope')).body.code).toBe('not_found');
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{not json');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('bad_request');
  });
});

describe('WAV decoding', () => {
  it('downmixes and resamples to 16 kHz', () => {
    const out = decodeWav(wav(32000, 2, [16384, 16384, 16384, 16384, 16384, 16384, 16384, 16384]));
    expect(out).toHaveLength(2);
    expect(out[0]).toBeCloseTo(0.5);
  });
  it('rejects other formats', () => {
    expect(() => decodeWav(Buffer.from('not audio'))).toThrow('WAV');
  });
});

describe('content sources', () => {
  const fetchImpl = async (url) => {
    if (url.includes('googleapis')) {
      return new Response(JSON.stringify({ items: [{ id: { videoId: 'abc' }, snippet: { title: 'T', channelTitle: 'C' } }] }));
    }
    if (url.includes('algolia')) {
      return new Response(JSON.stringify({ hits: [{ title: 'ok', url: 'https://example.com/a' }, { title: 'no link', url: null }] }));
    }
    return new Response('down', { status: 500 });
  };

  it('returns only links the APIs sent, and survives one source failing', async () => {
    const out = await findContent('react', { fetchImpl, youtubeApiKey: 'k' });
    expect(out.videos[0].url).toBe('https://www.youtube.com/watch?v=abc');
    expect(out.articles.map((a) => a.url)).toEqual(['https://example.com/a']);
    expect(out.notes).toEqual(['devto is unavailable right now']);
  });
});
