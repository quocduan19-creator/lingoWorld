import React, { useEffect, useRef, useState } from 'react';
import { LANGS, LANG, LangCode, Level, LEVELS, SCENARIOS, Scenario, phrase, PHRASE_COUNT } from './data';
import { useApp, uid, shuffle, similarity, streakOf, learnedCount, lessonsDone, badgesOf, today, addDays, langProgress, cefrFor, ChatMsg, levelOf } from './store';
import { useNav } from './nav';
import { Btn, Card, Icon, Pill, Progress, PageHead, Tabs, Field, inputCls, Empty, Toggle, Avatar, AVATAR_EMOJI, AVATAR_BG, cx, Modal, ErrorBox } from './ui';
import { QuestionRunner, MatchGame, MemoryGame, buildQuiz, QuizKind, SpeakBtn } from './runner';
import { useLearn, LangSwitch, NoLanguage, Bars, weekData } from './pages1';
import { DemoTutor, TutorEngine } from './tutor';

// ------------------------------------------------------------------ AI tutor
type Diff = 'Easy' | 'Medium' | 'Hard';
interface Scn { sc: Scenario; step: number; ok: number }

export function Tutor({ engine = DemoTutor }: { engine?: TutorEngine }) {
  const { s, set, addXp, toast } = useApp();
  const { lang, native, level } = useLearn();
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [diff, setDiff] = useState<Diff>('Easy');
  const [scn, setScn] = useState<Scn | null>(null);
  const [showScn, setShowScn] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const msgs: ChatMsg[] = (lang && s.chat[lang]) || [];

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, typing]);
  if (!lang) return <div><PageHead title="AI Tutor" /><NoLanguage /></div>;

  const push = (...m: Omit<ChatMsg, 'id'>[]) => set((p) => ({ ...p, chat: { ...p.chat, [lang]: [...(p.chat[lang] || []), ...m.map((x) => ({ ...x, id: uid() }))].slice(-60) } }));
  const later = (fn: () => void, ms = 500) => { setTyping(true); setTimeout(() => { setTyping(false); fn(); }, ms); };

  const present = (sc: Scenario, k: number) => {
    const st = sc.steps[k];
    const goal = `Your goal: say “${phrase(native, st.you)}”`;
    const chips = diff === 'Hard'
      ? [{ label: 'Show hint', value: 'hint' }, { label: 'Exit scenario', value: 'quit' }]
      : [...shuffle([st.you, ...st.others]).map((id) => ({ label: diff === 'Easy' ? `${phrase(lang, id)} — ${phrase(native, id)}` : phrase(lang, id), value: `ans:${id}` })), { label: 'Exit scenario', value: 'quit' }];
    if (st.tutor !== undefined) push({ role: 'tutor', text: phrase(lang, st.tutor), sub: `${diff === 'Easy' ? `(${phrase(native, st.tutor)})\n` : ''}${goal}`, say: { text: phrase(lang, st.tutor), lang }, chips });
    else push({ role: 'tutor', text: st.narr!, sub: goal, chips });
  };
  const start = (sc: Scenario) => {
    setShowScn(false); setScn({ sc, step: 0, ok: 0 });
    push({ role: 'user', text: `Let’s practice: ${sc.title}` });
    later(() => { push({ role: 'tutor', text: `${sc.icon} ${sc.title} — ${diff} mode`, sub: sc.intro }); present(sc, 0); });
  };

  const answerScn = (value: string, label: string) => {
    if (!scn) return;
    const { sc, step } = scn;
    const st = sc.steps[step];
    if (value === 'quit') { push({ role: 'user', text: 'Exit scenario' }); setScn(null); later(() => push({ role: 'tutor', text: 'No problem, we can try again any time.' })); return; }
    if (value === 'hint') { push({ role: 'user', text: 'Show hint' }); later(() => push({ role: 'tutor', text: `Hint: ${phrase(lang, st.you)}`, sub: 'Type it in the box below.', say: { text: phrase(lang, st.you), lang }, chips: [{ label: 'Exit scenario', value: 'quit' }] }), 300); return; }
    const given = value.startsWith('ans:') ? phrase(lang, Number(value.slice(4))) : value;
    const ok = value.startsWith('ans:') ? Number(value.slice(4)) === st.you : similarity(given, phrase(lang, st.you)) >= 0.7;
    push({ role: 'user', text: given });
    const ok2 = scn.ok + (ok ? 1 : 0);
    later(() => {
      push({ role: 'tutor', text: ok ? 'Perfect! That sounds natural. ✅' : 'Not quite. 💡', sub: ok ? undefined : `A natural reply is: ${phrase(lang, st.you)} (${phrase(native, st.you)})`, say: ok ? undefined : { text: phrase(lang, st.you), lang } });
      if (step + 1 >= sc.steps.length) {
        const xp = ok2 * 10 + 10; addXp(xp, { lessons: 1 }); setScn(null);
        push({ role: 'tutor', text: `Scenario complete: ${ok2}/${sc.steps.length} replies were natural. +${xp} XP`, sub: 'Try a harder difficulty or another scenario.', chips: [{ label: 'Choose another scenario', value: 'practice conversation' }] });
        toast(`Scenario complete +${xp} XP`, 'good');
      } else { setScn({ sc, step: step + 1, ok: ok2 }); setTimeout(() => present(sc, step + 1), 350); }
    }, 550);
  };

  const send = async (value: string, label?: string) => {
    const v = value.trim(); if (!v) return;
    setInput('');
    if (scn) { answerScn(v, label || v); return; }
    if (v === 'practice conversation') { push({ role: 'user', text: label || 'Practice a conversation' }); later(() => push({ role: 'tutor', text: 'Choose a scenario and I will play the other person.', chips: SCENARIOS.map((x) => ({ label: `${x.icon} ${x.title}`, value: `scn:${x.id}` })) })); return; }
    if (v.startsWith('scn:')) { const sc = SCENARIOS.find((x) => x.id === v.slice(4)); if (sc) start(sc); return; }
    push({ role: 'user', text: label || v });
    setTyping(true);
    try { const r = await engine.reply(v, { lang, native, level }); await new Promise((r2) => setTimeout(r2, 450)); setTyping(false); push({ role: 'tutor', ...r, say: undefined }); }
    catch (e) { setTyping(false); push({ role: 'tutor', text: 'Sorry, I could not answer that. Please try again.' }); }
    if (/practice|conversation|scenario/.test(v.toLowerCase())) later(() => push({ role: 'tutor', text: 'Pick a scenario:', chips: SCENARIOS.map((x) => ({ label: `${x.icon} ${x.title}`, value: `scn:${x.id}` })) }), 200);
  };

  const last = msgs[msgs.length - 1];
  return (
    <div>
      <PageHead title="AI Language Tutor" sub={`Practice ${LANG[lang].name} with a patient tutor.`} />
      <div className="mb-4 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm text-ink" role="note">
        <b>Demo mode.</b> Replies come from a built-in sample library, not a live AI model. It handles translations of sample words and sentences, simple grammar notes, basic English corrections and scripted role-plays. Connecting a real AI service needs a backend; see the TutorEngine interface in the source.
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><LangSwitch /><div className="flex items-center gap-2"><span className="text-sm font-semibold text-muted">Difficulty</span><Tabs tabs={(['Easy', 'Medium', 'Hard'] as Diff[]).map((d) => ({ id: d, label: d }))} value={diff} onChange={(d) => { if (!scn) setDiff(d); else toast('Finish or exit the scenario to change difficulty'); }} /></div></div>
      <Card className="!p-0 flex h-[62vh] min-h-[460px] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-grad text-white"><Icon n="bot" /></div>
          <div className="min-w-0 flex-1"><div className="font-display font-bold text-ink">Lingo, your tutor</div><div className="text-xs text-muted">{LANG[lang].flag} {LANG[lang].name} · {level} · {scn ? 'role-play' : 'chat'}</div></div>
          <Btn size="sm" v="soft" icon="chat" onClick={() => setShowScn(true)}>Scenarios</Btn>
          <Btn size="sm" v="ghost" icon="trash" aria-label="Clear chat" onClick={() => { set((p) => ({ ...p, chat: { ...p.chat, [lang]: [] } })); setScn(null); }} />
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {msgs.length === 0 && (
            <div className="mx-auto max-w-sm py-6 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-soft text-brand"><Icon n="bot" size={26} /></div><h2 className="mt-3 font-display font-bold text-ink">Say hello to start</h2><p className="text-sm text-muted">Ask for a translation, a grammar explanation, a correction, or practice a real-life conversation.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">{['Hello', 'translate thank you very much', 'explain grammar', 'correct: i dont like teh rain', 'practice conversation'].map((x) => <button key={x} type="button" onClick={() => send(x)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:border-brand/50">{x}</button>)}</div></div>
          )}
          {msgs.map((m) => (
            <div key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cx('max-w-[85%] rounded-2xl px-4 py-2.5', m.role === 'user' ? 'rounded-br-md bg-grad text-white' : 'rounded-bl-md bg-soft text-ink')}>
                <div className="flex items-start gap-2"><div className="whitespace-pre-line break-words font-medium">{m.text}</div>{m.say && <SpeakBtn text={m.say.text} lang={m.say.lang} size="sm" />}</div>
                {m.sub && <div className="mt-1 whitespace-pre-line text-sm opacity-80">{m.sub}</div>}
                {m.chips && m.chips.length > 0 && m === last && (
                  <div className="mt-2.5 flex flex-wrap gap-2">{m.chips.map((c) => <button key={c.value} type="button" onClick={() => send(c.value, c.label.split(' — ')[0])} className="rounded-full border border-brand/40 bg-surface px-3 py-1.5 text-left text-sm font-semibold text-brand hover:bg-bg">{c.label}</button>)}</div>
                )}
              </div>
            </div>
          ))}
          {typing && <div className="flex"><div className="flex gap-1 rounded-2xl rounded-bl-md bg-soft px-4 py-3" aria-label="Tutor is typing">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-brand" style={{ animationDelay: `${i * 0.15}s` }} />)}</div></div>}
          <div ref={end} />
        </div>
        <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input aria-label="Message the tutor" className={inputCls} value={input} onChange={(e) => setInput(e.target.value)} placeholder={scn ? `Reply in ${LANG[lang].name}…` : 'Ask a question or type “help”'} />
          <Btn type="submit" icon="send" disabled={!input.trim() || typing} aria-label="Send">Send</Btn>
        </form>
      </Card>
      {showScn && (
        <Modal title="Conversation scenarios" onClose={() => setShowScn(false)}>
          <p className="mb-3 text-sm text-muted">Difficulty: <b className="text-ink">{diff}</b>. {diff === 'Easy' ? 'Choices show translations.' : diff === 'Medium' ? 'Choices show only the target language.' : 'You type your own replies.'}</p>
          <div className="grid gap-2">{SCENARIOS.map((x) => <button key={x.id} type="button" onClick={() => start(x)} className="flex items-center gap-3 rounded-xl border border-line bg-bg p-3 text-left hover:border-brand/50"><span className="text-2xl">{x.icon}</span><span className="font-semibold text-ink">{x.title}</span></button>)}</div>
        </Modal>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ quizzes
const GAMES: { id: string; title: string; sub: string; icon: string; kind: QuizKind | 'match' | 'memory' }[] = [
  { id: 'mcq', title: 'Multiple choice', sub: 'Word meanings in both directions', icon: 'check', kind: 'mcq' },
  { id: 'match', title: 'Word matching', sub: 'Pair six words with their meanings', icon: 'cards', kind: 'match' },
  { id: 'arrange', title: 'Sentence arrangement', sub: 'Put the words in the right order', icon: 'menu', kind: 'arrange' },
  { id: 'fill', title: 'Fill in the blanks', sub: 'Complete everyday sentences', icon: 'pencil', kind: 'fill' },
  { id: 'translate', title: 'Translation challenge', sub: 'Translate full sentences', icon: 'globe', kind: 'translate' },
  { id: 'listen', title: 'Listening quiz', sub: 'Hear it, pick the meaning', icon: 'headphones', kind: 'listen' },
  { id: 'memory', title: 'Vocabulary memory game', sub: 'Flip cards to find pairs', icon: 'star', kind: 'memory' },
  { id: 'mixed', title: 'Mixed challenge', sub: 'A bit of everything', icon: 'bolt', kind: 'mixed' },
];
export function Quizzes() {
  const { s, set, toast } = useApp();
  const { lang, native } = useLearn();
  const { openAct } = useNav();
  const [fl, setFl] = useState('all');
  const [fk, setFk] = useState('all');
  const [clearAsk, setClearAsk] = useState(false);
  if (!lang) return <div><PageHead title="Quizzes & Games" /><NoLanguage /></div>;
  const play = (g: (typeof GAMES)[number]) => {
    if (g.kind === 'match') openAct((c) => <MatchGame lang={lang} native={native} onClose={c} />);
    else if (g.kind === 'memory') openAct((c) => <MemoryGame lang={lang} native={native} onClose={c} />);
    else openAct((c) => <QuestionRunner title={g.title} questions={buildQuiz(g.kind as QuizKind, lang, native, 6)} lang={lang} onClose={c} record={{ title: `${LANG[lang].name} ${g.title.toLowerCase()}`, kind: g.title, lang }} />);
  };
  const hist = s.quizHistory.filter((h) => (fl === 'all' || h.lang === fl) && (fk === 'all' || h.kind === fk));
  const kinds = Array.from(new Set(s.quizHistory.map((h) => h.kind)));
  return (
    <div>
      <PageHead title="Quizzes & Games" sub="Earn 10 XP per correct answer and 20 bonus XP for a perfect score." />
      <div className="mb-5"><LangSwitch /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {GAMES.map((g) => (
          <Card key={g.id} onClick={() => play(g)}>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-grad text-white"><Icon n={g.icon} /></div>
            <h2 className="mt-3 font-display font-bold text-ink">{g.title}</h2><p className="text-sm text-muted">{g.sub}</p><div className="mt-3 text-sm font-semibold text-brand">Play →</div>
          </Card>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-ink">Quiz history</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter by language" className={cx(inputCls, '!w-auto')} value={fl} onChange={(e) => setFl(e.target.value)}><option value="all">All languages</option>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
          <select aria-label="Filter by type" className={cx(inputCls, '!w-auto')} value={fk} onChange={(e) => setFk(e.target.value)}><option value="all">All types</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
          {s.quizHistory.length > 0 && (clearAsk ? <Btn v="danger" size="sm" onClick={() => { set((p) => ({ ...p, quizHistory: [] })); setClearAsk(false); toast('History cleared'); }}>Confirm clear</Btn> : <Btn v="ghost" size="sm" icon="trash" onClick={() => setClearAsk(true)}>Clear</Btn>)}
        </div>
      </div>
      <div className="mt-4">
        {hist.length === 0 ? <Empty icon="trophy" title="No results yet" text={s.quizHistory.length ? 'No quizzes match these filters.' : 'Finish a quiz or game and your scores will show up here.'} /> : (
          <ul className="space-y-2">
            {hist.map((h) => {
              const pct = Math.round((h.score / h.total) * 100);
              return (
                <li key={h.id}><Card className="!p-4 flex items-center gap-3">
                  <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display font-extrabold', pct >= 80 ? 'bg-good/15 text-good' : pct >= 50 ? 'bg-warn/15 text-warn' : 'bg-bad/15 text-bad')}>{pct}%</div>
                  <div className="min-w-0 flex-1"><div className="truncate font-semibold capitalize text-ink">{LANG[h.lang].flag} {h.title}</div><div className="text-xs text-muted">{h.score}/{h.total} correct · {new Date(h.at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</div></div>
                  <Pill tone="good">+{h.xp} XP</Pill>
                  <Btn v="ghost" size="sm" icon="trash" aria-label="Delete result" onClick={() => set((p) => ({ ...p, quizHistory: p.quizHistory.filter((x) => x.id !== h.id) }))} />
                </Card></li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ statistics
export function Statistics() {
  const { s } = useApp();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const t = today();
  const totalSec = Object.values(s.activity).reduce((a, d) => a + d.sec, 0);
  const h = Math.floor(totalSec / 3600), m = Math.round((totalSec % 3600) / 60);
  const avg = s.quizHistory.length ? Math.round((s.quizHistory.reduce((a, q) => a + q.score / q.total, 0) / s.quizHistory.length) * 100) : 0;
  const month = Array.from({ length: 30 }, (_, i) => { const d = addDays(t, i - 29); return { label: d.slice(5), value: Math.round((s.activity[d]?.sec || 0) / 60), hi: i === 29 }; });
  const monthTotal = month.reduce((a, d) => a + d.value, 0);
  const weekTotal = weekData(s).reduce((a, d) => a + d.value, 0);
  const badges = badgesOf(s);
  const kpis = [
    { icon: 'clock', label: 'Study time', value: `${h}h ${m}m` }, { icon: 'book', label: 'Words learned', value: String(learnedCount(s)) },
    { icon: 'check', label: 'Lessons completed', value: String(lessonsDone(s)) }, { icon: 'trophy', label: 'Avg. quiz score', value: s.quizHistory.length ? `${avg}%` : '—' },
    { icon: 'flame', label: 'Streak (best)', value: `${streakOf(s)} (${Math.max(s.bestStreak, streakOf(s))})` }, { icon: 'bolt', label: 'XP points', value: s.xp.toLocaleString() },
  ];
  const recent = s.quizHistory.slice(0, 8).reverse().map((q, i) => ({ label: `#${i + 1}`, value: Math.round((q.score / q.total) * 100), hi: false }));
  return (
    <div>
      <PageHead title="Statistics" sub="Your progress, activity and achievements." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => <Card key={k.label} className="!p-4"><div className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon n={k.icon} size={16} className="text-brand" />{k.label}</div><div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-ink">{k.value}</div></Card>)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold text-ink">Activity</h2><p className="text-sm text-muted">{range === 'week' ? `${weekTotal} minutes in the last 7 days` : `${monthTotal} minutes in the last 30 days`}</p></div><Tabs tabs={[{ id: 'week', label: 'Weekly' }, { id: 'month', label: 'Monthly' }]} value={range} onChange={setRange} /></div>
          <div className="mt-5">{range === 'week' ? <Bars data={weekData(s)} height={180} /> : <><Bars data={month} height={180} /><div className="mt-1 flex justify-between text-[11px] text-muted"><span>{month[0].label}</span><span>Today</span></div></>}</div>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-bold text-ink">Progress by language</h2>
          {s.langs.length === 0 ? <p className="mt-3 text-sm text-muted">Add a language to see progress.</p> : (
            <ul className="mt-4 space-y-4">{s.langs.map((l) => <li key={l.code}><div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-ink">{LANG[l.code].flag} {LANG[l.code].name} <span className="text-muted">· {cefrFor(s, l.code)}</span></span><span className="tabular-nums text-muted">{langProgress(s, l.code)}%</span></div><Progress value={langProgress(s, l.code)} /></li>)}</ul>
          )}
        </Card>
      </div>
      <Card className="mt-6">
        <h2 className="font-display text-lg font-bold text-ink">Recent quiz scores (%)</h2>
        <div className="mt-4">{recent.length ? <Bars data={recent} height={150} /> : <Empty icon="trophy" title="No quiz scores yet" text="Play a quiz to see your scores here." />}</div>
      </Card>
      <h2 className="mb-3 mt-8 font-display text-xl font-bold text-ink">Achievements</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {badges.map((b) => {
          const got = b.have >= b.need;
          return (
            <Card key={b.id} className={cx('!p-4 text-center', !got && 'opacity-90')}>
              <div className={cx('mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl', got ? 'bg-grad shadow-glow' : 'bg-line grayscale')}>{b.icon}</div>
              <div className="mt-3 font-display font-bold text-ink">{b.name}</div><div className="text-xs text-muted">{b.desc}</div>
              <div className="mt-3"><Progress value={(b.have / b.need) * 100} thin /></div>
              <div className="mt-1 text-xs font-semibold text-muted">{got ? 'Unlocked' : `${b.have}/${b.need}`}</div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ profile
function resizeImage(file: File, size = 160): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = () => rej(new Error('read'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('decode'));
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = size; c.height = size;
        const ctx = c.getContext('2d')!; const m = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
        res(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}

export function Profile() {
  const { s, set, toast, reset, storageOk } = useApp();
  const p = s.profile;
  const [name, setName] = useState(p.name);
  const [user, setUser] = useState(p.username);
  const [goal, setGoal] = useState(p.dailyMin);
  const [reminder, setReminder] = useState(p.reminder);
  const [errs, setErrs] = useState<{ name?: string; user?: string; img?: string }>({});
  const [ask, setAsk] = useState(false);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errs = {};
    if (name.trim().length < 2) er.name = 'Enter at least 2 characters.';
    if (!/^[a-z0-9._]{3,20}$/.test(user)) er.user = 'Use 3–20 lowercase letters, numbers, dots or underscores.';
    setErrs(er);
    if (Object.keys(er).length) return;
    set((x) => ({ ...x, profile: { ...x.profile, name: name.trim(), username: user, dailyMin: goal, reminder } }));
    toast('Profile saved', 'good');
  };
  const upd = (patch: Partial<typeof p>) => set((x) => ({ ...x, profile: { ...x.profile, ...patch } }));
  const onFile = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErrs({ ...errs, img: 'Choose an image file.' }); return; }
    try { const url = await resizeImage(f); upd({ avatar: { kind: 'image', value: url, bg: 0 } }); setErrs({ ...errs, img: undefined }); toast('Photo updated', 'good'); }
    catch (e) { setErrs({ ...errs, img: 'That image could not be read. Try a different file.' }); }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="Profile & Settings" sub="Manage how LingoWorld looks and how you learn." />
      {!storageOk && <div className="mb-4"><ErrorBox text="Browser storage is unavailable, so progress will be lost when you close this page." /></div>}
      <Card>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar size={88} />
          <div className="min-w-0 flex-1">
            <div className="mb-2 text-sm font-semibold text-ink">Profile picture</div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_EMOJI.map((e, i) => <button key={e} type="button" aria-label={`Use ${e} avatar`} onClick={() => upd({ avatar: { kind: 'emoji', value: e, bg: i } })} className={cx('flex h-10 w-10 items-center justify-center rounded-full text-xl', p.avatar.kind === 'emoji' && p.avatar.value === e && 'ring-2 ring-brand ring-offset-2 ring-offset-surface')} style={{ background: AVATAR_BG[i % AVATAR_BG.length] }}>{e}</button>)}
            </div>
            <div className="mt-3 flex items-center gap-2"><label className="cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-soft" htmlFor="avatar-file">Upload photo</label><input id="avatar-file" type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />{errs.img && <span className="text-sm text-bad">{errs.img}</span>}</div>
          </div>
        </div>
      </Card>
      <form onSubmit={save}>
        <Card className="mt-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-ink">Account</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" id="pf-name"><input id="pf-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />{errs.name && <p className="text-sm text-bad">{errs.name}</p>}</Field>
            <Field label="Username" id="pf-user"><input id="pf-user" className={inputCls} value={user} onChange={(e) => setUser(e.target.value.toLowerCase())} />{errs.user && <p className="text-sm text-bad">{errs.user}</p>}</Field>
          </div>
          <Field label={`Daily learning goal: ${goal} minutes`} id="pf-goal"><input id="pf-goal" type="range" min={5} max={90} step={5} value={goal} onChange={(e) => setGoal(Number(e.target.value))} className="w-full accent-[rgb(var(--brand))]" /></Field>
          <div className="flex justify-end"><Btn type="submit">Save changes</Btn></div>
        </Card>
      </form>
      <Card className="mt-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">Languages</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Native language" id="pf-native"><select id="pf-native" className={inputCls} value={p.native} onChange={(e) => upd({ native: e.target.value as LangCode })}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}</select></Field>
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold text-ink">Learning languages and levels</div>
          {s.langs.length === 0 ? <p className="text-sm text-muted">You are not learning any language yet. Add one in My Languages.</p> : (
            <ul className="space-y-2">{s.langs.map((l) => <li key={l.code} className="flex items-center gap-3 rounded-xl bg-bg p-3"><span className="text-2xl">{LANG[l.code].flag}</span><span className="flex-1 font-semibold text-ink">{LANG[l.code].name}</span>
              <select aria-label={`${LANG[l.code].name} level`} className={cx(inputCls, '!w-auto')} value={l.level} onChange={(e) => set((x) => ({ ...x, langs: x.langs.map((y) => (y.code === l.code ? { ...y, level: e.target.value as Level } : y)) }))}>{LEVELS.map((v) => <option key={v}>{v}</option>)}</select></li>)}</ul>
          )}
        </div>
      </Card>
      <Card className="mt-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">Appearance</h2>
        <Tabs tabs={[{ id: 'system', label: 'System', icon: 'globe' }, { id: 'light', label: 'Light', icon: 'sun' }, { id: 'dark', label: 'Dark', icon: 'moon' }]} value={p.theme} onChange={(t) => upd({ theme: t })} />
      </Card>
      <Card className="mt-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">Notifications</h2>
        {([['daily', 'Daily practice reminder'], ['streak', 'Streak at risk alert'], ['weekly', 'Weekly progress summary']] as const).map(([k, label]) => (
          <div key={k} className="flex items-center justify-between gap-3"><span className="text-ink">{label}</span><Toggle on={p.notif[k]} label={label} onChange={(v) => upd({ notif: { ...p.notif, [k]: v } })} /></div>
        ))}
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Reminder time" id="pf-rem" hint="Saved with “Save changes” above. Reminders appear in your planner; this demo does not send push notifications."><input id="pf-rem" type="time" className={inputCls} value={reminder} onChange={(e) => setReminder(e.target.value)} /></Field></div>
      </Card>
      <Card className="mt-5">
        <h2 className="font-display text-lg font-bold text-ink">Your data</h2>
        <p className="mt-1 text-sm text-muted">Progress is saved in this browser. The profile starts with sample data so you can explore; reset it to start from the demo state again.</p>
        <div className="mt-3">{ask ? <div className="flex items-center gap-2"><Btn v="danger" onClick={() => { reset(); setAsk(false); setName('Alex Morgan'); setUser('alex.explores'); toast('Demo data restored'); }}>Yes, reset everything</Btn><Btn v="ghost" onClick={() => setAsk(false)}>Cancel</Btn></div> : <Btn v="outline" icon="refresh" onClick={() => setAsk(true)}>Reset to demo data</Btn>}</div>
      </Card>
    </div>
  );
}
