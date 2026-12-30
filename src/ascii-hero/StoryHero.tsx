import { useEffect, useRef, useState } from 'react';
import { startDiorama, type DioramaController } from './engine.ts';

interface Props {
  onEnter: () => void;
  /** Optional debug timestamp from ?t= query string (read client-side only). */
}

/**
 * Full-screen 100vw × 100vh pitch-black 3D ASCII Storybook & Tower diorama.
 * Zero chrome, zero text overlays, zero watermarks during Steps 1–9.
 * Once settled (or on scroll/pointer), unfolds smoothly into the portfolio below.
 */
export function StoryHero({ onEnter }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<DioramaController | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('t');
    const parsedT = tParam !== null && Number.isFinite(Number(tParam)) ? Number(tParam) : undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctrl = startDiorama(canvas, {
      startTime: parsedT,
      reducedMotion,
      onPhase: (isSettled) => {
        if (isSettled) setSettled(true);
      },
    });
    controllerRef.current = ctrl;
    if (reducedMotion || (parsedT !== undefined && parsedT >= 12)) {
      setSettled(true);
    }

    // Pause RAF automatically when scrolled out of view.
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        ctrl.setActive(visible);
      },
      { threshold: 0.05 },
    );
    io.observe(section);

    return () => {
      io.disconnect();
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="ascii-hero"
      aria-label="Animated 3D ASCII storybook and tower diorama"
    >
      <canvas ref={canvasRef} className="ascii-hero-canvas" />
      <button
        type="button"
        className={`ascii-hero-cue ${settled ? 'is-visible' : ''}`}
        onClick={onEnter}
        aria-label="Scroll to enter portfolio"
      >
        <span>Scroll to enter</span>
        <span className="ascii-hero-line" aria-hidden="true" />
      </button>
    </section>
  );
}
