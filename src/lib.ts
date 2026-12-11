import { langOf } from './data';

export const todayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s: string, n: number) => {
  const d = new Date(s + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return todayStr(d);
};
export const dayLabel = (s: string, long = false) => new Date(s + 'T12:00:00').toLocaleDateString('en', long ? { weekday: 'long', month: 'short', day: 'numeric' } : { weekday: 'short' });

export function rngFrom(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const pick = <T,>(arr: T[], n: number, rnd: () => number = Math.random) => shuffle(arr, rnd).slice(0, n);
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export function loadJSON<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
export function saveJSON(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
export const squash = (s: string) => norm(s).replace(/\s/g, '');

export function lev(a: string, b: string) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export const similarity = (a: string, b: string) => {
  const x = squash(a), y = squash(b);
  if (!x && !y) return 1;
  return 1 - lev(x, y) / Math.max(x.length, y.length, 1);
};

const NOSPACE = ['zh', 'ja', 'th'];
export function tokenize(text: string, lang: string): string[] {
  const clean = text.replace(/[.,!?¿¡。、！？;:"«»]/g, ' ').replace(/\s+/g, ' ').trim();
  if (NOSPACE.includes(lang) && typeof (Intl as any).Segmenter === 'function') {
    const seg = new (Intl as any).Segmenter(lang, { granularity: 'word' });
    return Array.from(seg.segment(clean) as Iterable<any>).map((s: any) => s.segment.trim()).filter(Boolean);
  }
  if (NOSPACE.includes(lang)) return Array.from(clean.replace(/\s/g, ''));
  return clean.split(' ').filter(Boolean);
}
export const joinTokens = (t: string[], lang: string) => t.join(NOSPACE.includes(lang) ? '' : ' ');

// Speech synthesis helpers
export const speechOK = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
export function hasVoice(code: string) {
  if (!speechOK()) return false;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return true; // voices load lazily; assume available
  return vs.some((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()));
}
export function speak(text: string, code: string, rate = 1, handlers: { onstart?: () => void; onend?: () => void; onerror?: () => void } = {}): boolean {
  if (!speechOK()) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const tts = langOf(code).tts;
    u.lang = tts; u.rate = rate;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang.replace('_', '-').toLowerCase() === tts.toLowerCase()) || voices.find((x) => x.lang.toLowerCase().startsWith(code));
    if (v) u.voice = v;
    u.onstart = () => handlers.onstart && handlers.onstart();
    u.onend = () => handlers.onend && handlers.onend();
    u.onerror = () => handlers.onerror && handlers.onerror();
    speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}
export const stopSpeech = () => { try { speechSynthesis.cancel(); } catch { /* ignore */ } };
