# Fluke: low-level design

## 1. Backend layout
```
backend/src/
  config.js            environment, with checks (secrets, admin settings)
  app.js               builds Express from injected dependencies (so tests can inject fakes)
  server.js            real wiring: Ollama, Hugging Face, MongoDB
  llm/                 provider interface, generateJson (validate + repair), schemas
  hf/                  embeddings, speech-to-text, WAV decoding, subject tagger
  middleware/          auth, validation (zod), uploads (memory), errors
  modules/             auth, resume, interview, roadmap, questions, exams, speech, content, notes, admin
```

## 2. The LLM call path
```mermaid
sequenceDiagram
  participant F as Feature
  participant G as generateJson
  participant P as Provider (Ollama or hosted)
  F->>G: system, prompt, JSON schema, optional extra rule
  G->>P: chat (schema sent so the provider can constrain output)
  P-->>G: text
  G->>G: strip fences and think blocks, parse, validate schema, run extra rule
  alt invalid
    G->>P: chat again with the error message (temperature 0)
    P-->>G: text
    G->>G: validate again
  end
  alt still invalid
    G-->>F: 502 error, nothing saved
  else valid
    G-->>F: typed data
  end
```
User-supplied text is wrapped in tags and the system prompt states that tagged text is data, not instructions.

## 3. Data models (main fields)
| Collection | Fields |
|---|---|
| users | name, email (unique), passwordHash (not selected by default), profile{targetRole, college, graduationYear, hoursPerWeek, bio} |
| resumes | userId (unique), fileName, text, parsed |
| interviews | userId, targetRole, resumeContext, plan[rounds], maxFollowUps, turns[{round, skill, question, followUp, answer, mode, evaluation}], status, report. Optimistic concurrency on. |
| roadmaps | userId, months[{title, focus, startDate, endDate, tasks[{title, type, estimatedHours, dueDate, status}]}] |
| questions | kind, topic, level, text, options[4], answerIndex, explanation, source (computed, seed, llm), hash (unique), embedding, status, reviewed, reports[] |
| examattempts | userId, items[copy of each question plus selected and time], startedAt, expiresAt, submittedAt, result |
| notes | subject, title, fileName, chunkCount, status, embedded |
| notechunks | noteId, subject, index, text, embedding |

## 4. Mock interview flow
```mermaid
sequenceDiagram
  participant U as User
  participant A as API
  participant L as LLM
  U->>A: POST /interviews (role, rounds)
  A->>L: first question (resume, plus notes for the technical round)
  A-->>U: question
  loop each answer
    U->>A: POST /answers (turnId, text)
    A->>L: evaluate (score 1-10, gaps, follow-up)
    alt score < 6 and follow-ups left (max 2)
      A->>A: add follow-up turn from this answer's biggest gap
    else more main questions remain
      A->>L: next question using the conversation so far
    else
      A->>A: status = answered
    end
    A->>A: save only after all model calls succeed
    A-->>U: next question (scores hidden)
  end
  U->>A: POST /finish
  A->>A: skill scores averaged in code
  A->>L: reasons and better-answer outlines
  A-->>U: report
```
A failed model call leaves nothing saved, so the same answer can simply be sent again. A turn id check rejects double submits.

## 5. Question bank and exams
- **Computed aptitude (9 topics):** generators produce random numbers, compute the answer and build distractors. No model involved.
- **CS and reasoning questions:** seed bank (52 hand-written) plus model-written questions.
- **Model-written pipeline:** (1) pick source pieces from the admin's notes, if any; (2) generate with a rule to write new wording; (3) structural checks; (4) reject copies (10 words in a row from a note); (5) second model call solves it blind, with matching notes as reference; keep only if it agrees; (6) embedding check rejects questions that clearly belong to another subject; (7) near-duplicates rejected by cosine similarity; (8) stored with a content hash.
- **Reports:** a user can report a question they were given; they never see it again; three reports retire it; the admin can approve or reject.
- **Exam lifecycle:** create (clock starts after questions are ready) → autosave answers → submit or expire; the server grades whatever was saved at the deadline plus 5 seconds of grace; correct answers appear only after submission; questions are copied into the attempt so history stays correct.

## 6. Notes pipeline (admin only)
```mermaid
flowchart LR
  F[PDF, DOCX, MD, TXT] --> X[Extract text from the file bytes]
  X --> C[Split ~900 chars, 150 overlap]
  C --> E[Embed each piece with Hugging Face]
  E --> S[(notechunks)]
  S --> M[In-memory vectors, reloaded after any change]
  M --> Q1[Question generation: sample pieces]
  M --> Q2[Answer check and interview: top 3 matches, score above 0.35]
```
Processing runs after the upload returns, with a status the admin page polls. If it fails, partial chunks are removed.

## 7. API summary
| Area | Routes |
|---|---|
| Auth | POST /auth/signup, /auth/login; GET, PATCH /me; DELETE /me (password required, erases all the user's data) |
| Resume | POST /resume, /resume/reparse; GET, DELETE /resume |
| Interview | POST /interviews; GET /interviews, /interviews/:id; POST /interviews/:id/answers, /finish |
| Roadmap | POST, GET /roadmaps; GET, DELETE /roadmaps/:id; PATCH /roadmaps/:id/tasks/:taskId |
| Tests | GET /topics; POST /exams; GET /exams, /exams/:id; PATCH /exams/:id/answers; POST /exams/:id/submit; POST /questions/:id/report |
| Voice, content | POST /speech/transcribe; GET /content |
| Health | GET /health; GET /status (`{api, db, llm}`, LLM check cached 5 s) |
| Admin (hidden path) | POST /login; GET, POST /notes; DELETE /notes/:id; GET /questions; POST /questions/:id/approve, /reject; GET /export |

## 8. Error handling
Every error carries a `code` the frontend can act on. Validation 400 (field messages). Rate limit 429 `rate_limited`. Unknown route 404 `not_found`. Duplicate signup 409. Wrong owner 404, never 403, so ids cannot be probed.

| Code | Status | Meaning | Frontend page |
|---|---|---|---|
| `db_unavailable` | 503 | MongoDB unreachable or timed out | "Memory banks unreachable" |
| `ai_unavailable` | 503 | Model unreachable or too slow | "The interviewer went quiet" |
| `ai_bad_output` | 502 | Model returned unusable output twice | inline message |
| `server_error` | 500 | Unexpected bug | "Something went wrong" |
| network failure | n/a | API unreachable or host returned HTML | "No signal" |

`api.js` raises a `fluke:fatal` event for the first four kinds and for network failures. `FatalGate` shows a full-screen page over the app, which stays mounted so nothing typed is lost. It polls `/api/status` every 5 s and removes itself when the problem clears; a failed session check is repeated at that moment. A render crash is caught by `ErrorBoundary`; unknown URLs show `NotFound`.

## 9. Testing
Unit tests cover the validation and repair loop, providers, generators, scoring, scheduling, copy guard, ranking and admin auth. Integration tests run the full flows against MongoDB with a scripted fake model, so tests are fast and need no Ollama. Real model quality is measured with the eval suite (`npm run eval`, see `backend/evals/README.md`): schema validity, invented resume skills, question quality, scoring consistency, solve accuracy and latency, each against a target. `npm run check` is a quick connectivity test.
