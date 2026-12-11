import React, { useEffect, useRef, useState } from 'react';
import { LANG, LangCode, VOCAB, phrase, phraseTokens, LEVEL_PHRASES, GRAMMAR, CEFR, PHRASE_COUNT } from './data';
import { useApp, shuffle, similarity, useSpeech } from './store';
import { Btn, Card, Icon, Pill, Progress, cx, ErrorBox } from './ui';
import { Q, QuestionRunner, ResultCard, SpeakBtn, Flashcards, allCards, buildQuiz, fillQ, grammarQ, listenQ, useFinish } from './runner';

// ------------------------------------------------------------------ audio player
export interface Line { text: string; tr: string; who?: string }
export function AudioPlayer({ lines, lang, reveal }: { lines: Line[]; lang: LangCode; reveal: boolean }) {
  const { speak, stop, supported } = useSpeech();
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(-1);
  const halt = useRef(false);
  useEffect(() => () => { halt.current = true; stop(); }, []);
  const playAll = async () => {
    if (playing) { halt.current = true; stop(); setPlaying(false); setCur(-1); return; }
    halt.current = false; setPlaying(true);
    for (let i = 0; i < lines.length; i++) {
      if (halt.current) break;
      setCur(i);
      await speak(lines[i].text, lang, rate);
      await new Promise((r) => setTimeout(r, 350));
    }
    setPlaying(false); setCur(-1);
  };
  return (
    <div>
      {!supported && <ErrorBox text="This browser cannot play synthesized speech. Transcripts are still available once you reveal them." />}
      <div className="flex flex-wrap items-center gap-3">
        <Btn icon={playing ? 'pause' : 'play'} onClick={playAll}>{playing ? 'Stop' : 'Play all'}</Btn>
        <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
          {[0.6, 0.8, 1, 1.25].map((r) => (
            <button key={r} type="button" onClick={() => setRate(r)} aria-pressed={rate === r} className={cx('rounded-lg px-2.5 py-1.5 text-xs font-bold', rate === r ? 'bg-grad text-white' : 'bg-soft text-muted')}>{r}×</button>
          ))}
        </div>
        {playing && <div className="flex items-end gap-0.5" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="wave-bar" style={{ animationDelay: `${i * 0.12}s` }} />)}</div>}
      </div>
      <ol className="mt-4 space-y-2">
        {lines.map((l, i) => (
          <li key={i} className={cx('flex items-center gap-3 rounded-xl border p-3', cur === i ? 'border-brand bg-soft' : 'border-line bg-surface')}>
            <SpeakBtn text={l.text} lang={lang} rate={rate} size="sm" label={`Play line ${i + 1}`} />
            <div className="min-w-0 flex-1">
              {l.who && <div className="text-xs font-semibold text-muted">{l.who}</div>}
              {reveal ? <div className="text-ink"><span className="font-medium">{l.text}</span> <span className="text-sm text-muted">· {l.tr}</span></div> : <div className="text-sm text-muted">Line {i + 1} · transcript hidden until you finish the quiz</div>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ------------------------------------------------------------------ speaking
interface Target { text: string; meaning: string; rom?: string }
type Mic = 'idle' | 'recording' | 'blocked';
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;

function Recorder({ target, lang, onScore }: { target: Target; lang: LangCode; onScore: (ratio: number) => void }) {
  const { speak } = useSpeech();
  const [mic, setMic] = useState<Mic>('idle');
  const [heard, setHeard] = useState<string | null>(null);
  const [audio, setAudio] = useState<string | null>(null);
  const [rated, setRated] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const mr = useRef<MediaRecorder | null>(null);
  const rec = useRef<any>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const transcript = useRef('');

  useEffect(() => { setMic('idle'); setHeard(null); setAudio(null); setRated(null); setMsg(''); }, [target.text]);
  useEffect(() => () => { stream.current?.getTracks().forEach((t) => t.stop()); }, []);

  const start = async () => {
    setMsg(''); setHeard(null); setRated(null); transcript.current = ''; chunks.current = [];
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const m = new MediaRecorder(stream.current);
      m.ondataavailable = (e) => chunks.current.push(e.data);
      m.onstop = () => { setAudio(URL.createObjectURL(new Blob(chunks.current, { type: 'audio/webm' }))); stream.current?.getTracks().forEach((t) => t.stop()); };
      m.start(); mr.current = m;
      if (SR) {
        const r = new SR(); r.lang = LANG[lang].tts; r.interimResults = false; r.maxAlternatives = 1;
        r.onresult = (e: any) => { transcript.current = Array.from(e.results).map((x: any) => x[0].transcript).join(' '); };
        r.onend = () => { /* handled in stop */ };
        r.start(); rec.current = r;
      }
      setMic('recording');
    } catch (e) {
      setMic('blocked');
    }
  };
  const stop = () => {
    try { mr.current?.stop(); rec.current?.stop(); } catch (e) { /* ignore */ }
    setMic('idle');
    setTimeout(() => {
      if (SR && transcript.current) {
        const t = transcript.current; setHeard(t);
        const ratio = similarity(t, target.text);
        setRated(ratio); onScore(ratio);
      } else setMsg(SR ? 'No speech was recognized. Replay your recording and rate yourself below.' : 'Speech recognition is not available in this browser. Replay your recording and rate yourself below.');
    }, 900);
  };
  const self = (r: number) => { setRated(r); onScore(r); };

  const toks = phraseTokensFor(target.text, lang);
  const heardNorm = (heard || '').toLowerCase();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Btn v="outline" icon="volume" onClick={() => speak(target.text, lang, 1)}>Listen</Btn>
        <Btn v="outline" onClick={() => speak(target.text, lang, 0.6)}>Slow</Btn>
        {mic === 'recording'
          ? <Btn v="danger" icon="stop" onClick={stop}>Stop recording</Btn>
          : <Btn icon="mic" onClick={start} disabled={mic === 'blocked'}>Record</Btn>}
      </div>
      {mic === 'recording' && <div className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-bad"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-bad" />Recording… say the sentence aloud</div>}
      {audio && <div className="mt-3 flex items-center justify-center gap-2"><span className="text-sm text-muted">Your recording</span><audio controls src={audio} className="h-9 max-w-[220px]" /></div>}
      {mic === 'blocked' && (
        <div className="mt-4 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-ink" role="status">
          The microphone is not available here (blocked by this page or device). You can still practice: listen to the model, say it aloud, then rate yourself.
        </div>
      )}
      {msg && <p className="mt-3 text-center text-sm text-muted">{msg}</p>}
      {heard !== null && (
        <div className="mt-4 rounded-xl bg-bg p-3 text-center">
          <div className="text-xs font-semibold text-muted">What we heard</div>
          <div className="text-ink">{heard}</div>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Pronunciation feedback">
            {toks.map((t, k) => { const ok = heardNorm.includes(t.toLowerCase().replace(/[.,!?¿¡？，。、]/g, '')); return <span key={k} className={cx('rounded-lg px-2 py-1 text-sm font-semibold', ok ? 'bg-good/15 text-good' : 'bg-bad/15 text-bad underline decoration-wavy')}>{t}</span>; })}
          </div>
          <div className="mt-2 text-sm text-muted">Correct pronunciation: {target.text}{target.rom ? ` (${target.rom})` : ''}. Red words were missed.</div>
        </div>
      )}
      {(mic === 'blocked' || (!SR && audio) || msg) && rated === null && (
        <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Rate yourself">
          <Btn v="soft" onClick={() => self(1)}>Nailed it</Btn><Btn v="soft" onClick={() => self(0.75)}>Close</Btn><Btn v="soft" onClick={() => self(0.3)}>Needs work</Btn>
        </div>
      )}
      {rated !== null && <div className="mt-3 text-center"><Pill tone={rated >= 0.7 ? 'good' : 'warn'}>{rated >= 0.7 ? 'Good pronunciation' : 'Keep practicing this one'}</Pill></div>}
    </div>
  );
}
function phraseTokensFor(text: string, lang: LangCode): string[] {
  return LANG[lang].joiner === ' ' ? text.split(' ') : Array.from(text.replace(/[。、？！，]/g, ''));
}

export function SpeakingDrill({ title, targets, lang, onClose, onComplete }: { title: string; targets: Target[]; lang: LangCode; onClose: () => void; onComplete?: (passed: number, total: number) => void }) {
  const { set } = useApp();
  const [i, setI] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const [passed, setPassed] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const finish = useFinish();
  const t = targets[i];
  const next = () => {
    const p = passed + ((score ?? 0) >= 0.7 ? 1 : 0);
    setPassed(p);
    if (i + 1 >= targets.length) {
      setDone(finish(p, targets.length)); set((s) => ({ ...s, speakCount: s.speakCount + 1 })); onComplete?.(p, targets.length);
    } else { setI(i + 1); setScore(null); }
  };
  if (done !== null) return <ResultCard score={passed} total={targets.length} xp={done} onClose={onClose}><p className="text-center text-sm text-muted">Speaking drills completed are counted toward the Speaking Champion badge.</p></ResultCard>;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3"><Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn><Progress value={(i / targets.length) * 100} className="flex-1" /><span className="text-sm tabular-nums text-muted">{i + 1}/{targets.length}</span></div>
      <Card className="text-center">
        <Pill>{title}</Pill>
        <div className="mt-4 text-sm text-muted">Say this aloud</div>
        <div className="mt-1 font-display text-3xl font-extrabold leading-tight text-ink">{t.text}</div>
        {t.rom && <div className="mt-1 text-muted">/{t.rom}/</div>}
        <div className="mt-1 text-sm text-muted">“{t.meaning}”</div>
        <div className="mt-6"><Recorder key={i} target={t} lang={lang} onScore={setScore} /></div>
        <div className="mt-6 flex justify-end"><Btn disabled={score === null} onClick={next}>{i + 1 >= targets.length ? 'Finish' : 'Next'}</Btn></div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ reading
export function ReadingSession({ lang, native, ids, onClose, onComplete }: { lang: LangCode; native: LangCode; ids: number[]; onClose: () => void; onComplete?: (s: number, t: number) => void }) {
  const [stage, setStage] = useState<'read' | 'quiz'>('read');
  const [open, setOpen] = useState<number[]>([]);
  const qs: Q[] = ids.map((id) => ({
    kind: 'mcq', prompt: `What does this mean? “${phrase(lang, id)}”`, speak: { text: phrase(lang, id), lang },
    opts: shuffle([phrase(native, id), ...shuffle(Array.from({ length: PHRASE_COUNT }, (_, k) => k).filter((k) => k !== id)).slice(0, 3).map((k) => phrase(native, k))]),
    answer: phrase(native, id), explain: `${phrase(lang, id)} = ${phrase(native, id)}`,
  }));
  if (stage === 'quiz') return <QuestionRunner title="Reading check" questions={qs} lang={lang} onClose={onClose} onComplete={onComplete} />;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3"><Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn></div>
      <Card>
        <Pill>Reading</Pill>
        <h2 className="mt-3 font-display text-xl font-bold text-ink">Read the short passage</h2>
        <p className="text-sm text-muted">Tap a line to reveal its meaning, then take the comprehension check.</p>
        <div className="mt-4 space-y-2">
          {ids.map((id) => (
            <button key={id} type="button" onClick={() => setOpen(open.includes(id) ? open.filter((x) => x !== id) : [...open, id])} className="w-full rounded-xl border border-line bg-bg p-3 text-left transition hover:border-brand/50">
              <div className="text-lg font-semibold text-ink">{phrase(lang, id)}</div>
              {open.includes(id) && <div className="mt-1 text-sm text-muted anim-pop">{phrase(native, id)}</div>}
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end"><Btn onClick={() => setStage('quiz')}>Start comprehension check</Btn></div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ writing
export function WritingSession({ lang, native, ids, onClose, onComplete }: { lang: LangCode; native: LangCode; ids: number[]; onClose: () => void; onComplete?: (s: number, t: number) => void }) {
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [fb, setFb] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  const [peek, setPeek] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const finish = useFinish();
  const id = ids[i];
  const check = () => { const sim = similarity(text, phrase(lang, id)); setFb(sim); if (sim >= 0.8) setOk((o) => o + 1); };
  const next = () => {
    if (i + 1 >= ids.length) { const sc = ok; setDone(finish(sc, ids.length)); onComplete?.(sc, ids.length); return; }
    setI(i + 1); setText(''); setFb(null); setPeek(false);
  };
  if (done !== null) return <ResultCard score={ok} total={ids.length} xp={done} onClose={onClose} />;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3"><Btn v="ghost" size="sm" icon="x" onClick={onClose}>Exit</Btn><Progress value={(i / ids.length) * 100} className="flex-1" /></div>
      <Card>
        <Pill>Writing</Pill>
        <h2 className="mt-3 font-display text-xl font-bold text-ink">Write in {LANG[lang].name}: “{phrase(native, id)}”</h2>
        <textarea aria-label="Your sentence" value={text} onChange={(e) => setText(e.target.value)} rows={2} disabled={fb !== null} placeholder={`Type the sentence in ${LANG[lang].name}`} className="mt-4 w-full rounded-xl border border-line bg-surface p-3 text-lg text-ink focus:border-brand focus:outline-none" />
        <div className="mt-2 flex items-center gap-2 text-sm"><Btn size="sm" v="ghost" icon="eye" onClick={() => setPeek(!peek)}>{peek ? 'Hide model' : 'Show model to copy'}</Btn>{peek && <span className="font-semibold text-brand">{phrase(lang, id)}</span>}</div>
        <p className="mt-1 text-xs text-muted">Tip: switch your device keyboard to {LANG[lang].name}, or copy the model to practice character by character.</p>
        {fb !== null && <div className={cx('mt-4 rounded-xl p-3 text-sm', fb >= 0.8 ? 'bg-good/10' : 'bg-bad/10')} role="status"><b className={fb >= 0.8 ? 'text-good' : 'text-bad'}>{fb >= 0.8 ? 'Well written!' : 'Not quite.'}</b> Match: {Math.round(fb * 100)}%. Model: <b>{phrase(lang, id)}</b></div>}
        <div className="mt-4 flex justify-end">{fb === null ? <Btn disabled={!text.trim()} onClick={check}>Check</Btn> : <Btn onClick={next}>{i + 1 >= ids.length ? 'Finish' : 'Next'}</Btn>}</div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ learning path
export const PATH_KINDS = [
  { id: 'vocabulary', label: 'Vocabulary', icon: 'book' }, { id: 'grammar', label: 'Grammar', icon: 'pencil' },
  { id: 'listening', label: 'Listening', icon: 'headphones' }, { id: 'speaking', label: 'Speaking', icon: 'mic' },
  { id: 'reading', label: 'Reading', icon: 'cards' }, { id: 'writing', label: 'Writing', icon: 'pencil' },
  { id: 'assessment', label: 'Final assessment', icon: 'trophy' },
] as const;

export function pathNode(itemId: string, lang: LangCode, native: LangCode, close: () => void, markDone: (id: string) => void, customWords: ReturnType<typeof useApp>['s']['custom']): React.ReactNode {
  const [lvl, kind] = itemId.split(':');
  const li = CEFR.indexOf(lvl as any);
  const ids = LEVEL_PHRASES[lvl];
  const complete = (ratio: number, need = 0.6) => { if (ratio >= need) markDone(itemId); };
  switch (kind) {
    case 'vocabulary': {
      const start = Math.min(li * 6, VOCAB.length - 7);
      const cards = VOCAB.slice(start, start + 7).map((w) => allCards(lang, native, [])[VOCAB.indexOf(w)]);
      return <Flashcards cards={cards} lang={lang} title={`${lvl} vocabulary`} onClose={close} onDone={() => markDone(itemId)} />;
    }
    case 'grammar': {
      const gi = [0, 0, 1, 1, 2, 2][li];
      const qs = [grammarQ(lang, gi), grammarQ(lang, (gi + 1) % 3), grammarQ(lang, (gi + 2) % 3)];
      return <QuestionRunner title={`${lvl} grammar`} questions={qs} lang={lang} onClose={close} onComplete={(s, t) => complete(s / t)} record={{ title: `${LANG[lang].name} ${lvl} grammar`, kind: 'Grammar', lang }} />;
    }
    case 'listening': {
      const qs = [...ids.map(() => listenQ(lang, native, ids)), fillQ(lang, native, ids[0]), fillQ(lang, native, ids[1])];
      return <QuestionRunner title={`${lvl} listening`} questions={qs} lang={lang} rate={li >= 4 ? 1.2 : li >= 2 ? 1 : 0.8} onClose={close} onComplete={(s, t) => complete(s / t)} />;
    }
    case 'speaking':
      return <SpeakingDrill title={`${lvl} speaking`} targets={ids.map((id) => ({ text: phrase(lang, id), meaning: phrase(native, id) }))} lang={lang} onClose={close} onComplete={(p, t) => complete(p / t, 0.5)} />;
    case 'reading':
      return <ReadingSession lang={lang} native={native} ids={ids} onClose={close} onComplete={(s, t) => complete(s / t)} />;
    case 'writing':
      return <WritingSession lang={lang} native={native} ids={ids} onClose={close} onComplete={(s, t) => complete(s / t, 0.5)} />;
    default: {
      const qs = buildQuiz('mixed', lang, native, 8, ids.length ? Array.from({ length: PHRASE_COUNT }, (_, i) => i) : undefined);
      return <QuestionRunner title={`${lvl} final assessment`} questions={qs} lang={lang} pass={0.7} onClose={close} onComplete={(s, t) => complete(s / t, 0.7)} record={{ title: `${LANG[lang].name} ${lvl} assessment`, kind: 'Assessment', lang }} />;
    }
  }
}
