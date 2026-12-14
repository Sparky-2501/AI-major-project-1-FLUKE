import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../api.js';
import { useAction, useLoad } from '../lib/hooks.js';
import { startRecording } from '../lib/recorder.js';
import { Bar, Button, Notice, Orb, PageHead, Ring, Thinking } from '../components/ui.jsx';
import { ROUND_NAMES } from '../lib/format.js';

/** Types the question out; screen readers get the full text at once. */
function Typed({ text }) {
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLength(text.length);
      return undefined;
    }
    setLength(0);
    const id = setInterval(() => setLength((n) => (n >= text.length ? n : n + 2)), 28);
    return () => clearInterval(id);
  }, [text]);
  return (
    <h2 className="question" aria-label={text}>
      <span aria-hidden="true">{text.slice(0, length)}</span>
    </h2>
  );
}

/** Camera preview stays in the browser. Only the audio recording is sent, for transcription. */
function VoicePanel({ onText }) {
  const video = useRef(null);
  const recording = useRef(null);
  const [live, setLive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const { busy, error, run } = useAction();

  useEffect(() => {
    let stream;
    let closed = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: true })
      .then((s) => {
        if (closed) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current.srcObject = s;
        return undefined;
      })
      .catch(() => setCameraError('Camera not available. You can still record your voice.'));
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
      recording.current?.cancel();
    };
  }, []);

  const toggle = () =>
    run(async () => {
      if (!recording.current) {
        recording.current = await startRecording();
        setLive(true);
        return;
      }
      const wav = await recording.current.stop();
      recording.current = null;
      setLive(false);
      const body = new FormData();
      body.append('audio', wav, 'answer.wav');
      onText((await api('/speech/transcribe', { method: 'POST', body })).text);
    });

  return (
    <div className="voice">
      <div className={`camera ${live ? 'camera-live' : ''}`}>
        <video ref={video} autoPlay playsInline muted />
      </div>
      <div>
        <Button variant={live ? 'danger' : 'ghost'} busy={busy} onClick={toggle}>
          {busy ? 'Transcribing' : live ? 'Stop and transcribe' : 'Record answer'}
        </Button>
        <p className="muted">Video is never uploaded. Check the transcript before sending.</p>
        <Notice tone="warn">{cameraError}</Notice>
        <Notice>{error}</Notice>
      </div>
    </div>
  );
}

function Report({ interview }) {
  const { report } = interview;
  return (
    <>
      <PageHead title="Your report">{interview.targetRole}</PageHead>
      <section className="panel report-top">
        <Ring value={report.overallScore} max={10} label="Overall" size={150} />
        <p>{report.summary}</p>
      </section>
      <section>
        <h2>Score by skill</h2>
        <ul className="skills">
          {report.skills.map((s) => (
            <li key={s.skill}>
              <div>
                <strong>{s.skill}</strong>
                <span className="num">{s.score}/10</span>
              </div>
              <Bar percent={s.score * 10} />
              <p className="muted">{s.reason}</p>
            </li>
          ))}
        </ul>
      </section>
      {report.weakAreas.length > 0 && (
        <section>
          <h2>Weak areas</h2>
          <div className="chips">
            {report.weakAreas.map((w) => (
              <Link key={w} className="tag tag-weak" to={`/content?topic=${encodeURIComponent(w.slice(0, 80))}`}>
                {w}
              </Link>
            ))}
          </div>
          <p className="muted">Pick one to find videos and articles on it.</p>
        </section>
      )}
      {report.betterAnswers.length > 0 && (
        <section>
          <h2>Stronger answers</h2>
          {report.betterAnswers.map((b) => (
            <details key={b.question} className="panel">
              <summary>{b.question}</summary>
              <ol>
                {b.outline.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </details>
          ))}
        </section>
      )}
      <Link to="/roadmap" className="btn btn-primary">
        Plan your roadmap
      </Link>
    </>
  );
}

export default function InterviewRoom() {
  const { id } = useParams();
  const { data: interview, setData, error: loadError } = useLoad(`/interviews/${id}`);
  const { busy, error, run } = useAction();
  const [answer, setAnswer] = useState('');
  const [mode, setMode] = useState('text');
  const [depth, setDepth] = useState(0);
  const turnId = interview?.currentQuestion?.turnId;

  // Restore a half-written answer, and track how deep the follow-ups have gone.
  useEffect(() => {
    if (!turnId) return;
    setAnswer(sessionStorage.getItem(`draft.${turnId}`) || '');
    const stored = sessionStorage.getItem(`depth.${turnId}`);
    setDepth(stored ? Number(stored) : interview.currentQuestion.isFollowUp ? 1 : 0);
  }, [turnId]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = (value) => {
    setAnswer(value);
    if (turnId) sessionStorage.setItem(`draft.${turnId}`, value);
  };

  const send = () =>
    run(async () => {
      const next = await api(`/interviews/${id}/answers`, { method: 'POST', body: { turnId, answer, mode } });
      const q = next.currentQuestion;
      if (q) sessionStorage.setItem(`depth.${q.turnId}`, q.isFollowUp ? depth + 1 : 0);
      sessionStorage.removeItem(`draft.${turnId}`);
      setData(next);
    });
  const finish = () => run(async () => setData(await api(`/interviews/${id}/finish`, { method: 'POST' })));

  if (loadError) return <Notice>{loadError}</Notice>;
  if (!interview) return <Thinking label="Opening your interview" />;
  if (interview.report) return <Report interview={interview} />;

  const q = interview.currentQuestion;
  return (
    <div className="room">
      <header className="room-head">
        <div className="progress-dots" aria-label={`Question ${interview.askedMainQuestions} of ${interview.totalMainQuestions}`}>
          {Array.from({ length: interview.totalMainQuestions }, (_, i) => (
            <i key={i} className={i < interview.askedMainQuestions ? 'on' : ''} />
          ))}
        </div>
        {q && (
          <span className="muted">
            {ROUND_NAMES[q.round]}, testing {q.skill}
          </span>
        )}
        {interview.transcript.length > 0 && q && (
          <Button variant="ghost" onClick={finish} disabled={busy}>
            End and get report
          </Button>
        )}
      </header>

      {!q ? (
        <section className="panel center">
          <h2>That was the last question</h2>
          {busy ? <Thinking label="Writing your report" /> : <Button onClick={finish}>Get my report</Button>}
          <Notice>{error}</Notice>
        </section>
      ) : (
        <div className="stage">
          <aside className="depth-gauge" aria-label={`Follow-up depth ${depth}`}>
            {[0, 1, 2].map((level) => (
              <span key={level} className={level <= depth ? 'on' : ''}>
                {['Question', 'Follow-up', 'Deeper'][level]}
              </span>
            ))}
          </aside>
          <div>
            <div className="interviewer">
              <Orb active={busy} />
              <AnimatePresence mode="wait">
                <motion.div key={q.turnId} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                  <Typed text={q.question} />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="chips">
              <button type="button" className={`chip ${mode === 'text' ? 'chip-on' : ''}`} onClick={() => setMode('text')}>
                Type
              </button>
              <button type="button" className={`chip ${mode === 'video' ? 'chip-on' : ''}`} onClick={() => setMode('video')}>
                Video and voice
              </button>
            </div>
            {mode === 'video' && <VoicePanel onText={(t) => write(answer ? `${answer} ${t}` : t)} />}
            <textarea
              className="answer"
              rows={6}
              maxLength={5000}
              aria-label="Your answer"
              placeholder="Explain it as you would out loud"
              value={answer}
              onChange={(e) => write(e.target.value)}
              disabled={busy}
            />
            <Notice>{error}</Notice>
            <Button busy={busy} disabled={!answer.trim()} onClick={send}>
              {busy ? 'Interviewer is thinking' : 'Send answer'}
            </Button>
          </div>
        </div>
      )}

      {interview.transcript.length > 0 && (
        <details>
          <summary>Earlier answers ({interview.transcript.length})</summary>
          {interview.transcript.map((t, i) => (
            <div key={i}>
              <p className="bubble bubble-ai">{t.question}</p>
              <p className="bubble bubble-you">{t.answer}</p>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
