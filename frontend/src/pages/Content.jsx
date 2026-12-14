import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { useLoad } from '../lib/hooks.js';
import { Button, Notice, PageHead, Thinking } from '../components/ui.jsx';
import { decode } from '../lib/format.js';

export default function Content() {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic') || '';
  const [text, setText] = useState(topic);
  const { data, error, loading } = useLoad(topic ? `/content?topic=${encodeURIComponent(topic)}` : '/content');

  return (
    <>
      <PageHead title="Content">Real results from YouTube, DEV and Hacker News.</PageHead>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          setParams(text.trim() ? { topic: text.trim() } : {});
        }}
      >
        <input aria-label="Topic" minLength={2} maxLength={80} value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a topic, such as indexing" />
        <Button type="submit">Search</Button>
      </form>
      <Notice>{error}</Notice>
      {loading && <Thinking label="Searching" />}
      {!loading && data && (
        <>
          <p className="muted">
            Showing “{data.topic}”, based on {data.basedOn}.
          </p>
          {data.notes.map((n) => (
            <Notice key={n} tone="warn">
              {n}
            </Notice>
          ))}
          {data.videos.length > 0 && (
            <section>
              <h2>Videos</h2>
              <div className="videos">
                {data.videos.map((v, i) => (
                  <motion.a key={v.url} href={v.url} target="_blank" rel="noreferrer" className="video" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                    {v.thumbnail && <img src={v.thumbnail} alt="" loading="lazy" />}
                    <strong>{decode(v.title)}</strong>
                    <span className="muted">{v.author}</span>
                  </motion.a>
                ))}
              </div>
            </section>
          )}
          <section>
            <h2>Articles</h2>
            {!data.articles.length && <p className="muted">Nothing found. Try a shorter topic.</p>}
            <ul className="rows">
              {data.articles.map((a) => (
                <li key={a.url}>
                  <a href={a.url} target="_blank" rel="noreferrer">
                    <span>{a.title}</span>
                    <span className="muted">{a.author}</span>
                    <strong>{a.source}</strong>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
