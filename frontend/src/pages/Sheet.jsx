import { Link, useParams } from 'react-router';
import { motion, useScroll } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useLoad } from '../lib/hooks.js';
import { Notice, Thinking } from '../components/ui.jsx';

export default function Sheet() {
  const { subject } = useParams();
  const { data, error } = useLoad(`/cs/sheets/${subject}`);
  const { scrollYProgress } = useScroll();

  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Thinking label="Opening the sheet" />;
  return (
    <>
      <motion.div className="reading-bar" style={{ scaleX: scrollYProgress }} />
      <Link to="/cs">Back to subjects</Link>
      <article className="panel prose">
        <Markdown remarkPlugins={[remarkGfm]}>{data.markdown}</Markdown>
      </article>
      <Link to={`/cs?test=${subject}`} className="btn btn-primary">
        Test yourself on this
      </Link>
    </>
  );
}
