import { describe, expect, it } from 'vitest';
import { runSuite, verdicts } from '../../evals/suite.js';

/** A fake model that answers by the shape of the schema it was given. */
const smartModel = {
  name: 'fake',
  model: 'fake',
  async chat({ schema, messages }) {
    const keys = Object.keys(schema.properties);
    const last = messages.at(-1).content;
    if (keys.includes('summary') && keys.includes('projects')) {
      return JSON.stringify({ summary: 's', skills: ['React', 'Node.js'], projects: [], experience: [], education: [] });
    }
    if (keys.includes('followUpQuestion')) {
      const strong = last.includes('version field');
      const score = strong ? 9 : last.includes('favourite colour') ? 1 : last.includes('do not remember') ? 2 : last.includes('entire database') ? 3 : 5;
      return JSON.stringify({ score, strengths: [], gaps: [], followUpQuestion: 'Which one?' });
    }
    if (keys.includes('working')) return JSON.stringify({ working: 'w', answerIndex: 1, flawed: false });
    return JSON.stringify({ question: 'Explain how you handled concurrent writes in Scar?', skill: 'MongoDB' });
  },
};

describe('evaluation suite', () => {
  it('scores a well-behaved model well and reports every metric', async () => {
    const { metrics, counts } = await runSuite(smartModel, { repeats: 2, solveCount: 6 });
    expect(metrics.schemaFirstTryPercent).toBe(100);
    expect(metrics.resumeInventedSkillsPercent).toBe(0);
    expect(metrics.scoringChecksPassedPercent).toBe(100);
    expect(metrics.scoreOrderingCorrect).toBe(true);
    expect(metrics.questionWellFormedPercent).toBe(100);
    expect(counts.calls).toBeGreaterThan(10);
    expect(verdicts(metrics).find((v) => v.key === 'schemaFirstTryPercent').pass).toBe(true);
  });

  it('catches a model that makes things up, scores everything the same, and breaks the format', async () => {
    const bad = {
      ...smartModel,
      async chat(req) {
        const keys = Object.keys(req.schema.properties);
        if (keys.includes('summary') && keys.includes('projects')) {
          return JSON.stringify({ summary: 's', skills: ['Kubernetes', 'Rust'], projects: [], experience: [], education: [] });
        }
        if (keys.includes('followUpQuestion')) return JSON.stringify({ score: 8, strengths: [], gaps: [], followUpQuestion: 'x' });
        return 'sorry, I cannot do that';
      },
    };
    const { metrics } = await runSuite(bad, { repeats: 2, solveCount: 4 });
    expect(metrics.resumeInventedSkillsPercent).toBe(100);
    expect(metrics.scoreOrderingCorrect).toBe(false);
    expect(metrics.scoringChecksPassedPercent).toBeLessThan(50);
    expect(metrics.schemaAfterRepairPercent).toBeLessThan(100);
    expect(verdicts(metrics).some((v) => !v.pass)).toBe(true);
  });

  it('reports an unreachable model instead of crashing', async () => {
    const down = { name: 'x', model: 'x', chat: async () => { throw Object.assign(new Error('offline'), { code: 'ai_unavailable' }); } };
    const { problems } = await runSuite(down, { repeats: 1, solveCount: 2 });
    expect(problems[0]).toContain('offline');
  });
});
