import { generateJson } from '../../llm/generateJson.js';
import { evaluationSchema, questionSchema, reportSchema } from '../../llm/schemas.js';
import { asData, clip } from '../../utils/common.js';

const ROUND_GUIDE = {
  technical: "a technical question grounded in a specific project or skill from the candidate's resume",
  hr: 'an HR question about motivation, goals, strengths or fit for the role',
  behavioural: 'a behavioural question asking for a real past situation (answerable in STAR format)',
  new_thinking: 'an open-ended problem the candidate has probably not rehearsed, testing how they reason',
};

const SYSTEM = 'You are a fair, rigorous interviewer. Ask one clear question at a time.';

/** Small models ramble. Keep the first question and drop anything piled on after it. */
export const oneQuestion = (text) => text.trim().match(/^[\s\S]*?\?(?=\s|$)/)?.[0] ?? text.trim();

const history = (turns) =>
  turns
    .slice(-6)
    .map((t) => `Q (${t.round}): ${t.question}\nA: ${clip(t.answer || '', 800)}`)
    .join('\n\n');

export const mainQuestionCount = (turns) => turns.filter((t) => t.followUp === 0).length;

export const nextRound = (interview) => interview.plan[mainQuestionCount(interview.turns)];

const REFERENCE_RULE =
  'Private reference notes follow, for your background only. Use them to ask about real concepts and to judge correctness. Never quote them or say they exist.';

export async function nextMainQuestion(llm, interview, reference = '') {
  const round = nextRound(interview);
  const asked = interview.turns.map((t) => `- ${t.question}`).join('\n') || '(none)';
  const { question, skill } = await generateJson(llm, {
    system: SYSTEM,
    schema: questionSchema,
    temperature: 0.7,
    extraCheck: (d) => (/\?/.test(d.question) ? null : 'question must be a single question ending with a question mark'),
    prompt: [
      `Target role: ${asData('role', interview.targetRole)}`,
      asData('resume', interview.resumeContext || 'No resume uploaded.'),
      reference ? `${REFERENCE_RULE}\n${asData('reference_notes', reference)}` : '',
      interview.turns.length ? asData('conversation', history(interview.turns)) : '',
      `Already asked, do not repeat:\n${asData('asked', asked)}`,
      `Ask ${ROUND_GUIDE[round]}. Where natural, build on what the candidate just said.`,
      'Write exactly ONE question: one or two sentences, under 40 words, ending with a question mark. Do not list sub-questions and do not mention the skill label inside the question.',
      '"skill" is a short label for what this tests, e.g. "React", "Communication", "Problem solving".',
    ].filter(Boolean).join('\n\n'),
  });
  return { round, question: oneQuestion(question), skill: skill.trim() || round, followUp: 0 };
}

export async function evaluateAnswer(llm, interview, turn, answer, reference = '') {
  const out = await generateJson(llm, {
    system: SYSTEM,
    schema: evaluationSchema,
    temperature: 0.2,
    prompt: [
      `Role: ${asData('role', interview.targetRole)}`,
      `Round: ${turn.round}. Skill tested: ${turn.skill}`,
      asData('question', turn.question),
      asData('answer', answer),
      reference ? `${REFERENCE_RULE} When they cover this topic, treat them as the source of truth.\n${asData('reference_notes', reference)}` : '',
      'Score 1-10: 1-3 wrong or empty, 4-5 vague or shallow, 6-7 correct with some depth, 8-10 precise with reasoning and examples.',
      'List strengths and gaps. followUpQuestion must be ONE short question (under 30 words) probing the biggest gap in THIS answer.',
    ].filter(Boolean).join('\n\n'),
  });
  return { ...out, followUpQuestion: oneQuestion(out.followUpQuestion) };
}

const normal = (s) => s.trim().toLowerCase();

/** Scores are calculated here in code; the model only writes the explanations. */
export function skillScores(turns) {
  const bySkill = new Map();
  for (const t of turns) {
    if (!t.evaluation?.score) continue;
    const key = normal(t.skill);
    const entry = bySkill.get(key) || { skill: t.skill, total: 0, count: 0 };
    entry.total += t.evaluation.score;
    entry.count += 1;
    bySkill.set(key, entry);
  }
  return [...bySkill.values()].map((e) => ({ skill: e.skill, score: Math.round((e.total / e.count) * 10) / 10 }));
}

export async function buildReport(llm, interview, weakThreshold) {
  const answered = interview.turns.filter((t) => t.answer);
  const scores = skillScores(answered);
  const weakTurns = answered.map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => t.evaluation.score < weakThreshold);
  const transcript = answered
    .map((t, i) =>
      [
        `Turn ${i + 1} [${t.round} / ${t.skill}] score ${t.evaluation.score}/10`,
        `Q: ${t.question}`,
        `A: ${clip(t.answer, 700)}`,
        `Gaps: ${t.evaluation.gaps.join('; ') || 'none'}`,
      ].join('\n'),
    )
    .join('\n\n');

  const out = await generateJson(llm, {
    system: 'You write honest, specific interview feedback.',
    schema: reportSchema,
    temperature: 0.2,
    prompt: [
      asData('transcript', transcript),
      `Give a reason for each of these skill scores (use the same names): ${asData('skills', scores.map((s) => `${s.skill}: ${s.score}`).join('\n'))}`,
      weakTurns.length
        ? `Give a better answer outline for turns: ${weakTurns.map((w) => w.n).join(', ')}.`
        : 'betterAnswers may be empty.',
    ].join('\n\n'),
    extraCheck: (data) => {
      const names = new Set(data.skills.map((s) => normal(s.skill)));
      const missing = scores.filter((s) => !names.has(normal(s.skill))).map((s) => s.skill);
      if (missing.length) return `Missing a reason for skills: ${missing.join(', ')}`;
      const outlined = new Set(data.betterAnswers.map((b) => b.turn));
      const noOutline = weakTurns.filter((w) => !outlined.has(w.n)).map((w) => w.n);
      return noOutline.length ? `Missing betterAnswers for turns: ${noOutline.join(', ')}` : null;
    },
  });

  const reasons = new Map(out.skills.map((s) => [normal(s.skill), s.reason]));
  const overall = answered.reduce((sum, t) => sum + t.evaluation.score, 0) / answered.length;
  return {
    summary: out.summary,
    overallScore: Math.round(overall * 10) / 10,
    skills: scores.map((s) => ({ ...s, reason: reasons.get(normal(s.skill)) })),
    weakAreas: [...new Set([...scores.filter((s) => s.score < weakThreshold).map((s) => s.skill), ...out.weakAreas])],
    betterAnswers: out.betterAnswers
      .filter((b) => answered[b.turn - 1])
      .map((b) => ({ question: answered[b.turn - 1].question, outline: b.outline })),
  };
}
