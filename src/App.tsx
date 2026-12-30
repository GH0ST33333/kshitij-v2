import { useCallback, useEffect, useRef, useState } from 'react';
import { StoryHero } from './ascii-hero/StoryHero.tsx';
import { EditorialPortfolio } from './components/EditorialPortfolio.tsx';
import { Menu } from './components/Menu.tsx';
import { Message } from './components/Message.tsx';
import { Panel } from './components/Panel.tsx';
import { PlainText } from './components/PlainText.tsx';
import { Settings } from './components/Settings.tsx';
import { DEMOS } from './demos/index.ts';
import { NAME, SECTIONS, type Panel as PanelContent } from './field/content.ts';
import { startField, type Field, type FieldState } from './field/field.ts';
import { firstLook, useLook } from './lib/useLook.ts';
import { site } from './site.config.ts';

const { hero, role, employer, name, lab, learners, portrait } = site;
const LAB = SECTIONS.findIndex((s) => s.id === 'lab');
const CONTACT = SECTIONS.findIndex((s) => s.id === 'contact');

type ViewMode = 'story' | 'letters' | 'plain';

export function App() {
  const gl = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const field = useRef<Field>(null);
  const [state, setState] = useState<FieldState>({ section: -1, detail: null, home: true });
  const [view, setView] = useState<ViewMode>('story');
  const [works, setWorks] = useState(true);
  const [panel, setPanel] = useState<PanelContent | null>(null);
  const [showing, setShowing] = useState<PanelContent | null>(null);
  const [settings, setSettings] = useState(false);
  const { look, change, reset } = useLook();

  const readPlain = useCallback((on: boolean) => {
    if (on) {
      field.current?.rest(true);
      setView('plain');
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    } else {
      setView('story');
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    }
  }, []);

  const enterLetters = useCallback(() => {
    setView('letters');
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }, []);

  const exitLetters = useCallback(() => {
    setView('story');
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }, []);

  // Lazily spin up the original WebGL KSHITIJ letter-field only when the user selects "Letters mode".
  useEffect(() => {
    if (view !== 'letters') return;
    let live = true;
    startField(
      { gl: gl.current!, ink: ink.current!, stage: stage.current!, spacer: spacer.current!, links: links.current! },
      {
        look: firstLook(),
        photo: portrait.src && import.meta.env.BASE_URL + portrait.src.replace(/^\//, ''),
        onState: (s) => live && setState(s),
        onPanel: (p) => {
          setShowing(p);
          setPanel(p);
        },
        onPlain: () => readPlain(true),
      },
    )
      .then((f) => {
        if (!live) return f?.destroy();
        field.current = f;
        if (!f) {
          setWorks(false);
          setView('plain');
        }
        const id = location.hash.slice(1);
        if (id) f?.open(id);
      })
      .catch((e: unknown) => {
        console.warn(e);
        if (!live) return;
        setWorks(false);
        setView('plain');
      });

    const onHash = () => field.current?.open(location.hash.slice(1));
    window.addEventListener('hashchange', onHash);
    return () => {
      live = false;
      window.removeEventListener('hashchange', onHash);
      field.current?.destroy();
      field.current = null;
    };
  }, [view, readPlain]);

  useEffect(() => {
    if (view === 'letters') field.current?.look(look);
  }, [look, view]);

  const go = (i: number) => field.current?.go(i);
  const close = useCallback(() => setPanel(null), []);
  const closeSettings = useCallback(() => setSettings(false), []);
  const openDemo = useCallback((projectId: string) => {
    const p: PanelContent = { kind: 'demo', project: projectId };
    setShowing(p);
    setPanel(p);
  }, []);
  const openMessage = useCallback((topic?: number) => {
    const p: PanelContent = { kind: 'message', topic };
    setShowing(p);
    setPanel(p);
  }, []);
  const scrollToPortfolio = useCallback(() => {
    document.getElementById('ed-hello')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const here = state.section >= 0 ? SECTIONS[state.section] : null;
  const inner = here?.details.find((d) => d.id === state.detail);
  const project = showing?.kind === 'demo' ? lab.projects.find((p) => p.id === showing.project) : undefined;
  const Demo = project && DEMOS[project.id];

  // Primary view: Full-screen 9-step 3D ASCII Storybook & Tower Diorama -> unfolded 12-column editorial portfolio.
  if (view === 'story') {
    return (
      <div className="story-shell">
        <StoryHero onEnter={scrollToPortfolio} />
        <EditorialPortfolio
          onOpenDemo={openDemo}
          onOpenMessage={openMessage}
          onOpenLetters={enterLetters}
          onOpenPlain={() => readPlain(true)}
          onOpenSettings={() => setSettings(true)}
        />

        <Panel title={project?.name ?? learners.ctaLabel} open={Boolean(panel)} onClose={close}>
          {Demo && <Demo />}
          {showing?.kind === 'message' && <Message key={showing.topic ?? 'any'} topic={showing.topic} />}
        </Panel>

        {settings && <Settings look={look} change={change} reset={reset} onClose={closeSettings} />}
      </div>
    );
  }

  // Optional legacy WebGL letter-field mode or accessible Plain text mode.
  const plain = view === 'plain';
  return (
    <div
      className="letters"
      data-mode={plain ? 'plain' : 'ready'}
      data-home={state.home || undefined}
      data-panel={panel ? '' : undefined}
      data-settings={settings ? '' : undefined}
    >
      <div ref={spacer} className="spacer" aria-hidden="true" />
      <div ref={stage} className="stage">
        <canvas ref={gl} aria-hidden="true" />
        <canvas ref={ink} className="ink" aria-hidden="true" />

        <header className="bar">
          <button type="button" onClick={exitLetters}>
            ← {name}
          </button>
          <span className="where" aria-live="polite">
            {inner ? (
              <button type="button" className="chip" onClick={() => field.current?.back()}>
                ← {here!.label}
              </button>
            ) : (
              here?.label
            )}
          </span>
          <Menu onHome={exitLetters} onSettings={() => setSettings(true)} onPlain={() => readPlain(true)} />
        </header>

        <section className="hello" aria-label="Start">
          <p className="say" aria-hidden="true">
            {hero.headline.map((pair) => (
              <span key={pair[0]}>{pair.join(' ')} </span>
            ))}
          </p>
          <p aria-hidden="true">
            {role} at {employer}
          </p>
          <div className="acts">
            <button type="button" className="btn fill" onClick={() => go(LAB)}>
              {hero.exploreLabel}
            </button>
            <button type="button" className="btn" onClick={() => go(CONTACT)}>
              {hero.connectLabel}
            </button>
          </div>
        </section>

        <footer className="deck">
          <nav aria-label="Pages">
            {[...NAME].map((ch, i) => (
              <button
                key={i}
                type="button"
                aria-label={SECTIONS[i]?.label}
                aria-current={state.section === i ? 'true' : undefined}
                onClick={() => go(i)}
              >
                {ch}
              </button>
            ))}
          </nav>
          <div className="zoom">
            <button type="button" aria-label="Zoom out" onClick={() => field.current?.zoom(-1)}>
              −
            </button>
            <button type="button" aria-label="Zoom in" onClick={() => field.current?.zoom(1)}>
              +
            </button>
          </div>
        </footer>

        <div ref={links} className="links" role="navigation" aria-label="On this page" />
      </div>

      <Panel title={project?.name ?? learners.ctaLabel} open={Boolean(panel)} onClose={close}>
        {Demo && <Demo />}
        {showing?.kind === 'message' && <Message key={showing.topic ?? 'any'} topic={showing.topic} />}
      </Panel>

      {settings && !plain && <Settings look={look} change={change} reset={reset} onClose={closeSettings} />}

      <PlainText shown={plain} onBack={works ? exitLetters : undefined} />
    </div>
  );
}
