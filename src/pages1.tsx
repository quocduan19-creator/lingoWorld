import React, { useMemo, useState } from 'react';
import { LANGS, LANG, LangCode, Level, LEVELS, CEFR, CEFR_NAMES, CATEGORIES, VOCAB, GRAMMAR, phrase, PHRASE_COUNT } from './data';
import { useApp, today, addDays, streakOf, levelOf, learnedCount, cefrFor, langProgress, pathProgress, uid, shuffle, dayNumber, PlanItem, Goal, CustomWord } from './store';
import { useNav } from './nav';
import { Btn, Card, Icon, Pill, Progress, Ring, Modal, Empty, Field, inputCls, PageHead, Tabs, Avatar, cx, useLoading, Skeleton } from './ui';
import { allCards, Flashcards, grammarQ, listenQ, QuestionRunner, buildQuiz, WordCard as CardT, SpeakBtn } from './runner';
import { PATH_KINDS, pathNode, SpeakingDrill } from './activities';

// ------------------------------------------------------------------ shared hooks
export function useLearn() {
  const { s } = useApp();
  const lang = s.langs.some((l) => l.code === s.active) ? s.active : (s.langs[0]?.code as LangCode | undefined);
  const level: Level = s.langs.find((l) => l.code === lang)?.level ?? 'Beginner';
  return { s, lang, native: s.profile.native, level };
}

export function NoLanguage() {
  const { go } = useNav();
  return <Empty icon="globe" title="Pick a language to start" text="Add at least one language you want to learn and your lessons will appear here." action={<Btn onClick={() => go('languages')}>Choose languages</Btn>} />;
}

export function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { s, set } = useApp();
  if (!s.langs.length) return null;
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Active language">
      {s.langs.map((l) => (
        <button key={l.code} type="button" onClick={() => set((p) => ({ ...p, active: l.code }))} aria-pressed={s.active === l.code}
          className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition', s.active === l.code ? 'border-transparent bg-grad text-white shadow-glow' : 'border-line bg-surface text-ink hover:border-brand/50')}>
          <span>{LANG[l.code].flag}</span>{!compact && LANG[l.code].name}
        </button>
      ))}
    </div>
  );
}

export function usePathLauncher() {
  const { s, set, addXp, toast } = useApp();
  const { openAct } = useNav();
  return (itemId: string, lang: LangCode) => {
    const markDone = (id: string) => {
      set((p) => {
        const cur = p.path[lang] || [];
        if (cur.includes(id)) return p;
        return { ...p, path: { ...p.path, [lang]: [...cur, id] } };
      });
      if (!(s.path[lang] || []).includes(id)) { addXp(25, { lessons: 1 }); toast('Lesson complete! +25 XP', 'good'); }
    };
    openAct((close) => pathNode(itemId, lang, s.profile.native, close, markDone, s.custom));
  };
}

export function nextPathItem(path: string[]): string | null {
  for (const c of CEFR) for (const k of PATH_KINDS) { const id = `${c}:${k.id}`; if (!path.includes(id)) return id; }
  return null;
}
const kindLabel = (id: string) => PATH_KINDS.find((k) => k.id === id.split(':')[1])?.label ?? '';

// ------------------------------------------------------------------ charts
export function Bars({ data, height = 140 }: { data: { label: string; value: number; hi?: boolean }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const dense = data.length > 12;
  return (
    <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label={`Bar chart: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}>
      {data.map((d, i) => (
        <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          {!dense && <span className="text-[11px] font-semibold tabular-nums text-muted">{d.value || ''}</span>}
          <div className={cx('w-full rounded-t-md', d.hi ? 'bg-grad' : 'bg-brand/35')} style={{ height: `${Math.max(d.value ? 4 : 2, (d.value / max) * (height - 34))}px`, opacity: d.value ? 1 : 0.35 }} title={`${d.label}: ${d.value}`} />
          {!dense && <span className={cx('text-[11px]', d.hi ? 'font-bold text-ink' : 'text-muted')}>{d.label}</span>}
        </div>
      ))}
    </div>
  );
}
export function weekData(s: ReturnType<typeof useApp>['s']) {
  const t = today();
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i - 6);
    const dt = new Date(d + 'T12:00:00');
    return { label: dt.toLocaleDateString('en', { weekday: 'short' }), value: Math.round((s.activity[d]?.sec || 0) / 60), hi: i === 6 };
  });
}

// ------------------------------------------------------------------ daily challenge
function DailyChallenge() {
  const { s, set, addXp, toast } = useApp();
  const { lang, native } = useLearn();
  const { openAct } = useNav();
  if (!lang) return null;
  const t = today();
  const done = s.daily[t] || [];
  const complete = (id: string) => {
    if (done.includes(id)) return;
    set((p) => ({ ...p, daily: { ...p.daily, [t]: [...(p.daily[t] || []), id] } }));
    addXp(20, { lessons: 1 });
    toast('Challenge task complete! +20 XP', 'good');
    if (done.length + 1 === 5) { addXp(50); toast('Daily challenge cleared! +50 XP bonus', 'good'); }
  };
  const words = shuffle(VOCAB, dayNumber() + lang.charCodeAt(0)).slice(0, 10);
  const tasks = [
    { id: 'words', icon: 'book', label: '10 new words', run: () => openAct((close) => <Flashcards cards={words.map((w) => allCards(lang, native, [])[VOCAB.indexOf(w)])} lang={lang} title="Today’s 10 words" onClose={close} onDone={() => complete('words')} />) },
    { id: 'grammar', icon: 'pencil', label: '1 grammar exercise', run: () => openAct((close) => <QuestionRunner title="Grammar exercise" questions={[grammarQ(lang, dayNumber() % 3)]} lang={lang} onClose={close} onComplete={() => complete('grammar')} />) },
    { id: 'listening', icon: 'headphones', label: '1 listening challenge', run: () => openAct((close) => <QuestionRunner title="Listening challenge" questions={[listenQ(lang, native, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), listenQ(lang, native, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])]} lang={lang} onClose={close} onComplete={() => complete('listening')} />) },
    { id: 'speaking', icon: 'mic', label: '1 speaking challenge', run: () => openAct((close) => { const id = dayNumber() % PHRASE_COUNT; return <SpeakingDrill title="Speaking challenge" targets={[{ text: phrase(lang, id), meaning: phrase(native, id) }]} lang={lang} onClose={close} onComplete={() => complete('speaking')} />; }) },
    { id: 'quiz', icon: 'trophy', label: 'Short quiz', run: () => openAct((close) => <QuestionRunner title="Daily quiz" questions={buildQuiz('mixed', lang, native, 5)} lang={lang} onClose={close} onComplete={() => complete('quiz')} record={{ title: `${LANG[lang].name} daily quiz`, kind: 'Daily', lang }} />) },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-display text-lg font-bold text-ink">Daily challenge · {LANG[lang].flag} {LANG[lang].name}</h2><p className="text-sm text-muted">Five tasks, 20 XP each, plus 50 XP for clearing them all.</p></div>
        <Pill tone={done.length === 5 ? 'good' : 'brand'}>{done.length}/5 done</Pill>
      </div>
      <Progress value={(done.length / 5) * 100} className="mt-3" />
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {tasks.map((k) => (
          <button key={k.id} type="button" onClick={k.run} className="flex items-center gap-3 rounded-xl border border-line bg-bg p-3 text-left transition hover:border-brand/50">
            <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', done.includes(k.id) ? 'bg-good/15 text-good' : 'bg-soft text-brand')}><Icon n={done.includes(k.id) ? 'check' : k.icon} size={18} /></span>
            <span className="min-w-0 flex-1 text-sm font-semibold text-ink">{k.label}</span>
            <span className="text-xs font-semibold text-muted">{done.includes(k.id) ? 'Replay' : 'Start'}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------ home
export function Home() {
  const { s, set, toast } = useApp();
  const { go, openAct } = useNav();
  const { lang, native, level } = useLearn();
  const launch = usePathLauncher();
  const loading = useLoading(500);
  const [planEdit, setPlanEdit] = useState<PlanItem | 'new' | null>(null);
  const t = today();
  const minToday = Math.round((s.activity[t]?.sec || 0) / 60);
  const pct = Math.min(100, (minToday / s.profile.dailyMin) * 100);
  const streak = streakOf(s);
  const lvl = levelOf(s.xp);
  const next = lang ? nextPathItem(s.path[lang] || []) : null;
  const first = s.profile.name.split(' ')[0] || 'there';
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (loading) return <div className="space-y-4"><Skeleton className="h-44" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div><Skeleton className="h-64" /></div>;

  const recs: { icon: string; title: string; sub: string; run: () => void }[] = [];
  if (lang) {
    if (next) recs.push({ icon: PATH_KINDS.find((k) => k.id === next.split(':')[1])!.icon, title: `${next.split(':')[0]} ${kindLabel(next)}`, sub: 'Next step on your learning path', run: () => launch(next, lang) });
    const hard = allCards(lang, native, s.custom).filter((c) => s.learned[c.key] === 'difficult');
    if (hard.length) recs.push({ icon: 'cards', title: `Review ${hard.length} difficult ${hard.length === 1 ? 'word' : 'words'}`, sub: 'Spaced practice for tricky vocabulary', run: () => openAct((close) => <Flashcards cards={hard} lang={lang} title="Difficult words" onClose={close} />) });
    const gi = ['Beginner', 'Intermediate', 'Advanced'].indexOf(level);
    recs.push({ icon: 'pencil', title: GRAMMAR[lang][gi].title, sub: `${level} grammar lesson`, run: () => go('grammar') });
    recs.push({ icon: 'mic', title: 'Speaking practice', sub: 'Say five everyday sentences aloud', run: () => go('speaking') });
  }
  const upcoming = [...s.plan].filter((p) => p.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-grad p-6 text-white shadow-glow sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10" /><div className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar size={64} />
            <div className="min-w-0">
              <div className="text-sm opacity-90">{greet},</div>
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Welcome back, {first}!</h1>
              <div className="mt-1 text-sm opacity-90">@{s.profile.username} · Level {lvl} Explorer</div>
            </div>
          </div>
          <Btn size="lg" v="outline" className="!border-transparent !bg-white !text-brand" icon="play" onClick={() => (lang && next ? launch(next, lang) : go('languages'))}>Continue Learning</Btn>
        </div>
        <div className="relative mt-6">
          <div className="mb-1.5 flex justify-between text-sm font-semibold"><span>Daily goal</span><span className="tabular-nums">{minToday} / {s.profile.dailyMin} min</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white transition-all duration-700" style={{ width: `${pct}%` }} /></div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="!p-4"><div className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon n="flame" className="text-warn" size={18} />Daily streak</div><div className="mt-1 font-display text-3xl font-extrabold text-ink">{streak}<span className="ml-1 text-base font-semibold text-muted">{streak === 1 ? "day" : "days"}</span></div></Card>
        <Card className="!p-4"><div className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon n="bolt" className="text-brand" size={18} />Total XP</div><div className="mt-1 font-display text-3xl font-extrabold text-ink tabular-nums">{s.xp.toLocaleString()}</div></Card>
        <Card className="!p-4"><div className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon n="star" className="text-brand2" size={18} />Level {lvl}</div><div className="mt-2"><Progress value={((s.xp % 500) / 500) * 100} /></div><div className="mt-1 text-xs text-muted">{500 - (s.xp % 500)} XP to level {lvl + 1}</div></Card>
        <Card className="!p-4"><div className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon n="target" className="text-good" size={18} />Current level</div><div className="mt-1 font-display text-3xl font-extrabold text-ink">{lang ? cefrFor(s, lang) : '—'}</div><div className="text-xs text-muted">{lang ? CEFR_NAMES[cefrFor(s, lang)] : 'No language selected'}</div></Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-bold text-ink">Currently learning</h2><Btn size="sm" v="soft" icon="plus" onClick={() => go('languages')}>Add language</Btn></div>
        {s.langs.length === 0 ? <div className="mt-3"><NoLanguage /></div> : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {s.langs.map((l) => (
              <button key={l.code} type="button" onClick={() => set((p) => ({ ...p, active: l.code }))} className={cx('rounded-2xl border-2 p-4 text-left transition', s.active === l.code ? 'border-brand bg-soft' : 'border-line hover:border-brand/40')}>
                <div className="flex items-center justify-between"><span className="text-3xl">{LANG[l.code].flag}</span><Pill tone="brand">{l.level}</Pill></div>
                <div className="mt-2 font-display font-bold text-ink">{LANG[l.code].name}</div>
                <div className="mt-2 flex items-center gap-2"><Progress value={langProgress(s, l.code)} thin /><span className="text-xs font-semibold tabular-nums text-muted">{langProgress(s, l.code)}%</span></div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-lg font-bold text-ink">Today’s recommended lessons</h2>
          {recs.length === 0 ? <div className="mt-3"><Empty icon="book" title="No lessons yet" text="Choose a language to get recommendations." /></div> : (
            <ul className="mt-3 space-y-2">
              {recs.map((r, i) => (
                <li key={i}><button type="button" onClick={r.run} className="flex w-full items-center gap-3 rounded-xl border border-line bg-bg p-3 text-left transition hover:border-brand/50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-brand"><Icon n={r.icon} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{r.title}</span><span className="block truncate text-xs text-muted">{r.sub}</span></span>
                  <Icon n="right" className="text-muted" size={18} />
                </button></li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold text-ink">Weekly learning</h2><span className="text-xs font-semibold text-muted">minutes per day</span></div>
          <div className="mt-4"><Bars data={weekData(s)} /></div>
        </Card>
      </div>

      <DailyChallenge />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-bold text-ink">Upcoming learning activities</h2><Btn size="sm" icon="plus" onClick={() => setPlanEdit('new')}>Plan activity</Btn></div>
        {upcoming.length === 0 ? <div className="mt-3"><Empty icon="calendar" title="Nothing planned" text="Schedule a lesson, quiz or speaking session to stay on track." action={<Btn onClick={() => setPlanEdit('new')}>Plan activity</Btn>} /></div> : (
          <ul className="mt-3 divide-y divide-line">
            {upcoming.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-soft text-brand"><span className="text-[10px] font-bold uppercase">{new Date(p.date + 'T12:00:00').toLocaleDateString('en', { month: 'short' })}</span><span className="font-display text-base font-extrabold leading-none">{new Date(p.date + 'T12:00:00').getDate()}</span></div>
                <div className="min-w-0 flex-1"><div className="truncate font-semibold text-ink">{LANG[p.lang].flag} {p.title}</div><div className="text-xs text-muted">{p.date === t ? 'Today' : p.date === addDays(t, 1) ? 'Tomorrow' : p.date} at {p.time}</div></div>
                <Btn v="ghost" size="sm" icon="pencil" aria-label={`Edit ${p.title}`} onClick={() => setPlanEdit(p)} />
                <Btn v="ghost" size="sm" icon="trash" aria-label={`Delete ${p.title}`} onClick={() => { set((st) => ({ ...st, plan: st.plan.filter((x) => x.id !== p.id) })); toast('Activity removed'); }} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      {planEdit && <PlanModal item={planEdit === 'new' ? null : planEdit} onClose={() => setPlanEdit(null)} />}
    </div>
  );
}

function PlanModal({ item, onClose }: { item: PlanItem | null; onClose: () => void }) {
  const { s, set, toast } = useApp();
  const [title, setTitle] = useState(item?.title ?? '');
  const [date, setDate] = useState(item?.date ?? today());
  const [time, setTime] = useState(item?.time ?? '19:00');
  const [lang, setLang] = useState<LangCode>(item?.lang ?? (s.active));
  const [err, setErr] = useState('');
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErr('Give the activity a name.'); return; }
    const it: PlanItem = { id: item?.id ?? uid(), title: title.trim(), date, time, lang };
    set((p) => ({ ...p, plan: item ? p.plan.map((x) => (x.id === it.id ? it : x)) : [...p.plan, it] }));
    toast(item ? 'Activity updated' : 'Activity planned', 'good'); onClose();
  };
  return (
    <Modal title={item ? 'Edit activity' : 'Plan an activity'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Activity" id="plan-title"><input id="plan-title" className={inputCls} value={title} onChange={(e) => { setTitle(e.target.value); setErr(''); }} placeholder="e.g. Speaking challenge" />{err && <p className="text-sm text-bad">{err}</p>}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" id="plan-date"><input id="plan-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Time" id="plan-time"><input id="plan-time" type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        </div>
        <Field label="Language" id="plan-lang"><select id="plan-lang" className={inputCls} value={lang} onChange={(e) => setLang(e.target.value as LangCode)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}</select></Field>
        <div className="flex justify-end gap-2"><Btn v="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Save</Btn></div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ my languages
export function Languages() {
  const { s, set, toast } = useApp();
  const [tab, setTab] = useState<'langs' | 'path' | 'goals'>('langs');
  return (
    <div>
      <PageHead title="My Languages" sub="Choose what you learn, track your CEFR path and set personal goals." />
      <Tabs tabs={[{ id: 'langs', label: 'Languages', icon: 'globe' }, { id: 'path', label: 'Learning path', icon: 'target' }, { id: 'goals', label: 'Goals', icon: 'star' }]} value={tab} onChange={setTab} />
      <div className="mt-6">{tab === 'langs' ? <LangGrid /> : tab === 'path' ? <PathView /> : <GoalsView />}</div>
    </div>
  );
}

function LangGrid() {
  const { s, set, toast } = useApp();
  const [confirm, setConfirm] = useState<LangCode | null>(null);
  const add = (code: LangCode) => { set((p) => ({ ...p, langs: [...p.langs, { code, level: 'Beginner' }], active: code })); toast(`${LANG[code].name} added`, 'good'); };
  const remove = (code: LangCode) => { set((p) => { const langs = p.langs.filter((l) => l.code !== code); return { ...p, langs, active: p.active === code ? (langs[0]?.code ?? p.active) : p.active }; }); setConfirm(null); toast(`${LANG[code].name} removed (progress is kept)`); };
  return (
    <div className="space-y-6">
      <Card>
        <Field label="My native language" id="native" hint="Translations and explanations are shown in this language where available.">
          <select id="native" className={cx(inputCls, 'max-w-xs')} value={s.profile.native} onChange={(e) => set((p) => ({ ...p, profile: { ...p.profile, native: e.target.value as LangCode } }))}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name} · {l.native}</option>)}</select>
        </Field>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LANGS.map((l) => {
          const mine = s.langs.find((x) => x.code === l.code);
          const isNative = s.profile.native === l.code;
          return (
            <Card key={l.code} className={cx(s.active === l.code && mine && 'ring-2 ring-brand')}>
              <div className="flex items-start justify-between gap-2"><span className="text-4xl">{l.flag}</span>{isNative ? <Pill tone="muted">Native</Pill> : mine && <Pill tone="good">Learning</Pill>}</div>
              <div className="mt-2 font-display text-lg font-bold text-ink">{l.name}</div><div className="text-sm text-muted">{l.native}</div>
              {mine ? (
                <div className="mt-4 space-y-3">
                  <div><div className="mb-1 flex justify-between text-xs font-semibold text-muted"><span>Progress · {cefrFor(s, l.code)}</span><span>{langProgress(s, l.code)}%</span></div><Progress value={langProgress(s, l.code)} thin /></div>
                  <label className="block text-xs font-semibold text-muted" htmlFor={`lvl-${l.code}`}>Level</label>
                  <select id={`lvl-${l.code}`} className={inputCls} value={mine.level} onChange={(e) => set((p) => ({ ...p, langs: p.langs.map((x) => (x.code === l.code ? { ...x, level: e.target.value as Level } : x)) }))}>{LEVELS.map((v) => <option key={v}>{v}</option>)}</select>
                  <div className="flex gap-2">
                    <Btn size="sm" v={s.active === l.code ? 'soft' : 'primary'} className="flex-1" onClick={() => { set((p) => ({ ...p, active: l.code })); toast(`Now studying ${l.name}`); }} disabled={s.active === l.code}>{s.active === l.code ? 'Active' : 'Switch to'}</Btn>
                    {confirm === l.code ? <Btn size="sm" v="danger" onClick={() => remove(l.code)}>Confirm</Btn> : <Btn size="sm" v="ghost" icon="trash" aria-label={`Remove ${l.name}`} onClick={() => setConfirm(l.code)} />}
                  </div>
                </div>
              ) : <Btn className="mt-4 w-full" v="soft" icon="plus" disabled={isNative && false} onClick={() => add(l.code)}>Start learning</Btn>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function PathView() {
  const { s } = useApp();
  const { lang } = useLearn();
  const launch = usePathLauncher();
  const [open, setOpen] = useState<string>(() => (lang ? cefrFor(s, lang) : 'A1'));
  if (!lang) return <NoLanguage />;
  const done = s.path[lang] || [];
  const nextId = nextPathItem(done);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><LangSwitch /><div className="flex items-center gap-3"><div className="w-40"><Progress value={pathProgress(s, lang)} /></div><span className="text-sm font-semibold text-muted">{pathProgress(s, lang)}% of the path</span></div></div>
      {CEFR.map((c, ci) => {
        const items = PATH_KINDS.map((k) => `${c}:${k.id}`);
        const count = items.filter((i) => done.includes(i)).length;
        const unlockedLevel = ci === 0 || done.includes(`${CEFR[ci - 1]}:assessment`);
        return (
          <Card key={c} className={cx(!unlockedLevel && 'opacity-80')}>
            <button type="button" className="flex w-full items-center gap-4 text-left" onClick={() => setOpen(open === c ? '' : c)} aria-expanded={open === c}>
              <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold', unlockedLevel ? 'bg-grad text-white' : 'bg-line text-muted')}>{c}</div>
              <div className="min-w-0 flex-1"><div className="font-display font-bold text-ink">{CEFR_NAMES[c]}</div><div className="mt-1.5 flex items-center gap-2"><Progress value={(count / 7) * 100} thin /><span className="shrink-0 text-xs font-semibold text-muted">{count}/7</span></div></div>
              {!unlockedLevel ? <Icon n="lock" className="text-muted" /> : <Icon n="right" className={cx('text-muted transition', open === c && 'rotate-90')} />}
            </button>
            {open === c && (
              <ul className="mt-4 space-y-2">
                {PATH_KINDS.map((k) => {
                  const id = `${c}:${k.id}`;
                  const isDone = done.includes(id);
                  const unlocked = isDone || id === nextId;
                  return (
                    <li key={id} className={cx('flex items-center gap-3 rounded-xl border p-3', isDone ? 'border-good/40 bg-good/5' : unlocked ? 'border-brand/50 bg-soft' : 'border-line bg-bg')}>
                      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', isDone ? 'bg-good/15 text-good' : unlocked ? 'bg-surface text-brand' : 'bg-line/60 text-muted')}><Icon n={isDone ? 'check' : unlocked ? k.icon : 'lock'} size={18} /></span>
                      <div className="min-w-0 flex-1"><div className="font-semibold text-ink">{k.label}</div><div className="text-xs text-muted">{isDone ? 'Completed' : unlocked ? 'Unlocked' : 'Locked · finish the previous step'}</div></div>
                      <Btn size="sm" v={isDone ? 'outline' : 'primary'} disabled={!unlocked} onClick={() => launch(id, lang)}>{isDone ? 'Review' : 'Start'}</Btn>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        );
      })}
      <p className="text-xs text-muted">Sample content note: higher CEFR levels reuse the same sentence bank with faster audio and fewer hints. A full course would add more material per level.</p>
    </div>
  );
}

function GoalsView() {
  const { s, set, toast } = useApp();
  const [edit, setEdit] = useState<Goal | 'new' | null>(null);
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-lg font-bold text-ink">Personal learning goals</h2><Btn icon="plus" onClick={() => setEdit('new')}>New goal</Btn></div>
      {s.goals.length === 0 ? <Empty icon="target" title="No goals yet" text="Write down what you want to be able to do, like ordering dinner or reading a menu." action={<Btn onClick={() => setEdit('new')}>Add your first goal</Btn>} /> : (
        <ul className="space-y-2">
          {s.goals.map((g) => (
            <li key={g.id}><Card className="!p-4 flex items-center gap-3">
              <button type="button" role="checkbox" aria-checked={g.done} aria-label={`Mark goal ${g.done ? 'not done' : 'done'}`} onClick={() => { set((p) => ({ ...p, goals: p.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) })); if (!g.done) toast('Goal achieved! 🎯', 'good'); }} className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2', g.done ? 'border-good bg-good text-white' : 'border-line')}>{g.done && <Icon n="check" size={16} />}</button>
              <div className="min-w-0 flex-1"><div className={cx('font-semibold text-ink', g.done && 'line-through opacity-60')}>{g.text}</div><div className="text-xs text-muted">{LANG[g.lang].flag} {LANG[g.lang].name}</div></div>
              <Btn v="ghost" size="sm" icon="pencil" aria-label="Edit goal" onClick={() => setEdit(g)} />
              <Btn v="ghost" size="sm" icon="trash" aria-label="Delete goal" onClick={() => { set((p) => ({ ...p, goals: p.goals.filter((x) => x.id !== g.id) })); toast('Goal deleted'); }} />
            </Card></li>
          ))}
        </ul>
      )}
      {edit && <GoalModal goal={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
function GoalModal({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const { s, set, toast } = useApp();
  const [text, setText] = useState(goal?.text ?? '');
  const [lang, setLang] = useState<LangCode>(goal?.lang ?? s.active);
  const [err, setErr] = useState('');
  return (
    <Modal title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        if (text.trim().length < 4) { setErr('Describe your goal in a few words.'); return; }
        const g: Goal = { id: goal?.id ?? uid(), text: text.trim(), lang, done: goal?.done ?? false };
        set((p) => ({ ...p, goals: goal ? p.goals.map((x) => (x.id === g.id ? g : x)) : [...p.goals, g] })); toast('Goal saved', 'good'); onClose();
      }}>
        <Field label="Goal" id="goal-text"><input id="goal-text" className={inputCls} value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder="e.g. Hold a 5-minute conversation" />{err && <p className="text-sm text-bad">{err}</p>}</Field>
        <Field label="Language" id="goal-lang"><select id="goal-lang" className={inputCls} value={lang} onChange={(e) => setLang(e.target.value as LangCode)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}</select></Field>
        <div className="flex justify-end gap-2"><Btn v="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Save goal</Btn></div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ vocabulary
export function Vocabulary() {
  const { s, set, toast } = useApp();
  const { lang, native } = useLearn();
  const { openAct } = useNav();
  const loading = useLoading(400);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [status, setStatus] = useState<'all' | 'new' | 'learned' | 'difficult' | 'favs'>('all');
  const [edit, setEdit] = useState<CustomWord | 'new' | null>(null);
  const [delId, setDelId] = useState<string | null>(null);

  const cards = useMemo(() => (lang ? allCards(lang, native, s.custom) : []), [lang, native, s.custom]);
  if (!lang) return <div><PageHead title="Vocabulary" /><NoLanguage /></div>;
  const filtered = cards.filter((c) => {
    if (cat !== 'all' && c.cat !== cat) return false;
    const st = s.learned[c.key];
    if (status === 'new' && st) return false;
    if (status === 'learned' && st !== 'learned') return false;
    if (status === 'difficult' && st !== 'difficult') return false;
    if (status === 'favs' && !s.favs.includes(c.key)) return false;
    const n = q.trim().toLowerCase();
    return !n || c.word.toLowerCase().includes(n) || c.meaning.toLowerCase().includes(n) || (c.rom || '').toLowerCase().includes(n);
  });
  const learned = cards.filter((c) => s.learned[c.key] === 'learned');
  const setSt = (key: string, st: 'learned' | 'difficult') => {
    const had = s.learned[key];
    set((p) => { const l = { ...p.learned }; if (l[key] === st) delete l[key]; else l[key] = st; return { ...p, learned: l }; });
    if (st === 'learned' && had !== 'learned') toast('Marked as learned', 'good');
  };
  const fav = (key: string) => set((p) => ({ ...p, favs: p.favs.includes(key) ? p.favs.filter((f) => f !== key) : [...p.favs, key] }));
  const study = (list: CardT[], title: string) => { if (!list.length) { toast('No words to study in this view', 'bad'); return; } openAct((close) => <Flashcards cards={list} lang={lang} title={title} onClose={close} />); };

  return (
    <div>
      <PageHead title="Vocabulary" sub={`${learned.length} of ${cards.length} ${LANG[lang].name} words learned`} right={<div className="flex gap-2"><Btn v="outline" icon="plus" onClick={() => setEdit('new')}>Add word</Btn><Btn icon="cards" onClick={() => study(filtered, 'Study session')}>Study {filtered.length}</Btn></div>} />
      <div className="mb-4"><LangSwitch /></div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1"><Icon n="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input aria-label="Search vocabulary" className={cx(inputCls, '!pl-10')} placeholder="Search words, meanings or pronunciation" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Btn v="soft" icon="refresh" onClick={() => study(learned, 'Review learned words')}>Review learned ({learned.length})</Btn>
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Category filter">
        {[{ id: 'all', name: 'All topics', icon: '✨' }, ...CATEGORIES].map((c) => {
          const n = c.id === 'all' ? cards.length : cards.filter((x) => x.cat === c.id).length;
          return <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold', cat === c.id ? 'border-transparent bg-grad text-white' : 'border-line bg-surface text-ink hover:border-brand/50')}><span>{c.icon}</span>{c.name}<span className="opacity-70">{n}</span></button>;
        })}
      </div>
      <div className="mb-5"><Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'new', label: 'New' }, { id: 'learned', label: 'Learned' }, { id: 'difficult', label: 'Difficult' }, { id: 'favs', label: 'Favorites' }]} value={status} onChange={setStatus} /></div>

      {loading ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-32" />)}</div> : filtered.length === 0 ? (
        <Empty icon="search" title="No words match" text={status === 'favs' ? 'Tap the heart on any word to save it here.' : 'Try another topic, status or search term.'} action={<Btn v="soft" onClick={() => { setQ(''); setCat('all'); setStatus('all'); }}>Clear filters</Btn>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const st = s.learned[c.key];
            const custom = s.custom.find((x) => `${lang}:${x.id}` === c.key);
            return (
              <Card key={c.key} className="!p-4">
                <div className="flex items-start gap-3">
                  <SpeakBtn text={c.word} lang={lang} size="sm" label={`Pronounce ${c.word}`} />
                  <div className="min-w-0 flex-1">
                    <div className="break-words font-display text-xl font-extrabold text-ink">{c.word}</div>
                    {c.rom && <div className="text-sm text-muted">/{c.rom}/</div>}
                    <div className="mt-0.5 font-medium text-ink">{c.meaning}</div>
                  </div>
                  <button type="button" aria-label={s.favs.includes(c.key) ? 'Remove favorite' : 'Save favorite'} aria-pressed={s.favs.includes(c.key)} onClick={() => fav(c.key)} className={cx('p-1', s.favs.includes(c.key) ? 'text-bad' : 'text-muted hover:text-bad')}><Icon n="heart" fill={s.favs.includes(c.key)} size={20} /></button>
                </div>
                {c.example && <p className="mt-2 text-sm italic text-muted">“{c.example}”</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Pill tone="muted">{CATEGORIES.find((x) => x.id === c.cat)?.name}</Pill>{custom && <Pill>Mine</Pill>}
                  <div className="ml-auto flex gap-1.5">
                    <button type="button" aria-pressed={st === 'learned'} onClick={() => setSt(c.key, 'learned')} className={cx('rounded-lg px-2.5 py-1 text-xs font-bold', st === 'learned' ? 'bg-good text-white' : 'bg-soft text-muted hover:text-good')}>Learned</button>
                    <button type="button" aria-pressed={st === 'difficult'} onClick={() => setSt(c.key, 'difficult')} className={cx('rounded-lg px-2.5 py-1 text-xs font-bold', st === 'difficult' ? 'bg-warn text-white' : 'bg-soft text-muted hover:text-warn')}>Difficult</button>
                    {custom && <><Btn v="ghost" size="sm" icon="pencil" aria-label="Edit word" onClick={() => setEdit(custom)} />{delId === custom.id ? <Btn v="danger" size="sm" onClick={() => { set((p) => ({ ...p, custom: p.custom.filter((x) => x.id !== custom.id) })); setDelId(null); toast('Word deleted'); }}>Delete?</Btn> : <Btn v="ghost" size="sm" icon="trash" aria-label="Delete word" onClick={() => setDelId(custom.id)} />}</>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {edit && <WordModal word={edit === 'new' ? null : edit} lang={lang} onClose={() => setEdit(null)} />}
    </div>
  );
}

function WordModal({ word, lang, onClose }: { word: CustomWord | null; lang: LangCode; onClose: () => void }) {
  const { set, toast } = useApp();
  const [f, setF] = useState({ word: word?.word ?? '', meaning: word?.meaning ?? '', phonetic: word?.phonetic ?? '', example: word?.example ?? '', cat: word?.cat ?? 'daily' });
  const [err, setErr] = useState('');
  const u = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setErr(''); };
  return (
    <Modal title={word ? 'Edit word' : `Add a ${LANG[lang].name} word`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        if (!f.word.trim() || !f.meaning.trim()) { setErr('Both the word and its meaning are required.'); return; }
        const w: CustomWord = { id: word?.id ?? `c${uid()}`, lang, ...f, word: f.word.trim(), meaning: f.meaning.trim() };
        set((p) => ({ ...p, custom: word ? p.custom.map((x) => (x.id === w.id ? w : x)) : [...p.custom, w] })); toast(word ? 'Word updated' : 'Word added', 'good'); onClose();
      }}>
        <Field label={`Word in ${LANG[lang].name}`} id="w-word"><input id="w-word" className={inputCls} value={f.word} onChange={(e) => u('word', e.target.value)} /></Field>
        <Field label="Meaning" id="w-meaning"><input id="w-meaning" className={inputCls} value={f.meaning} onChange={(e) => u('meaning', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pronunciation" id="w-ph"><input id="w-ph" className={inputCls} value={f.phonetic} onChange={(e) => u('phonetic', e.target.value)} placeholder="optional" /></Field>
          <Field label="Topic" id="w-cat"><select id="w-cat" className={inputCls} value={f.cat} onChange={(e) => u('cat', e.target.value)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        </div>
        <Field label="Example sentence" id="w-ex"><input id="w-ex" className={inputCls} value={f.example} onChange={(e) => u('example', e.target.value)} placeholder="optional" /></Field>
        {err && <p className="text-sm text-bad" role="alert">{err}</p>}
        <div className="flex justify-end gap-2"><Btn v="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Save word</Btn></div>
      </form>
    </Modal>
  );
}
