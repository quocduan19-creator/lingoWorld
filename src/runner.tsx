import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LANG, LangCode, VOCAB, Word, PHRASE_COUNT, phrase, phraseTokens, PHRASE_EN, GRAMMAR, LEVELS, Level } from './data';
import { useApp, shuffle, uid, useSpeech, QuizResult } from './store';
import { Btn, Card, Icon, Progress, Pill, cx, Confetti } from './ui';

// ------------------------------------------------------------------ word helpers
export interface WordCard { key: string; word: string; rom?: string; meaning: string; example?: string; cat: string; custom?: boolean }
export function cardFor(w: Word, lang: string, native: string): WordCard {
  const f = w.forms[lang];
  return { key: `${lang}:${w.id}`, word: f.w, rom: f.rom, meaning: w.forms[native].w, example: w.ex, cat: w.cat };
}
export function allCards(lang: LangCode, native: LangCode, custom: ReturnType<typeof useApp>['s']['custom']): WordCard[] {
  const base = VOCAB.map((w) => cardFor(w, lang, native));
  const mine = custom.filter((c) => c.lang === lang).map((c) => ({ key: `${lang}:${c.id}`, word: c.word, rom: c.phonetic || undefined, meaning: c.meaning, example: c.example || undefined, cat: c.cat, custom: true }));
  return [...base, ...mine];
}

// ------------------------------------------------------------------ question model
export interface Q {
  kind: 'mcq' | 'arrange' | 'fill' | 'listen' | 'type';
  prompt: string; sub?: string;
  speak?: { text: string; lang: string };
  opts?: string[]; answer: string;
  tokens?: string[]; sep?: string;
  explain: string;
}
const pick = <T,>(a: T[], n: number) => shuffle(a).slice(0, n);

function distract(correct: string, pool: string[], n = 3) {
  return pick(Array.from(new Set(pool.filter((x) => x !== correct))), n);
}

export function mcqVocab(lang: LangCode, native: LangCode, words: Word[], reverse = false): Q {
  const w = words[Math.floor(Math.random() * words.length)];
  const t = w.forms[lang], n = w.forms[native];
  const pool = VOCAB.map((x) => (reverse ? x.forms[lang].w : x.forms[native].w));
  const ans = reverse ? t.w : n.w;
  return {
    kind: 'mcq', prompt: reverse ? `How do you say “${n.w}” in ${LANG[lang].name}?` : `What does “${t.w}” mean?`, sub: reverse ? undefined : t.rom,
    speak: reverse ? undefined : { text: t.w, lang }, opts: shuffle([ans, ...distract(ans, pool)]), answer: ans,
    explain: `${t.w}${t.rom ? ` (${t.rom})` : ''} means “${n.w}”. Example: ${w.ex}`,
  };
}
export function listenQ(lang: LangCode, native: LangCode, ids: number[]): Q {
  const id = ids[Math.floor(Math.random() * ids.length)];
  const ans = phrase(native, id);
  return {
    kind: 'listen', prompt: 'Listen and choose the meaning.', speak: { text: phrase(lang, id), lang },
    opts: shuffle([ans, ...distract(ans, Array.from({ length: PHRASE_COUNT }, (_, i) => phrase(native, i)))]), answer: ans,
    explain: `Transcript: ${phrase(lang, id)} = ${ans}`,
  };
}
export function arrangeQ(lang: LangCode, native: LangCode, id: number): Q {
  const toks = phraseTokens(lang, id);
  return {
    kind: 'arrange', prompt: `Build the sentence: “${phrase(native, id)}”`, tokens: shuffle(toks), sep: LANG[lang].joiner,
    answer: toks.join('|'), explain: `Correct order: ${phrase(lang, id)}`, speak: { text: phrase(lang, id), lang },
  };
}
export function fillQ(lang: LangCode, native: LangCode, id: number): Q {
  const toks = phraseTokens(lang, id);
  const i = Math.floor(Math.random() * toks.length);
  const ans = toks[i];
  const pool: string[] = [];
  for (let p = 0; p < PHRASE_COUNT; p++) if (p !== id) pool.push(...phraseTokens(lang, p));
  const shown = toks.map((t, k) => (k === i ? '____' : t)).join(LANG[lang].joiner);
  return { kind: 'fill', prompt: shown, sub: `Meaning: ${phrase(native, id)}`, opts: shuffle([ans, ...distract(ans, pool)]), answer: ans, explain: `Full sentence: ${phrase(lang, id)}`, speak: { text: phrase(lang, id), lang } };
}
export function translateQ(lang: LangCode, native: LangCode, id: number): Q {
  const ans = phrase(lang, id);
  const pool = Array.from({ length: PHRASE_COUNT }, (_, i) => phrase(lang, i));
  return { kind: 'mcq', prompt: `Translate: “${phrase(native, id)}”`, opts: shuffle([ans, ...distract(ans, pool)]), answer: ans, explain: `${phrase(native, id)} = ${ans}` };
}
export function grammarQ(lang: LangCode, li: number): Q {
  const g = GRAMMAR[lang][li];
  return { kind: 'mcq', prompt: g.q.q, sub: g.title, opts: shuffle(g.q.opts), answer: g.q.a, explain: g.q.why };
}

export type QuizKind = 'mixed' | 'mcq' | 'arrange' | 'fill' | 'translate' | 'listen';
export function buildQuiz(kind: QuizKind, lang: LangCode, native: LangCode, n = 6, ids?: number[]): Q[] {
  const pids = ids || Array.from({ length: PHRASE_COUNT }, (_, i) => i);
  const rp = () => pids[Math.floor(Math.random() * pids.length)];
  const out: Q[] = [];
  for (let i = 0; i < n; i++) {
    const k = kind === 'mixed' ? (['mcq', 'translate', 'fill', 'arrange', 'listen'] as QuizKind[])[i % 5] : kind;
    if (k === 'mcq') out.push(mcqVocab(lang, native, VOCAB, i % 2 === 1));
    else if (k === 'translate') out.push(translateQ(lang, native, rp()));
    else if (k === 'fill') out.push(fillQ(lang, native, rp()));
    else if (k === 'arrange') out.push(arrangeQ(lang, native, rp()));
    else out.push(listenQ(lang, native, pids));
  }
  return out;
}

// ------------------------------------------------------------------ finishing
export function useFinish(rec?: { title: string; kind: string; lang: LangCode }) {
  const { addXp, set } = useApp();
  return (score: number, total: number, bonus = 0) => {
    const xp = score * 10 + (score === total && total > 0 ? 20 : 0) + bonus;
    addXp(xp, { lessons: 1 });
    if (rec) {
      const r: QuizResult = { id: uid(), at: Date.now(), title: rec.title, kind: rec.kind, lang: rec.lang, score, total, xp };
      set((p) => ({ ...p, quizHistory: [r, ...p.quizHistory].slice(0, 60) }));
    }
    return xp;
  };
}

const GOOD = ['Excellent!', 'Great job!', 'Spot on!', 'Perfect!', 'You nailed it!'];
const BAD = ['Almost there.', 'Good try.', 'Not quite, keep going.', 'Close one.'];

export function ResultCard({ score, total, xp, onClose, onRetry, children }: { score: number; total: number; xp: number; onClose: () => void; onRetry?: () => void; children?: React.ReactNode }) {
  const pct = total ? Math.round((score / total) * 100) : 0;
  const msg = pct === 100 ? 'Perfect score!' : pct >= 70 ? 'Great work!' : pct >= 40 ? 'Good effort, review and try again.' : 'Keep practicing, you will get there.';
  return (
    <div className="relative mx-auto max-w-xl anim-pop">
      {pct >= 70 && <Confetti />}
      <Card className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-grad text-3xl text-white shadow-glow">{pct >= 70 ? '🎉' : '💪'}</div>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">{msg}</h2>
        <p className="mt-1 text-muted">You scored <b className="text-ink">{score}</b> out of <b className="text-ink">{total}</b> ({pct}%)</p>
        <div className="mt-3 flex justify-center gap-2"><Pill tone="good"><Icon n="bolt" size={14} />+{xp} XP</Pill></div>
        <div className="mt-5 text-left">{children}</div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {onRetry && <Btn v="soft" icon="refresh" onClick={onRetry}>Try again</Btn>}
          <Btn onClick={onClose}>Done</Btn>
        </div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ runner
export function SpeakBtn({ text, lang, rate = 1, size = 'md', label = 'Play audio' }: { text: string; lang: string; rate?: number; size?: 'sm' | 'md'; label?: string }) {
  const { speak, speaking } = useSpeech();
  return (
    <button type="button" aria-label={label} onClick={(e) => { e.stopPropagation(); speak(text, lang, rate); }}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full bg-soft text-brand transition hover:brightness-95', size === 'md' ? 'h-11 w-11' : 'h-8 w-8', speaking && 'animate-pulse')}>
      <Icon n="volume" size={size === 'md' ? 20 : 16} />
    </button>
  );
}

export function QuestionRunner({ title, questions, lang, record, onComplete, onClose, rate = 1, transcript, pass = 0.6 }: {
  title: string; questions: Q[]; lang: LangCode; record?: { title: string; kind: string; lang: LangCode };
  onComplete?: (score: number, total: number) => void; onClose: () => void; rate?: number; transcript?: { text: string; tr: string }[]; pass?: number;
}) {
  const [qs, setQs] = useState(questions);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  const [res, setRes] = useState<{ q: Q; given: string; ok: boolean }[]>([]);
  const [done, setDone] = useState<{ xp: number } | null>(null);
  const finish = useFinish(record);
  const { speak } = useSpeech();
  const q = qs[i];
  const fin = useRef(false);

  useEffect(() => { if (q?.speak && q.kind === 'listen' && !done) { const t = setTimeout(() => speak(q.speak!.text, q.speak!.lang, rate), 350); return () => clearTimeout(t); } }, [i]);

  const check = () => {
    let given = '', ok = false;
    if (q.kind === 'arrange') { given = built.map((b) => q.tokens![b]).join('|'); ok = given === q.answer; }
    else if (q.kind === 'type') { given = typed; ok = typed.trim().toLowerCase().replace(/[.!?]/g, '') === q.answer.toLowerCase().replace(/[.!?]/g, ''); }
    else { given = picked || ''; ok = given === q.answer; }
    setChecked(ok);
    setRes((r) => [...r, { q, given, ok }]);
  };
  const next = () => {
    if (i + 1 >= qs.length) {
      if (!fin.current) {
        fin.current = true;
        const score = res.filter((r) => r.ok).length;
        const xp = finish(score, qs.length);
        setDone({ xp });
        onComplete?.(score, qs.length);
      }
      return;
    }
    setI(i + 1); setPicked(null); setBuilt([]); setTyped(''); setChecked(null);
  };
  const retry = () => { fin.current = false; setQs(questions.map((x) => ({ ...x, opts: x.opts ? shuffle(x.opts) : x.opts, tokens: x.tokens ? shuffle(x.tokens) : x.tokens }))); setI(0); setRes([]); setDone(null); setPicked(null); setBuilt([]); setChecked(null); setTyped(''); };

  if (done) {
    const score = res.filter((r) => r.ok).length;
    const wrong = res.filter((r) => !r.ok);
    return (
      <ResultCard score={score} total={qs.length} xp={done.xp} onClose={onClose} onRetry={retry}>
        {wrong.length === 0 ? <p className="text-center text-sm text-muted">No mistakes this time.</p> : (
          <div className="space-y-2">
            <div className="text-sm font-semibold text-ink">Review your mistakes</div>
            {wrong.map((w, k) => (
              <div key={k} className="rounded-xl border border-line bg-bg p-3 text-sm">
                <div className="font-medium text-ink">{w.q.prompt}</div>
                <div className="mt-1 text-bad">Your answer: {w.given ? w.given.replace(/\|/g, ' ') : 'none'}</div>
                <div className="text-good">Correct: {w.q.answer.replace(/\|/g, ' ')}</div>
                <div className="mt-1 text-muted">{w.q.explain}</div>
              </div>
            ))}
          </div>
        )}
        {transcript && (
          <div className="mt-4 space-y-1.5 rounded-xl bg-soft p-3 text-sm">
            <div className="font-semibold text-ink">Transcript</div>
            {transcript.map((t, k) => <div key={k}><span className="text-ink">{t.text}</span> <span className="text-muted">· {t.tr}</span></div>)}
          </div>
        )}
        {score / qs.length >= pass ? null : <p className="mt-3 text-center text-xs text-muted">A score of {Math.round(pass * 100)}% is needed to pass this activity.</p>}
      </ResultCard>
    );
  }

  const canCheck = q.kind === 'arrange' ? built.length === q.tokens!.length : q.kind === 'type' ? typed.trim().length > 0 : picked !== null;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3">
        <Btn v="ghost" size="sm" icon="x" onClick={onClose} aria-label="Exit">Exit</Btn>
        <Progress value={(i / qs.length) * 100} className="flex-1" />
        <span className="text-sm font-semibold tabular-nums text-muted">{i + 1}/{qs.length}</span>
      </div>
      <Card key={i} className="anim-pop">
        <div className="mb-1 flex items-center justify-between gap-2"><Pill>{title}</Pill>{q.sub && <span className="text-sm text-muted">{q.sub}</span>}</div>
        <div className="mt-3 flex items-start gap-3">
          {q.speak && <SpeakBtn text={q.speak.text} lang={q.speak.lang} rate={rate} />}
          <h2 className="font-display text-xl font-bold leading-snug text-ink">{q.prompt}</h2>
        </div>

        {(q.kind === 'mcq' || q.kind === 'fill' || q.kind === 'listen') && (
          <div className="mt-5 grid gap-2.5">
            {q.opts!.map((o) => {
              const sel = picked === o;
              const state = checked === null ? (sel ? 'sel' : 'idle') : o === q.answer ? 'right' : sel ? 'wrong' : 'idle';
              return (
                <button key={o} type="button" disabled={checked !== null} onClick={() => setPicked(o)}
                  className={cx('rounded-xl border-2 px-4 py-3 text-left text-[15px] font-medium transition',
                    state === 'idle' && 'border-line bg-surface text-ink hover:border-brand/50', state === 'sel' && 'border-brand bg-soft text-ink',
                    state === 'right' && 'border-good bg-good/10 text-ink', state === 'wrong' && 'border-bad bg-bad/10 text-ink anim-shake')}>
                  {o}
                </button>
              );
            })}
          </div>
        )}

        {q.kind === 'arrange' && (
          <div className="mt-5">
            <div className={cx('flex min-h-[56px] flex-wrap gap-2 rounded-xl border-2 border-dashed p-2', checked === null ? 'border-line' : checked ? 'border-good bg-good/10' : 'border-bad bg-bad/10')} aria-label="Your sentence">
              {built.map((b, k) => (
                <button key={k} type="button" disabled={checked !== null} onClick={() => setBuilt(built.filter((_, x) => x !== k))} className="rounded-lg bg-soft px-3 py-1.5 font-medium text-ink">{q.tokens![b]}</button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {q.tokens!.map((t, k) => (
                <button key={k} type="button" disabled={built.includes(k) || checked !== null} onClick={() => setBuilt([...built, k])}
                  className={cx('rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink shadow-card transition hover:border-brand/50', built.includes(k) && 'opacity-30')}>{t}</button>
              ))}
            </div>
          </div>
        )}

        {q.kind === 'type' && (
          <input aria-label="Your answer" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={checked !== null} className="mt-5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink focus:border-brand focus:outline-none" placeholder="Type your answer" />
        )}

        {checked !== null && (
          <div className={cx('mt-5 rounded-xl p-3.5 text-sm anim-pop', checked ? 'bg-good/10' : 'bg-bad/10')} role="status">
            <div className={cx('font-display font-bold', checked ? 'text-good' : 'text-bad')}>{checked ? GOOD[i % GOOD.length] : BAD[i % BAD.length]}</div>
            <div className="mt-0.5 text-ink">{checked ? q.explain : <>Correct answer: <b>{q.answer.replace(/\|/g, ' ')}</b>. {q.explain}</>}</div>
          </div>
        )}
        <div className="mt-5 flex justify-end">
          {checked === null ? <Btn disabled={!canCheck} onClick={check}>Check</Btn> : <Btn onClick={next}>{i + 1 >= qs.length ? 'See results' : 'Continue'}</Btn>}
        </div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ flashcards
export function Flashcards({ cards, lang, title, onClose, onDone }: { cards: WordCard[]; lang: LangCode; title: string; onClose: () => void; onDone?: (known: number, total: number) => void }) {
  const { s, set, addXp, toast } = useApp();
  const [deck] = useState(cards);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const c = deck[i];

  if (!deck.length) return <div className="mx-auto max-w-xl"><Card className="text-center text-muted">No cards to review here yet.<div className="mt-3"><Btn onClick={onClose}>Back</Btn></div></Card></div>;

  const mark = (st: 'learned' | 'difficult') => {
    set((p) => ({ ...p, learned: { ...p.learned, [c.key]: st } }));
    if (st === 'learned' && !seen[c.key]) addXp(5, { words: 1 });
    setSeen({ ...seen, [c.key]: true });
    go(1);
    toast(st === 'learned' ? 'Marked as learned (+5 XP)' : 'Added to difficult words', st === 'learned' ? 'good' : 'info');
  };
  const go = (d: number) => {
    const n = i + d;
    if (n >= deck.length) { setFinished(true); onDone?.(deck.filter((x) => s.learned[x.key] === 'learned' || seen[x.key]).length, deck.length); return; }
    if (n < 0) return;
    setI(n); setFlip(false);
  };
  const fav = s.favs.includes(c.key);
  const toggleFav = () => set((p) => ({ ...p, favs: p.favs.includes(c.key) ? p.favs.filter((f) => f !== c.key) : [...p.favs, c.key] }));

  if (finished) return (
    <div className="mx-auto max-w-xl"><Card className="text-center anim-pop">
      <div className="text-4xl">🎉</div><h2 className="mt-2 font-display text-2xl font-extrabold text-ink">Deck complete</h2>
      <p className="mt-1 text-muted">You reviewed {deck.length} cards. Words you marked are saved to your progress.</p>
      <div className="mt-5 flex justify-center gap-2"><Btn v="soft" icon="refresh" onClick={() => { setI(0); setFlip(false); setFinished(false); }}>Review again</Btn><Btn onClick={onClose}>Done</Btn></div>
    </Card></div>
  );

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3">
        <Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn>
        <Progress value={(i / deck.length) * 100} className="flex-1" />
        <span className="text-sm font-semibold tabular-nums text-muted">{i + 1}/{deck.length}</span>
      </div>
      <div className="mb-2 text-center text-sm font-semibold text-muted">{title}</div>
      <div className="flip-scene mx-auto h-72 w-full cursor-pointer" onClick={() => setFlip(!flip)} role="button" tabIndex={0} aria-label="Flip card" onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlip(!flip); } }}>
        <div className={cx('flip-card h-full w-full', flip && 'is-flipped')}>
          <div className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-grad p-6 text-center text-white shadow-glow">
            <div className="text-xs font-semibold uppercase tracking-widest opacity-80">{LANG[lang].flag} {LANG[lang].name}</div>
            <div className="mt-3 font-display text-5xl font-extrabold">{c.word}</div>
            {c.rom && <div className="mt-2 text-lg opacity-90">/{c.rom}/</div>}
            <div className="mt-6 text-xs opacity-80">Tap to flip</div>
          </div>
          <div className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-line bg-surface p-6 text-center shadow-lift">
            <div className="text-xs font-semibold uppercase tracking-widest text-muted">Meaning</div>
            <div className="mt-2 font-display text-3xl font-extrabold text-ink">{c.meaning}</div>
            {c.example && <p className="mt-4 text-sm italic text-muted">“{c.example}”</p>}
            {s.learned[c.key] && <Pill tone={s.learned[c.key] === 'learned' ? 'good' : 'warn'} className="mt-3">{s.learned[c.key] === 'learned' ? 'Learned' : 'Difficult'}</Pill>}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <Btn v="outline" size="sm" icon="left" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous card">Prev</Btn>
        <SpeakBtn text={c.word} lang={lang} />
        <button type="button" aria-label={fav ? 'Remove favorite' : 'Save favorite'} aria-pressed={fav} onClick={toggleFav} className={cx('inline-flex h-11 w-11 items-center justify-center rounded-full', fav ? 'bg-bad/15 text-bad' : 'bg-soft text-muted')}><Icon n="heart" fill={fav} /></button>
        <Btn v="outline" size="sm" onClick={() => go(1)} aria-label="Next card">Next<Icon n="right" size={16} /></Btn>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Btn v="danger" onClick={() => mark('difficult')}>Difficult</Btn>
        <Btn onClick={() => mark('learned')} icon="check">I know it</Btn>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ matching game
export function MatchGame({ lang, native, onClose }: { lang: LangCode; native: LangCode; onClose: () => void }) {
  const mk = () => shuffle(VOCAB).slice(0, 6);
  const [words, setWords] = useState(mk);
  const [left, setLeft] = useState(() => shuffle(words.map((w) => w.id)));
  const [right, setRight] = useState(() => shuffle(words.map((w) => w.id)));
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [bad, setBad] = useState(0);
  const [shake, setShake] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const finish = useFinish({ title: `${LANG[lang].name} word matching`, kind: 'Matching', lang });
  const wf = (id: string) => VOCAB.find((w) => w.id === id)!;

  useEffect(() => {
    if (selL && selR) {
      if (selL === selR) {
        const m = [...matched, selL]; setMatched(m);
        if (m.length === 6) { const score = Math.max(1, 6 - bad); setDone(finish(score, 6)); }
      } else { setBad((b) => b + 1); setShake(true); setTimeout(() => setShake(false), 400); }
      setTimeout(() => { setSelL(null); setSelR(null); }, 250);
    }
  }, [selL, selR]);
  const restart = () => { const w = mk(); setWords(w); setLeft(shuffle(w.map((x) => x.id))); setRight(shuffle(w.map((x) => x.id))); setMatched([]); setBad(0); setDone(null); setSelL(null); setSelR(null); };
  if (done !== null) return <ResultCard score={Math.max(1, 6 - bad)} total={6} xp={done} onClose={onClose} onRetry={restart}><p className="text-center text-sm text-muted">{bad} wrong {bad === 1 ? 'match' : 'matches'}. Every pair is saved to your quiz history.</p></ResultCard>;
  const btn = (id: string, side: 'l' | 'r') => {
    const isM = matched.includes(id), sel = side === 'l' ? selL === id : selR === id;
    const txt = side === 'l' ? wf(id).forms[lang].w : wf(id).forms[native].w;
    return (
      <button key={side + id} type="button" disabled={isM} onClick={() => (side === 'l' ? setSelL(id) : setSelR(id))}
        className={cx('rounded-xl border-2 px-3 py-3 text-center font-medium transition', isM ? 'border-good bg-good/10 text-muted' : sel ? 'border-brand bg-soft text-ink' : 'border-line bg-surface text-ink hover:border-brand/50', shake && sel && !isM && 'anim-shake')}>{txt}</button>
    );
  };
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3"><Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn><Progress value={(matched.length / 6) * 100} className="flex-1" /><span className="text-sm text-muted">{bad} misses</span></div>
      <Card><h2 className="font-display text-lg font-bold text-ink">Match each {LANG[lang].name} word with its meaning</h2>
        <div className="mt-4 grid grid-cols-2 gap-3"><div className="grid gap-2.5">{left.map((id) => btn(id, 'l'))}</div><div className="grid gap-2.5">{right.map((id) => btn(id, 'r'))}</div></div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ memory game
export function MemoryGame({ lang, native, onClose }: { lang: LangCode; native: LangCode; onClose: () => void }) {
  type Tile = { id: string; text: string; pair: string };
  const mk = (): Tile[] => shuffle(shuffle(VOCAB).slice(0, 6).flatMap((w) => [{ id: w.id + 'a', text: w.forms[lang].w, pair: w.id }, { id: w.id + 'b', text: w.forms[native].w, pair: w.id }]));
  const [tiles, setTiles] = useState(mk);
  const [open, setOpen] = useState<string[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const finish = useFinish({ title: `${LANG[lang].name} memory game`, kind: 'Memory', lang });
  const score = Math.max(1, 6 - Math.floor(Math.max(0, moves - 6) / 2));
  const flipTile = (t: Tile) => {
    if (open.length === 2 || open.includes(t.id) || found.includes(t.pair)) return;
    const o = [...open, t.id]; setOpen(o);
    if (o.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = o.map((id) => tiles.find((x) => x.id === id)!);
      setTimeout(() => {
        if (a.pair === b.pair) {
          const f = [...found, a.pair]; setFound(f);
          if (f.length === 6) setDone(finish(Math.max(1, 6 - Math.floor(Math.max(0, moves + 1 - 6) / 2)), 6));
        }
        setOpen([]);
      }, 700);
    }
  };
  const restart = () => { setTiles(mk()); setOpen([]); setFound([]); setMoves(0); setDone(null); };
  if (done !== null) return <ResultCard score={score} total={6} xp={done} onClose={onClose} onRetry={restart}><p className="text-center text-sm text-muted">Solved in {moves} moves. The fewer the moves, the higher the score.</p></ResultCard>;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3"><Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn><Progress value={(found.length / 6) * 100} className="flex-1" /><span className="text-sm tabular-nums text-muted">{moves} moves</span></div>
      <Card><h2 className="font-display text-lg font-bold text-ink">Find the matching pairs</h2>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {tiles.map((t) => {
            const up = open.includes(t.id) || found.includes(t.pair);
            return <button key={t.id} type="button" onClick={() => flipTile(t)} aria-label={up ? t.text : 'Hidden card'}
              className={cx('flex h-20 items-center justify-center rounded-xl p-1 text-center text-sm font-semibold transition', up ? (found.includes(t.pair) ? 'bg-good/15 text-ink' : 'bg-soft text-ink') : 'bg-grad text-white shadow-glow')}>{up ? t.text : '?'}</button>;
          })}
        </div>
      </Card>
    </div>
  );
}
