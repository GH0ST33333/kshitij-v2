import { useEffect, useRef, useState } from 'react';
import { startDiorama, type DioramaController } from './engine.ts';

interface Props {
  onEnter: () => void;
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
    const trimmedT = tParam?.trim() ?? '';
    const numT = trimmedT !== '' ? Number(trimmedT) : NaN;
    const parsedT = Number.isFinite(numT) ? Math.max(0, numT) : undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let isVisible = true;
    const ctrl = startDiorama(canvas, {
      startTime: parsedT,
      reducedMotion,
      onPhase: (isSettled) => {
        setSettled(isSettled);
      },
    });
    controllerRef.current = ctrl;

    const syncActive = () => {
      ctrl.setActive(isVisible && !document.hidden);
    };

    // Pause RAF automatically when scrolled out of view or when tab is hidden.
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        syncActive();
      },
      { threshold: 0.05 },
    );
    io.observe(section);
    document.addEventListener('visibilitychange', syncActive);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', syncActive);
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
      <div className="ascii-hero-fade" aria-hidden="true" />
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
