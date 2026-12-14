import { describe, expect, it } from 'vitest';
import Ajv from 'ajv';
import { generators } from '../../src/modules/questions/generators.js';
import { LEVELS, TOPICS } from '../../src/modules/questions/topics.js';
import { seedQuestions } from '../../src/modules/questions/seed.js';
import { generateVerified, structuralProblem } from '../../src/modules/questions/verify.js';
import { fakeLlm } from '../helpers/fakeLlm.js';
import { analyse } from '../../src/modules/exams/analyse.js';

const computed = Object.keys(TOPICS.aptitude).filter((t) => TOPICS.aptitude[t].computed);

describe('computed aptitude questions', () => {
  it('has a generator for every computed topic', () => {
    expect(Object.keys(generators).sort()).toEqual(computed.sort());
  });

  it.each(computed)('%s always gives four distinct options and a valid answer', (topic) => {
    for (const level of LEVELS) {
      for (let i = 0; i < 400; i += 1) {
        const q = generators[topic](level);
        expect(new Set(q.options).size, `${q.text} ${q.options}`).toBe(4);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(`${q.text}${q.options}${q.explanation}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(q.options.some((o) => o.startsWith('-'))).toBe(false);
      }
    }
  });

  it('computes correct answers', () => {
    for (let i = 0; i < 100; i += 1) {
      const q = generators.percentages('easy');
      const [, p, base] = q.text.match(/What is (\d+)% of (\d+)/);
      expect(Number(q.options[q.answerIndex])).toBeCloseTo((p * base) / 100);
    }
  });
});

describe('seed questions', () => {
  it('cover every CS subject and level and are well formed', () => {
    for (const topic of Object.keys(TOPICS.cs)) {
      for (const level of LEVELS) {
        expect(seedQuestions.some((q) => q.topic === topic && q.level === level), `${topic} ${level}`).toBe(true);
      }
    }
    for (const q of seedQuestions) {
      expect(structuralProblem(q), q.text).toBeNull();
      expect(q.options[q.answerIndex]).toBeTruthy();
    }
    expect(new Set(seedQuestions.map((q) => q.text)).size).toBe(seedQuestions.length);
  });
});

describe('checking generated questions', () => {
  const mcq = (text, options = ['a', 'b', 'c', 'd']) => ({ text, options, answerIndex: 1, explanation: 'e' });
  const solve = (answerIndex, flawed = false) => ({ working: 'w', answerIndex, flawed });

  it('keeps only questions the checker independently agrees with', async () => {
    const llm = fakeLlm().push({
      questions: [mcq('good'), mcq('wrong key'), mcq('ambiguous'), mcq('dupes', ['a', 'A ', 'c', 'd'])],
    });
    const verifier = fakeLlm().push(solve(1), solve(2), solve(1, true));
    const out = await generateVerified({ llm, verifier }, { kind: 'cs', topic: 'os', level: 'easy', count: 4 });
    expect(out.accepted.map((q) => q.text)).toEqual(['good']);
    expect(out.rejected).toBe(3);
    // the checker never sees which option was marked correct
    expect(JSON.stringify(verifier.calls[0].messages)).not.toContain('answerIndex');
  });
});

describe('exam analysis', () => {
  it('counts correct, wrong and skipped by topic', () => {
    const item = (topic, selected) => ({ topic, level: 'easy', answerIndex: 0, selected });
    const result = analyse([item('os', 0), item('os', 0), item('cn', 1), item('cn', null)], 120);
    expect(result).toMatchObject({ correct: 2, wrong: 1, skipped: 1, scorePercent: 50, accuracyPercent: 67 });
    expect(result.weakTopics).toEqual(['cn']);
    expect(result.averageSecondsPerQuestion).toBe(30);
  });
});
