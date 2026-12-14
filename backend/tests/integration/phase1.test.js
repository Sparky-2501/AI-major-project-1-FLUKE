import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { resumeText, signup, startTestApp } from '../helpers/app.js';
import { replies } from '../helpers/fakeLlm.js';
import { AppError } from '../../src/utils/errors.js';

let ctx;
beforeAll(async () => {
  ctx = await startTestApp();
});
afterAll(() => ctx.stop());
beforeEach(() => ctx.llm.reset());

const upload = (auth) =>
  request(ctx.app).post('/api/resume').set(auth).attach('resume', resumeText, 'resume.txt');

describe('auth and profile', () => {
  const account = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

  it('signs up, rejects duplicates, logs in', async () => {
    const first = await request(ctx.app).post('/api/auth/signup').send(account);
    expect(first.status).toBe(201);
    expect(JSON.stringify(first.body)).not.toContain('passwordHash');
    expect((await request(ctx.app).post('/api/auth/signup').send(account)).status).toBe(409);
    expect((await request(ctx.app).post('/api/auth/login').send(account)).status).toBe(200);
    const bad = await request(ctx.app).post('/api/auth/login').send({ ...account, password: 'nope' });
    expect(bad.status).toBe(401);
  });

  it('protects routes and updates the profile', async () => {
    expect((await request(ctx.app).get('/api/me')).status).toBe(401);
    expect((await request(ctx.app).get('/api/me').set('Authorization', 'Bearer junk')).status).toBe(401);
    const auth = await signup(ctx.app);
    const res = await request(ctx.app).patch('/api/me').set(auth).send({ targetRole: 'SDE Intern' });
    expect(res.body.user.profile.targetRole).toBe('SDE Intern');
    expect((await request(ctx.app).patch('/api/me').set(auth).send({ passwordHash: 'x' })).status).toBe(400);
  });
});

describe('resume', () => {
  it('uploads and parses', async () => {
    const auth = await signup(ctx.app);
    ctx.llm.push(replies.resume);
    const res = await upload(auth);
    expect(res.status).toBe(201);
    expect(res.body.parsed.skills).toContain('React');
  });

  it('keeps the resume when the model is down, then reparses', async () => {
    const auth = await signup(ctx.app);
    ctx.llm.push(new AppError(503, 'Ollama offline'));
    const res = await upload(auth);
    expect(res.status).toBe(201);
    expect(res.body.parsed).toBeNull();
    ctx.llm.push(replies.resume);
    expect((await request(ctx.app).post('/api/resume/reparse').set(auth)).body.parsed.skills).toHaveLength(2);
  });

  it('rejects binary junk, broken PDFs and oversized files', async () => {
    const auth = await signup(ctx.app);
    const send = (buf) => request(ctx.app).post('/api/resume').set(auth).attach('resume', buf, 'r.pdf');
    expect((await send(Buffer.from([0, 1, 2, 3, 0]))).status).toBe(415);
    expect((await send(Buffer.from('%PDF-broken'))).status).toBe(422);
    expect((await send(Buffer.alloc(6 * 1024 * 1024, 'a'))).status).toBe(413);
  });
});

describe('mock interview', () => {
  async function start(rounds) {
    const auth = await signup(ctx.app);
    ctx.llm.push(replies.resume);
    await upload(auth);
    ctx.llm.push(replies.question('Explain optimistic locking in Scar.', 'MongoDB'));
    const res = await request(ctx.app).post('/api/interviews').set(auth).send({ targetRole: 'SDE', rounds });
    expect(res.status).toBe(201);
    return { auth, interview: res.body };
  }
  const answer = (auth, interview, text = 'my answer') =>
    request(ctx.app)
      .post(`/api/interviews/${interview.id}/answers`)
      .set(auth)
      .send({ turnId: interview.currentQuestion.turnId, answer: text });

  it('probes weak answers up to the limit, then moves on using the conversation', async () => {
    let { auth, interview } = await start({ technical: 1, hr: 1 });
    for (let probe = 1; probe <= 2; probe += 1) {
      ctx.llm.push(replies.evaluation(3));
      interview = (await answer(auth, interview)).body;
      expect(interview.currentQuestion.isFollowUp).toBe(true);
    }
    ctx.llm.push(replies.evaluation(3), replies.question('Why this role?', 'Motivation'));
    interview = (await answer(auth, interview, 'a third weak answer')).body;
    expect(interview.currentQuestion).toMatchObject({ isFollowUp: false, round: 'hr' });
    expect(ctx.llm.calls.at(-1).messages[0].content).toContain('a third weak answer');
  });

  it('finishes with scores per skill, weak areas and better answers', async () => {
    let { auth, interview } = await start({ technical: 1 });
    ctx.llm.push(replies.evaluation(4));
    interview = (await answer(auth, interview)).body;
    ctx.llm.push(replies.evaluation(8));
    interview = (await answer(auth, interview)).body;
    expect(interview.status).toBe('answered');

    const incomplete = { summary: 'ok', skills: [{ skill: 'MongoDB', reason: 'r' }], weakAreas: [], betterAnswers: [] };
    ctx.llm.push(incomplete, { ...incomplete, betterAnswers: [{ turn: 1, outline: ['define it', 'give example'] }] });
    const res = await request(ctx.app).post(`/api/interviews/${interview.id}/finish`).set(auth);
    expect(res.body.report.skills).toEqual([{ skill: 'MongoDB', score: 6, reason: 'r' }]);
    expect(res.body.report.betterAnswers[0].question).toContain('optimistic locking');
  });

  it('can be retried after a model failure and rejects a repeated answer', async () => {
    const { auth, interview } = await start({ technical: 2 });
    ctx.llm.push(replies.evaluation(8), new AppError(503, 'down'));
    expect((await answer(auth, interview)).status).toBe(503);
    ctx.llm.push(replies.evaluation(8), replies.question('Next?'));
    expect((await answer(auth, interview)).status).toBe(200);
    expect((await answer(auth, interview)).status).toBe(409);
  });

  it("hides one user's interview from another", async () => {
    const { interview } = await start({ technical: 1 });
    const other = await signup(ctx.app);
    expect((await request(ctx.app).get(`/api/interviews/${interview.id}`).set(other)).status).toBe(404);
  });

  it('requires a resume for the technical round', async () => {
    const auth = await signup(ctx.app);
    const res = await request(ctx.app).post('/api/interviews').set(auth).send({ targetRole: 'SDE' });
    expect(res.status).toBe(400);
  });
});
