import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { signup, startTestApp } from '../helpers/app.js';
import { seedBank } from '../../src/modules/questions/bank.js';
import { ExamAttempt } from '../../src/modules/exams/attempt.model.js';
import { Question } from '../../src/modules/questions/question.model.js';

let ctx;
const fetchImpl = vi.fn(async (url) =>
  new Response(JSON.stringify(url.includes('algolia') ? { hits: [{ title: 'A', url: 'https://example.com/a' }] } : [])),
);

beforeAll(async () => {
  ctx = await startTestApp({ fetchImpl });
  await seedBank();
});
afterAll(() => ctx.stop());
beforeEach(() => ctx.llm.reset());

describe('phase 2: roadmap', () => {
  const task = (title) => ({ title, description: 'd', type: 'learn', estimatedHours: 5 });
  const plan = { months: [{ title: 'M1', focus: 'f', tasks: [task('a'), task('b')] }] };

  it('creates a dated plan and tracks progress', async () => {
    const auth = await signup(ctx.app);
    ctx.llm.push({ months: [...plan.months, ...plan.months] }, plan); // wrong length, then repaired
    const res = await request(ctx.app).post('/api/roadmaps').set(auth).send({ targetRole: 'SDE', months: 1, hoursPerWeek: 10 });
    expect(res.status).toBe(201);
    const first = res.body.months[0].tasks[0];
    expect(first.dueDate).toBeTruthy();
    const updated = await request(ctx.app)
      .patch(`/api/roadmaps/${res.body.id}/tasks/${first._id}`)
      .set(auth)
      .send({ status: 'done' });
    expect(updated.body.progress.percent).toBe(50);
  });
});

describe('phase 3: exams', () => {
  const start = (auth, body) =>
    request(ctx.app)
      .post('/api/exams')
      .set(auth)
      .send({ kind: 'cs', topics: ['os', 'cn'], level: 'easy', count: 4, durationMinutes: 10, ...body });

  it('hides answers until submission, then analyses', async () => {
    const auth = await signup(ctx.app);
    const res = await start(auth);
    expect(res.status).toBe(201);
    expect(res.body.questions).toHaveLength(4);
    expect(JSON.stringify(res.body.questions)).not.toContain('answerIndex');

    const stored = await ExamAttempt.findById(res.body.id);
    await request(ctx.app)
      .patch(`/api/exams/${res.body.id}/answers`)
      .set(auth)
      .send({ answers: [{ index: 0, selected: stored.items[0].answerIndex }] });
    const done = await request(ctx.app).post(`/api/exams/${res.body.id}/submit`).set(auth).send({});
    expect(done.body.result).toMatchObject({ total: 4, correct: 1, skipped: 3 });
    expect(done.body.questions[0].explanation).toBeTruthy();
  });

  it('builds computed aptitude exams without any model', async () => {
    const auth = await signup(ctx.app);
    const res = await start(auth, { kind: 'aptitude', topics: ['percentages', 'ratio'], level: 'medium', count: 6 });
    expect(res.body.questions).toHaveLength(6);
    expect(ctx.llm.calls).toHaveLength(0);
  });

  it('ignores answers sent after the deadline', async () => {
    const auth = await signup(ctx.app);
    const { body } = await start(auth);
    await ExamAttempt.updateOne({ _id: body.id }, { expiresAt: new Date(Date.now() - 60000) });
    const late = await request(ctx.app)
      .post(`/api/exams/${body.id}/submit`)
      .set(auth)
      .send({ answers: [{ index: 0, selected: 0 }] });
    expect(late.body.result.skipped).toBe(4);
  });

  it('stops showing a reported question and retires it after three reports', async () => {
    const users = [await signup(ctx.app), await signup(ctx.app), await signup(ctx.app)];
    const body = { topics: ['oop'], count: 3 }; // all three seeded easy OOP questions
    let target;
    for (const auth of users) {
      const exam = (await start(auth, body)).body;
      target ||= exam.questions[0].questionId;
      const res = await request(ctx.app).post(`/api/questions/${target}/report`).set(auth).send({ reason: 'wrong key' });
      expect(res.status).toBe(201);
    }
    expect((await Question.findById(target)).status).toBe('retired');
  });

  it('stores only generated questions that pass the check', async () => {
    const auth = await signup(ctx.app);
    const mcq = { text: 'Unique OS question?', options: ['a', 'b', 'c', 'd'], answerIndex: 0, explanation: 'e' };
    ctx.llm.push({ questions: [mcq] }, { working: 'w', answerIndex: 3, flawed: false });
    const res = await request(ctx.app)
      .post('/api/questions/generate')
      .set(auth)
      .send({ kind: 'cs', topic: 'os', level: 'easy', count: 1 });
    expect(res.body).toMatchObject({ added: 0, rejected: 1 });
    expect(await Question.exists({ text: mcq.text })).toBeNull();
  });
});

describe('phase 4: content', () => {
  it('returns real API links and caches them', async () => {
    const auth = await signup(ctx.app);
    ctx.config.youtubeApiKey = '';
    const res = await request(ctx.app).get('/api/content?topic=react').set(auth);
    expect(res.body.articles[0].url).toBe('https://example.com/a');
    expect(res.body.videos).toEqual([]);
    const calls = fetchImpl.mock.calls.length;
    await request(ctx.app).get('/api/content?topic=react').set(auth);
    expect(fetchImpl.mock.calls.length).toBe(calls);
  });
});
