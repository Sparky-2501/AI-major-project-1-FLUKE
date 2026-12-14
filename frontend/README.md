# Fluke frontend

React + Vite. It calls the backend through the `/api` proxy in `vite.config.js`.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173  (backend must run on port 5000)
npm run build      # production build in dist/
```

Deployed with the backend on another address? Create `.env` with `VITE_API_URL=https://your-api/api`
and set the backend's `CORS_ORIGIN` to the frontend address.

## Where to change things
| Change | Edit |
|---|---|
| Colours, fonts, spacing | tokens at the top of `src/styles.css` |
| The dot-field backdrop | `src/components/SonarField.jsx` |
| Page layouts | `src/pages/*.jsx` |
| Shared pieces (rings, bars, buttons) | `src/components/ui.jsx` |
| API calls and the token | `src/api.js` |

Animations use the `motion` library and switch off automatically when the OS asks for reduced motion.
The camera preview stays in the browser; only the audio recording is sent, as a WAV, for transcription.

## Admin page
Set `VITE_ADMIN_PATH` in `frontend/.env` (same value as `ADMIN_PATH` in the backend) and restart `npm run dev`. The page lives at `/<that path>` and nothing links to it.
