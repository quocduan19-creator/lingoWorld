// Simple bar chart drawn to scale: every bar, tick and the goal line share one scale.
export function BarChart({ data, goal, height = 160, unit = 'min', compact = false }: { data: { label: string; value: number; today?: boolean }[]; goal?: number; height?: number; unit?: string; compact?: boolean }) {
  const maxRaw = Math.max(1, ...data.map((d) => d.value), goal || 0);
  const step = maxRaw <= 40 ? 10 : maxRaw <= 100 ? 20 : 50;
  const max = Math.ceil(maxRaw / step) * step;
  const ticks = [max, max / 2, 0];
  return (
    <div className="flex gap-2 w-full" role="img" aria-label={`Study ${unit} per day`}>
      <div className="flex flex-col justify-between text-[11px] text-mute tabular-nums text-right shrink-0" style={{ height, width: 28 }}>
        {ticks.map((t) => <span key={t} style={{ lineHeight: 1 }}>{t}</span>)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="relative border-b border-line" style={{ height }}>
          {[0.5, 1].map((f) => <div key={f} className="absolute left-0 right-0 border-t border-dashed border-line/70" style={{ bottom: `${f * 100}%` }} />)}
          {goal ? <div className="absolute left-0 right-0 border-t-2 border-dashed border-brand2/70 z-10" style={{ bottom: `${(goal / max) * 100}%` }}><span className="absolute right-0 -top-5 text-[10px] font-bold text-brand2 bg-surface px-1 rounded">Goal {goal}</span></div> : null}
          <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5">
            {data.map((d, i) => (
              <div key={i} className="flex-1 min-w-0 h-full flex items-end group relative">
                <div className={`w-full rounded-t-md transition-all duration-700 ${d.today ? 'grad' : 'bg-brand/45'}`} style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0 }} title={`${d.label}: ${d.value} ${unit}`} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-[3px] sm:gap-1.5 mt-1.5">
          {data.map((d, i) => <div key={i} className={`flex-1 min-w-0 text-center text-[10px] sm:text-xs truncate ${d.today ? 'font-bold text-brand' : 'text-mute'}`}>{compact && i % 5 !== 0 ? '' : d.label}</div>)}
        </div>
      </div>
    </div>
  );
}
