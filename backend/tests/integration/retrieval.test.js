import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { resumeText, signup, startTestApp } from '../helpers/app.js';
import { replies } from '../helpers/fakeLlm.js';
import { Question } from '../../src/modules/questions/question.model.js';

const env = { ADMIN_PATH: 'backstage-9x', ADMIN_PASSWORD: 'a-long-admin-password', ADMIN_JWT_SECRET: 'y'.repeat(40) };
const axes = ['locking', 'react', 'sql'];
const embeddings = { embed: async (t) => axes.map((a) => (t.toLowerCase().includes(a) ? 1 : 0.01)) };
let ctx;
let admin;

beforeAll(async () => {
  ctx = await startTestApp({ embeddings }, env);
  const res = await request(ctx.app).post('/api/backstage-9x/login').send({ password: env.ADMIN_PASSWORD });
  admin = { Authorization: `Bearer ${res.body.token}` };
});
afterAll(() => ctx.stop());

async function uploadNote(text, subject) {
  const res = await request(ctx.app).post('/api/backstage-9x/notes').set(admin).field('subject', subject).attach('file', Buffer.from(text), 'n.txt');
  for (let i = 0; i < 50; i += 1) {
    const list = await request(ctx.app).get('/api/backstage-9x/notes').set(admin);
    if (list.body.notes.find((n) => n.id === res.body.id).status === 'ready') return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('note not ready');
}

describe('notes in the technical interview', () => {
  it('adds matching notes to the prompt, privately', async () => {
    await uploadNote(`Optimistic locking keeps a version field on each row. ${'More detail about locking. '.repeat(20)}`, 'dbms');
    const auth = await signup(ctx.app);
    const resume = { ...replies.resume, projects: [{ name: 'Scar', description: 'Inventory sync using optimistic locking', technologies: ['MongoDB'] }] };
    ctx.llm.push(resume);
    await request(ctx.app).post('/api/resume').set(auth).attach('resume', resumeText, 'r.txt');

    ctx.llm.push(replies.question('Explain locking in Scar.', 'MongoDB'));
    const res = await request(ctx.app).post('/api/interviews').set(auth).send({ targetRole: 'SDE', rounds: { technical: 1 } });
    expect(res.status).toBe(201);
    expect(ctx.llm.calls.at(-1).messages[0].content).toContain('version field on each row');
    expect(JSON.stringify(res.body)).not.toContain('version field');
  });
});

describe('review loop', () => {
  const make = (text, extra = {}) =>
    Question.create({ kind: 'cs', topic: 'dbms', level: 'easy', text, options: ['a', 'b', 'c', 'd'], answerIndex: 0, explanation: 'e', source: 'llm', hash: text, ...extra });
  const get = (filter) => request(ctx.app).get(`/api/backstage-9x/questions?filter=${filter}`).set(admin);

  it('moves questions between lists, retires rejects and exports only approved ones', async () => {
    const fresh = await make('fresh question');
    const reported = await make('reported question', { reports: [{ userId: fresh._id, reason: 'wrong key' }] });
    await make('seed-like question', { source: 'seed', hash: 'seed1' });

    expect((await get('new')).body.questions.map((q) => q.text)).toEqual(['fresh question']);
    const listing = (await get('reported')).body;
    expect(listing.questions[0]).toMatchObject({ text: 'reported question', reasons: ['wrong key'] });
    expect(JSON.stringify(listing)).not.toContain(String(fresh._id) + '"');

    await request(ctx.app).post(`/api/backstage-9x/questions/${fresh.id}/approve`).set(admin).expect(200);
    await request(ctx.app).post(`/api/backstage-9x/questions/${reported.id}/reject`).set(admin).expect(200);
    expect((await Question.findById(reported.id)).status).toBe('retired');

    const file = await request(ctx.app)
      .get('/api/backstage-9x/export')
      .set(admin)
      .buffer(true)
      .parse((res, done) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => done(null, data));
      });
    const lines = file.body.split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(1);
    expect(lines[0].messages.at(-1).content).toContain('fresh question');
  });

  it('keeps the review routes closed to users', async () => {
    const user = await signup(ctx.app);
    expect((await request(ctx.app).get('/api/backstage-9x/export').set(user)).status).toBe(401);
  });
});
