import { useId } from 'react';
import { formatSize } from '@/lib/format';

export function ActivityChart({ title, value, points, money = false }: {
  title: string; value: string; points: { label: string; value: number }[]; money?: boolean;
}) {
  const id = useId();
  const max = Math.max(1, ...points.map(p => p.value));
  const line = points.map((p, i) => `${36 + i * (504 / Math.max(1, points.length - 1))},${165 - (p.value / max) * 135}`).join(' ');
  return <section className="min-w-0 border-t pt-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-xl font-bold tabular-nums">{value}</p></div><span className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-primary">14 days</span></div>
    <svg className="account-chart mt-4 w-full" viewBox="0 0 560 210" role="img" aria-labelledby={id}>
      <title id={id}>{title}: {points.map(p => `${p.label}: ${money ? '$' : ''}${p.value}`).join(', ')}</title>
      {[0, 1, 2, 3].map(i => <g key={i}><line x1="36" x2="540" y1={30 + i * 45} y2={30 + i * 45} className="account-chart-grid" /><text x="28" y={34 + i * 45} textAnchor="end" className="account-chart-label">{money ? '$' : ''}{Number((max * (1 - i / 3)).toFixed(2))}</text></g>)}
      <polyline points={line} fill="none" className="account-chart-line" strokeWidth="2.5" strokeLinejoin="round" />
      {points.filter((_, i) => i % 3 === 0 || i === points.length - 1).map(p => { const i = points.indexOf(p); return <text key={i} x={36 + i * (504 / Math.max(1, points.length - 1))} y="195" textAnchor="middle" className="account-chart-label">{p.label}</text>; })}
    </svg>
  </section>;
}