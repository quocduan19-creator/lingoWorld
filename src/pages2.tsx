import React, { useState } from 'react';
import { LANG, LangCode, LEVELS, Level, GRAMMAR, DIALOGUES, LEVEL_PHRASES, phrase, PHRASE_COUNT, CEFR } from './data';
import { useApp, shuffle } from './store';
import { useNav } from './nav';
import { Btn, Card, Icon, Pill, PageHead, Tabs, cx, Empty, Progress } from './ui';
import { QuestionRunner, SpeakBtn, listenQ, fillQ, grammarQ, buildQuiz, Q } from './runner';
import { AudioPlayer, SpeakingDrill, Line } from './activities';
import { useLearn, LangSwitch, NoLanguage } from './pages1';

// ------------------------------------------------------------------ grammar
export function Grammar() {
  const { s, set, addXp, toast } = useApp();
  const { lang, level: myLevel, native } = useLearn();
  const { openAct } = useNav();
  const [sel, setSel] = useState<number | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [opts, setOpts] = useState<string[]>([]);
  if (!lang) return <div><PageHead title="Grammar" /><NoLanguage /></div>;
  const lessons = GRAMMAR[lang];
  const key = (i: number) => `${lang}:${LEVELS[i]}`;
  const doneCount = lessons.filter((_, i) => s.grammarDone.includes(key(i))).length;

  const open = (i: number) => { setSel(i); setPick(null); setOpts(shuffle(lessons[i].q.opts)); };
  const speakable = (t: string) => t.split(' (')[0];

  if (sel !== null) {
    const g = lessons[sel];
    const done = s.grammarDone.includes(key(sel));
    const answered = pick !== null;
    const right = pick === g.q.a;
    return (
      <div className="mx-auto max-w-2xl">
        <Btn v="ghost" size="sm" icon="left" onClick={() => setSel(null)}>All lessons</Btn>
        <div className="mt-3 flex flex-wrap items-center gap-2"><Pill>{LEVELS[sel]}</Pill><Pill tone="muted">{LANG[lang].flag} {LANG[lang].name}</Pill>{done && <Pill tone="good">Completed</Pill>}</div>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-ink">{g.title}</h1>
        <Card className="mt-5"><h2 className="font-display font-bold text-ink">The rule</h2><p className="mt-1 text-ink">{g.rule}</p></Card>
        <Card className="mt-4">
          <h2 className="font-display font-bold text-ink">Examples</h2>
          <ul className="mt-2 space-y-2">{g.ex.map(([a, b], i) => <li key={i} className="flex items-center gap-3 rounded-xl bg-bg p-3"><SpeakBtn text={speakable(a)} lang={lang} size="sm" /><div><div className="font-semibold text-ink">{a}</div><div className="text-sm text-muted">{b}</div></div></li>)}</ul>
        </Card>
        <Card className="mt-4 !border-warn/40 !bg-warn/5"><h2 className="flex items-center gap-2 font-display font-bold text-ink"><Icon n="bolt" className="text-warn" size={18} />Common mistake</h2><p className="mt-1 text-ink">{g.mistake}</p></Card>
        <Card className="mt-4">
          <h2 className="font-display font-bold text-ink">Practice</h2>
          <p className="mt-2 text-lg font-semibold text-ink">{g.q.q}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {opts.map((o) => <button key={o} type="button" disabled={answered} onClick={() => setPick(o)} className={cx('rounded-xl border-2 px-4 py-3 font-medium text-ink transition', !answered && 'border-line hover:border-brand/50', answered && o === g.q.a && 'border-good bg-good/10', answered && pick === o && o !== g.q.a && 'border-bad bg-bad/10 anim-shake', answered && o !== g.q.a && pick !== o && 'border-line opacity-60')}>{o}</button>)}
          </div>
          {answered && <div className={cx('mt-3 rounded-xl p-3 text-sm anim-pop', right ? 'bg-good/10' : 'bg-bad/10')} role="status"><b className={right ? 'text-good' : 'text-bad'}>{right ? 'Correct!' : 'Not quite.'}</b> {g.q.why}</div>}
          <div className="mt-4 flex flex-wrap gap-2">
            {answered && !right && <Btn v="soft" icon="refresh" onClick={() => { setPick(null); setOpts(shuffle(g.q.opts)); }}>Try again</Btn>}
            {answered && right && !done && <Btn icon="check" onClick={() => { set((p) => ({ ...p, grammarDone: [...p.grammarDone, key(sel)] })); addXp(30, { lessons: 1 }); toast('Lesson completed! +30 XP', 'good'); }}>Mark lesson complete</Btn>}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHead title="Grammar" sub={`${doneCount} of ${lessons.length} ${LANG[lang].name} lessons completed`} right={<Btn icon="trophy" onClick={() => openAct((close) => <QuestionRunner title="Grammar quiz" questions={[grammarQ(lang, 0), grammarQ(lang, 1), grammarQ(lang, 2)]} lang={lang} onClose={close} record={{ title: `${LANG[lang].name} grammar quiz`, kind: 'Grammar', lang }} />)}>Grammar quiz</Btn>} />
      <div className="mb-5"><LangSwitch /></div>
      <div className="mb-5"><Progress value={(doneCount / lessons.length) * 100} /></div>
      <div className="grid gap-4 md:grid-cols-3">
        {lessons.map((g, i) => {
          const done = s.grammarDone.includes(key(i));
          return (
            <Card key={i} onClick={() => open(i)} className="flex flex-col">
              <div className="flex items-center justify-between"><Pill tone={LEVELS[i] === myLevel ? 'brand' : 'muted'}>{LEVELS[i]}</Pill>{done ? <Pill tone="good"><Icon n="check" size={12} />Done</Pill> : LEVELS[i] === myLevel && <span className="text-xs font-semibold text-brand">Recommended</span>}</div>
              <h2 className="mt-3 font-display text-lg font-bold text-ink">{g.title}</h2>
              <p className="mt-1 flex-1 text-sm text-muted">{g.rule}</p>
              <div className="mt-4 text-sm font-semibold text-brand">{done ? 'Review lesson' : 'Open lesson'} →</div>
            </Card>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-muted">Explanations are written in English. Each level includes one lesson per language in this sample course.</p>
    </div>
  );
}

// ------------------------------------------------------------------ listening
export function Listening() {
  const { s, set } = useApp();
  const { lang, native } = useLearn();
  const { openAct } = useNav();
  const [tab, setTab] = useState<'conv' | 'lessons' | 'ex'>('conv');
  const [view, setView] = useState<{ title: string; lines: Line[]; ids: number[] } | null>(null);
  const [revealed, setRevealed] = useState(false);
  if (!lang) return <div><PageHead title="Listening" /><NoLanguage /></div>;
  const ids = Array.from({ length: PHRASE_COUNT }, (_, i) => i);
  const bump = () => set((p) => ({ ...p, listenCount: p.listenCount + 1 }));
  const quiz = (title: string, qs: Q[], tr?: Line[], rate = 1) => openAct((close) => <QuestionRunner title={title} questions={qs} lang={lang} rate={rate} onClose={() => { close(); }} onComplete={() => { bump(); setRevealed(true); }} transcript={tr?.map((l) => ({ text: l.text, tr: l.tr }))} record={{ title: `${LANG[lang].name} ${title}`, kind: 'Listening', lang }} />);
  const mkLines = (list: number[], who?: string[]): Line[] => list.map((id, i) => ({ text: phrase(lang, id), tr: phrase(native, id), who: who?.[i] }));

  if (view) {
    return (
      <div className="mx-auto max-w-2xl">
        <Btn v="ghost" size="sm" icon="left" onClick={() => { setView(null); setRevealed(false); }}>Back</Btn>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">{view.title}</h1>
        <p className="mb-4 text-sm text-muted">Listen as many times as you like, then take the comprehension quiz. Transcripts appear after the quiz.</p>
        <Card>
          <AudioPlayer lines={view.lines} lang={lang} reveal={revealed} />
          <div className="mt-5 flex flex-wrap gap-2">
            <Btn icon="trophy" onClick={() => quiz(`${view.title} quiz`, [...view.ids.map(() => listenQ(lang, native, view.ids)).slice(0, 3), fillQ(lang, native, view.ids[0]), fillQ(lang, native, view.ids[view.ids.length - 1])], view.lines)}>Comprehension quiz</Btn>
            {!revealed && <Btn v="ghost" icon="eye" onClick={() => setRevealed(true)}>Peek at transcript</Btn>}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHead title="Listening" sub="Train your ear with conversations, short audio lessons and exercises." />
      <div className="mb-5"><LangSwitch /></div>
      <Tabs tabs={[{ id: 'conv', label: 'Daily conversations', icon: 'headphones' }, { id: 'lessons', label: 'Audio lessons', icon: 'play' }, { id: 'ex', label: 'Exercises', icon: 'pencil' }]} value={tab} onChange={setTab} />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {tab === 'conv' && DIALOGUES.map((d) => (
          <Card key={d.id} onClick={() => { setRevealed(false); setView({ title: d.title, lines: d.lines.map(([who, id]) => ({ who, text: phrase(lang, id), tr: phrase(native, id) })), ids: d.lines.map(([, id]) => id) }); }}>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-brand"><Icon n="headphones" /></div>
            <h2 className="mt-3 font-display font-bold text-ink">{d.title}</h2><p className="text-sm text-muted">{d.lines.length} lines · 2 speakers</p><div className="mt-3 text-sm font-semibold text-brand">Listen →</div>
          </Card>
        ))}
        {tab === 'lessons' && CEFR.slice(0, 3).map((c) => (
          <Card key={c} onClick={() => { setRevealed(false); setView({ title: `${c} audio lesson`, lines: mkLines(LEVEL_PHRASES[c]), ids: LEVEL_PHRASES[c] }); }}>
            <Pill>{c}</Pill><h2 className="mt-3 font-display font-bold text-ink">Everyday sentences · {c}</h2><p className="text-sm text-muted">4 short sentences with slow and fast playback</p><div className="mt-3 text-sm font-semibold text-brand">Listen →</div>
          </Card>
        ))}
        {tab === 'ex' && (<>
          <Card onClick={() => quiz('Listening: multiple choice', Array.from({ length: 5 }, () => listenQ(lang, native, ids)), ids.slice(0, 0).map(() => ({ text: '', tr: '' })))}><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-brand"><Icon n="volume" /></div><h2 className="mt-3 font-display font-bold text-ink">Listen and choose</h2><p className="text-sm text-muted">Hear a sentence, pick its meaning. 5 questions.</p><div className="mt-3 text-sm font-semibold text-brand">Start →</div></Card>
          <Card onClick={() => quiz('Listening: fill in the blank', Array.from({ length: 5 }, () => fillQ(lang, native, Math.floor(Math.random() * PHRASE_COUNT))))}><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-brand"><Icon n="pencil" /></div><h2 className="mt-3 font-display font-bold text-ink">Fill in the blank</h2><p className="text-sm text-muted">Complete the missing word. Audio plays on request.</p><div className="mt-3 text-sm font-semibold text-brand">Start →</div></Card>
          <Card onClick={() => quiz('Listening: fast speech', Array.from({ length: 5 }, () => listenQ(lang, native, ids)), undefined, 1.25)}><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-brand"><Icon n="bolt" /></div><h2 className="mt-3 font-display font-bold text-ink">Fast speech</h2><p className="text-sm text-muted">The same sentences at 1.25× speed.</p><div className="mt-3 text-sm font-semibold text-brand">Start →</div></Card>
        </>)}
      </div>
      <p className="mt-6 text-xs text-muted">Audio uses your browser’s built-in text-to-speech voices, so quality depends on the voices installed on your device.</p>
    </div>
  );
}

// ------------------------------------------------------------------ speaking
const CHALLENGES = [
  { id: 'speak:greet', title: 'Greeting sprint', ids: [0, 1, 2, 3], sub: 'Introduce yourself' },
  { id: 'speak:travel', title: 'Travel talk', ids: [4, 5, 6, 7], sub: 'Directions, prices and tables' },
  { id: 'speak:survive', title: 'Survival kit', ids: [8, 9, 10, 11], sub: 'Ask for help in any situation' },
];
export function Speaking() {
  const { s, set } = useApp();
  const { lang, native } = useLearn();
  const { openAct } = useNav();
  const [tab, setTab] = useState<'sent' | 'chal'>('sent');
  if (!lang) return <div><PageHead title="Speaking" /><NoLanguage /></div>;
  const drill = (title: string, ids: number[], mark?: string) => openAct((close) => (
    <SpeakingDrill title={title} lang={lang} targets={ids.map((id) => ({ text: phrase(lang, id), meaning: phrase(native, id) }))} onClose={close}
      onComplete={() => { if (mark) set((p) => (p.seen.includes(`${mark}:${lang}`) ? p : { ...p, seen: [...p.seen, `${mark}:${lang}`] })); }} />
  ));
  return (
    <div>
      <PageHead title="Speaking & Pronunciation" sub="Listen, record yourself and compare with the model." />
      <div className="mb-5"><LangSwitch /></div>
      <Tabs tabs={[{ id: 'sent', label: 'Words & sentences', icon: 'mic' }, { id: 'chal', label: 'Challenges', icon: 'trophy' }]} value={tab} onChange={setTab} />
      {tab === 'sent' ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {Array.from({ length: PHRASE_COUNT }, (_, id) => (
            <Card key={id} className="!p-4 flex items-center gap-3">
              <SpeakBtn text={phrase(lang, id)} lang={lang} label="Listen" />
              <div className="min-w-0 flex-1"><div className="break-words font-display text-lg font-bold text-ink">{phrase(lang, id)}</div><div className="text-sm text-muted">{phrase(native, id)}</div></div>
              <Btn size="sm" v="soft" icon="mic" onClick={() => drill('Pronunciation', [id])}>Practice</Btn>
            </Card>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {CHALLENGES.map((c) => {
            const done = s.seen.includes(`${c.id}:${lang}`);
            return (
              <Card key={c.id}>
                <div className="flex items-center justify-between"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-grad text-white"><Icon n="mic" /></div>{done && <Pill tone="good"><Icon n="check" size={12} />Completed</Pill>}</div>
                <h2 className="mt-3 font-display text-lg font-bold text-ink">{c.title}</h2><p className="text-sm text-muted">{c.sub} · 4 sentences</p>
                <Btn className="mt-4 w-full" onClick={() => drill(c.title, c.ids, c.id)}>{done ? 'Play again' : 'Start challenge'}</Btn>
              </Card>
            );
          })}
        </div>
      )}
      <p className="mt-6 text-xs text-muted">Recording needs microphone access and speech recognition needs a supporting browser (Chrome or Edge). When either is unavailable, you can still listen, say the sentence aloud and rate yourself.</p>
    </div>
  );
}
