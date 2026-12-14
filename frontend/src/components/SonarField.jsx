import { useEffect, useRef } from 'react';

/**
 * The signature backdrop: a sea of dots seen in perspective. Sonar rings travel across it,
 * and moving the pointer raises a swell. Static when the user prefers reduced motion.
 */
export default function SonarField({ className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame;
    const pointer = { x: -999, y: -999 };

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
      const rows = 34;
      const cols = Math.min(90, Math.round(width / 16));
      for (let r = 0; r < rows; r += 1) {
        const depth = r / (rows - 1); // 0 far, 1 near
        const spread = 0.7 + depth * 0.9;
        const baseY = height * (0.34 + depth * depth * 0.72);
        for (let c = 0; c < cols; c += 1) {
          const u = c / (cols - 1) - 0.5;
          const x = width / 2 + u * width * spread;
          const ring = Math.hypot(u * 2.2, depth - 0.35);
          const ping = Math.max(0, Math.sin(ring * 9 - t * 2.2)) ** 8;
          const swell = Math.exp(-((x - pointer.x) ** 2 + (baseY - pointer.y) ** 2) / 9000);
          const y =
            baseY +
            Math.sin(u * 11 + t * 0.9 + depth * 4) * 9 * depth +
            Math.cos(depth * 13 - t * 1.3) * 6 * depth -
            ping * 14 -
            swell * 34;
          const size = 0.6 + depth * 1.6 + ping * 1.4 + swell * 2;
          const mix = Math.min(1, ping + swell);
          ctx.fillStyle = `rgba(${140 - mix * 63}, ${124 + mix * 101}, 255, ${0.12 + depth * 0.4 + mix * 0.45})`;
          ctx.fillRect(x, y, size, size);
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const move = (e) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = e.clientX - box.left;
      pointer.y = e.clientY - box.top;
    };
    const onResize = () => {
      resize();
      if (still) draw(0);
    };

    resize();
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', move);
    };
  }, []);

  return <canvas ref={ref} className={`sonar-field ${className}`} aria-hidden="true" />;
}
