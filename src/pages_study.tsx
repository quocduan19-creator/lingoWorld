import { LANGS, LEVELS, TOPICS, CONCEPT_COUNT, GRAMMAR, wordOf, phraseOf, conceptsOfTopic, topicOfConcept, langOf, Level } from './data';
import { todayStr, uid, speak, stopSpeech, speechOK, norm } from './lib';
import { useApp, State, levelOfLang, CustomWord, QuizRec } from './store';
import { Icon, Btn, Card, PageHeader, Empty, Progress, SpeakBtn, Seg, Modal, Field, Notice, NeedLanguage, Skeleton } from './ui';
import { QuizEngine, Q, Result, genListen, genFill, genSpeak, Recorder } from './quiz';
const { useState, useEffect, useMemo, useRef } = React;

export const recordQuiz = (set: any, study: any, lang: string, type: string, title: string, r: Result) => {
  const rec: QuizRec = { id: uid(), date: todayStr(), lang, type, title, correct: r.correct, total: r.total, pct: r.pct, xp: r.xp };
  set((s: State) => ({ ...s, history: [rec, ...s.history].slice(0, 200) }));
  study(lang, r.xp, r.minutes);
};

// ---------------- Vocabulary ----------------
export type VCard = { key: string; word: string; phon: string; meaning: string; example: string; exMeaning: string; topic: number; custom?: boolean; id?: string };
export function buildCards(s: State, lang: string, topic: number | 'all'): VCard[] {
  const native = s.profile.native;
  const out: VCard[] = [];
  const topics = topic === 'all' ? TOPICS.map((_, i) => i) : [topic];
  topics.forEach((t) => conceptsOfTopic(t).forEach((cid) => {
    const w = wordOf(cid, lang);
    out.push({ key: `${lang}:${cid}`, word: w.w, phon: w.p, meaning: native === lang ? '' : wordOf(cid, native).w, example: phraseOf(t, lang), exMeaning: native === lang ? '' : phraseOf(t, native), topic: t });
  }));
  s.custom.filter((c) => c.lang === lang && (topic === 'all' || c.topic === topic)).forEach((c) => out.push({ key: `${lang}:c_${c.id}`, word: c.word, phon: c.phon, meaning: c.native, example: c.example, exMeaning: '', topic: c.topic, custom: true, id: c.id }));
  return out;
}

export function FlashDeck({ cards, lang, onFinish, finishLabel = 'Finish' }: { cards: VCard[]; lang: string; onFinish?: () => void; finishLabel?: string }) {
  const { s, set, study } = useApp();
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const seen = useRef(0);
  const c = cards[Math.min(i, cards.length - 1)];
  useEffect(() => { setI(0); setFlip(false); }, [cards.length]);
  const go = (d: number) => {
    const n = i + d;
    if (n < 0) return;
    if (n >= cards.length) { onFinish && onFinish(); return; }
    setFlip(false); setI(n);
    seen.current++;
    if (seen.current % 10 === 0) study(lang, 0, 1);
  };
  const mark = (st: 'learned' | 'difficult') => {
    const was = s.words[c.key];
    set((p: State) => ({ ...p, words: { ...p.words, [c.key]: p.words[c.key] === st ? (undefined as any) : st } }));
    if (st === 'learned' && was !== 'learned') study(lang, 2, 0);
  };
  const fav = () => set((p: State) => { const f = { ...p.favs }; if (f[c.key]) delete f[c.key]; else f[c.key] = true; return { ...p, favs: f }; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); setFlip((f) => !f); }
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  if (!cards.length) return <Empty icon="book" title="No words match" text="Try another topic or clear the filter." />;
  const st = s.words[c.key];
  const showP = s.settings.phonetics;
  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center gap-3"><Progress value={i + 1} max={cards.length} thin /><span className="text-sm font-semibold text-mute tabular-nums">{i + 1}/{cards.length}</span></div>
      <div className={`flip ${flip ? 'on' : ''} h-72 sm:h-80 cursor-pointer`} onClick={() => setFlip(!flip)} role="button" aria-label="Flip card" tabIndex={0} onKeyDown={(e: any) => e.key === 'Enter' && setFlip(!flip)}>
        <div className="flip-in">
          <div className="face grad text-white shadow-lift p-6 flex flex-col items-center justify-center text-center gap-3">
            <div className="text-xs uppercase tracking-widest opacity-80">{TOPICS[c.topic].name}{c.custom ? ' · My word' : ''}</div>
            <div className="font-display text-4xl sm:text-5xl font-bold break-words max-w-full">{c.word}</div>
            {showP && <div className="text-lg opacity-90">{c.phon}</div>}
            <div onClick={(e) => e.stopPropagation()}><SpeakBtn text={c.word} lang={lang} size="lg" /></div>
            <div className="text-xs opacity-70 flex items-center gap-1"><Icon n="flip" size={14} /> Tap to flip</div>
          </div>
          <div className="face back bg-surface border border-line shadow-lift p-6 flex flex-col items-center justify-center text-center gap-3">
            <div className="text-xs uppercase tracking-widest text-mute">Meaning</div>
            <div className="font-display text-3xl font-bold break-words max-w-full">{c.meaning || c.word}</div>
            <div className="rounded-xl bg-soft p-3 w-full text-sm" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-center gap-2"><span className="font-semibold break-words">{c.example}</span><SpeakBtn text={c.example} lang={lang} size="sm" /></div>
              {c.exMeaning && <div className="text-mute mt-1">{c.exMeaning}</div>}
              {!c.custom && <div className="text-[11px] text-mute mt-1">Example phrase for {TOPICS[c.topic].name.toLowerCase()}</div>}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Btn v="ghost" icon="chevleft" disabled={i === 0} onClick={() => go(-1)} aria-label="Previous" />
        <button onClick={fav} aria-pressed={!!s.favs[c.key]} aria-label="Favorite" className={`w-10 h-10 rounded-xl grid place-items-center ${s.favs[c.key] ? 'bg-bad/15 text-bad' : 'bg-soft text-mute'}`}><Icon n="heart" fill={!!s.favs[c.key]} /></button>
        <Btn v={st === 'difficult' ? 'danger' : 'outline'} size="sm" onClick={() => mark('difficult')}>Difficult</Btn>
        <Btn v={st === 'learned' ? 'primary' : 'soft'} size="sm" icon="check" onClick={() => mark('learned')}>Learned</Btn>
        <Btn v="ghost" icon="chev" onClick={() => go(1)} aria-label={i + 1 >= cards.length ? finishLabel : 'Next'}>{i + 1 >= cards.length ? finishLabel : ''}</Btn>
      </div>
    </div>
  );
}

function WordForm({ initial, lang, onClose }: { initial?: CustomWord; lang: string; onClose: () => void }) {
  const { set, toast } = useApp();
  const [f, setF] = useState(initial || { id: '', lang, topic: 8, word: '', native: '', phon: '', example: '' });
  const [err, setErr] = useState('');
  const save = () => {
    if (!f.word.trim() || !f.native.trim()) return setErr('Enter the word and its meaning.');
    set((s: State) => ({ ...s, custom: initial ? s.custom.map((c) => (c.id === initial.id ? { ...f } : c)) : [...s.custom, { ...f, id: uid(), lang }] }));
    toast(initial ? 'Word updated' : 'Word added');
    onClose();
  };
  return (
    <form className="space-y-3" onSubmit={(e: any) => { e.preventDefault(); save(); }}>
      <Field label={`Word in ${langOf(lang).name}`}><input id="cw-word" className="inp" value={f.word} onChange={(e: any) => setF({ ...f, word: e.target.value })} lang={lang} /></Field>
      <Field label="Meaning"><input id="cw-native" className="inp" value={f.native} onChange={(e: any) => setF({ ...f, native: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pronunciation (optional)"><input id="cw-phon" className="inp" value={f.phon} onChange={(e: any) => setF({ ...f, phon: e.target.value })} /></Field>
        <Field label="Topic"><select id="cw-topic" className="inp" value={f.topic} onChange={(e: any) => setF({ ...f, topic: +e.target.value })}>{TOPICS.map((t, i) => <option key={t.id} value={i}>{t.name}</option>)}</select></Field>
      </div>
      <Field label="Example sentence (optional)"><input id="cw-ex" className="inp" value={f.example} onChange={(e: any) => setF({ ...f, example: e.target.value })} lang={lang} /></Field>
      {err && <Notice tone="err">{err}</Notice>}
      <div className="flex justify-end gap-2"><Btn v="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={save}>{initial ? 'Save changes' : 'Add word'}</Btn></div>
    </form>
  );
}

export function VocabularyPage() {
  const { s, set, active, toast } = useApp();
  const [view, setView] = useState('cards' as 'cards' | 'list' | 'mine');
  const [topic, setTopic] = useState('all' as number | 'all');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [form, setForm] = useState(null as null | { edit?: CustomWord });
  const [del, setDel] = useState('');
  const [deckKey, setDeckKey] = useState(0);
  if (!active) return <NeedLanguage />;
  const lang = active.code;
  const all = buildCards(s, lang, topic);
  const filtered = all.filter((c) => {
    const st = s.words[c.key];
    if (status === 'favs' && !s.favs[c.key]) return false;
    if (status === 'learned' && st !== 'learned') return false;
    if (status === 'difficult' && st !== 'difficult') return false;
    if (status === 'new' && st) return false;
    if (status === 'review' && !(st === 'learned' || st === 'difficult')) return false;
    const n = norm(q);
    return !n || norm(c.word).includes(n) || norm(c.meaning).includes(n) || norm(c.phon).includes(n);
  });
  const learned = buildCards(s, lang, 'all').filter((c) => s.words[c.key] === 'learned').length;
  const mine = s.custom.filter((c) => c.lang === lang);
  return (
    <div>
      <PageHeader title="Vocabulary" sub={`${langOf(lang).flag} ${langOf(lang).name} · ${learned} words learned`} right={<Seg value={view} onChange={setView} options={[{ v: 'cards', label: 'Flashcards' }, { v: 'list', label: 'Word list' }, { v: 'mine', label: 'My words' }]} />} />
      {view !== 'mine' && (
        <div className="space-y-3 mb-5">
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            <button onClick={() => setTopic('all')} className={`chip ${topic === 'all' ? 'chip-on' : ''}`}>All topics</button>
            {TOPICS.map((t, i) => <button key={t.id} onClick={() => setTopic(i)} className={`chip ${topic === i ? 'chip-on' : ''}`}><Icon n={t.icon} size={14} />{t.name}</button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[12rem]"><Icon n="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input id="vocab-search" className="inp pl-10" placeholder="Search words, meanings, pronunciation" value={q} onChange={(e: any) => setQ(e.target.value)} aria-label="Search vocabulary" /></div>
            <select id="vocab-status" className="inp w-auto" value={status} onChange={(e: any) => { setStatus(e.target.value); setDeckKey(deckKey + 1); }} aria-label="Filter by status">
              <option value="all">All words</option><option value="new">New</option><option value="learned">Learned</option><option value="difficult">Difficult</option><option value="favs">Favorites</option><option value="review">Review (learned + difficult)</option>
            </select>
          </div>
        </div>
      )}
      {view === 'cards' && (filtered.length ? <FlashDeck key={`${topic}-${status}-${q}-${deckKey}`} cards={filtered} lang={lang} onFinish={() => { toast('Deck finished. Nice work!'); setDeckKey(deckKey + 1); }} finishLabel="Restart" /> : <Empty icon="search" title="No words found" text="Nothing matches your search or filter yet." action={<Btn v="soft" onClick={() => { setQ(''); setStatus('all'); setTopic('all'); }}>Clear filters</Btn>} />)}
      {view === 'list' && (filtered.length ? (
        <div className="grid gap-2 md:grid-cols-2">
          {filtered.map((c) => {
            const st = s.words[c.key];
            return (
              <div key={c.key} className="card px-4 py-3 flex items-center gap-3">
                <SpeakBtn text={c.word} lang={lang} size="sm" />
                <div className="min-w-0 flex-1"><div className="font-semibold break-words">{c.word} {s.settings.phonetics && <span className="text-mute font-normal text-sm">{c.phon}</span>}</div><div className="text-sm text-mute break-words">{c.meaning}</div></div>
                <button aria-label="Favorite" aria-pressed={!!s.favs[c.key]} onClick={() => set((p: State) => { const f = { ...p.favs }; if (f[c.key]) delete f[c.key]; else f[c.key] = true; return { ...p, favs: f }; })} className={s.favs[c.key] ? 'text-bad' : 'text-mute'}><Icon n="heart" size={18} fill={!!s.favs[c.key]} /></button>
                <button className={`chip ${st === 'learned' ? 'chip-on' : ''}`} onClick={() => set((p: State) => ({ ...p, words: { ...p.words, [c.key]: p.words[c.key] === 'learned' ? (undefined as any) : 'learned' } }))}>{st === 'difficult' ? 'Difficult' : st === 'learned' ? 'Learned' : 'New'}</button>
              </div>
            );
          })}
        </div>
      ) : <Empty icon="search" title="No words found" text="Nothing matches your search or filter yet." action={<Btn v="soft" onClick={() => { setQ(''); setStatus('all'); setTopic('all'); }}>Clear filters</Btn>} />)}
      {view === 'mine' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between"><p className="text-mute text-sm">Add your own words. They appear in your flashcards and word list.</p><Btn icon="plus" onClick={() => setForm({})}>Add word</Btn></div>
          {mine.length === 0 ? <Empty icon="edit" title="No custom words yet" text={`Add a word you met in the real world and practise it with your ${langOf(lang).name} deck.`} action={<Btn icon="plus" onClick={() => setForm({})}>Add your first word</Btn>} /> : (
            <div className="grid gap-2 md:grid-cols-2">
              {mine.map((c) => (
                <div key={c.id} className="card p-4 flex items-start gap-3">
                  <SpeakBtn text={c.word} lang={lang} size="sm" />
                  <div className="min-w-0 flex-1"><div className="font-semibold break-words">{c.word} <span className="text-mute font-normal text-sm">{c.phon}</span></div><div className="text-sm text-mute">{c.native} · {TOPICS[c.topic].name}</div>{c.example && <div className="text-sm mt-1 break-words">{c.example}</div>}</div>
                  <button className="p-2 rounded-lg hover:bg-soft text-mute" aria-label={`Edit ${c.word}`} onClick={() => setForm({ edit: c })}><Icon n="edit" size={18} /></button>
                  {del === c.id ? <Btn size="sm" v="danger" onClick={() => { set((p: State) => ({ ...p, custom: p.custom.filter((x) => x.id !== c.id) })); setDel(''); toast('Word deleted'); }}>Confirm</Btn> : <button className="p-2 rounded-lg hover:bg-bad/10 text-mute hover:text-bad" aria-label={`Delete ${c.word}`} onClick={() => { setDel(c.id); setTimeout(() => setDel(''), 3000); }}><Icon n="trash" size={18} /></button>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <Modal open={!!form} onClose={() => setForm(null)} title={form && form.edit ? 'Edit word' : 'Add a word'}>{form && <WordForm initial={form.edit} lang={lang} onClose={() => setForm(null)} />}</Modal>
    </div>
  );
}

// ---------------- Grammar ----------------
export function GrammarLesson({ lang, idx, onBack, onPassed, embedded }: { lang: string; idx: number; onBack: () => void; onPassed?: () => void; embedded?: boolean }) {
  const { s, set, study } = useApp();
  const les = GRAMMAR[lang][idx];
  const [quiz, setQuiz] = useState(false);
  const [run, setRun] = useState(0);
  const questions: Q[] = useMemo(() => les.q.map(([prompt, options, answer]): Q => ({ t: 'mcq', prompt, sub: 'Choose the correct form', options, answer, explain: `${les.title}: ${les.rule}` })), [lang, idx, run]);
  if (quiz) {
    return <QuizEngine key={run} title={`Grammar · ${les.title}`} lang={lang} questions={questions} retry={() => setRun(run + 1)} onExit={() => (embedded ? onBack() : setQuiz(false))} xpFn={(c, t) => c * 8 + 10}
      onFinish={(r) => { set((p: State) => ({ ...p, grammar: { ...p.grammar, [`${lang}:${idx}`]: Math.max(p.grammar[`${lang}:${idx}`] || 0, r.pct) } })); recordQuiz(set, study, lang, 'Grammar quiz', les.title, r); if (r.pct >= 50 && onPassed) onPassed(); }} />;
  }
  const best = s.grammar[`${lang}:${idx}`];
  return (
    <div className="max-w-2xl mx-auto space-y-4 fade">
      <button onClick={onBack} className="text-sm font-semibold text-mute hover:text-ink inline-flex items-center gap-1"><Icon n="chevleft" size={16} />Back</button>
      <Card className="p-5 sm:p-7 space-y-5">
        <div><div className="text-xs font-bold uppercase tracking-wider text-brand">{les.level} · {langOf(lang).name}</div><h2 className="font-display text-2xl font-bold mt-1">{les.title}</h2></div>
        <p className="text-base leading-relaxed">{les.rule}</p>
        <div className="space-y-2"><h3 className="font-display font-bold text-sm uppercase tracking-wider text-mute">Examples</h3>
          {les.ex.map(([t, e], i) => <div key={i} className="rounded-xl bg-soft p-3 flex items-center gap-3"><SpeakBtn text={t} lang={lang} size="sm" /><div className="min-w-0"><div className="font-semibold text-lg break-words">{t}</div><div className="text-sm text-mute">{e}</div></div></div>)}
        </div>
        <div className="rounded-xl border-l-4 border-warn bg-warn/10 p-3 text-sm"><div className="font-bold mb-0.5">Common mistake</div>{les.mistake}</div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="text-sm text-mute">{best != null ? `Best score: ${best}%` : 'Not attempted yet'}</div>
          <Btn icon="quiz" onClick={() => setQuiz(true)}>Practice quiz</Btn>
        </div>
      </Card>
    </div>
  );
}

export function GrammarPage() {
  const { s, active } = useApp();
  const [open, setOpen] = useState(-1);
  if (!active) return <NeedLanguage />;
  const lang = active.code, lessons = GRAMMAR[lang];
  if (open >= 0) return <GrammarLesson lang={lang} idx={open} onBack={() => setOpen(-1)} />;
  const done = lessons.filter((_, i) => (s.grammar[`${lang}:${i}`] || 0) >= 50).length;
  const recommended = LEVELS.indexOf(active.level);
  return (
    <div>
      <PageHeader title="Grammar" sub={`${langOf(lang).flag} ${langOf(lang).name} · ${done} of ${lessons.length} lessons completed`} />
      <div className="mb-5"><Progress value={done} max={lessons.length} /></div>
      <div className="grid gap-4 md:grid-cols-3">
        {lessons.map((l, i) => {
          const b = s.grammar[`${lang}:${i}`], ok = (b || 0) >= 50;
          return (
            <button key={i} onClick={() => setOpen(i)} className="card p-5 text-left space-y-3 hover:-translate-y-0.5 hover:shadow-lift transition">
              <div className="flex items-center justify-between"><span className="chip chip-on">{l.level}</span>{ok ? <span className="text-good flex items-center gap-1 text-sm font-semibold"><Icon n="check" size={16} />Done</span> : i === recommended && <span className="text-xs font-bold text-brand">Recommended</span>}</div>
              <h3 className="font-display font-bold text-lg">{l.title}</h3>
              <p className="text-sm text-mute line-clamp-3">{l.rule}</p>
              <div className="text-xs text-mute">{b != null ? `Best score ${b}%` : `${l.q.length} practice questions`}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Listening ----------------
const DIALOGUES = [
  { id: 'd0', name: 'Meeting someone new', pids: [0, 1] },
  { id: 'd1', name: 'At the café', pids: [2, 7] },
  { id: 'd2', name: 'Getting around town', pids: [3, 7] },
  { id: 'd3', name: 'A busy day', pids: [8, 5, 6] },
];
function AudioPlayer({ lines, lang }: { lines: string[]; lang: string }) {
  const { s, toast } = useApp();
  const [rate, setRate] = useState(1);
  const [cur, setCur] = useState(-1);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; stopSpeech(); }, []);
  const playFrom = (n: number) => {
    if (!speechOK()) return toast('Audio playback is not supported in this browser.', 'err');
    stop.current = false; setCur(n);
    const ok = speak(lines[n], lang, rate, { onend: () => { if (stop.current) return; if (n + 1 < lines.length) playFrom(n + 1); else setCur(-1); }, onerror: () => setCur(-1) });
    if (!ok) { setCur(-1); toast('Could not start audio playback.', 'err'); }
  };
  const halt = () => { stop.current = true; stopSpeech(); setCur(-1); };
  const playing = cur >= 0;
  return (
    <div className="rounded-2xl bg-soft p-4 space-y-3">
      <div className="flex items-center gap-4 flex-wrap">
        <button onClick={() => (playing ? halt() : playFrom(0))} className="w-14 h-14 rounded-full grad text-white grid place-items-center shadow-soft active:scale-95" aria-label={playing ? 'Stop' : 'Play'}><Icon n={playing ? 'pause' : 'play'} size={24} fill={!playing} /></button>
        <button onClick={() => { halt(); setTimeout(() => playFrom(0), 80); }} className="w-10 h-10 rounded-full bg-surface text-brand grid place-items-center" aria-label="Replay from start"><Icon n="refresh" size={18} /></button>
        <div className="flex items-end gap-1 h-8" aria-hidden="true">{Array.from({ length: 14 }).map((_, i) => <span key={i} className={`wave-bar ${playing ? 'on' : ''}`} style={{ animationDelay: `${i * 70}ms` }} />)}</div>
        <div className="ml-auto flex items-center gap-1"><span className="text-xs font-semibold text-mute mr-1">Speed</span>{[0.6, 0.8, 1, 1.2].map((r) => <button key={r} onClick={() => setRate(r)} className={`px-2.5 py-1 rounded-lg text-xs font-bold ${rate === r ? 'bg-brand text-white' : 'bg-surface text-mute'}`}>{r}×</button>)}</div>
      </div>
      {lines.length > 1 && <div className="text-xs text-mute">Speakers {lines.map((_, i) => <span key={i} className={`inline-block ml-2 px-2 py-0.5 rounded-full font-bold ${cur === i ? 'bg-brand text-white' : 'bg-surface'}`}>{i % 2 ? 'B' : 'A'}{i + 1}</span>)}</div>}
      {!hasSpeech() && <Notice tone="warn">Your browser does not provide speech audio, so playback is unavailable.</Notice>}
    </div>
  );
}
const hasSpeech = () => speechOK();

export function ListeningPage() {
  const { s, set, study, active } = useApp();
  const [tab, setTab] = useState('lessons' as 'lessons' | 'convo');
  const [open, setOpen] = useState(null as null | { id: string; name: string; pids: number[] });
  const [phase, setPhase] = useState('listen' as 'listen' | 'quiz');
  const [revealed, setRevealed] = useState(false);
  const [run, setRun] = useState(0);
  const [loading, setLoading] = useState(false);
  const native = s.profile.native;
  const lang = active ? active.code : '';
  const qs = useMemo(() => {
    if (!open || !lang) return [] as Q[];
    return [...open.pids.flatMap((p) => genListen(lang, native, [p], 1)), ...genFill(lang, native, open.pids, 1)];
  }, [open, run, lang]);
  if (!active) return <NeedLanguage />;
  const start = (it: { id: string; name: string; pids: number[] }) => { setLoading(true); setTimeout(() => { setOpen(it); setPhase('listen'); setRevealed(!!s.listen[`${lang}:${it.id}`]); setLoading(false); }, 350); };
  if (loading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-24" /></div>;
  if (open && phase === 'quiz') {
    return <QuizEngine key={run} title={`Listening · ${open.name}`} lang={lang} questions={qs} retry={() => setRun(run + 1)} onExit={() => setPhase('listen')} xpFn={(c, t) => c * 6 + 10}
      onFinish={(r) => { set((p: State) => ({ ...p, listen: { ...p.listen, [`${lang}:${open.id}`]: Math.max(p.listen[`${lang}:${open.id}`] || 0, r.pct) } })); setRevealed(true); recordQuiz(set, study, lang, 'Listening quiz', open.name, r); }} />;
  }
  if (open) {
    const lines = open.pids.map((p) => phraseOf(p, lang));
    return (
      <div className="max-w-2xl mx-auto space-y-4 fade">
        <button onClick={() => setOpen(null)} className="text-sm font-semibold text-mute hover:text-ink inline-flex items-center gap-1"><Icon n="chevleft" size={16} />All listening</button>
        <Card className="p-5 sm:p-7 space-y-5">
          <div><div className="text-xs font-bold uppercase tracking-wider text-brand">{langOf(lang).name} · {open.id.startsWith('d') ? 'Daily conversation' : 'Short audio lesson'}</div><h2 className="font-display text-2xl font-bold mt-1">{open.name}</h2></div>
          <p className="text-mute text-sm">Listen as many times as you like. Slow the speed down if you need to. Then try the exercises.</p>
          <AudioPlayer lines={lines} lang={lang} />
          <div className="flex flex-wrap gap-2"><Btn icon="headphones" onClick={() => { setRun(run + 1); setPhase('quiz'); }}>Start exercises</Btn>{!revealed && <span className="text-xs text-mute self-center">The transcript unlocks after the exercises.</span>}</div>
          {revealed && (
            <div className="rounded-xl border border-line p-4 space-y-3 fade"><h3 className="font-display font-bold">Transcript</h3>
              {open.pids.map((p, i) => <div key={i} className="flex gap-3 items-start"><SpeakBtn text={phraseOf(p, lang)} lang={lang} size="sm" /><div className="min-w-0"><div className="font-semibold break-words">{open.pids.length > 1 ? `${i % 2 ? 'B' : 'A'}: ` : ''}{phraseOf(p, lang)}</div><div className="text-sm text-mute">{native === lang ? '' : phraseOf(p, native)}</div></div></div>)}
            </div>
          )}
        </Card>
      </div>
    );
  }
  const items = tab === 'lessons' ? TOPICS.map((t, i) => ({ id: `p${i}`, name: t.name, pids: [i], icon: t.icon })) : DIALOGUES.map((d) => ({ ...d, icon: 'users' }));
  return (
    <div>
      <PageHeader title="Listening" sub={`${langOf(lang).flag} ${langOf(lang).name} · ${Object.keys(s.listen).filter((k) => k.startsWith(lang + ':')).length} lessons completed`} right={<Seg value={tab} onChange={setTab} options={[{ v: 'lessons', label: 'Short audio lessons' }, { v: 'convo', label: 'Daily conversations' }]} />} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it: any) => {
          const b = s.listen[`${lang}:${it.id}`];
          return (
            <button key={it.id} onClick={() => start(it)} className="card p-4 text-left flex items-center gap-3 hover:-translate-y-0.5 hover:shadow-lift transition">
              <div className="w-11 h-11 rounded-xl bg-soft text-brand grid place-items-center shrink-0"><Icon n={it.icon} /></div>
              <div className="min-w-0 flex-1"><div className="font-semibold">{it.name}</div><div className="text-xs text-mute">{it.pids.length > 1 ? `${it.pids.length} lines` : '1 sentence'} · {b != null ? `Best ${b}%` : 'New'}</div></div>
              {b != null && b >= 50 ? <Icon n="check" className="text-good" /> : <Icon n="chev" className="text-mute" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Speaking ----------------
const TIPS: Record<string, string> = {
  en: 'Word stress matters, and the two “th” sounds (think, this) need the tongue between the teeth.',
  zh: 'Tones change meaning: mā, má, mǎ and mà are four different words.',
  ja: 'Long vowels (ō, ū) and double consonants (kk, tt) change the word. Hold them a beat longer.',
  ko: 'Plain, aspirated and tense consonants differ: ㄱ, ㅋ and ㄲ are three distinct sounds.',
  fr: 'Practise nasal vowels (an, on, in) and the throaty French “r”. Final consonants are often silent.',
  de: 'Watch the “ch” in ich and ach, and the umlauts ä, ö and ü.',
  es: 'Vowels are short and pure. Roll the “rr”, and say b and v almost the same.',
  pt: 'Nasal endings (-ão, -ões) are the hallmark of Portuguese. European speech swallows many unstressed vowels.',
  it: 'Double consonants are held longer: pizza, nonno. Every vowel is pronounced.',
  ru: 'Stress changes vowel quality. Unstressed “o” sounds like “a”.',
  th: 'Five tones and vowel length matter. A short vowel and a long vowel make different words.',
  vi: 'Six tones, marked by accents. The same letters with a different mark are a different word.',
};
export function PracticePanel({ text, phon, meaning, lang }: { text: string; phon?: string; meaning?: string; lang: string }) {
  const { set, study } = useApp();
  const [rated, setRated] = useState('');
  useEffect(() => setRated(''), [text]);
  const rate = (good: boolean) => { set((p: State) => ({ ...p, speak: { attempts: p.speak.attempts + 1, good: p.speak.good + (good ? 1 : 0) } })); setRated(good ? 'good' : 'again'); if (good) study(lang, 3, 0); };
  return (
    <Card className="p-5 space-y-4 fade">
      <div className="text-center space-y-2">
        <div className="font-display text-3xl font-bold break-words">{text}</div>
        {phon && <div className="text-lg text-mute">{phon}</div>}
        {meaning && <div className="text-sm text-mute">“{meaning}”</div>}
        <div className="flex justify-center gap-2 items-center"><SpeakBtn text={text} lang={lang} size="lg" label="Hear correct pronunciation" /><SpeakBtn text={text} lang={lang} rate={0.6} label="Hear slowly" /><span className="text-xs text-mute">Normal · Slow</span></div>
      </div>
      <div className="rounded-xl bg-soft p-3 text-sm"><b>Watch out:</b> {TIPS[lang]}</div>
      <Recorder lang={lang} expected={text} />
      <div className="flex flex-wrap justify-center gap-2">
        <Btn v="outline" onClick={() => rate(false)} disabled={!!rated}>Needs more practice</Btn>
        <Btn icon="check" onClick={() => rate(true)} disabled={!!rated}>I said it well</Btn>
      </div>
      {rated && <p className={`text-center text-sm font-semibold fade ${rated === 'good' ? 'text-good' : 'text-mute'}`}>{rated === 'good' ? 'Great! +3 XP. Try the next one.' : 'No problem. Listen again and repeat it slowly.'}</p>}
    </Card>
  );
}

export function SpeakingPage() {
  const { s, set, study, active } = useApp();
  const [tab, setTab] = useState('words' as 'words' | 'sentences' | 'challenge');
  const [sel, setSel] = useState(0);
  const [run, setRun] = useState(-1);
  const [topic, setTopic] = useState(0);
  const native = s.profile.native;
  const lang = active ? active.code : '';
  const challenge = useMemo(() => (lang ? genSpeak(lang, native, TOPICS.map((_, i) => i), 5) : []), [run, lang]);
  if (!active) return <NeedLanguage />;
  if (run >= 0) return <QuizEngine key={run} title="Speaking challenge" lang={lang} questions={challenge} retry={() => setRun(run + 1)} onExit={() => setRun(-1)} xpFn={(c) => c * 6 + 10} onFinish={(r) => recordQuiz(set, study, lang, 'Speaking challenge', 'Speaking challenge', r)} />;
  const words = conceptsOfTopic(topic).map((c) => ({ text: wordOf(c, lang).w, phon: wordOf(c, lang).p, meaning: native === lang ? '' : wordOf(c, native).w }));
  const sentences = TOPICS.map((t, i) => ({ text: phraseOf(i, lang), phon: '', meaning: native === lang ? '' : phraseOf(i, native), name: t.name }));
  const list = tab === 'words' ? words : sentences;
  const cur = list[Math.min(sel, list.length - 1)];
  return (
    <div>
      <PageHeader title="Speaking" sub={`${langOf(lang).flag} ${langOf(lang).name} · ${s.speak.good} good attempts of ${s.speak.attempts}`} right={<Seg value={tab} onChange={(v: any) => { setTab(v); setSel(0); }} options={[{ v: 'words', label: 'Words' }, { v: 'sentences', label: 'Sentences' }, { v: 'challenge', label: 'Challenge' }]} />} />
      {tab === 'challenge' ? (
        <Card className="p-6 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 mx-auto rounded-2xl grad text-white grid place-items-center"><Icon n="mic" size={30} /></div>
          <h2 className="font-display text-xl font-bold">5-phrase speaking challenge</h2>
          <p className="text-mute text-sm">Listen to each phrase, say it aloud, and rate how it went. Earn up to 40 XP and get closer to the Speaking Champion badge.</p>
          <Btn size="lg" icon="play" onClick={() => setRun(0)}>Start challenge</Btn>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
          <div className="space-y-3 min-w-0">
            {tab === 'words' && <select id="speak-topic" className="inp" value={topic} onChange={(e: any) => { setTopic(+e.target.value); setSel(0); }} aria-label="Topic">{TOPICS.map((t, i) => <option key={t.id} value={i}>{t.name}</option>)}</select>}
            <div className="grid gap-2">
              {list.map((it: any, i: number) => (
                <button key={i} onClick={() => setSel(i)} className={`card px-4 py-3 text-left flex items-center gap-3 transition ${i === sel ? 'border-brand ring-2 ring-brand/30' : 'hover:border-brand'}`}>
                  <Icon n="mic" size={18} className="text-brand shrink-0" /><div className="min-w-0"><div className="font-semibold break-words">{it.text}</div><div className="text-xs text-mute break-words">{it.name || it.meaning}</div></div>
                </button>
              ))}
            </div>
          </div>
          <PracticePanel key={tab + topic + sel} text={cur.text} phon={cur.phon} meaning={cur.meaning} lang={lang} />
        </div>
      )}
    </div>
  );
}
