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

/** Splits a display headline into individually staggered animated word spans. */
function SplitHeadline({ text, className = '' }: { text: string; className?: string }) {
  const words = text.split(' ');
  return (
    <h2 className={`ed-display ${className}`} data-split>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="ed-word-wrap">
          <span className="ed-word" style={{ transitionDelay: `${Math.min(idx * 38, 420)}ms` }}>
            {word}
          </span>
        </span>
      ))}
    </h2>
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
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeInterest, setActiveInterest] = useState(0);
  const [activeTopic, setActiveTopic] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. IntersectionObserver for calm staggered reveals (once only).
    const revealEls = [...root.querySelectorAll<HTMLElement>('.ed-reveal, [data-split]')];
    if (reduced) {
      revealEls.forEach((el) => el.classList.add('is-in'));
    } else {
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

      // 2. Smooth rAF + lerp scroll progress hairline & subtle tone shift
      let smoothP = 0;
      let raf = 0;
      const updateScroll = () => {
        raf = requestAnimationFrame(updateScroll);
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const targetP = Math.min(1, Math.max(0, window.scrollY / docH));
        smoothP += (targetP - smoothP) * 0.12;
        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${smoothP.toFixed(4)})`;
        }
        // Gradual background tone shift: pitch-black hero -> soft charcoal editorial -> deep obsidian footer
        const tone = Math.sin(smoothP * Math.PI) * 10;
        const c = Math.round(tone);
        root.style.setProperty('--ed-tone', `rgb(${c}, ${c}, ${Math.max(0, c - 1)})`);
        const isPastHero = window.scrollY > window.innerHeight * 0.68;
        setScrolled(isPastHero);
      };
      raf = requestAnimationFrame(updateScroll);

      // 3. GSAP calm parallax on subtle section indices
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
      }, root);

      return () => {
        io.disconnect();
        cancelAnimationFrame(raf);
        ctx.revert();
      };
    }

    const onScrollSimple = () => setScrolled(window.scrollY > window.innerHeight * 0.68);
    window.addEventListener('scroll', onScrollSimple, { passive: true });
    return () => window.removeEventListener('scroll', onScrollSimple);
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
            <span className="ed-label">01 / {site.firstName}</span>
          </div>
          <div className="ed-col-main">
            <h1 className="ed-display" data-split>
              {hero.headline
                .flatMap((pair) => pair.join(' ').split(/\s+/))
                .map((word, i) => (
                  <span key={`${word}-${i}`} className="ed-word-wrap">
                    <span className="ed-word" style={{ transitionDelay: `${i * 45}ms` }}>
                      {word}
                    </span>
                  </span>
                ))}
            </h1>
            <p className="ed-body ed-muted ed-reveal">{hero.intro}</p>
            <p className="ed-label ed-quiet ed-reveal">{hero.helloFacts}</p>
            <div className="ed-action-row ed-reveal">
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
            <SplitHeadline text={about.title} />
            <p className="ed-body ed-muted ed-reveal">{about.intro}</p>

            <div className="ed-tabs ed-reveal" role="tablist" aria-label="Areas of interest">
              {about.interests.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeInterest === i}
                  className={`ed-tab ${activeInterest === i ? 'is-active' : ''}`}
                  onClick={() => setActiveInterest(i)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="ed-tab-panel ed-reveal" role="tabpanel">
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
            <SplitHeadline text={journey.title} />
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
            <SplitHeadline text={lab.title} />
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
            <SplitHeadline text={learners.title} />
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
            <SplitHeadline text={beyond.title} />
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
            <SplitHeadline text={contact.title} />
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
