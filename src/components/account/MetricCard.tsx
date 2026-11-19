import type { LucideIcon } from 'lucide-react';

export function MetricCard({ icon: Icon, label, value, note, tone = 'primary' }: {
  icon: LucideIcon; label: string; value: string; note: string; tone?: 'primary' | 'success' | 'audio' | 'document';
}) {
  const tones = { primary: 'bg-primary/10 text-primary', success: 'bg-success/10 text-success', audio: 'bg-file-audio/10 text-file-audio', document: 'bg-file-document/10 text-file-document' };
  return <article className="account-metric min-w-0 rounded-lg border bg-card p-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><p className="text-sm font-medium text-muted-foreground">{label}</p><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tones[tone]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span></div>
    <p className="mt-3 break-words text-2xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p>
  </article>;
}