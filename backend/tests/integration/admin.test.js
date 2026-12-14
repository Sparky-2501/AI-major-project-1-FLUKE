import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { signup, startTestApp } from '../helpers/app.js';
import { Note, NoteChunk } from '../../src/modules/admin/note.model.js';

const env = { ADMIN_PATH: 'backstage-9x', ADMIN_PASSWORD: 'a-long-admin-password', ADMIN_JWT_SECRET: 'y'.repeat(40) };
let ctx;
let admin;

beforeAll(async () => {
  ctx = await startTestApp({ embeddings: { embed: async (t) => [t.length, 1, 2] } }, env);
  const res = await request(ctx.app).post('/api/backstage-9x/login').send({ password: env.ADMIN_PASSWORD });
  admin = { Authorization: `Bearer ${res.body.token}` };
});
afterAll(() => ctx.stop());

const notes = Buffer.from(Array.from({ length: 12 }, (_, i) => `Normalisation point ${i}. ${'text '.repeat(60)}`).join('\n\n'));
const upload = (subject = 'dbms') =>
  request(ctx.app).post('/api/backstage-9x/notes').set(admin).field('subject', subject).field('title', 'My DBMS notes').attach('file', notes, 'dbms.txt');

async function untilReady(id) {
  for (let i = 0; i < 50; i += 1) {
    const list = await request(ctx.app).get('/api/backstage-9x/notes').set(admin);
    const note = list.body.notes.find((n) => n.id === id);
    if (note.status !== 'processing') return note;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('note never finished');
}

describe('notes upload', () => {
  it('chunks, embeds and stores notes, and never returns their text', async () => {
    const res = await upload();
    expect(res.status).toBe(202);
    const note = await untilReady(res.body.id);
    expect(note).toMatchObject({ status: 'ready', embedded: true, subject: 'dbms' });
    expect(await NoteChunk.countDocuments({ noteId: res.body.id })).toBe(note.chunkCount);
    const chunk = await NoteChunk.findOne({ noteId: res.body.id }).select('+embedding');
    expect(chunk.embedding).toHaveLength(3);

    const listing = JSON.stringify((await request(ctx.app).get('/api/backstage-9x/notes').set(admin)).body);
    expect(listing).not.toContain('Normalisation point');
  });

  it('rejects an unknown subject, a missing file and a user token', async () => {
    expect((await upload('astrology')).status).toBe(400);
    expect((await request(ctx.app).post('/api/backstage-9x/notes').set(admin).field('subject', 'os')).status).toBe(400);
    const user = await signup(ctx.app);
    expect((await request(ctx.app).get('/api/backstage-9x/notes').set(user)).status).toBe(401);
  });

  it('deletes a note together with its chunks', async () => {
    const note = await untilReady((await upload('os')).body.id);
    expect((await request(ctx.app).delete(`/api/backstage-9x/notes/${note.id}`).set(admin)).status).toBe(204);
    expect(await Note.exists({ _id: note.id })).toBeNull();
    expect(await NoteChunk.countDocuments({ noteId: note.id })).toBe(0);
  });
});
