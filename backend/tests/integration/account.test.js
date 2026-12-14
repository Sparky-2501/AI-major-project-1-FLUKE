import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { startTestApp } from '../helpers/app.js';
import { replies } from '../helpers/fakeLlm.js';
import { Interview } from '../../src/modules/interview/interview.model.js';
import { Resume } from '../../src/modules/resume/resume.model.js';
import { User } from '../../src/modules/auth/user.model.js';

let ctx;
beforeAll(async () => {
  ctx = await startTestApp();
});
afterAll(() => ctx.stop());

describe('account deletion', () => {
  const account = { name: 'Delete Me', email: 'delete.me@example.com', password: 'password123' };

  it('needs the right password and removes everything stored for the user', async () => {
    const signup = await request(ctx.app).post('/api/auth/signup').send(account);
    const auth = { Authorization: `Bearer ${signup.body.token}` };
    ctx.llm.push(replies.resume);
    await request(ctx.app).post('/api/resume').set(auth).attach('resume', Buffer.from('Skills: React, Node.js, Express, MongoDB. '.repeat(8)), 'r.txt');
    ctx.llm.push(replies.question('Q?'));
    await request(ctx.app).post('/api/interviews').set(auth).send({ targetRole: 'SDE', rounds: { hr: 1 } });
    const id = signup.body.user.id;

    expect((await request(ctx.app).delete('/api/me').set(auth).send({ password: 'wrong-password' })).status).toBe(401);
    expect(await User.exists({ _id: id })).toBeTruthy();

    expect((await request(ctx.app).delete('/api/me').set(auth).send({ password: account.password })).status).toBe(204);
    expect(await User.exists({ _id: id })).toBeNull();
    expect(await Resume.countDocuments({ userId: id })).toBe(0);
    expect(await Interview.countDocuments({ userId: id })).toBe(0);
    expect((await request(ctx.app).post('/api/auth/login').send(account)).status).toBe(401);
  });
});
