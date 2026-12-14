/** A scripted stand-in for the model: each call takes the next queued reply. */
export function fakeLlm() {
  const queue = [];
  const calls = [];
  return {
    name: 'fake',
    model: 'fake-model',
    calls,
    queue,
    push(...replies) {
      queue.push(...replies);
      return this;
    },
    reset() {
      queue.length = 0;
      calls.length = 0;
    },
    async chat(request) {
      calls.push(structuredClone(request));
      if (!queue.length) throw new Error('fakeLlm: no reply queued');
      const next = queue.shift();
      if (next instanceof Error) throw next;
      return typeof next === 'string' ? next : JSON.stringify(next);
    },
  };
}

export const replies = {
  resume: {
    summary: 'MERN developer',
    skills: ['React', 'Node.js'],
    projects: [{ name: 'Scar', description: 'Inventory sync', technologies: ['MongoDB'] }],
    experience: [],
    education: ['B.E.'],
  },
  question: (question, skill = 'React') => ({ question, skill }),
  evaluation: (score) => ({
    score,
    strengths: ['clear'],
    gaps: score < 6 ? ['no depth'] : [],
    followUpQuestion: 'Can you explain that in more detail?',
  }),
};
