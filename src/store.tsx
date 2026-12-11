import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { LangCode, Level, LANG, VOCAB, CEFR, GRAMMAR } from './data';

// ------------------------------------------------------------------ types
export interface Goal { id: string; text: string; lang: LangCode; done: boolean }
export interface PlanItem { id: string; title: string; date: string; time: string; lang: LangCode }
export interface CustomWord { id: string; lang: LangCode; cat: string; word: string; meaning: string; phonetic: string; example: string }
export interface QuizResult { id: string; at: number; title: string; kind: string; lang: LangCode; score: number; total: number; xp: number }
export interface ChatMsg { id: string; role: 'user' | 'tutor'; text: string; sub?: string; say?: { text: string; lang: string }; chips?: { label: string; value: string }[] }
export interface Day { sec: number; xp: number; words: number; lessons: number }
export interface Avatar { kind: 'emoji' | 'image'; value: string; bg: number }

export interface State {
  profile: {
    name: string; username: string; avatar: Avatar; native: LangCode; theme: 'system' | 'light' | 'dark';
    dailyMin: number; notif: { daily: boolean; streak: boolean; weekly: boolean }; reminder: string; onboarded: boolean;
  };
  langs: { code: LangCode; level: Level }[];
  active: LangCode;
  xp: number;
  activity: Record<string, Day>;
  learned: Record<string, 'learned' | 'difficult'>;
  favs: string[];
  custom: CustomWord[];
  grammarDone: string[];
  path: Record<string, string[]>;
  quizHistory: QuizResult[];
  daily: Record<string, string[]>;
  speakCount: number;
  listenCount: number;
  bestStreak: number;
  goals: Goal[];
  plan: PlanItem[];
  chat: Record<string, ChatMsg[]>;
  seen: string[];
}

// ------------------------------------------------------------------ dates
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const uid = () => Math.random().toString(36).slice(2, 9);

// ------------------------------------------------------------------ seed
function seed(): State {
  const t = today();
  const activity: Record<string, Day> = {};
  const rows: [number, number, number, number, number][] = [
    [1, 1500, 120, 6, 2], [2, 1260, 95, 5, 1], [3, 1980, 150, 8, 2], [4, 900, 70, 4, 1], [6, 1200, 85, 3, 1], [9, 1700, 110, 6, 2], [12, 1400, 100, 5, 1],
    [15, 1100, 80, 4, 1], [19, 1900, 130, 7, 2], [24, 1300, 90, 4, 1],
  ];
  rows.forEach(([ago, sec, xp, words, lessons]) => { activity[addDays(t, -ago)] = { sec, xp, words, lessons }; });
  const learned: State['learned'] = {};
  VOCAB.slice(0, 12).forEach((w) => { learned[`es:${w.id}`] = 'learned'; });
  VOCAB.slice(0, 6).forEach((w) => { learned[`ja:${w.id}`] = 'learned'; });
  learned['ja:food-2'] = 'difficult';
  return {
    profile: {
      name: 'Alex Morgan', username: 'alex.explores', avatar: { kind: 'emoji', value: '🦊', bg: 0 }, native: 'en', theme: 'system',
      dailyMin: 20, notif: { daily: true, streak: true, weekly: false }, reminder: '19:00', onboarded: false,
    },
    langs: [{ code: 'es', level: 'Beginner' }, { code: 'ja', level: 'Beginner' }],
    active: 'es',
    xp: 1240,
    activity,
    learned,
    favs: ['es:greetings-1', 'es:food-3'],
    custom: [],
    grammarDone: ['es:Beginner'],
    path: { es: ['A1:vocabulary', 'A1:grammar'], ja: [] },
    quizHistory: [
      { id: 'q1', at: Date.now() - 86400000 * 2, title: 'Spanish vocabulary quiz', kind: 'Multiple choice', lang: 'es', score: 4, total: 5, xp: 40 },
      { id: 'q2', at: Date.now() - 86400000 * 4, title: 'Japanese word matching', kind: 'Matching', lang: 'ja', score: 5, total: 6, xp: 50 },
    ],
    daily: {},
    speakCount: 3,
    listenCount: 2,
    bestStreak: 4,
    goals: [
      { id: 'g1', text: 'Order food confidently on my trip to Madrid', lang: 'es', done: false },
      { id: 'g2', text: 'Read hiragana without help', lang: 'ja', done: false },
    ],
    plan: [
      { id: 'p1', title: 'Spanish speaking challenge', date: addDays(t, 0), time: '19:00', lang: 'es' },
      { id: 'p2', title: 'Japanese grammar review', date: addDays(t, 1), time: '18:30', lang: 'ja' },
      { id: 'p3', title: 'Weekly vocabulary quiz', date: addDays(t, 3), time: '20:00', lang: 'es' },
    ],
    chat: {},
    seen: ['first'],
  };
}

const KEY = 'lingoworld.v1';
function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { ...seed(), ...s, profile: { ...seed().profile, ...s.profile } };
    }
  } catch (e) { /* storage unavailable */ }
  return seed();
}

// ------------------------------------------------------------------ derived
export function streakOf(s: State): number {
  let n = 0;
  let d = today();
  const has = (k: string) => { const a = s.activity[k]; return !!a && (a.sec > 0 || a.xp > 0); };
  if (!has(d)) d = addDays(d, -1);
  while (has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const levelOf = (xp: number) => Math.floor(xp / 500) + 1;
export const lessonsDone = (s: State) =>
  s.grammarDone.length + Object.values(s.path).reduce((a, b) => a + b.length, 0) + s.quizHistory.length + Object.values(s.daily).reduce((a, b) => a + b.length, 0);
export const learnedCount = (s: State, lang?: string) =>
  Object.entries(s.learned).filter(([k, v]) => v === 'learned' && (!lang || k.startsWith(lang + ':'))).length;

export interface Badge { id: string; name: string; icon: string; desc: string; have: number; need: number }
export function badgesOf(s: State): Badge[] {
  const maxVocab = Math.max(0, ...s.langs.map((l) => learnedCount(s, l.code)));
  const gExpert = Math.max(0, ...s.langs.map((l) => s.grammarDone.filter((g) => g.startsWith(l.code + ':')).length));
  const mk = (id: string, name: string, icon: string, desc: string, have: number, need: number): Badge => ({ id, name, icon, desc, have: Math.min(have, need), need });
  return [
    mk('first', 'First Lesson', '🌱', 'Complete your first lesson', lessonsDone(s), 1),
    mk('w100', '100 Words Learned', '📘', 'Mark 100 words as learned', learnedCount(s), 100),
    mk('s7', '7-Day Streak', '🔥', 'Study seven days in a row', Math.max(s.bestStreak, streakOf(s)), 7),
    mk('vm', 'Vocabulary Master', '🏆', 'Learn 30 words in one language', maxVocab, 30),
    mk('sc', 'Speaking Champion', '🎤', 'Finish 10 speaking drills', s.speakCount, 10),
    mk('ge', 'Grammar Expert', '🧠', 'Complete all three grammar levels in a language', gExpert, 3),
    mk('le', 'Language Explorer', '🧭', 'Study three different languages', s.langs.length, 3),
  ];
}

// ------------------------------------------------------------------ context
export interface Toast { id: string; text: string; tone: 'good' | 'info' | 'bad' }
export interface Api {
  s: State;
  set: (fn: (s: State) => State) => void;
  addXp: (xp: number, extra?: Partial<Day>) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  toasts: Toast[];
  reset: () => void;
  storageOk: boolean;
}
const Ctx = createContext<Api>(null as unknown as Api);
export const useApp = () => useContext(Ctx);

export function Provider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(load);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [storageOk, setOk] = useState(true);
  const set = useCallback((fn: (s: State) => State) => setS((p) => fn(p)), []);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); setOk(true); } catch (e) { setOk(false); }
  }, [s]);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const addXp = useCallback((xp: number, extra: Partial<Day> = {}) => {
    set((p) => {
      const k = today();
      const d = p.activity[k] || { sec: 0, xp: 0, words: 0, lessons: 0 };
      return {
        ...p, xp: p.xp + xp,
        activity: { ...p.activity, [k]: { sec: d.sec + (extra.sec || 0), xp: d.xp + xp, words: d.words + (extra.words || 0), lessons: d.lessons + (extra.lessons || 0) } },
      };
    });
  }, [set]);

  // Study-time tracker: counts visible seconds in 15-second steps.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      set((p) => {
        const k = today();
        const d = p.activity[k] || { sec: 0, xp: 0, words: 0, lessons: 0 };
        return { ...p, activity: { ...p.activity, [k]: { ...d, sec: d.sec + 15 } } };
      });
    }, 15000);
    return () => clearInterval(t);
  }, [set]);

  // Best streak and newly earned badges.
  const prevBadges = useRef<string[] | null>(null);
  useEffect(() => {
    const st = streakOf(s);
    if (st > s.bestStreak) set((p) => ({ ...p, bestStreak: st }));
    const have = badgesOf(s).filter((b) => b.have >= b.need).map((b) => b.id);
    if (prevBadges.current) {
      have.filter((id) => !prevBadges.current!.includes(id)).forEach((id) => {
        const b = badgesOf(s).find((x) => x.id === id)!;
        toast(`Badge unlocked: ${b.name} ${b.icon}`, 'good');
      });
    }
    prevBadges.current = have;
  }, [s, set, toast]);

  // Theme
  useEffect(() => {
    const r = document.documentElement;
    if (s.profile.theme === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', s.profile.theme);
  }, [s.profile.theme]);

  const reset = useCallback(() => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } setS(seed()); }, []);
  const api = useMemo(() => ({ s, set, addXp, toast, toasts, reset, storageOk }), [s, set, addXp, toast, toasts, reset, storageOk]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

// ------------------------------------------------------------------ helpers
export function shuffle<T>(a: T[], seedNum?: number): T[] {
  const r = [...a];
  let x = seedNum ?? Math.floor(Math.random() * 1e9);
  const rnd = seedNum === undefined ? Math.random : () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export const dayNumber = () => Math.floor(new Date(today() + 'T12:00:00').getTime() / 86400000);

export function similarity(a: string, b: string): number {
  const n = (x: string) => x.toLowerCase().replace(/[\s.,!?¿¡。、？！，;:'’"-]/g, '');
  const s = n(a), t = n(b);
  if (!s.length && !t.length) return 1;
  const dp = Array.from({ length: s.length + 1 }, (_, i) => [i, ...Array(t.length).fill(0)]);
  for (let j = 0; j <= t.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s.length; i++) for (let j = 1; j <= t.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1));
  return 1 - dp[s.length][t.length] / Math.max(s.length, t.length);
}

export function levelIndex(lvl: Level) { return ['Beginner', 'Intermediate', 'Advanced'].indexOf(lvl); }
export function cefrFor(s: State, lang: LangCode): string {
  const done = s.path[lang] || [];
  return CEFR.find((c) => !done.includes(`${c}:assessment`)) || 'C2';
}
export function pathProgress(s: State, lang: LangCode) { return Math.round(((s.path[lang] || []).length / (CEFR.length * 7)) * 100); }
export function langProgress(s: State, lang: LangCode) {
  const words = learnedCount(s, lang);
  const g = s.grammarDone.filter((x) => x.startsWith(lang + ':')).length;
  const p = (s.path[lang] || []).length;
  const pct = Math.min(100, Math.round(((words / VOCAB.length) * 40 + (g / GRAMMAR[lang].length) * 20 + (p / 42) * 40)));
  return pct;
}
export function langName(code: string) { return LANG[code]?.name ?? code; }

// ------------------------------------------------------------------ speech
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const { toast } = useApp();
  const speak = useCallback((text: string, lang: string, rate = 1): Promise<void> => new Promise((res) => {
    if (!supported) { toast('Audio playback is not supported in this browser.', 'bad'); res(); return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LANG[lang].tts; u.rate = rate;
      const v = window.speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith(LANG[lang].tts.slice(0, 2)));
      if (v) u.voice = v;
      u.onstart = () => setSpeaking(true);
      u.onend = () => { setSpeaking(false); res(); };
      u.onerror = () => { setSpeaking(false); res(); };
      window.speechSynthesis.speak(u);
      setTimeout(() => { if (!window.speechSynthesis.speaking) { setSpeaking(false); res(); } }, 1500);
    } catch (e) { toast('Could not play audio.', 'bad'); res(); }
  }), [supported, toast]);
  const stop = useCallback(() => { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } setSpeaking(false); }, []);
  return { speak, stop, speaking, supported };
}
