import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { STATUS } from '../field/content.ts';
import { contactLinks } from '../lib/links.ts';
import { site } from '../site.config.ts';
import { AmbientGlassCanvas } from './AmbientGlassCanvas.tsx';

gsap.registerPlugin(ScrollTrigger);

interface Props {
  onOpenDemo: (projectId: string) => void;
  onOpenMessage: (topic?: number) => void;
  onOpenLetters: () => void;
  onOpenPlain: () => void;
  onOpenSettings: () => void;
}

const HERO_CYCLE_WORDS = ['curiosity.', 'decisions.', 'people.', 'education.', 'technology.'] as const;

/** Splits a display headline into individually staggered masked word spans. */
function SplitHeadline({
  text,
  lines,
  as = 'h2',
  accentWords,
  baseDelayMs = 0,
  className = '',
}: {
  text?: string;
  lines?: string[];
  as?: 'h1' | 'h2';
  accentWords?: string[];
  baseDelayMs?: number;
  className?: string;
}) {
  const Tag = as;
  const lineList = lines ?? (text ? [text] : []);
  const accents = accentWords ? new Set(accentWords) : null;
  let wordIndex = 0;

  return (
    <Tag className={`ed-display ${className}`} data-split>
      {lineList.map((line, lineIdx) => {
        const words = line.trim().split(/\s+/);
        return (
          <span key={`line-${lineIdx}`} className="ed-split-line">
            {words.map((word, idx) => {
              const globalIdx = wordIndex++;
              const isAccent = accents?.has(word) ?? false;
              const delay = baseDelayMs + Math.min(globalIdx * 42, 460);
              return (
                <span key={`${word}-${lineIdx}-${idx}`} className="ed-word-wrap">
                  <span
                    className={`ed-word ${isAccent ? 'ed-word-accent' : ''}`}
                    style={{ transitionDelay: `${delay}ms` }}
                  >
                    {word}
                  </span>
                </span>
              );
            })}
          </span>
        );
      })}
    </Tag>
  );
}

/** Magnetic primary button (desktop fine pointer only) with press scale(0.97). */
function MagneticButton({
  children,
  onClick,
  href,
  className = '',
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLButtonElement & HTMLAnchorElement>(null);

  const handleMove = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
    const y = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
    ref.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  if (href) {
    return (
      <a
        ref={ref}
        href={href}
        className={`ed-btn-primary ${className}`}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }
  return (
    <button
      ref={ref}
      type="button"
      className={`ed-btn-primary ${className}`}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

/** Subtle cursor-tilt card for Lab projects & interactive tiles. */
function TiltCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);

  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 3.5).toFixed(2)}deg) translateY(-2px)`;
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <article ref={ref} className={`ed-card ed-reveal ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </article>
  );
}

const { hero, about, journey, lab, learners, beyond, contact, footer } = site;

export function EditorialPortfolio({ onOpenDemo, onOpenMessage, onOpenLetters, onOpenPlain, onOpenSettings }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeInterest, setActiveInterest] = useState(0);
  const [activeTopic, setActiveTopic] = useState(0);
  const [cycleIdx, setCycleIdx] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const helloEl = root.querySelector<HTMLElement>('#ed-hello');

    // 1. IntersectionObserver for calm staggered reveals (once only).
    const revealEls = [...root.querySelectorAll<HTMLElement>('.ed-reveal, [data-split]')];
    if (reduced) {
      revealEls.forEach((el) => el.classList.add('is-in'));
      const onScrollSimple = () => {
        const next = window.scrollY > window.innerHeight * 0.68;
        setScrolled((prev) => (prev === next ? prev : next));
      };
      onScrollSimple();
      window.addEventListener('scroll', onScrollSimple, { passive: true });
      return () => window.removeEventListener('scroll', onScrollSimple);
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -6% 0px' },
    );
    revealEls.forEach((el) => io.observe(el));

    // Track #ed-hello visibility so kinetic cycling words pause when offscreen or tab is hidden.
    let helloVisible = false;
    let cycleTimer: number | null = null;
    const stopCycle = () => {
      if (cycleTimer !== null) {
        window.clearInterval(cycleTimer);
        cycleTimer = null;
      }
    };
    const syncCycle = () => {
      if (helloVisible && !document.hidden) {
        if (cycleTimer === null) {
          cycleTimer = window.setInterval(() => {
            setCycleIdx((i) => (i + 1) % HERO_CYCLE_WORDS.length);
          }, 2600);
        }
      } else {
        stopCycle();
      }
    };
    const helloIo = new IntersectionObserver(
      (entries) => {
        helloVisible = entries.some((e) => e.isIntersecting);
        syncCycle();
      },
      { threshold: 0.2 },
    );
    if (helloEl) helloIo.observe(helloEl);
    document.addEventListener('visibilitychange', syncCycle);

    // 2. Scroll-triggered rAF + lerp progress hairline (stops cleanly when settled!)
    let docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let smoothP = 0;
    let targetP = Math.min(1, Math.max(0, window.scrollY / docH));
    let raf = 0;
    let prevScrolled = false;

    const applyScrollVisuals = (p: number) => {
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }
      // Gradual tone shift: pitch-black hero (#000000) -> soft charcoal editorial -> deep obsidian footer
      const tone = Math.sin(p * Math.PI) * 10;
      const c = Math.round(tone);
      root.style.setProperty('--ed-tone', `rgb(${c}, ${c}, ${Math.max(0, c - 1)})`);
      const isPastHero = window.scrollY > window.innerHeight * 0.68;
      if (isPastHero !== prevScrolled) {
        prevScrolled = isPastHero;
        setScrolled(isPastHero);
      }
    };

    const tick = () => {
      raf = 0;
      targetP = Math.min(1, Math.max(0, window.scrollY / docH));
      smoothP += (targetP - smoothP) * 0.14;
      if (Math.abs(targetP - smoothP) < 0.0005) {
        smoothP = targetP;
        applyScrollVisuals(smoothP);
        return;
      }
      applyScrollVisuals(smoothP);
      raf = requestAnimationFrame(tick);
    };

    const scheduleTick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onResize = () => {
      docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scheduleTick();
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(document.body);

    applyScrollVisuals(targetP);
    smoothP = targetP;
    window.addEventListener('scroll', scheduleTick, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    // 3. GSAP calm parallax on section indices & subtle #ed-hello unfold
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.ed-parallax').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 22 },
          {
            y: -22,
            ease: 'none',
            scrollTrigger: {
              trigger: el.closest('section') ?? el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          },
        );
      });
      if (helloEl) {
        const inner = helloEl.querySelector<HTMLElement>('.ed-section-inner');
        if (inner) {
          gsap.fromTo(
            inner,
            { y: 26 },
            {
              y: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: helloEl,
                start: 'top bottom',
                end: 'top 35%',
                scrub: 0.65,
              },
            },
          );
        }
      }
    }, root);

    return () => {
      io.disconnect();
      helloIo.disconnect();
      ro?.disconnect();
      stopCycle();
      document.removeEventListener('visibilitychange', syncCycle);
      window.removeEventListener('scroll', scheduleTick);
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
      ctx.revert();
    };
  }, []);

  const links = contactLinks(site);
  const interest = about.interests[activeInterest] ?? about.interests[0];

  const jumpTo = (id: string) => {
    setNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div ref={rootRef} className="ed-root">
      {/* Hairline gold scroll progress indicator */}
      <div className="ed-progress-track" aria-hidden="true">
        <div ref={progressRef} className="ed-progress-fill" />
      </div>

      {/* Persistent minimal header — stays hidden while watching the pure black ASCII diorama intro */}
      <header className={`ed-header ${scrolled || navOpen ? 'is-visible' : ''}`}>
        <div className="ed-grid ed-header-inner">
          <button type="button" className="ed-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {site.name}
          </button>

          <nav className="ed-nav-links" aria-label="Primary sections">
            <button type="button" className="ed-link" onClick={() => jumpTo('ed-about')}>
              About
            </button>
            <button type="button" className="ed-link" onClick={() => jumpTo('ed-lab')}>
              The Lab
            </button>
            <button type="button" className="ed-link" onClick={() => jumpTo('ed-contact')}>
              Contact
            </button>
            <a href="more/" className="ed-link">
              After life
            </a>
          </nav>

          <button
            type="button"
            className="ed-menu-toggle"
            aria-label="Open menu"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((v) => !v)}
          >
            {navOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {navOpen && (
          <div className="ed-drawer">
            <div className="ed-grid ed-drawer-grid">
              <button type="button" onClick={() => jumpTo('ed-hello')}>
                Hello
              </button>
              <button type="button" onClick={() => jumpTo('ed-about')}>
                About
              </button>
              <button type="button" onClick={() => jumpTo('ed-journey')}>
                Journey
              </button>
              <button type="button" onClick={() => jumpTo('ed-lab')}>
                The Lab
              </button>
              <button type="button" onClick={() => jumpTo('ed-learners')}>
                For learners
              </button>
              <button type="button" onClick={() => jumpTo('ed-beyond')}>
                Beyond work
              </button>
              <button type="button" onClick={() => jumpTo('ed-contact')}>
                Contact
              </button>
              <a href="more/" className="ed-drawer-accent">
                After life →
              </a>
              <button
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  onOpenLetters();
                }}
              >
                Letters mode
              </button>
              <button
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  onOpenSettings();
                }}
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  onOpenPlain();
                }}
              >
                Plain text
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ==================== 01. HELLO (Unfolded Opening with WebGL Glass Hero) ==================== */}
      <section id="ed-hello" className="ed-section ed-hello">
        <AmbientGlassCanvas />
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">01 / {site.firstName}</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline
              as="h1"
              lines={hero.headline.map((pair) => pair.join(' '))}
              accentWords={['Curiosity', 'Impact']}
              baseDelayMs={60}
            />
            <p className="ed-cycle-row ed-reveal" style={{ transitionDelay: '320ms' }}>
              <span className="ed-label ed-quiet">Focused on</span>
              <span className="ed-cycle-wrap" aria-live="off">
                <span key={cycleIdx} className="ed-label ed-cycle-word">
                  {HERO_CYCLE_WORDS[cycleIdx]}
                </span>
              </span>
            </p>
            <p className="ed-body ed-muted ed-reveal" style={{ transitionDelay: '420ms' }}>
              {hero.intro}
            </p>
            <p className="ed-label ed-quiet ed-reveal" style={{ transitionDelay: '500ms' }}>
              {hero.helloFacts}
            </p>
            <div className="ed-action-row ed-reveal" style={{ transitionDelay: '580ms' }}>
              <MagneticButton onClick={() => jumpTo('ed-lab')}>{hero.exploreLabel}</MagneticButton>
              <button type="button" className="ed-link ed-cta-secondary" onClick={() => jumpTo('ed-contact')}>
                {hero.connectLabel}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 02. ABOUT ==================== */}
      <section id="ed-about" className="ed-section">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">02 / About</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={about.title} accentWords={['decide?']} />
            <p className="ed-body ed-muted ed-reveal">{about.intro}</p>

            <div className="ed-tabs ed-reveal" role="tablist" aria-label="Areas of interest">
              {about.interests.map((item, i) => (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`ed-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activeInterest === i}
                  aria-controls={`ed-panel-${item.id}`}
                  tabIndex={activeInterest === i ? 0 : -1}
                  className={`ed-tab ${activeInterest === i ? 'is-active' : ''}`}
                  onClick={() => setActiveInterest(i)}
                  onKeyDown={(e) => {
                    const count = about.interests.length;
                    let next = -1;
                    if (e.key === 'ArrowRight') next = (i + 1) % count;
                    else if (e.key === 'ArrowLeft') next = (i - 1 + count) % count;
                    else if (e.key === 'Home') next = 0;
                    else if (e.key === 'End') next = count - 1;
                    if (next >= 0) {
                      e.preventDefault();
                      setActiveInterest(next);
                      tabRefs.current[next]?.focus();
                    }
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div
              key={interest.id}
              id={`ed-panel-${interest.id}`}
              className="ed-tab-panel ed-tab-panel-in"
              role="tabpanel"
              aria-labelledby={`ed-tab-${interest.id}`}
              tabIndex={0}
            >
              <p className="ed-body">{interest.line}</p>
              <dl className="ed-ideas">
                {interest.ideas.map((idea) => (
                  <div key={idea.label} className="ed-idea">
                    <dt className="ed-label">{idea.label}</dt>
                    <dd className="ed-body ed-muted">{idea.text}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="ed-action-row ed-reveal">
              <MagneticButton onClick={() => jumpTo('ed-journey')}>Read the journey</MagneticButton>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 03. JOURNEY ==================== */}
      <section id="ed-journey" className="ed-section">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">03 / Journey</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={journey.title} accentWords={['strand.']} />
            <p className="ed-body ed-muted ed-reveal">{journey.intro}</p>

            <ol className="ed-timeline">
              {journey.roles.map((r, i) => (
                <li key={r.company} className="ed-timeline-row ed-reveal" style={{ transitionDelay: `${i * 45}ms` }}>
                  <div className="ed-timeline-meta">
                    <span className="ed-label">{r.company}</span>
                    {r.current && <span className="ed-label ed-accent-text">Current</span>}
                    {r.period && <span className="ed-label ed-quiet">{r.period}</span>}
                  </div>
                  <div className="ed-timeline-body">
                    <p className="ed-body ed-strong">{r.role}</p>
                    <p className="ed-body ed-muted">{r.text}</p>
                    <p className="ed-body ed-strand">
                      <span className="ed-label">{r.strand.label}</span> — {r.strand.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="ed-action-row ed-reveal">
              <MagneticButton onClick={() => jumpTo('ed-lab')}>See the Lab</MagneticButton>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 04. THE LAB ==================== */}
      <section id="ed-lab" className="ed-section">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">04 / The Lab</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={lab.title} accentWords={['Lab']} />
            <p className="ed-body ed-muted ed-reveal">{lab.dataNote}</p>

            <div className="ed-card-grid">
              {lab.projects.map((p) => (
                <TiltCard key={p.id}>
                  <div className="ed-card-top">
                    <span className="ed-label ed-quiet">{STATUS[p.status].label}</span>
                    <p className="ed-body ed-strong">{p.name}</p>
                    <p className="ed-body ed-muted">{p.tagline}</p>
                  </div>
                  <p className="ed-body ed-muted">{p.description}</p>
                  <div className="ed-card-actions">
                    <button type="button" className="ed-link" onClick={() => onOpenDemo(p.id)}>
                      Try preview →
                    </button>
                  </div>
                </TiltCard>
              ))}
            </div>

            <div className="ed-action-row ed-reveal">
              <MagneticButton onClick={() => onOpenDemo(lab.projects[0].id)}>Open LSQ Flow</MagneticButton>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 05. FOR LEARNERS ==================== */}
      <section id="ed-learners" className="ed-section">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">05 / Learners</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={learners.title} accentWords={['decision?']} />
            <p className="ed-body ed-muted ed-reveal">{learners.intro}</p>

            <div className="ed-topic-list ed-reveal">
              {learners.topics.map((topic, i) => (
                <button
                  key={topic.label}
                  type="button"
                  className={`ed-topic-row ${activeTopic === i ? 'is-active' : ''}`}
                  onClick={() => setActiveTopic(i)}
                >
                  <span className="ed-body ed-strong">{topic.label}</span>
                  <span className="ed-body ed-muted">{topic.text}</span>
                </button>
              ))}
            </div>

            <p className="ed-body ed-quiet ed-reveal">{learners.promise}</p>

            <div className="ed-action-row ed-reveal">
              <MagneticButton onClick={() => onOpenMessage(activeTopic)}>
                {learners.ctaLabel}
              </MagneticButton>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 06. BEYOND WORK ==================== */}
      <section id="ed-beyond" className="ed-section">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">06 / Beyond</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={beyond.title} accentWords={['background.']} />
            <p className="ed-body ed-muted ed-reveal">{beyond.intro}</p>

            <div className="ed-beyond-list">
              {beyond.items.map((item, i) => (
                <div key={item.label} className="ed-beyond-row ed-reveal" style={{ transitionDelay: `${i * 35}ms` }}>
                  <span className="ed-label">{item.label}</span>
                  <div>
                    <p className="ed-body ed-strong">{item.question}</p>
                    <p className="ed-body ed-muted">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="ed-action-row ed-reveal">
              <MagneticButton href="more/">Enter After life</MagneticButton>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 07. CONTACT ==================== */}
      <section id="ed-contact" className="ed-section ed-contact">
        <div className="ed-grid ed-section-inner">
          <div className="ed-col-label ed-reveal">
            <span className="ed-label ed-parallax">07 / Contact</span>
          </div>
          <div className="ed-col-main">
            <SplitHeadline text={contact.title} accentWords={['next.']} />
            <p className="ed-body ed-muted ed-reveal">{contact.text}</p>

            <ul className="ed-contact-list ed-reveal">
              {links.map((l) => (
                <li key={l.id} className="ed-contact-row">
                  <span className="ed-label ed-quiet">{l.label}</span>
                  {l.href ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="ed-link ed-body">
                      {l.display}
                    </a>
                  ) : (
                    <span className="ed-body ed-quiet">Not set yet</span>
                  )}
                </li>
              ))}
            </ul>

            <div className="ed-action-row ed-reveal">
              <MagneticButton onClick={() => onOpenMessage()}>{learners.ctaLabel}</MagneticButton>
            </div>

            <footer className="ed-footer">
              <span className="ed-label ed-quiet">{footer.note}</span>
              <div className="ed-footer-links">
                <a href="more/" className="ed-link ed-label">
                  After life
                </a>
                <button type="button" className="ed-link ed-label" onClick={onOpenLetters}>
                  Letters mode
                </button>
                <button type="button" className="ed-link ed-label" onClick={onOpenPlain}>
                  Plain text
                </button>
              </div>
            </footer>
          </div>
        </div>
      </section>
    </div>
  );
}
