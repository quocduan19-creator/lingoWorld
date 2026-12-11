import { LANG, LANGS, LangCode, Level, VOCAB, GRAMMAR, PHRASE_EN, phrase, PHRASE_COUNT } from './data';
import { similarity } from './store';

export interface TutorReply { text: string; sub?: string; chips?: { label: string; value: string }[] }
export interface TutorCtx { lang: LangCode; native: LangCode; level: Level }

// A TutorEngine turns a message into a reply. DemoTutor below is a rule-based stand-in.
// To connect a real AI model, implement this interface with a call to your own backend.
export interface TutorEngine { reply(input: string, ctx: TutorCtx): Promise<TutorReply> }

const TYPOS: Record<string, string> = {
  dont: "don't", cant: "can't", wont: "won't", im: "I'm", ive: "I've", teh: 'the', recieve: 'receive', definately: 'definitely',
  goverment: 'government', wich: 'which', becuase: 'because', alot: 'a lot', seperate: 'separate', occured: 'occurred', untill: 'until',
  tommorow: 'tomorrow', freind: 'friend', wierd: 'weird', thier: 'their', doesnt: "doesn't", didnt: "didn't", isnt: "isn't",
};
const THIRD: Record<string, string> = { go: 'goes', have: 'has', do: 'does', like: 'likes', want: 'wants', work: 'works', live: 'lives', eat: 'eats', play: 'plays', study: 'studies', need: 'needs', speak: 'speaks' };

export function correct(text: string, lang: LangCode): { fixed: string; notes: string[] } {
  const notes: string[] = [];
  let t = text.trim().replace(/\s{2,}/g, ' ');
  if (lang === 'es') {
    if (/^[A-ZÁÉÍÓÚ¿]?[^¿]*\?$/.test(t) && !t.startsWith('¿')) { t = '¿' + t; notes.push('Spanish questions open with ¿.'); }
    if (/^[^¡]*!$/.test(t) && !t.startsWith('¡')) { t = '¡' + t; notes.push('Spanish exclamations open with ¡.'); }
    return { fixed: t, notes };
  }
  if (lang !== 'en') return { fixed: t, notes: ['Demo mode can only check English sentences in detail. Try “translate”, “explain grammar” or a conversation scenario.'] };
  t = t.replace(/\b[a-z']+\b/gi, (w) => { const k = w.toLowerCase(); if (TYPOS[k]) { notes.push(`“${w}” → “${TYPOS[k]}”`); return TYPOS[k]; } return w; });
  t = t.replace(/\bi\b/g, () => { notes.push('Capitalize the pronoun “I”.'); return 'I'; });
  t = t.replace(/\b(he|she|it) (go|have|do|like|want|work|live|eat|play|study|need|speak)\b/gi, (_m, p, v) => { notes.push(`Use “${THIRD[v.toLowerCase()]}” after “${p}”.`); return `${p} ${THIRD[v.toLowerCase()]}`; });
  t = t.replace(/\b(they|we|you) is\b/gi, (_m, p) => { notes.push(`Use “are” with “${p}”.`); return `${p} are`; });
  t = t.replace(/\bI is\b/g, () => { notes.push('Use “I am”.'); return 'I am'; });
  t = t.replace(/\b(he|she|it) are\b/gi, (_m, p) => { notes.push(`Use “is” with “${p}”.`); return `${p} is`; });
  t = t.replace(/\ba ([aeiou]\w*)/gi, (m, w) => { if (/^(uni|use|euro|one)/i.test(w)) return m; notes.push(`Use “an” before “${w}”.`); return `an ${w}`; });
  if (/^[a-z]/.test(t)) { t = t[0].toUpperCase() + t.slice(1); notes.push('Start the sentence with a capital letter.'); }
  if (!/[.!?]$/.test(t)) { t += /^(who|what|where|when|why|how|do|does|did|can|could|is|are|will|would)\b/i.test(t) ? '?' : '.'; notes.push('Add end punctuation.'); }
  return { fixed: t, notes };
}

function findLang(name?: string): LangCode | null {
  if (!name) return null;
  const n = name.toLowerCase().trim();
  return LANGS.find((l) => l.name.toLowerCase() === n || l.native.toLowerCase() === n)?.code ?? null;
}

function lookup(term: string, target: LangCode, ctx: TutorCtx): TutorReply | null {
  const t = term.toLowerCase().replace(/[?.!"“”]/g, '').trim();
  const pid = PHRASE_EN.findIndex((p) => similarity(p, t) >= 0.85);
  if (pid >= 0) return { text: `In ${LANG[target].name}: ${phrase(target, pid)}`, sub: `A natural everyday way to say “${PHRASE_EN[pid]}”. Tap the speaker on any vocabulary card to hear it.` };
  const w = VOCAB.find((x) => x.forms.en.w.toLowerCase() === t || x.forms[ctx.native].w.toLowerCase() === t);
  if (w) { const f = w.forms[target]; return { text: `“${w.forms.en.w}” in ${LANG[target].name} is ${f.w}${f.rom ? ` (${f.rom})` : ''}.`, sub: `Example: ${w.ex}` }; }
  return null;
}

export const DemoTutor: TutorEngine = {
  async reply(input, ctx) {
    const raw = input.trim();
    const low = raw.toLowerCase();
    const L = LANG[ctx.lang];
    let m: RegExpMatchArray | null;

    if (/^(hi|hello|hey|hola|bonjour|ciao)\b/.test(low)) return { text: `${phrase(ctx.lang, 0)}`, sub: `That is “${PHRASE_EN[0]}” in ${L.name}. Ask me to translate, explain grammar, correct a sentence, or start a conversation scenario.`, chips: [{ label: 'Explain grammar', value: 'explain grammar' }, { label: 'Practice a conversation', value: 'practice conversation' }, { label: 'Help', value: 'help' }] };

    if ((m = low.match(/^(?:translate|translation of)\s+["“]?(.+?)["”]?(?:\s+(?:to|into|in)\s+([a-zà-ÿ]+))?$/)) || (m = low.match(/^how (?:do|can) (?:you|i) say\s+["“]?(.+?)["”]?(?:\s+in\s+([a-z]+))?\??$/))) {
      const target = findLang(m[2]) ?? ctx.lang;
      const r = lookup(m[1], target, ctx);
      if (r) return r;
      return { text: `I do not have “${m[1]}” in my demo dictionary.`, sub: 'The demo knows 37 vocabulary words and 12 everyday sentences, such as “thank you very much” or “where is the station?”. A live AI connection would translate anything.' };
    }

    if ((m = low.match(/^what does\s+(.+?)\s+mean\??$/)) || (m = low.match(/^(?:explain|define)\s+(?:the word\s+)?["“]?(.+?)["”]?$/)) && !/grammar|rule|tense/.test(low)) {
      const t = m[1].replace(/["“”]/g, '');
      const w = VOCAB.find((x) => x.forms[ctx.lang].w.toLowerCase() === t);
      if (w) { const f = w.forms[ctx.lang]; return { text: `${f.w}${f.rom ? ` (${f.rom})` : ''} means “${w.forms[ctx.native].w}”.`, sub: `Example: ${w.ex} Category: ${w.cat}.` }; }
      const pid = Array.from({ length: PHRASE_COUNT }, (_, i) => i).find((i) => similarity(phrase(ctx.lang, i), t) >= 0.85);
      if (pid !== undefined) return { text: `“${phrase(ctx.lang, pid)}” means “${phrase(ctx.native, pid)}”.`, sub: 'This is a common everyday expression.' };
      return { text: `I could not find “${t}” among my ${L.name} sample words.`, sub: 'Try a word from the Vocabulary page, or switch the language at the top.' };
    }

    if (/(grammar|tense|rule)/.test(low)) {
      const li = ['Beginner', 'Intermediate', 'Advanced'].indexOf(ctx.level);
      const g = GRAMMAR[ctx.lang][li];
      const ex = g.ex.map(([a, b]) => `${a} — ${b}`).join('\n');
      const extra = ctx.level === 'Beginner' ? '' : `\n\nCommon mistake: ${g.mistake}`;
      const quiz = ctx.level === 'Advanced' ? `\n\nTry this: ${g.q.q} (${g.q.opts.join(' / ')})` : '';
      return { text: `${g.title} (${ctx.level} · ${L.name})\n${g.rule}\n\n${ex}${extra}${quiz}`, sub: ctx.level === 'Beginner' ? 'Ask again after raising your level in My Languages for more detail.' : undefined, chips: [{ label: 'Another topic', value: 'explain grammar' }] };
    }

    if ((m = raw.match(/^(?:correct|check|fix)\s*[:\-]?\s*(.+)$/i))) {
      const { fixed, notes } = correct(m[1], ctx.lang);
      if (!notes.length || fixed === m[1].trim()) return { text: 'That sentence looks correct. Nice work!', sub: notes[0] };
      return { text: `Corrected: ${fixed}`, sub: notes.join('\n') };
    }

    if (/(practice|role.?play|scenario|conversation)/.test(low)) return { text: 'Choose a scenario and I will play the other person. Pick your difficulty above first.', chips: [] };

    if (/^(help|what can you do|\?)$/.test(low)) return { text: 'In demo mode I can:\n• translate — “translate thank you very much”\n• explain a word — “what does hola mean?”\n• explain grammar — “explain grammar”\n• correct English — “correct: i dont like teh rain”\n• role-play conversations — use the scenario list', sub: 'Answers come from a built-in library, not a live AI model.' };

    if (/^(thanks|thank you)/.test(low)) return { text: `${phrase(ctx.lang, 3)}`, sub: 'You are welcome! That was “Thank you very much” in your target language.' };

    return { text: 'I am running in demo mode, so I only understand a few kinds of requests.', sub: 'Try “translate where is the station”, “what does hello mean”, “explain grammar” or “correct: she go to school”.', chips: [{ label: 'Help', value: 'help' }, { label: 'Explain grammar', value: 'explain grammar' }] };
  },
};
