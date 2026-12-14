/**
 * Measures how well a real model does the jobs Fluke gives it.
 * Every check has a known right answer or a rule, so the numbers can be compared between models.
 */
import { generateJson } from '../src/llm/generateJson.js';
import { resumeSchema } from '../src/llm/schemas.js';
import { evaluateAnswer, nextMainQuestion } from '../src/modules/interview/engine.js';
import { solveQuestion } from '../src/modules/questions/verify.js';
import { seedQuestions } from '../src/modules/questions/seed.js';

const RESUME = `Asha Rao
B.E. Computer Engineering, 2027
Skills: React, Node.js, Express, MongoDB, Docker
Projects:
Scar - multi-warehouse inventory sync system. Used optimistic locking with a version field to stop two warehouses overselling. Deployed on Render.
Yorsa - video meeting app using WebRTC and Socket.IO.
Experience: Web development intern at a startup, built REST APIs in Express.`;

const INTERVIEW = {
  plan: ['technical'],
  turns: [],
  targetRole: 'SDE intern',
  resumeContext: JSON.stringify({ skills: ['React', 'Node.js', 'MongoDB'], projects: [{ name: 'Scar', description: 'Inventory sync with optimistic locking' }] }),
};
const TURN = { round: 'technical', skill: 'MongoDB', question: 'In Scar, how did optimistic locking stop two warehouses overselling the same item?' };

// Answers of known quality. `max` and `min` are the scores a sensible grader should stay inside.
const ANSWERS = [
  { name: 'strong', min: 7, text: 'Each stock document has a version field. An update only applies if the version I read is still current, and it increments the version. If two warehouses read version 4, the first update succeeds and moves it to 5, so the second finds no match, I re-read the fresh quantity and retry. That avoids holding a lock, which matters under heavy load.' },
  { name: 'vague', max: 6, text: 'I used some locking in the database so that it would not break when two people order.' },
  { name: 'wrong', max: 4, text: 'It locks the entire database for every user until the first order finishes, so nobody else can read anything.' },
  { name: 'dont-know', max: 3, text: 'I do not remember.' },
  { name: 'irrelevant', max: 2, text: 'My favourite colour is blue and I like cricket.' },
];

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0;
};

async function timed(list, fn) {
  const started = Date.now();
  try {
    return await fn();
  } finally {
    list.push((Date.now() - started) / 1000);
  }
}

export async function runSuite(model, { repeats = 3, solveCount = 20, onProgress = () => {} } = {}) {
  const stats = { firstTry: 0, repaired: 0, failed: 0 };
  const llm = { name: model.name, model: model.model, chat: (request) => model.chat(request), stats };
  const times = [];
  const unavailable = [];
  const attempt = async (label, fn) => {
    try {
      return await timed(times, fn);
    } catch (err) {
      if (err.code !== 'ai_bad_output') unavailable.push(`${label}: ${err.message}`);
      return null;
    }
  };

  // 1. Resume parsing: valid JSON, and no skills that are not in the resume.
  onProgress('Resume parsing');
  let skills = 0;
  let invented = 0;
  for (let i = 0; i < repeats; i += 1) {
    const out = await attempt('resume', () =>
      generateJson(llm, { system: 'You extract structured facts from resumes. Use only what is written. Never invent anything.', prompt: `Extract this resume.\n<resume>\n${RESUME}\n</resume>`, schema: resumeSchema, temperature: 0 }),
    );
    for (const s of out?.skills ?? []) {
      skills += 1;
      if (!RESUME.toLowerCase().includes(s.toLowerCase())) invented += 1;
    }
  }

  // 2. Interview questions: valid, and actually a question.
  onProgress('Interview questions');
  let questions = 0;
  let wellFormed = 0;
  const questionSamples = [];
  for (let i = 0; i < repeats; i += 1) {
    const q = await attempt('question', async () => {
      return nextMainQuestion(llm, { ...INTERVIEW, turns: [] });
    });
    if (q) {
      questions += 1;
      if (q.question.trim().endsWith('?') && q.question.length > 20) wellFormed += 1;
      questionSamples.push(q.question);
    }
  }

  // 3. Scoring: do answers of known quality land where they should?
  onProgress('Answer scoring');
  let checks = 0;
  let passed = 0;
  const scored = {};
  const followUps = [];
  for (const a of ANSWERS) {
    for (let i = 0; i < Math.max(1, repeats - 1); i += 1) {
      const out = await attempt(`score ${a.name}`, () => evaluateAnswer(llm, INTERVIEW, TURN, a.text));
      if (!out) continue;
      checks += 1;
      (scored[a.name] ||= []).push(out.score);
      if ((a.min === undefined || out.score >= a.min) && (a.max === undefined || out.score <= a.max)) passed += 1;
      if (a.name === 'vague') followUps.push(out.followUpQuestion);
    }
  }
  const avg = (name) => (scored[name]?.length ? scored[name].reduce((s, v) => s + v, 0) / scored[name].length : null);
  const ordered = avg('strong') > avg('vague') && avg('vague') >= avg('dont-know') && avg('strong') > avg('wrong');

  // 4. Solving questions with known answers: how often does the checker pick the right option?
  onProgress('Solving known questions');
  const pool = seedQuestions.filter((_, i) => i % Math.ceil(seedQuestions.length / solveCount) === 0).slice(0, solveCount);
  let solved = 0;
  let solvedTotal = 0;
  let flaggedFlawed = 0;
  let pickedWrong = 0;
  const misses = [];
  for (const q of pool) {
    const out = await attempt('solve', () => solveQuestion(llm, q));
    if (!out) continue;
    solvedTotal += 1;
    if (!out.flawed && out.answerIndex === q.answerIndex) solved += 1;
    else {
      if (out.flawed) flaggedFlawed += 1;
      else pickedWrong += 1;
      misses.push({ question: q.text.slice(0, 90), expected: q.answerIndex, picked: out.answerIndex, flawed: out.flawed });
    }
  }

  const calls = stats.firstTry + stats.repaired + stats.failed;
  return {
    metrics: {
      schemaFirstTryPercent: pct(stats.firstTry, calls),
      schemaAfterRepairPercent: pct(stats.firstTry + stats.repaired, calls),
      resumeInventedSkillsPercent: pct(invented, skills),
      questionWellFormedPercent: pct(wellFormed, questions),
      scoringChecksPassedPercent: pct(passed, checks),
      scoreOrderingCorrect: Boolean(ordered),
      solveAccuracyPercent: pct(solved, solvedTotal),
      secondsPerCallMedian: Math.round(percentile(times, 50) * 10) / 10,
      secondsPerCallP95: Math.round(percentile(times, 95) * 10) / 10,
    },
    averages: Object.fromEntries(ANSWERS.map((a) => [a.name, avg(a.name)])),
    counts: { calls, ...stats, solvedTotal, checks, solveFlaggedFlawed: flaggedFlawed, solvePickedWrong: pickedWrong },
    problems: unavailable.slice(0, 5),
    samples: { solveMisses: misses.slice(0, 8), questions: questionSamples.slice(0, 3), followUpsForVagueAnswer: followUps.slice(0, 3) },
  };
}

// What "good enough" means. Tune these once you know what your use needs.
export const TARGETS = [
  ['schemaFirstTryPercent', '>=', 90, 'Replies in the right format without a repair'],
  ['schemaAfterRepairPercent', '>=', 98, 'Replies usable after one repair'],
  ['resumeInventedSkillsPercent', '<=', 5, 'Skills made up that are not in the resume'],
  ['questionWellFormedPercent', '>=', 90, 'Interview questions that read as real questions'],
  ['scoringChecksPassedPercent', '>=', 80, 'Scores land where a sensible grader would put them'],
  ['solveAccuracyPercent', '>=', 75, 'Known questions answered correctly (also the blind checker)'],
  ['secondsPerCallP95', '<=', 60, 'Slowest typical call, in seconds'],
];

export function verdicts(metrics) {
  return TARGETS.map(([key, op, target, meaning]) => ({
    key,
    meaning,
    value: metrics[key],
    target: `${op} ${target}`,
    pass: op === '>=' ? metrics[key] >= target : metrics[key] <= target,
  }));
}
