# Fluke: high-level design

## 1. Purpose
Fluke is a web app where a student prepares for placements in one place: AI mock interviews, a roadmap, timed
aptitude tests, CS fundamentals tests, and curated learning content. The AI runs on a local model during
development and on a hosted model after deployment, behind one interface.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React + Vite app]
    CAM[Camera preview and mic - stay in the browser]
  end
  subgraph Server[Node + Express API]
    AUTH[Auth and profile]
    INT[Interview engine]
    RM[Roadmap]
    EX[Exams and question bank]
    AD[Hidden admin: notes and review]
    CT[Content]
    SP[Speech]
    NS[Notes store: search and sample]
  end
  DB[(MongoDB)]
  LLM[[LLM provider interface]]
  OL[Ollama - local]
  HOST[Hosted model - deployment]
  HF[Hugging Face: embeddings and speech-to-text]
  EXT[YouTube, DEV, Hacker News APIs]

  UI -->|JSON over HTTPS, JWT| Server
  CAM -.audio only.-> SP
  Server --> DB
  INT & RM & EX --> LLM
  LLM --> OL
  LLM -.later.-> HOST
  NS --> HF
  SP --> HF
  AD --> NS
  INT & EX --> NS
  CT --> EXT
```

## 3. Components
| Component | Responsibility |
|---|---|
| React app | All screens, timers, animations, draft saving. Holds no secrets. |
| Auth and profile | Signup, login (bcrypt, JWT), profile used to shape questions and plans. |
| Interview engine | Plans rounds, asks the next question from the previous answer, probes weak answers, writes the report. |
| Roadmap | Model plans the content; code calculates dates and progress. |
| Exams and question bank | Computed aptitude questions, seeded and model-written CS questions, server-side timer, analysis. |
| Notes store | The admin's private notes, split and embedded. Used only inside prompts. |
| Admin | Hidden page: upload notes, review reported questions, export approved ones. |
| LLM interface | One `chat()` call; Ollama and any OpenAI-compatible host plug in behind it. |
| Content | Links only from real API responses. |

## 4. Data stores (one MongoDB)
`users`, `resumes`, `interviews`, `roadmaps`, `questions`, `examattempts`, `notes`, `notechunks`, `contentcaches`.
One database keeps setup simple; every read is per user or per subject, so no second store is needed yet.

## 5. Key decisions and why
| Decision | Reason | Cost |
|---|---|---|
| LLM behind one interface | Swap Ollama for a hosted model without touching features. | Lowest-common-denominator features only. |
| Every model reply checked against a JSON schema, one repair retry | Small models return malformed JSON often. | One extra call on failures. |
| Scores, dates and aptitude answers computed by code | The model is unreliable at arithmetic. | More code. |
| Model-written MCQs re-solved by a second call without the marked answer | Catches many wrong keys cheaply. | Not proof of correctness, so users can report and the admin reviews. |
| Retrieval over fine-tuning for the notes | Works with no GPU and improves with every upload. | Needs an embedding model. |
| Video never leaves the browser | Privacy; only audio is transcribed and then discarded. | Needs microphone permission. |
| Exam deadline enforced on the server | A client timer can be edited. | A few seconds of grace for network delay. |
| Admin page hidden, password only, separate token | Single owner, no user roles needed. | The path is visible in the frontend bundle, so the password carries the security. |

## 6. Security summary
bcrypt (cost 12) passwords; JWT (HS256, 7 days); separate admin secret and 2-hour admin token; rate limits on
auth, AI calls and admin login; per-user ownership checks on every record; uploads held in memory only;
user text always wrapped as data in prompts; helmet and CORS allow-list.

## 7. Deployment view
```mermaid
flowchart LR
  U[User] --> FE[Static frontend host]
  FE --> API[Node API host]
  API --> ATLAS[(MongoDB Atlas)]
  API --> HM[Hosted LLM via Hugging Face or another provider]
  API --> HFE[Hugging Face embeddings and speech-to-text]
```
Ollama cannot run on typical free hosting, so deployment switches `LLM_PROVIDER` to `openai-compatible`. Steps are in [DEPLOY.md](DEPLOY.md).

Failure handling: the API reports its own health at `/api/status`; the frontend shows a dedicated page when the database, the model or the server is down and returns by itself when they recover.

## 8. Limits and next steps
No password reset or email verification. Question quality depends on the model chosen. Fine-tuning is optional
and only worth doing after enough reviewed questions exist (see `training/`).
