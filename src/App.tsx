import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LANGS, LANG, LangCode, Level, LEVELS } from './data';
import { Provider, useApp, today, streakOf, levelOf } from './store';
import { NavCtx, ROUTES, RouteId } from './nav';
import { Avatar, Btn, Card, ErrorBox, Field, Icon, Logo, Modal, Progress, cx, inputCls } from './ui';
import { LangSwitch } from './pages1';
import { Home, Languages, Vocabulary } from './pages1';
import { Grammar, Listening, Speaking } from './pages2';
import { Tutor, Quizzes, Statistics, Profile } from './pages3';

const PAGES: Record<RouteId, () => React.ReactElement> = {
  home: () => <Home />,
  languages: () => <Languages />,
  vocabulary: () => <Vocabulary />,
  grammar: () => <Grammar />,
  listening: () => <Listening />,
  speaking: () => <Speaking />,
  tutor: () => <Tutor />,
  quizzes: () => <Quizzes />,
  statistics: () => <Statistics />,
  profile: () => <Profile />,
};
const NO_OWN_SWITCH: RouteId[] = ['home', 'statistics', 'profile'];
const BOTTOM: RouteId[] = ['home', 'vocabulary', 'tutor', 'quizzes'];

const routeFromHash = (): RouteId => {
  const h = (typeof location !== 'undefined' ? location.hash : '').replace('#', '');
  return (ROUTES.some((r) => r.id === h) ? h : 'home') as RouteId;
};

// ------------------------------------------------------------------ error boundary
class Boundary extends React.Component<{ children: React.ReactNode; resetKey: string }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message || 'Something went wrong' }; }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.err) this.setState({ err: null }); }
  render() {
    if (this.state.err) return <ErrorBox text={`This page could not load: ${this.state.err}`} retry={() => this.setState({ err: null })} />;
    return this.props.children;
  }
}

// ------------------------------------------------------------------ theme toggle
function ThemeToggle() {
  const { s, set } = useApp();
  const [sysDark, setSys] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const m = matchMedia('(prefers-color-scheme: dark)');
    const h = () => setSys(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  const dark = s.profile.theme === 'dark' || (s.profile.theme === 'system' && sysDark);
  return (
    <button type="button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => set((p) => ({ ...p, profile: { ...p.profile, theme: dark ? 'light' : 'dark' } }))}
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-muted transition hover:text-brand">
      <Icon n={dark ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

function Stats({ compact = false }: { compact?: boolean }) {
  const { s } = useApp();
  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warn/15 px-3 py-1.5 text-sm font-bold text-warn" title="Daily streak"><Icon n="flame" size={16} fill />{streakOf(s)}{!compact && <span className="font-semibold"> day streak</span>}</span>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1.5 text-sm font-bold text-brand" title="Total XP"><Icon n="bolt" size={16} fill />{s.xp.toLocaleString()}{!compact && <span className="font-semibold"> XP</span>}</span>
    </div>
  );
}

// ------------------------------------------------------------------ shell
function Sidebar({ route, go }: { route: RouteId; go: (r: RouteId) => void }) {
  const { s } = useApp();
  const mins = Math.round(((s.activity[today()]?.sec) || 0) / 60);
  const goal = s.profile.dailyMin;
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface px-4 py-5 lg:flex" aria-label="Sidebar">
      <button type="button" onClick={() => go('home')} className="mb-6 px-2 text-left" aria-label="LingoWorld home"><Logo size={42} /></button>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto no-scrollbar" aria-label="Main">
        {ROUTES.map((r) => (
          <button key={r.id} type="button" onClick={() => go(r.id)} aria-current={route === r.id ? 'page' : undefined}
            className={cx('flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition', route === r.id ? 'bg-grad text-white shadow-glow' : 'text-muted hover:bg-soft hover:text-ink')}>
            <Icon n={r.icon} size={19} />{r.label}
          </button>
        ))}
      </nav>
      <div className="mt-4 rounded-2xl bg-soft p-4">
        <div className="flex items-center justify-between text-xs font-semibold text-muted"><span>Today's goal</span><span className="text-ink">{mins}/{goal} min</span></div>
        <Progress value={(mins / Math.max(1, goal)) * 100} className="mt-2" thin />
        <div className="mt-3 flex items-center justify-between text-xs font-semibold text-muted"><span>Level {levelOf(s.xp)}</span><span>{s.xp % 500}/500 XP</span></div>
        <Progress value={((s.xp % 500) / 500) * 100} className="mt-2" thin />
      </div>
    </aside>
  );
}

function BottomNav({ route, go }: { route: RouteId; go: (r: RouteId) => void }) {
  const [more, setMore] = useState(false);
  const rest = ROUTES.filter((r) => !BOTTOM.includes(r.id));
  const moreActive = rest.some((r) => r.id === route);
  useEffect(() => setMore(false), [route]);
  return (
    <>
      {more && (
        <div className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-sm lg:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="lw-sheet absolute inset-x-0 bottom-0 rounded-t-3xl bg-surface p-4 shadow-lift anim-pop" role="dialog" aria-label="More sections">
            <div className="mb-3 flex items-center justify-between px-1"><div className="font-display font-bold text-ink">More</div>
              <button type="button" aria-label="Close menu" className="rounded-lg p-1.5 text-muted hover:bg-soft" onClick={() => setMore(false)}><Icon n="x" /></button></div>
            <div className="grid grid-cols-3 gap-2">
              {rest.map((r) => (
                <button key={r.id} type="button" onClick={() => go(r.id)} className={cx('flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-semibold transition', route === r.id ? 'border-brand bg-soft text-brand' : 'border-line text-ink hover:bg-soft')}>
                  <Icon n={r.icon} size={22} />{r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <nav className="lw-bottom fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface lg:hidden" aria-label="Main">
        {ROUTES.filter((r) => BOTTOM.includes(r.id)).map((r) => (
          <button key={r.id} type="button" onClick={() => go(r.id)} aria-current={route === r.id ? 'page' : undefined}
            className={cx('flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition', route === r.id ? 'text-brand' : 'text-muted')}>
            <span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition', route === r.id && 'bg-soft')}><Icon n={r.icon} size={20} /></span>{r.label}
          </button>
        ))}
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
          className={cx('flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition', moreActive || more ? 'text-brand' : 'text-muted')}>
          <span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition', (moreActive || more) && 'bg-soft')}><Icon n="menu" size={20} /></span>More
        </button>
      </nav>
    </>
  );
}

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="lw-toasts pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('anim-pop pointer-events-auto flex max-w-md items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lift', t.tone === 'good' ? 'bg-good' : t.tone === 'bad' ? 'bg-bad' : 'bg-ink')}>
          <Icon n={t.tone === 'bad' ? 'x' : 'check'} size={16} />{t.text}
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ onboarding
function Onboarding() {
  const { s, set, toast } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [native, setNative] = useState<LangCode>('en');
  const [picked, setPicked] = useState<Record<string, Level>>({});
  const [mins, setMins] = useState(15);
  const [goalText, setGoalText] = useState('');
  const chosen = Object.keys(picked) as LangCode[];

  const finish = (demo: boolean) => {
    if (demo) { set((p) => ({ ...p, profile: { ...p.profile, onboarded: true } })); toast('Welcome! You are exploring with demo data.', 'info'); return; }
    const langs = chosen.map((code) => ({ code, level: picked[code] }));
    const nm = name.trim() || 'Learner';
    set((p) => ({
      ...p,
      profile: { ...p.profile, name: nm, username: nm.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'learner', native, dailyMin: mins, onboarded: true },
      langs, active: langs[0].code, xp: 0, activity: {}, learned: {}, favs: [], custom: [], grammarDone: [], path: {}, quizHistory: [], daily: {},
      speakCount: 0, listenCount: 0, bestStreak: 0, chat: {}, plan: [],
      goals: goalText.trim() ? [{ id: 'g' + Date.now(), text: goalText.trim(), lang: langs[0].code, done: false }] : [],
    }));
    toast(`Welcome, ${nm}! Your learning space is ready.`, 'good');
  };
  const toggle = (c: LangCode) => setPicked((p) => { const n = { ...p }; if (n[c]) delete n[c]; else n[c] = 'Beginner'; return n; });

  return (
    <div className="lw-onb fixed inset-0 z-50 overflow-y-auto bg-bg">
      <div className="lw-gutter mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-6 py-8">
        <div className="flex items-center justify-between"><Logo size={44} />
          <div className="flex gap-1.5" aria-label={`Step ${step + 1} of 3`}>{[0, 1, 2].map((i) => <span key={i} className={cx('h-2 rounded-full transition-all', i === step ? 'w-8 bg-grad' : 'w-2 bg-line')} />)}</div></div>
        <Card className="anim-pop !p-6 sm:!p-8" key={step}>
          {step === 0 && (
            <div className="flex flex-col gap-5">
              <div><h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Learn languages.<br /><span className="text-grad">Explore the world.</span></h1>
                <p className="mt-2 text-muted">Vocabulary, grammar, listening, speaking and an AI tutor in one place. Tell us a little about you.</p></div>
              <Field label="Your name" id="ob-name"><input id="ob-name" className={inputCls} placeholder="e.g. Alex" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} /></Field>
              <Field label="Your native language" id="ob-native" hint="Translations and explanations will use this language.">
                <select id="ob-native" className={inputCls} value={native} onChange={(e) => { const v = e.target.value as LangCode; setNative(v); setPicked((p) => { const n = { ...p }; delete n[v]; return n; }); }}>
                  {LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name} ({l.native})</option>)}
                </select></Field>
              <div className="flex flex-wrap gap-2"><Btn size="lg" onClick={() => setStep(1)}>Continue</Btn>
                <Btn size="lg" v="outline" onClick={() => finish(true)}>Explore with demo data</Btn></div>
            </div>
          )}
          {step === 1 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="font-display text-2xl font-extrabold text-ink">What do you want to learn?</h2><p className="mt-1 text-sm text-muted">Pick one or more languages, then choose your level for each.</p></div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {LANGS.filter((l) => l.code !== native).map((l) => (
                  <button key={l.code} type="button" aria-pressed={!!picked[l.code]} onClick={() => toggle(l.code)}
                    className={cx('flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-semibold transition', picked[l.code] ? 'border-brand bg-soft text-ink' : 'border-line text-ink hover:border-brand/50')}>
                    <span className="text-2xl">{l.flag}</span><span className="min-w-0"><span className="block truncate">{l.name}</span><span className="block truncate text-xs font-medium text-muted">{l.native}</span></span>
                  </button>
                ))}
              </div>
              {chosen.length > 0 && (
                <div className="flex flex-col gap-2 rounded-2xl bg-soft p-3">
                  {chosen.map((c) => (
                    <div key={c} className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-ink">{LANG[c].flag} {LANG[c].name}</span>
                      <div className="flex gap-1" role="group" aria-label={`${LANG[c].name} level`}>{LEVELS.map((lv) => (
                        <button key={lv} type="button" aria-pressed={picked[c] === lv} onClick={() => setPicked((p) => ({ ...p, [c]: lv }))}
                          className={cx('rounded-lg px-2.5 py-1.5 text-xs font-bold transition', picked[c] === lv ? 'bg-grad text-white' : 'bg-surface text-muted hover:text-ink')}>{lv}</button>))}</div></div>
                  ))}
                </div>
              )}
              <div className="flex gap-2"><Btn v="outline" onClick={() => setStep(0)}>Back</Btn><Btn disabled={!chosen.length} onClick={() => setStep(2)}>Continue</Btn></div>
            </div>
          )}
          {step === 2 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="font-display text-2xl font-extrabold text-ink">Set your goal</h2><p className="mt-1 text-sm text-muted">Short daily sessions beat long weekly ones.</p></div>
              <div><div className="mb-2 text-sm font-semibold text-ink">Daily study time</div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Daily minutes">{[5, 10, 15, 20, 30, 45].map((m) => (
                  <button key={m} type="button" aria-pressed={mins === m} onClick={() => setMins(m)} className={cx('rounded-xl border-2 px-4 py-2 text-sm font-bold transition', mins === m ? 'border-brand bg-soft text-brand' : 'border-line text-muted hover:text-ink')}>{m} min</button>))}</div></div>
              <Field label="Personal goal (optional)" id="ob-goal"><input id="ob-goal" className={inputCls} placeholder="e.g. Hold a conversation on my trip" value={goalText} onChange={(e) => setGoalText(e.target.value)} maxLength={100} /></Field>
              <div className="flex gap-2"><Btn v="outline" onClick={() => setStep(1)}>Back</Btn><Btn icon="check" onClick={() => finish(false)}>Start learning</Btn></div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ app
function Shell() {
  const { s, storageOk } = useApp();
  const [route, setRoute] = useState<RouteId>(routeFromHash);
  const [act, setAct] = useState<{ render: (close: () => void) => React.ReactNode } | null>(null);

  useEffect(() => {
    const h = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const go = useCallback((r: RouteId) => {
    setAct(null);
    try { if (location.hash !== '#' + r) location.hash = r; } catch (e) { /* ignore */ }
    setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);
  const close = useCallback(() => setAct(null), []);
  const openAct = useCallback((render: (close: () => void) => React.ReactNode) => setAct({ render }), []);
  const nav = useMemo(() => ({ route, go, openAct }), [route, go, openAct]);

  useEffect(() => {
    if (!act) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [act, close]);

  const label = ROUTES.find((r) => r.id === route)!.label;
  useEffect(() => { document.title = `${label} · LingoWorld`; }, [label]);

  return (
    <NavCtx.Provider value={nav}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <Sidebar route={route} go={go} />
      <div className="lg:pl-64">
        <header className="lw-header sticky z-20 border-b border-line bg-bg/90 backdrop-blur">
          <div className="lw-gutter mx-auto flex max-w-6xl items-center justify-between gap-3 py-2.5">
            <div className="hidden min-w-0 lg:block">{NO_OWN_SWITCH.includes(route) && <LangSwitch />}</div>
            <div className="lg:hidden"><Logo size={34} text={false} /></div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:block lg:block"><Stats /></div><div className="sm:hidden"><Stats compact /></div>
              <ThemeToggle />
              <button type="button" aria-label="Open profile" onClick={() => go('profile')} className="rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-brand/60"><Avatar size={40} /></button>
            </div>
          </div>
          {NO_OWN_SWITCH.includes(route) && <div className="lw-gutter mx-auto max-w-6xl pb-2.5 lg:hidden"><LangSwitch /></div>}
        </header>
        {!storageOk && <div className="lw-gutter mx-auto mt-3 max-w-6xl"><div className="rounded-xl bg-warn/15 px-4 py-2.5 text-sm font-semibold text-warn" role="alert">Browser storage is unavailable, so progress will not be saved after you close this page.</div></div>}
        <main id="main" className="lw-gutter lw-main mx-auto max-w-6xl py-6">
          <Boundary resetKey={route}>{PAGES[route]()}</Boundary>
        </main>
      </div>
      <BottomNav route={route} go={go} />
      {act && (
        <div className="lw-act fixed inset-0 z-40 overflow-y-auto bg-bg" role="region" aria-label="Activity">
          <div className="lw-gutter mx-auto max-w-3xl py-6">
            <Boundary resetKey="act">{act.render(close)}</Boundary>
          </div>
        </div>
      )}
      {!s.profile.onboarded && <Onboarding />}
      <Toasts />
    </NavCtx.Provider>
  );
}

export default function App() {
  return <Provider><Shell /></Provider>;
}
