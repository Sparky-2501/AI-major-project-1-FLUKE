# Fluke backend

AI interview preparation API: Node + Express, MongoDB, JWT, Ollama, Hugging Face.

## 1. Setup

Needs Node 22.12 or newer, MongoDB (local Community Server or a free Atlas cluster) and [Ollama](https://ollama.com/download).

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # paste into JWT_SECRET
ollama pull qwen2.5:7b      # about 8 GB RAM; on a smaller machine use qwen2.5:3b and set LLM_MODEL
npm run check               # PASS / FAIL for MongoDB, the model, Hugging Face
npm test                    # all tests
npm run dev                 # http://localhost:5000/api/health
```

If Ollama is not already running as an app, start `ollama serve` in another terminal.

## 2. Tests

| Command | What it runs | Needs |
|---|---|---|
| `npm run test:unit` | logic, providers, generators, routes without data | nothing |
| `npm run test:db` | full flows for all four phases | MongoDB |
| `npm test` | both | MongoDB |

By default the database tests download a temporary MongoDB the first time. To use your own instead, set
`MONGO_URI_TEST` (that database gets **wiped**):

```bash
MONGO_URI_TEST=mongodb://127.0.0.1:27017/fluke_test npm run test:db          # macOS / Linux
$env:MONGO_URI_TEST="mongodb://127.0.0.1:27017/fluke_test"; npm run test:db  # PowerShell
```

Tests use a fake model, so they check the app's logic, not the quality of Ollama's answers.

## 3. Hugging Face

Three independent options. Start with everything set to `none` and add one at a time.

### A. Use a Hugging Face LLM inside Ollama
Any GGUF model on the Hub can be pulled directly
([docs](https://huggingface.co/docs/hub/en/ollama)):

```bash
ollama pull hf.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q8_0
```
then in `.env`: `LLM_MODEL=hf.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q8_0`. No code change.

### B. Run models inside Node (free, offline after the first download)
```
EMBEDDINGS_PROVIDER=hf-local     # default model Xenova/all-MiniLM-L6-v2 (rejects near-duplicate questions)
STT_PROVIDER=hf-local            # default model Xenova/whisper-base.en (speech to text)
```
Uses `@huggingface/transformers`. `hf-local` speech-to-text accepts **16-bit WAV only**.

### C. Call Hugging Face's hosted API
Create a token with the "Inference Providers" permission, then:
```
HF_TOKEN=hf_...
EMBEDDINGS_PROVIDER=hf-api
STT_PROVIDER=hf-api
```
Free usage is limited; check your account's quota.

### Hosted LLM for deployment
```
LLM_PROVIDER=openai-compatible
LLM_BASE_URL=https://router.huggingface.co/v1     # or any compatible host
LLM_API_KEY=...
LLM_MODEL=<model id from that host>
```

### Testing speech-to-text
Get a token from `/api/auth/login`, record a short WAV, then:
```bash
curl -X POST http://localhost:5000/api/speech/transcribe \
  -H "Authorization: Bearer <token>" -F "audio=@sample.wav;type=audio/wav"
```

## 4. Database

One MongoDB for every part, one collection per concern:

| Part | Collection | Notes |
|---|---|---|
| Accounts | `users` | bcrypt hashes |
| Resume | `resumes` | text and parsed fields; the file itself is not kept |
| Interview | `interviews` | turns, scores, report |
| Roadmap | `roadmaps` | months and tasks |
| Questions | `questions` | computed, seed and checked LLM questions |
| Mock exams | `examattempts` | snapshot of questions, server-side deadline |
| Content | `contentcaches` | expires after 24 hours |

The data is document shaped and read per user, so a second database would add setup without a benefit now.
Uploaded notes are in `notes` and `notechunks` (text plus embeddings). No user route reads them.

## 5. API

All routes start with `/api`. Everything except signup, login and health needs `Authorization: Bearer <token>`.

| Method and path | Body / query |
|---|---|
| POST `/auth/signup` | `{name, email, password}` |
| POST `/auth/login` | `{email, password}` |
| GET, PATCH `/me` | `{name?, targetRole?, college?, graduationYear?, hoursPerWeek?, bio?}` |
| POST `/resume` | multipart field `resume` (PDF, DOCX, TXT, max 5 MB) |
| POST `/resume/reparse` · GET, DELETE `/resume` | |
| POST `/interviews` | `{targetRole, rounds?: {technical, hr, behavioural, new_thinking}}` |
| POST `/interviews/:id/answers` | `{turnId, answer, mode?: "text" or "video"}` |
| POST `/interviews/:id/finish` | returns the report |
| GET `/interviews`, `/interviews/:id` | |
| POST `/roadmaps` | `{targetRole, months, hoursPerWeek}` |
| GET `/roadmaps`, `/roadmaps/:id` · DELETE `/roadmaps/:id` | |
| PATCH `/roadmaps/:id/tasks/:taskId` | `{status: "todo", "in_progress" or "done"}` |
| GET `/topics` | topics and levels |
| POST `/exams` | `{kind: "aptitude" or "cs", topics: [], level, count, durationMinutes}` |
| PATCH `/exams/:id/answers` | `{answers: [{index, selected, timeSpentSec?}]}` (autosave) |
| POST `/exams/:id/submit` | optional `{answers}` |
| GET `/exams`, `/exams/:id` | |
| POST `/questions/generate` | `{kind, topic, level, count}` |
| POST `/questions/:id/report` | `{reason}` |
| POST `/speech/transcribe` | multipart field `audio` |
| GET `/content?topic=` | topic defaults to your latest weak area |

## 6. How the main pieces work

- **LLM provider** (`src/llm/index.js`): the app only calls `llm.chat()`.
- **Validation** (`src/llm/generateJson.js`): parse, check the JSON schema and extra rules, one repair, then fail with 502.
- **Interview** (`src/modules/interview/`): score below 6 triggers a follow-up, at most `MAX_FOLLOWUPS` (2).
  Skill scores are averaged in code; the model only writes the reasons.
- **Questions** (`src/modules/questions/`): nine aptitude topics are calculated by code. Model-written
  questions are solved again without the marked answer and kept only if both agree. This lowers the error
  rate but does not prove correctness, so users can report questions (retired after 3 users).
  Set `LLM_VERIFIER_MODEL` to check with a different model.
- **Content** (`src/modules/content/sources.js`): links come only from YouTube, DEV and Hacker News API replies.

## 7. Things to change yourself

| Want to | Edit |
|---|---|
| Change interview style per round | `ROUND_GUIDE` in `interview/engine.js` |
| Add an aptitude topic | `questions/topics.js` and `questions/generators.js` |
| Add CS questions or subjects | `questions/seed.js` and `questions/topics.js` |
| Add notes for training | the hidden admin page (section 8) |
| Add an LLM host | new file in `llm/providers/`, register in `llm/index.js` |

## 8. Hidden admin area (notes for training)

Set three values in `backend/.env`, and the matching path in `frontend/.env`:
```
ADMIN_PATH=your-secret-name        # 6-40 chars: a-z 0-9 -   (also VITE_ADMIN_PATH in frontend/.env)
ADMIN_PASSWORD=<16+ characters>
ADMIN_JWT_SECRET=<32+ characters, different from JWT_SECRET>
```
Restart both servers, then open `http://localhost:5173/your-secret-name`. Enter the password, pick a subject
(DSA, OOP, DBMS, OS, CN, React, JavaScript) and upload PDF, DOCX, MD or TXT notes. Notes are split into pieces,
embedded with the Hugging Face model from `EMBEDDINGS_PROVIDER`, and stored. No page or API for normal users shows them.

The secret name only hides the page; the long password, login rate limit (5 attempts per 15 minutes) and a
separate admin token are the real protection. With `ADMIN_PATH` empty, none of this exists. The frontend
bundle contains the path, so treat the password as the secret, not the path.

### How the notes are used
- **New CS questions:** a few pieces of the subject's notes are shown to the model as private source material. It must write new questions in its own words; any question repeating 10 words in a row from the notes is rejected.
- **Answer check:** the second, blind solve also gets the best-matching notes, and rejects questions that contradict them.
- **Technical interview:** the best-matching notes (score above 0.35) are added privately to the prompt that asks and judges.
- All of this needs `EMBEDDINGS_PROVIDER` set. Without it, notes are stored but not searched.

### Reviewing questions and training data
Admin page, Review questions: **Reported** (users flagged them), **New** (generated, not yet looked at) and **Approved**.
Approve good ones and reject bad ones (rejected questions are retired, never shown again, never regenerated).
**Export approved** downloads a JSONL file for the optional fine-tuning kit in `/training`.

## Hugging Face token
Needed only for `hf-api`. Create it at huggingface.co, Settings, Access Tokens, Fine-grained, tick
"Make calls to Inference Providers". Put it in `backend/.env` as `HF_TOKEN`. Never put it in the frontend.
For `hf-local` no token is needed. Set `EMBEDDINGS_PROVIDER=hf-local` to index notes and to reject generated
CS questions that drift to the wrong subject.

## Known limits
- No password reset or email verification.
- The seed bank is small (3 or fewer per subject and level); larger exams generate more with the model, which is slow on a laptop.
- Difficulty is not auto-tagged; only the subject is checked.
