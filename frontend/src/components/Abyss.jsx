import { useEffect, useRef } from 'react';

/** Darker backdrop for error pages: slow rings spreading from the centre, plankton drifting up. */
export default function Abyss() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame;
    const motes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: 0.3 + Math.random() * 0.8, r: 0.6 + Math.random() * 1.6 }));

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      ({ width, height } = canvas.getBoundingClientRect());
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (time) => {
      const t = time / 1000;
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height * 0.5;
      const reach = Math.hypot(width, height) / 2;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i += 1) {
        const r = (t * 26 + i * (reach / 14)) % reach;
        ctx.strokeStyle = `rgba(77, 225, 255, ${0.14 * (1 - r / reach) ** 1.5})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const m of motes) {
        const y = (((m.y - (t * m.s) / 60) % 1) + 1) % 1;
        ctx.fillStyle = `rgba(157, 179, 220, ${0.12 + m.s * 0.2})`;
        ctx.beginPath();
        ctx.arc(m.x * width + Math.sin(t * m.s + m.y * 9) * 8, y * height, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    const onResize = () => {
      resize();
      if (still) draw(0);
    };
    resize();
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas ref={ref} className="abyss" aria-hidden="true" />;
}
