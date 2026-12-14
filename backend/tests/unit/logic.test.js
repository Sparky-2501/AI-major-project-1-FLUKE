import { describe, expect, it } from 'vitest';
import { addMonths, checkPlan, progress, scheduleMonths } from '../../src/modules/roadmap/schedule.js';
import { skillScores } from '../../src/modules/interview/engine.js';
import { extractResumeText } from '../../src/modules/resume/extractText.js';
import { loadConfig } from '../../src/config.js';

const month = (hours) => ({ title: 't', focus: 'f', tasks: hours.map((h) => ({ estimatedHours: h })) });

describe('roadmap scheduling', () => {
  it('clamps month ends', () => {
    expect(addMonths(new Date('2027-01-31T00:00:00Z'), 1).toISOString()).toContain('2027-02-28');
  });

  it('spreads due dates by effort and tracks progress', () => {
    const [m] = scheduleMonths([month([10, 30])], new Date('2027-01-01T00:00:00Z'));
    expect(m.tasks[0].dueDate < m.tasks[1].dueDate).toBe(true);
    expect(m.tasks[1].dueDate.getTime()).toBe(m.endDate.getTime());
    m.tasks[1].status = 'done';
    expect(progress([m], new Date('2027-03-01'))).toMatchObject({ percent: 75, doneTasks: 1, overdueTasks: 1 });
  });

  it('rejects the wrong month count or too many hours', () => {
    expect(checkPlan({ months: [month([1, 1])] }, 2, 10)).toContain('exactly 2');
    expect(checkPlan({ months: [month([40, 40])] }, 1, 10)).toContain('limit');
    expect(checkPlan({ months: [month([20, 20])] }, 1, 10)).toBeNull();
  });
});

describe('interview skill scores', () => {
  it('averages per skill, ignoring case', () => {
    const turn = (skill, score) => ({ skill, evaluation: { score } });
    expect(skillScores([turn('React', 4), turn('react', 7), turn('SQL', 9)])).toEqual([
      { skill: 'React', score: 5.5 },
      { skill: 'SQL', score: 9 },
    ]);
  });
});

describe('resume text', () => {
  it('reads plain text and refuses nearly empty files', async () => {
    await expect(extractResumeText(Buffer.from('React developer. '.repeat(10)))).resolves.toContain('React');
    await expect(extractResumeText(Buffer.from('hi'))).rejects.toMatchObject({ status: 422 });
  });
});

describe('config', () => {
  it('refuses to start without a strong secret', () => {
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
  });
});

import { oneQuestion } from '../../src/modules/interview/engine.js';
describe('oneQuestion', () => {
  it('keeps only the first question', () => {
    expect(oneQuestion('How did you lock stock? Also, what modules? And why?')).toBe('How did you lock stock?');
  });
  it('leaves a ? inside code alone and returns text without a question mark unchanged', () => {
    expect(oneQuestion('What does a?b:c return? Explain.')).toBe('What does a?b:c return?');
    expect(oneQuestion('Tell me about Scar')).toBe('Tell me about Scar');
  });
});
