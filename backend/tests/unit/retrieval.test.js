import { describe, expect, it } from 'vitest';
import { rank, referenceBlock } from '../../src/modules/notes/store.js';
import { copiesSource, generateVerified } from '../../src/modules/questions/verify.js';
import { evaluateAnswer, nextMainQuestion } from '../../src/modules/interview/engine.js';
import { fakeLlm, replies } from '../helpers/fakeLlm.js';

describe('ranking note pieces', () => {
  const rows = [
    { text: 'locking', subject: 'dbms', embedding: [1, 0, 0] },
    { text: 'hooks', subject: 'react', embedding: [0, 1, 0] },
    { text: 'indexes', subject: 'dbms', embedding: [0.8, 0.6, 0] },
    { text: 'no vector', subject: 'dbms' },
  ];
  it('returns the closest pieces above the score floor, best first', () => {
    expect(rank(rows, [1, 0, 0]).map((r) => r.text)).toEqual(['locking', 'indexes']);
  });
  it('can be limited to one subject and to k results', () => {
    expect(rank(rows, [0, 1, 0], { subject: 'react' }).map((r) => r.text)).toEqual(['hooks']);
    expect(rank(rows, [1, 0, 0], { k: 1 })).toHaveLength(1);
    expect(rank(rows, [0, 0, 1])).toEqual([]);
  });
  it('joins hits for a prompt', () => {
    expect(referenceBlock([{ text: 'a' }, { text: 'b' }])).toBe('a\n---\nb');
  });
});

describe('copy guard', () => {
  const note = 'Optimistic locking checks a version field before saving and retries when another writer changed the row first';
  it('catches a long verbatim run and allows a paraphrase', () => {
    expect(copiesSource('It says optimistic locking checks a version field before saving and retries', [note])).toBe(true);
    expect(copiesSource('Which technique compares a revision counter at write time to detect conflicts?', [note])).toBe(false);
  });
});

describe('grounded question generation', () => {
  const mcq = (text) => ({ text, options: ['a', 'b', 'c', 'd'], answerIndex: 1, explanation: 'e' });
  const solve = { working: 'w', answerIndex: 1, flawed: false };
  const source = 'Optimistic locking checks a version field before saving and retries when another writer changed the row first. '.repeat(2);

  it('shows source material, rejects copies, and gives the checker the notes', async () => {
    const llm = fakeLlm().push({
      questions: [mcq('What does a revision counter detect at write time in concurrent updates?'), mcq(`True or false: ${source}`)],
    });
    const verifier = fakeLlm().push(solve);
    const notes = { sample: async () => [source], search: async () => [{ text: 'matching note' }] };
    const out = await generateVerified({ llm, verifier, embeddings: {}, notes }, { kind: 'cs', topic: 'dbms', level: 'easy', count: 2 });

    expect(out).toMatchObject({ grounded: true, copied: 1, rejected: 1 });
    expect(out.accepted).toHaveLength(1);
    expect(llm.calls[0].messages[0].content).toContain('source_material');
    expect(verifier.calls[0].messages[0].content).toContain('matching note');
    expect(verifier.calls[0].system).toContain('source of truth');
  });

  it('works unchanged when there are no notes', async () => {
    const llm = fakeLlm().push({ questions: [mcq('plain')] });
    const verifier = fakeLlm().push(solve);
    const notes = { sample: async () => [], search: async () => [] };
    const out = await generateVerified({ llm, verifier, notes }, { kind: 'cs', topic: 'os', level: 'easy', count: 1 });
    expect(out).toMatchObject({ grounded: false, copied: 0 });
    expect(llm.calls[0].messages[0].content).not.toContain('source_material');
  });
});

describe('interview prompts', () => {
  const interview = { plan: ['technical'], turns: [], targetRole: 'SDE', resumeContext: '{}' };
  it('include private notes only when they are given', async () => {
    const withNotes = fakeLlm().push(replies.question('Q?'));
    await nextMainQuestion(withNotes, interview, 'version field note');
    expect(withNotes.calls[0].messages[0].content).toContain('reference_notes');
    expect(withNotes.calls[0].messages[0].content).toContain('Never quote them');

    const without = fakeLlm().push(replies.question('Q?'));
    await nextMainQuestion(without, interview);
    expect(without.calls[0].messages[0].content).not.toContain('reference_notes');
  });
  it('treat the notes as the source of truth when judging an answer', async () => {
    const llm = fakeLlm().push(replies.evaluation(7));
    await evaluateAnswer(llm, interview, { round: 'technical', skill: 'DB', question: 'Q?' }, 'A', 'note text');
    expect(llm.calls[0].messages[0].content).toContain('source of truth');
  });
});
