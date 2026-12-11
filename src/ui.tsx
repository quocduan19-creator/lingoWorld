import React, { useEffect, useState } from 'react';
import { useApp } from './store';

// ------------------------------------------------------------------ icons
const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  book: 'M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM4 17a3 3 0 0 1 3-3h12',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  headphones: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  bot: 'M5 8h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM12 4v4M9 13h.01M15 13h.01',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  volume: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20 14a8 8 0 1 1-10-10 6 6 0 0 0 10 10z',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  send: 'M4 12l16-8-6 16-3-7z',
  refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  bell: 'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  stop: 'M6 6h12v12H6z',
  cards: 'M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 10h6M9 14h4',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
};
export function Icon({ n, size = 20, className = '', fill = false }: { n: string; size?: number; className?: string; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={P[n] || P.more} />
    </svg>
  );
}

// ------------------------------------------------------------------ brand
export function Logo({ size = 40, text = true }: { size?: number; text?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="LingoWorld logo">
        <defs>
          <linearGradient id="lwg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7C5CFF" /><stop offset="1" stopColor="#2E7BFF" /></linearGradient>
        </defs>
        <circle cx="22" cy="22" r="17" fill="url(#lwg)" />
        <g fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".9">
          <ellipse cx="22" cy="22" rx="7" ry="17" /><path d="M5.5 22h33M8 14h28M8 30h28" />
        </g>
        <path d="M27 27h14a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-5l-5 4v-4h-4a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z" fill="#fff" stroke="url(#lwg)" strokeWidth="2" />
        <circle cx="30" cy="34" r="1.6" fill="#7C5CFF" /><circle cx="35" cy="34" r="1.6" fill="#5A7CFF" /><circle cx="40" cy="34" r="1.6" fill="#2E7BFF" />
      </svg>
      {text && (
        <div className="leading-none">
          <div className="font-display text-[19px] font-extrabold tracking-tight text-ink">Lingo<span className="text-grad">World</span></div>
          <div className="mt-1 text-[10px] font-medium text-muted">Learn Languages. Explore the World.</div>
        </div>
      )}
    </div>
  );
}

export const AVATAR_BG = [
  'linear-gradient(135deg,#7C5CFF,#2E7BFF)', 'linear-gradient(135deg,#B45CFF,#6C4DF6)', 'linear-gradient(135deg,#2E7BFF,#22C1E8)', 'linear-gradient(135deg,#F472B6,#8B5CF6)',
];
export const AVATAR_EMOJI = ['🦊', '🐼', '🐙', '🦉', '🐯', '🦄', '🐧', '🐳'];
export function Avatar({ size = 40 }: { size?: number }) {
  const { s } = useApp();
  const a = s.profile.avatar;
  return a.kind === 'image' ? (
    <img src={a.value} alt="Profile" style={{ width: size, height: size }} className="rounded-full object-cover" />
  ) : (
    <div style={{ width: size, height: size, background: AVATAR_BG[a.bg % AVATAR_BG.length], fontSize: size * 0.5 }} className="flex shrink-0 items-center justify-center rounded-full" aria-label="Profile avatar">{a.value}</div>
  );
}

// ------------------------------------------------------------------ primitives
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function Card({ children, className = '', onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return <div onClick={onClick} className={cx('rounded-2xl border border-line bg-surface p-5 shadow-card', onClick && 'cursor-pointer transition hover:-translate-y-0.5 hover:shadow-lift', className)}>{children}</div>;
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { v?: 'primary' | 'soft' | 'ghost' | 'danger' | 'outline'; size?: 'sm' | 'md' | 'lg'; icon?: string };
export function Btn({ v = 'primary', size = 'md', icon, className = '', children, ...p }: BtnProps) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[.98]';
  const sz = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3 text-base' }[size];
  const vv = {
    primary: 'bg-grad text-white shadow-glow hover:brightness-110',
    soft: 'bg-soft text-brand hover:brightness-95',
    ghost: 'text-muted hover:bg-soft hover:text-ink',
    outline: 'border border-line bg-surface text-ink hover:bg-soft',
    danger: 'bg-bad/10 text-bad hover:bg-bad/20',
  }[v];
  return <button type="button" className={cx(base, sz, vv, className)} {...p}>{icon && <Icon n={icon} size={size === 'lg' ? 20 : 16} />}{children}</button>;
}

export function Pill({ children, tone = 'brand', className = '' }: { children: React.ReactNode; tone?: 'brand' | 'good' | 'warn' | 'bad' | 'muted'; className?: string }) {
  const t = { brand: 'bg-soft text-brand', good: 'bg-good/15 text-good', warn: 'bg-warn/15 text-warn', bad: 'bg-bad/15 text-bad', muted: 'bg-line/60 text-muted' }[tone];
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', t, className)}>{children}</span>;
}

export function Progress({ value, className = '', thin = false }: { value: number; className?: string; thin?: boolean }) {
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-line/70', thin ? 'h-1.5' : 'h-2.5', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-grad transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 96, label, sub }: { value: number; size?: number; label: string; sub?: string }) {
  const r = (size - 14) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7C5CFF" /><stop offset="1" stopColor="#2E7BFF" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="10" className="stroke-line" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="10" strokeLinecap="round" stroke="url(#ringg)" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value / 100))} style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="font-display text-lg font-bold text-ink">{label}</div>
        {sub && <div className="text-[10px] text-muted">{sub}</div>}
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-lift sm:rounded-3xl sm:p-6 anim-pop', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-soft"><Icon n="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-soft text-brand"><Icon n={icon} size={22} /></div>
      <div className="font-display font-bold text-ink">{title}</div>
      <p className="max-w-xs text-sm text-muted">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBox({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-bad/30 bg-bad/10 p-4 text-sm text-ink" role="alert">
      <Icon n="x" className="mt-0.5 shrink-0 text-bad" />
      <div className="min-w-0 flex-1"><div className="font-semibold">Something went wrong</div><div className="text-muted">{text}</div></div>
      {retry && <Btn size="sm" v="outline" onClick={retry}>Try again</Btn>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-line/70', className)} />;
}

export function Toggle({ on, onChange, label, id }: { on: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx('relative h-6 w-11 shrink-0 rounded-full transition', on ? 'bg-grad' : 'bg-line')}>
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl bg-soft p-1 no-scrollbar" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition', value === t.id ? 'bg-surface text-brand shadow-card' : 'text-muted hover:text-ink')}>
          {t.icon && <Icon n={t.icon} size={16} />}{t.label}
        </button>
      ))}
    </div>
  );
}

export const inputCls = 'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30';
export function Field({ label, id, children, hint }: { label: string; id: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function useLoading(ms = 450) {
  const [loading, setL] = useState(true);
  useEffect(() => { const t = setTimeout(() => setL(false), ms); return () => clearTimeout(t); }, [ms]);
  return loading;
}

export function Confetti() {
  const bits = Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {bits.map((i) => (
        <span key={i} className="confetti" style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 6) * 0.08}s`, background: ['#7C5CFF', '#2E7BFF', '#F472B6', '#22C1E8'][i % 4] }} />
      ))}
    </div>
  );
}
