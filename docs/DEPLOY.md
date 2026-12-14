# Deploying Fluke

Plan: MongoDB Atlas (database), Render (API and static site), a hosted model (Hugging Face or any OpenAI-compatible provider).
`render.yaml` in the repo root describes both Render services. **It is untested**, so read each field against Render's current docs before relying on it.

## 1. Before you start
- Run `npm test` in `backend/`. This includes the integration tests, which only run where MongoDB is available.
- Run `npm run eval -- --quick` against the model you will deploy. See `backend/evals/README.md` for what the numbers mean.
- Check that you may use your paid question sheets as model input. Users never see them, but the licence may still matter.

## 2. Database (Atlas)
1. Create a free cluster and a database user.
2. Network access: Render's free tier has no fixed IP, so you will need to allow `0.0.0.0/0`. Make the database password strong, because the password is then the only protection.
3. Copy the connection string and use a database name such as `fluke_app`.

## 3. Model
Ollama will not run on free hosting. Use `LLM_PROVIDER=openai-compatible` with `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`.
- Hugging Face Inference Providers and most hosted APIs speak this format. Check the provider's base URL in its docs.
- If the provider rejects JSON mode, set `LLM_JSON_MODE=false`. The repair-and-retry loop still validates every reply.
- Free-tier memory is small, so use `EMBEDDINGS_PROVIDER=hf-api` and `STT_PROVIDER=hf-api` (needs `HF_TOKEN`). `hf-local` downloads models and will run out of memory.
- The `hf-api` URLs (router.huggingface.co/hf-inference/models) were never tested against the live service. Test one embedding call and one transcription before launch.

## 4. API service
Set these in Render (see the table). In production the server refuses to start if `MONGO_URI` or `CORS_ORIGIN` points at localhost, or if the admin settings are weak.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas string |
| `CORS_ORIGIN` | exact frontend URL, no trailing slash |
| `JWT_SECRET` | 32+ random characters |
| `ADMIN_PATH` | secret route name, 6-40 chars of a-z, 0-9, `-` |
| `ADMIN_PASSWORD` | 16+ characters |
| `ADMIN_JWT_SECRET` | 32+ characters, different from `JWT_SECRET` |
| `LLM_*`, `HF_TOKEN`, `YOUTUBE_API_KEY` | as in `.env.example` |
| `TRUST_PROXY` | leave unset; defaults to 1 behind Render's proxy, so rate limits see real client IPs |

## 5. Frontend
Build variables (they are baked in at build time, so rebuild after changing them):
- `VITE_API_URL` = `https://<your-api>.onrender.com/api`
- `VITE_ADMIN_PATH` = the same value as `ADMIN_PATH`

The rewrite `/* → /index.html` is required so refreshing `/roadmap` does not return the host's own 404. `public/_redirects` and `vercel.json` cover Netlify/Render and Vercel.

## 6. Check it works
- `GET <api>/api/health` returns ok. `GET <api>/api/status` shows `db: true` and `llm: true`.
- Sign up, upload a resume, run a short interview, finish it, delete the account.
- Open a made-up URL and see the 404 page.
- Stop the model (or set a bad key) during an interview. The "interviewer went quiet" page should appear, then clear by itself once `/api/status` reports `llm: true`.
- Open the admin path, upload one notes file, and confirm the status moves from processing to ready.

## 7. Known limits
- Free Render services sleep after inactivity, so the first request can take about a minute. The offline page will show while it wakes, then clear itself.
- Uploads are processed in the background. If the server restarts mid-upload the note is marked failed at next start and can be re-uploaded.
- No password reset, email verification or per-answer time limit yet.
