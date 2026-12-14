// JSON schemas for every kind of LLM output.
const str = (maxLength = 600) => ({ type: 'string', minLength: 1, maxLength });
const list = (items, minItems = 0, maxItems = 20) => ({ type: 'array', items, minItems, maxItems });
const obj = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

export const resumeSchema = obj({
  summary: str(800),
  skills: list(str(80), 0, 60),
  projects: list(obj({ name: str(150), description: str(600), technologies: list(str(60), 0, 20) }), 0, 12),
  experience: list(obj({ role: str(120), organisation: str(120), details: str(600) }), 0, 12),
  education: list(str(200), 0, 8),
});

export const questionSchema = obj({ question: str(600), skill: str(60) });

export const evaluationSchema = obj({
  score: { type: 'integer', minimum: 1, maximum: 10 },
  strengths: list(str(300), 0, 5),
  gaps: list(str(300), 0, 5),
  followUpQuestion: str(600),
});

export const reportSchema = obj({
  summary: str(1500),
  skills: list(obj({ skill: str(60), reason: str(600) }), 1, 20),
  weakAreas: list(str(200), 0, 10),
  betterAnswers: list(obj({ turn: { type: 'integer' }, outline: list(str(300), 2, 8) }), 0, 20),
});

export const roadmapSchema = obj({
  months: list(
    obj({
      title: str(120),
      focus: str(400),
      tasks: list(
        obj({
          title: str(150),
          description: str(500),
          type: { type: 'string', enum: ['learn', 'practice', 'project', 'mock', 'revise'] },
          estimatedHours: { type: 'number', minimum: 0.5, maximum: 80 },
        }),
        2,
        10,
      ),
    }),
    1,
    12,
  ),
});

export const mcqBatchSchema = obj({
  questions: list(
    obj({
      text: str(900),
      options: list(str(300), 4, 4),
      answerIndex: { type: 'integer', minimum: 0, maximum: 3 },
      explanation: str(900),
    }),
    1,
    10,
  ),
});

export const solveSchema = obj({
  working: str(1500),
  answerIndex: { type: 'integer', minimum: 0, maximum: 3 },
  flawed: { type: 'boolean' },
});
