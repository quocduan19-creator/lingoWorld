import { CONCEPT_COUNT, PHRASE_COUNT, wordOf, phraseOf, langOf } from './data';
import { shuffle, pick, tokenize, joinTokens, squash, lev, norm, similarity } from './lib';
import { useApp } from './store';
import { Icon, Btn, SpeakBtn, Ring, Notice } from './ui';
const { useState, useEffect, useRef, useMemo } = React;

export type Q = { t: 'mcq' | 'listen' | 'fill' | 'arrange' | 'translate' | 'match' | 'speak'; explain: string; [k: string]: any };
export type Result = { correct: number; total: number; pct: number; xp: number; minutes: number };

const allC = Array.from({ length: CONCEPT_COUNT }, (_, i) => i);
const allP = Array.from({ length: PHRASE_COUNT }, (_, i) => i);
const uniq = (arr: string[]) => Array.from(new Set(arr));

function options4(correct: string, pool: string[]) {
  const d = pick(uniq(pool).filter((x) => x !== correct), 3);
  const opts = shuffle([correct, ...d]);
  return { options: opts, answer: opts.indexOf(correct) };
}

// ---------- generators ----------
export function genMcq(lang: string, native: string, cids: number[], n: number): Q[] {
  return pick(cids, n).map((cid, i): Q => {
    const t = wordOf(cid, lang), m = wordOf(cid, native);
    const toNative = i % 2 === 0;
    const others = allC.filter((c) => c !== cid);
    const pool = others.map((c) => wordOf(c, toNative ? native : lang).w);
    const o = options4(toNative ? m.w : t.w, pool);
    return {
      t: 'mcq', prompt: toNative ? t.w : m.w, sub: toNative ? t.p : `Choose the word in ${langOf(lang).name}`, audio: toNative ? t.w : undefined, ...o,
      explain: `${t.w} (${t.p}) means “${m.w}”.`,
    };
  });
}
export function genMatch(lang: string, native: string, cids: number[], n = 5): Q {
  const ids = pick(cids, Math.min(n, cids.length));
  return { t: 'match', pairs: ids.map((c) => [wordOf(c, lang).w, wordOf(c, native).w]), explain: ids.map((c) => `${wordOf(c, lang).w} = ${wordOf(c, native).w}`).join(' · ') };
}
export function genListen(lang: string, native: string, pids: number[], n: number): Q[] {
  return pick(pids, n).map((pid): Q => {
    const text = phraseOf(pid, lang), mean = phraseOf(pid, native);
    const o = options4(mean, allP.map((p) => phraseOf(p, native)));
    return { t: 'listen', audio: text, ...o, explain: `Transcript: ${text} — “${mean}”` };
  });
}
export function genRead(lang: string, native: string, pids: number[], n: number): Q[] {
  return pick(pids, n).map((pid): Q => {
    const text = phraseOf(pid, lang), mean = phraseOf(pid, native);
    const o = options4(mean, allP.map((p) => phraseOf(p, native)));
    return { t: 'mcq', prompt: text, sub: 'What does this sentence mean?', audio: text, ...o, explain: `“${text}” means “${mean}”.` };
  });
}
export function genFill(lang: string, native: string, pids: number[], n: number): Q[] {
  const out: Q[] = [];
  for (const pid of pick(pids, n)) {
    const text = phraseOf(pid, lang), toks = tokenize(text, lang);
    if (toks.length < 3) continue;
    const cand = toks.map((t, i) => ({ t, i })).filter((x) => x.t.length >= 2);
    const c = cand[Math.floor(Math.random() * cand.length)] || { t: toks[0], i: 0 };
    const sentence = joinTokens(toks.map((t, i) => (i === c.i ? '＿＿＿' : t)), lang);
    const pool = allP.filter((p) => p !== pid).flatMap((p) => tokenize(phraseOf(p, lang), lang));
    const o = options4(c.t, pool);
    out.push({ t: 'fill', prompt: sentence, hint: phraseOf(pid, native), ...o, explain: `${text} — “${phraseOf(pid, native)}”` });
  }
  return out;
}
export function genArrange(lang: string, native: string, pids: number[], n: number): Q[] {
  const out: Q[] = [];
  for (const pid of pick(pids, n)) {
    const text = phraseOf(pid, lang), toks = tokenize(text, lang);
    if (toks.length < 3 || toks.length > 12) continue;
    out.push({ t: 'arrange', hint: phraseOf(pid, native), tokens: shuffle(toks), answer: toks, explain: `${text}` });
  }
  return out;
}
export function genTranslate(lang: string, native: string, pids: number[], cids: number[], n: number): Q[] {
  const items: Q[] = [
    ...pick(pids, Math.ceil(n / 2)).map((p): Q => ({ t: 'translate', prompt: phraseOf(p, native), answer: phraseOf(p, lang), explain: `${phraseOf(p, native)} → ${phraseOf(p, lang)}` })),
    ...pick(cids, Math.floor(n / 2)).map((c): Q => ({ t: 'translate', prompt: wordOf(c, native).w, answer: wordOf(c, lang).w, explain: `${wordOf(c, native).w} → ${wordOf(c, lang).w} (${wordOf(c, lang).p})` })),
  ];
  return shuffle(items);
}
export function genSpeak(lang: string, native: string, pids: number[], n: number): Q[] {
  return pick(pids, n).map((p): Q => ({ t: 'speak', text: phraseOf(p, lang), hint: phraseOf(p, native), explain: `${phraseOf(p, lang)} — “${phraseOf(p, native)}”` }));
}

// ---------- speech feedback ----------
export function compareSpeech(expected: string, heard: string, lang: string) {
  const e = tokenize(expected, lang), h = tokenize(heard, lang).map((x) => squash(x));
  const parts = e.map((tok) => ({ tok, ok: h.some((x) => x === squash(tok) || lev(x, squash(tok)) <= (squash(tok).length > 5 ? 1 : 0)) }));
  const score = Math.round((parts.filter((p) => p.ok).length / Math.max(1, parts.length)) * 100);
  return { parts, score };
}

export function Recorder({ lang, expected, onHeard }: { lang: string; expected: string; onHeard?: (score: number) => void }) {
  const [st, setSt] = useState('idle' as 'idle' | 'rec' | 'done');
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const [fb, setFb] = useState(null as null | { parts: { tok: string; ok: boolean }[]; score: number; heard: string });
  const mr = useRef(null as any), rec = useRef(null as any), chunks = useRef([] as BlobPart[]), stream = useRef(null as any), heard = useRef('');
  useEffect(() => () => { try { rec.current && rec.current.stop(); stream.current && stream.current.getTracks().forEach((t: any) => t.stop()); } catch { /* ignore */ } }, []);
  useEffect(() => { setSt('idle'); setUrl(''); setFb(null); setErr(''); }, [expected]);
  const start = async () => {
    setErr(''); setFb(null); setUrl(''); heard.current = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErr('Recording is not available in this browser or preview.'); return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr('Microphone access is blocked here, so recording is unavailable. You can still listen, say the phrase aloud and rate yourself.'); return;
    }
    chunks.current = [];
    const m = new MediaRecorder(stream.current);
    m.ondataavailable = (e: any) => e.data && chunks.current.push(e.data);
    m.onstop = () => {
      setUrl(URL.createObjectURL(new Blob(chunks.current, { type: m.mimeType || 'audio/webm' })));
      stream.current && stream.current.getTracks().forEach((t: any) => t.stop());
      setSt('done');
      if (heard.current) { const r = compareSpeech(expected, heard.current, lang); setFb({ ...r, heard: heard.current }); onHeard && onHeard(r.score); }
    };
    mr.current = m;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      try { const r = new SR(); r.lang = langOf(lang).tts; r.interimResults = false; r.onresult = (e: any) => { heard.current = Array.from(e.results).map((x: any) => x[0].transcript).join(' '); }; r.start(); rec.current = r; } catch { /* recognition optional */ }
    }
    m.start(); setSt('rec');
  };
  const stop = () => { try { mr.current && mr.current.state !== 'inactive' && mr.current.stop(); rec.current && rec.current.stop(); } catch { /* ignore */ } };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {st !== 'rec' ? <Btn icon="mic" onClick={start}>{st === 'done' ? 'Record again' : 'Record yourself'}</Btn> : <Btn v="danger" icon="pause" onClick={stop}><span className="pulse inline-block w-2 h-2 rounded-full bg-bad" /> Stop recording</Btn>}
        {url && <audio src={url} controls className="h-10 max-w-full" aria-label="Your recording" />}
      </div>
      {err && <Notice tone="warn">{err}</Notice>}
      {st === 'done' && !fb && <p className="text-sm text-mute">Replay your recording above and compare it with the model audio. Speech recognition is not available here, so rate yourself below.</p>}
      {fb && (
        <div className="rounded-xl bg-soft p-3 text-sm space-y-1">
          <div className="font-semibold">Pronunciation match: {fb.score}%</div>
          <div className="flex flex-wrap gap-1.5 text-base">{fb.parts.map((p, i) => <span key={i} className={`px-1.5 rounded ${p.ok ? 'bg-good/15 text-good' : 'bg-bad/15 text-bad underline decoration-wavy'}`}>{p.tok}</span>)}</div>
          <div className="text-mute">Heard: “{fb.heard}”</div>
        </div>
      )}
    </div>
  );
}

// ---------- question renderers ----------
type QP = { q: Q; lang: string; submit: (ok: boolean, given: string) => void; done: boolean };
const letters = ['A', 'B', 'C', 'D'];

function Choices({ q, submit, done }: { q: Q; submit: QP['submit']; done: boolean }) {
  const [sel, setSel] = useState(-1);
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {q.options.map((o: string, i: number) => {
        const right = done && i === q.answer, wrong = done && sel === i && i !== q.answer;
        return (
          <button key={i} disabled={done} onClick={() => { setSel(i); submit(i === q.answer, o); }}
            className={`text-left rounded-xl border-2 px-4 py-3 font-medium transition flex items-center gap-3 ${right ? 'border-good bg-good/10' : wrong ? 'border-bad bg-bad/10 shake' : 'border-line bg-surface hover:border-brand'}`}>
            <span className={`w-7 h-7 shrink-0 rounded-lg grid place-items-center text-xs font-bold ${right ? 'bg-good text-white' : wrong ? 'bg-bad text-white' : 'bg-soft text-brand'}`}>{right ? <Icon n="check" size={14} /> : wrong ? <Icon n="x" size={14} /> : letters[i]}</span>
            <span className="min-w-0 break-words">{o}</span>
          </button>
        );
      })}
    </div>
  );
}

function McqQ(p: QP) {
  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-3">
          <div className="font-display text-3xl sm:text-4xl font-bold break-words">{p.q.prompt}</div>
          {p.q.audio && <SpeakBtn text={p.q.audio} lang={p.lang} />}
        </div>
        {p.q.sub && <div className="text-mute text-sm">{p.q.sub}</div>}
      </div>
      <Choices q={p.q} submit={p.submit} done={p.done} />
    </div>
  );
}
function FillQ(p: QP) {
  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="text-mute text-sm">Fill in the blank</div>
        <div className="font-display text-2xl sm:text-3xl font-bold break-words">{p.q.prompt}</div>
        <div className="text-mute text-sm">“{p.q.hint}”</div>
      </div>
      <Choices q={p.q} submit={p.submit} done={p.done} />
    </div>
  );
}
function ListenQ(p: QP) {
  const [rate, setRate] = useState(1);
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3">
        <div className="text-mute text-sm">Listen, then choose what you heard</div>
        <SpeakBtn text={p.q.audio} lang={p.lang} size="lg" rate={rate} label="Play audio" />
        <div className="flex gap-1">{[0.6, 0.8, 1].map((r) => <button key={r} onClick={() => setRate(r)} className={`px-3 py-1 rounded-lg text-xs font-bold ${rate === r ? 'bg-brand text-white' : 'bg-soft text-mute'}`}>{r}×</button>)}</div>
        {p.done && <div className="text-lg font-semibold text-center break-words fade">{p.q.audio}</div>}
      </div>
      <Choices q={p.q} submit={p.submit} done={p.done} />
    </div>
  );
}
function ArrangeQ(p: QP) {
  const [used, setUsed] = useState([] as number[]);
  const toks: string[] = p.q.tokens;
  const built = used.map((i) => toks[i]);
  const check = () => p.submit(squash(joinTokens(built, p.lang)) === squash(joinTokens(p.q.answer, p.lang)), joinTokens(built, p.lang));
  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <div className="text-mute text-sm">Arrange the words to say</div>
        <div className="font-display text-xl sm:text-2xl font-bold">“{p.q.hint}”</div>
      </div>
      <div className="min-h-[3.5rem] rounded-2xl border-2 border-dashed border-line p-3 flex flex-wrap gap-2 items-center">
        {used.length === 0 && <span className="text-mute text-sm">Tap words below</span>}
        {used.map((ti, k) => <button key={k} disabled={p.done} onClick={() => setUsed(used.filter((_, j) => j !== k))} className="pop px-3 py-1.5 rounded-lg grad text-white font-semibold">{toks[ti]}</button>)}
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {toks.map((t, i) => <button key={i} disabled={p.done || used.includes(i)} onClick={() => setUsed([...used, i])} className={`px-3 py-1.5 rounded-lg border-2 border-line font-semibold transition ${used.includes(i) ? 'opacity-25' : 'bg-surface hover:border-brand'}`}>{t}</button>)}
      </div>
      <div className="flex justify-center gap-2">
        <Btn v="ghost" onClick={() => setUsed([])} disabled={p.done || !used.length} icon="refresh">Reset</Btn>
        <Btn onClick={check} disabled={p.done || used.length !== toks.length}>Check</Btn>
      </div>
    </div>
  );
}
function TranslateQ(p: QP) {
  const [v, setV] = useState('');
  const submit = () => {
    const a = squash(p.q.answer), g = squash(v);
    const ok = g === a || (a.length > 6 && lev(g, a) <= 1);
    p.submit(ok, v || '(skipped)');
  };
  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="text-mute text-sm">Translate into {langOf(p.lang).name}</div>
        <div className="font-display text-2xl sm:text-3xl font-bold break-words">{p.q.prompt}</div>
      </div>
      <input id="translate-input" className="inp text-lg" autoFocus value={v} disabled={p.done} onChange={(e: any) => setV(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && v && !p.done && submit()} placeholder={`Type in ${langOf(p.lang).name}`} lang={p.lang} autoComplete="off" autoCapitalize="off" spellCheck={false} />
      <div className="flex justify-center gap-2">
        <Btn v="ghost" disabled={p.done} onClick={() => p.submit(false, '(skipped)')}>I don't know</Btn>
        <Btn disabled={p.done || !v.trim()} onClick={submit}>Check</Btn>
      </div>
    </div>
  );
}
function MatchQ(p: QP) {
  const pairs: [string, string][] = p.q.pairs;
  const left = useMemo(() => shuffle(pairs.map((x) => x[0])), [p.q]);
  const right = useMemo(() => shuffle(pairs.map((x) => x[1])), [p.q]);
  const [a, setA] = useState('');
  const [matched, setMatched] = useState([] as string[]);
  const [bad, setBad] = useState('');
  const [miss, setMiss] = useState(0);
  const pick2 = (r: string) => {
    if (!a) return;
    const ok = pairs.some((x) => x[0] === a && x[1] === r);
    if (ok) {
      const m = [...matched, a];
      setMatched(m); setA('');
      if (m.length === pairs.length) p.submit(miss <= 1, `${miss} mistakes`);
    } else { setMiss(miss + 1); setBad(r); setTimeout(() => setBad(''), 450); }
  };
  const side = (items: string[], isLeft: boolean) => items.map((it) => {
    const isDone = isLeft ? matched.includes(it) : pairs.some((x) => x[1] === it && matched.includes(x[0]));
    const sel = isLeft && a === it;
    return <button key={it} disabled={isDone || p.done} onClick={() => (isLeft ? setA(it) : pick2(it))} className={`rounded-xl border-2 px-3 py-3 font-semibold transition break-words ${isDone ? 'border-good bg-good/10 text-good opacity-70' : sel ? 'border-brand bg-soft' : !isLeft && bad === it ? 'border-bad bg-bad/10 shake' : 'border-line bg-surface hover:border-brand'}`}>{it}</button>;
  });
  return (
    <div className="space-y-4">
      <div className="text-center text-mute text-sm">Match each word with its meaning. Pick a word, then its match. Mistakes: {miss}</div>
      <div className="grid grid-cols-2 gap-3"><div className="grid gap-2.5 content-start">{side(left, true)}</div><div className="grid gap-2.5 content-start">{side(right, false)}</div></div>
    </div>
  );
}
function SpeakQ(p: QP) {
  const { set } = useApp();
  const rate = (good: boolean) => { set((s: any) => ({ ...s, speak: { attempts: s.speak.attempts + 1, good: s.speak.good + (good ? 1 : 0) } })); p.submit(good, good ? 'Good' : 'Needs practice'); };
  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="text-mute text-sm">Listen, then say it out loud</div>
        <div className="flex items-center justify-center gap-3"><div className="font-display text-2xl sm:text-3xl font-bold break-words">{p.q.text}</div><SpeakBtn text={p.q.text} lang={p.lang} /></div>
        <div className="text-mute text-sm">“{p.q.hint}”</div>
      </div>
      <Recorder lang={p.lang} expected={p.q.text} />
      <div className="flex flex-wrap justify-center gap-2">
        <Btn v="outline" disabled={p.done} onClick={() => rate(false)}>Needs more practice</Btn>
        <Btn disabled={p.done} icon="check" onClick={() => rate(true)}>I said it well</Btn>
      </div>
    </div>
  );
}
const RENDER: Record<string, (p: QP) => any> = { mcq: McqQ, listen: ListenQ, fill: FillQ, arrange: ArrangeQ, translate: TranslateQ, match: MatchQ, speak: SpeakQ };

const PRAISE = ['Great job!', 'Nailed it!', 'Perfect!', 'Well done!', 'You got it!', 'Excellent!'];
const ENCOURAGE = ['Not quite. Mistakes are how we learn.', 'Close! Check the answer below.', 'Almost there. You will remember it next time.'];

export const defaultXp = (correct: number, total: number) => correct * 5 + (total > 0 && correct === total ? 20 : 0) + 5;

export function QuizEngine({ title, lang, questions, onFinish, onExit, retry, xpFn = defaultXp, passPct }: {
  title: string; lang: string; questions: Q[]; onFinish: (r: Result) => void; onExit: () => void; retry?: () => void; xpFn?: (c: number, t: number) => number; passPct?: number;
}) {
  const [i, setI] = useState(0);
  const [res, setRes] = useState([] as { q: Q; ok: boolean; given: string }[]);
  const [cur, setCur] = useState(null as null | { ok: boolean; given: string });
  const [fin, setFin] = useState(false);
  const t0 = useRef(Date.now());
  const sent = useRef(false);
  const total = questions.length;
  const correct = res.filter((r) => r.ok).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const xp = xpFn(correct, total);
  useEffect(() => {
    if (fin && !sent.current) { sent.current = true; onFinish({ correct, total, pct, xp, minutes: Math.max(1, Math.round((Date.now() - t0.current) / 60000)) }); }
  }, [fin]);
  if (!total) return <div className="card p-6"><Notice tone="warn">There are no questions for this selection yet.</Notice><div className="mt-4"><Btn onClick={onExit}>Go back</Btn></div></div>;
  if (fin) {
    const passed = passPct == null || pct >= passPct;
    return (
      <div className="card p-5 sm:p-8 space-y-6 max-w-2xl mx-auto fade">
        <div className="flex flex-col items-center gap-3 text-center">
          <Ring value={pct / 100} size={128} label={`${pct}%`} sub={`${correct} of ${total}`} />
          <h2 className="font-display text-2xl font-bold">{pct === 100 ? 'Perfect score! 🎉' : pct >= 70 ? 'Great work!' : pct >= 40 ? 'Good effort!' : 'Keep practising!'}</h2>
          <div className="inline-flex items-center gap-2 grad text-white rounded-full px-4 py-1.5 font-bold pop"><Icon n="star" size={16} fill /> +{xp} XP</div>
          {passPct != null && <p className={`text-sm font-semibold ${passed ? 'text-good' : 'text-bad'}`}>{passed ? 'Lesson passed. The next one is unlocked.' : `You need ${passPct}% to pass. Try again.`}</p>}
        </div>
        <div className="space-y-2">
          <h3 className="font-display font-bold">Review</h3>
          {res.map((r, k) => (
            <div key={k} className={`rounded-xl p-3 text-sm flex gap-3 ${r.ok ? 'bg-good/10' : 'bg-bad/10'}`}>
              <Icon n={r.ok ? 'check' : 'x'} size={18} className={r.ok ? 'text-good shrink-0 mt-0.5' : 'text-bad shrink-0 mt-0.5'} />
              <div className="min-w-0"><div className="font-semibold break-words">{r.q.t === 'match' ? 'Word matching' : r.q.prompt || r.q.text || r.q.audio || r.q.hint}</div>{!r.ok && r.given && <div className="text-mute">Your answer: {r.given}</div>}<div className="text-mute break-words">{r.q.explain}</div></div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {retry && <Btn v="outline" icon="refresh" onClick={retry}>Try again</Btn>}
          <Btn onClick={onExit}>Done</Btn>
        </div>
      </div>
    );
  }
  const q = questions[i];
  const R = RENDER[q.t];
  const submit = (ok: boolean, given: string) => { if (cur) return; setCur({ ok, given }); setRes((r) => [...r, { q, ok, given }]); };
  const next = () => { setCur(null); if (i + 1 >= total) setFin(true); else setI(i + 1); };
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <button className="p-2 rounded-lg hover:bg-soft text-mute" onClick={onExit} aria-label="Quit"><Icon n="x" /></button>
        <div className="flex-1"><div className="h-2.5 rounded-full bg-soft overflow-hidden"><div className="h-full grad rounded-full transition-all duration-500" style={{ width: `${(i / total) * 100}%` }} /></div></div>
        <div className="text-sm font-semibold text-mute tabular-nums">{i + 1}/{total}</div>
      </div>
      <div className="text-xs font-bold uppercase tracking-wider text-mute">{title}</div>
      <div className="card p-5 sm:p-8" key={i}><div className="fade"><R q={q} lang={lang} submit={submit} done={!!cur} /></div></div>
      {cur && (
        <div className={`rounded-2xl p-4 slide ${cur.ok ? 'bg-good/10' : 'bg-bad/10'}`} role="status">
          <div className="flex items-start gap-3">
            <div className={`w-9 h-9 rounded-full grid place-items-center text-white shrink-0 ${cur.ok ? 'bg-good pop' : 'bg-bad'}`}><Icon n={cur.ok ? 'check' : 'x'} size={18} /></div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold">{cur.ok ? PRAISE[(i + correct) % PRAISE.length] : ENCOURAGE[i % ENCOURAGE.length]}</div>
              <div className="text-sm text-ink/80 break-words mt-0.5">{q.t === 'translate' && !cur.ok ? `Correct answer: ${q.answer}. ` : ''}{q.explain}</div>
            </div>
          </div>
          <div className="mt-3 flex justify-end"><Btn onClick={next} icon="chev">{i + 1 >= total ? 'See results' : 'Continue'}</Btn></div>
        </div>
      )}
    </div>
  );
}

// ---------- memory game ----------
export function MemoryGame({ lang, native, cids, onFinish, onExit, retry }: { lang: string; native: string; cids: number[]; onFinish: (r: Result) => void; onExit: () => void; retry: () => void }) {
  const ids = useMemo(() => pick(cids, 6), []);
  const cards = useMemo(() => shuffle(ids.flatMap((c) => [{ k: `${c}t`, c, text: wordOf(c, lang).w, side: 't' }, { k: `${c}n`, c, text: wordOf(c, native).w, side: 'n' }])), []);
  const [open, setOpen] = useState([] as string[]);
  const [done, setDone] = useState([] as number[]);
  const [moves, setMoves] = useState(0);
  const t0 = useRef(Date.now());
  const sent = useRef(false);
  const finished = done.length === ids.length;
  const pct = Math.round(Math.min(100, ((ids.length * 1.5) / Math.max(moves, 1)) * 100));
  const xp = 20 + Math.round(pct / 4);
  const flip = (k: string) => {
    if (open.length >= 2 || open.includes(k) || done.includes(+k.slice(0, -1))) return;
    const o = [...open, k];
    setOpen(o);
    if (o.length === 2) {
      setMoves(moves + 1);
      const [a, b] = o;
      if (a.slice(0, -1) === b.slice(0, -1)) setTimeout(() => { setDone((d) => [...d, +a.slice(0, -1)]); setOpen([]); }, 450);
      else setTimeout(() => setOpen([]), 850);
    }
  };
  useEffect(() => {
    if (finished && !sent.current) { sent.current = true; onFinish({ correct: ids.length, total: ids.length, pct, xp, minutes: Math.max(1, Math.round((Date.now() - t0.current) / 60000)) }); }
  }, [finished]);
  if (finished) {
    return (
      <div className="card p-8 max-w-md mx-auto text-center space-y-4 fade">
        <Ring value={pct / 100} size={120} label={`${pct}%`} sub={`${moves} moves`} />
        <h2 className="font-display text-2xl font-bold">All pairs found! 🎉</h2>
        <div className="inline-flex items-center gap-2 grad text-white rounded-full px-4 py-1.5 font-bold pop"><Icon n="star" size={16} fill /> +{xp} XP</div>
        <div className="flex justify-center gap-2"><Btn v="outline" icon="refresh" onClick={retry}>Play again</Btn><Btn onClick={onExit}>Done</Btn></div>
      </div>
    );
  }
  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between"><button className="p-2 rounded-lg hover:bg-soft text-mute" onClick={onExit} aria-label="Quit"><Icon n="x" /></button><div className="text-sm font-semibold text-mute">Moves {moves} · Pairs {done.length}/{ids.length}</div></div>
      <p className="text-center text-mute text-sm">Find each word and its meaning.</p>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
        {cards.map((c) => {
          const isDone = done.includes(c.c), isOpen = open.includes(c.k) || isDone;
          return (
            <button key={c.k} onClick={() => flip(c.k)} aria-label={isOpen ? c.text : 'Hidden card'} className={`flip ${isOpen ? 'on' : ''} h-24 sm:h-28`}>
              <div className="flip-in">
                <div className="face grad text-white grid place-items-center"><Icon n="globe" size={28} /></div>
                <div className={`face back grid place-items-center p-2 font-bold text-center break-words border-2 ${isDone ? 'border-good bg-good/10 text-good' : 'border-brand bg-surface'}`}>{c.text}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { similarity, norm };
