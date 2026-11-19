import { pageHead } from "@/lib/site";
import { MetricCard } from "@/components/account/MetricCard";
import { ActivityChart } from "@/components/account/ActivityChart";
import { useInstalledApp } from "@/lib/app-mode";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Cloud, FileText, Film, Music, Image, ArrowUpRight, Wallet, Users, FolderOpen, Sparkles, Clock, CheckCircle2, Upload, Eye } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { currentUserId } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { useProfile } from "./route";
import { money, formatSize, fileMetadata, countedViews } from "@/lib/format";
import { useEarningPercent } from "@/components/EarningPercent";
import { ownedFilesOptions } from "@/lib/owned-files";
export const Route = createFileRoute("/_authenticated/dashboard")({ head: () => pageHead("Home", "Your Tanyora files and storage.", undefined, true), component: Dashboard });
function Dashboard() {
  const { data: p } = useProfile();
  const app = useInstalledApp();
  const { userId } = Route.useRouteContext();
  const { data: files = [], isPending, isError: filesError, refetch: refetchFiles } = useQuery(ownedFilesOptions(userId));
  const { data: watched = [] } = useQuery({ queryKey: ["recently-watched", userId], queryFn: async () => {
    const uid = await currentUserId(); if (!uid) return [];
    const { data: events, error } = await supabase.from("view_events").select("file_slug, day").eq("viewer_id", uid).order("day", { ascending: false }).limit(10);
    if (error) throw error;
    const slugs = [...new Set((events ?? []).map(e => e.file_slug))].slice(0, 5);
    if (!slugs.length) return [];
    const { data, error: fileError } = await supabase.from("files").select("id,name,file_type,size,views,created_at,slug").in("slug", slugs);
    if (fileError) throw fileError;
    return data ?? [];
  } });
  const { data: wd = [] } = useQuery({ queryKey: ["withdrawals", userId], enabled: !app, queryFn: async () => {
    const uid = await currentUserId(); if (!uid) return [];
    const { data, error } = await supabase.from("withdrawals").select("amount, status").eq("user_id", uid).in("status", ["pending", "approved"]);
    if (error) throw error;
    return data ?? [];
  } });
  const { data: trend = [] } = useQuery({ queryKey: ["view-daily-14", userId], enabled: !app, staleTime: 60_000, queryFn: async () => {
    const uid = await currentUserId(); if (!uid) return [];
    const since = new Date(Date.now() - 13 * 864e5).toISOString().slice(0, 10);
    const { data, error } = await supabase.from("view_daily").select("day, views").eq("owner_id", uid).gte("day", since);
    if (error) throw error;
    return data ?? [];
  } });
  const pct = useEarningPercent().data?.percent ?? 100;
  const used = files.reduce((s, f) => s + Number(f.size ?? 0), 0);
  const categories = [
    { label: "Documents", kind: "pdf", icon: FileText, tone: "category-document" },
    { label: "Images", kind: "image", icon: Image, tone: "category-image" },
    { label: "Videos", kind: "video", icon: Film, tone: "category-video" },
    { label: "Music", kind: "audio", icon: Music, tone: "category-audio" },
  ] as const;
  const recentSection = <section><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Recent files</h2><Button variant="link" asChild><Link to="/content">View all</Link></Button></div>{filesError ? <div role="alert" className="py-6"><p>Could not load your files.</p><Button variant="outline" className="mt-3" onClick={() => void refetchFiles()}>Try again</Button></div> : (() => {
    const ownIds = new Set(files.map(f => f.id));
    const recent = [
      ...files.map(f => ({ ...f, kind: "yours" as const })),
      ...watched.filter(w => !ownIds.has(w.id)).map(w => ({ ...w, kind: "watched" as const })),
    ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 5);
    return recent.length ? <div className="divide-y">{recent.map(f => <Link key={`${f.kind}-${f.id}`} to={f.kind === "yours" ? "/content" : "/s/$slug"} params={f.kind === "watched" ? { slug: f.slug } : {}} className="flex items-center gap-3 py-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-accent text-primary">{f.file_type === "video" ? <Film className="h-6 w-6" /> : f.file_type === "image" ? <Image className="h-6 w-6" /> : f.file_type === "audio" ? <Music className="h-6 w-6" /> : <FileText className="h-6 w-6" />}</span><div className="min-w-0 flex-1"><p className="truncate font-medium">{f.name}</p><p className="text-xs leading-relaxed text-muted-foreground">{f.kind === "watched" ? "Watched · " : ""}{fileMetadata(f, app, pct)}</p></div><ArrowUpRight className="h-5 w-5 text-muted-foreground" /></Link>)}</div> : <div className="py-8 text-center"><FolderOpen className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3 font-medium">{isPending ? "Loading your files…" : "No files yet"}</p><Button variant="link" asChild className="mt-2"><Link to="/content" search={{ upload: "document" }}>Upload a file</Link></Button></div>;
  })()}</section>;
  if (app) return <div className="space-y-7">
    <div className="hidden lg:block"><h1 className="text-3xl font-bold">Your cloud</h1><p className="mt-1 text-muted-foreground">{p?.display_name ? `Welcome back, ${p.display_name}` : "Welcome to Tanyora"}</p></div>
    <section className="app-storage-card rounded-2xl border p-5 shadow-sm">{(() => {
      const total = 1024 ** 4; // Free plan: 1 TB
      const pct = Math.min(100, Math.round((used / total) * 100));
      return <>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" asChild className="order-first rounded-full border-primary/25 bg-card/70 text-primary"><Link to="/plans"><Sparkles className="h-3.5 w-3.5" />Go Ad Free</Link></Button>
          <div className="ml-auto flex items-center gap-3"><h2 className="font-semibold">Storage</h2><span className="grid h-11 w-11 place-items-center rounded-xl bg-card text-primary shadow-sm"><Cloud className="h-5 w-5" /></span></div>
        </div>
        <div className="app-storage-track mt-5 h-2 overflow-hidden rounded-full"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(pct, 2)}%` }} /></div>
        <div className="mt-3 flex items-center justify-between text-sm"><span className="font-semibold text-primary">{pct}%</span><span className="text-muted-foreground">{isPending ? "Loading…" : `${formatSize(used)} of 1 TB used`}</span></div>
      </>;
    })()}</section>
    <section><h2 className="mb-4 text-lg font-semibold">Categories</h2><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{categories.map(c => <Button key={c.kind} variant="ghost" asChild className={`category-tile ${c.tone} h-auto items-start justify-start rounded-lg p-5`}><Link to="/content" search={{ kind: c.kind }}><span className="flex min-h-32 w-full flex-col items-start"><span className="mb-5 grid h-12 w-12 place-items-center rounded-lg bg-card/70"><c.icon className="h-6 w-6" /></span><span className="text-base font-semibold">{c.label}</span><span className="mt-1 text-sm">{files.filter(f => f.file_type === c.kind).length} files</span></span></Link></Button>)}</div></section>
    {recentSection}
  </div>;
  // Website home — earnings overview (TenBox-style)
  const onHold = wd.filter(w => w.status === "pending" || w.status === "approved").reduce((s, w) => s + Number(w.amount), 0);
  const balance = Number(p?.balance ?? 0);
  const paid = Number(p?.paid_total ?? 0);
  const views14 = countedViews(trend.reduce((s, r) => s + r.views, 0), pct);
  const earnings14 = (views14 / 1000) * 4;
  const stats = [
    { icon: Eye, label: "Views · last 14 days", value: views14.toLocaleString(), note: "Eligible activity on your shared links", tone: "primary" as const },
    { icon: Wallet, label: "Available balance", value: money(balance), note: "Ready to request a withdrawal", tone: "success" as const },
    { icon: Cloud, label: "Storage used", value: formatSize(used), note: "Total size of your files", tone: "document" as const },
    { icon: FolderOpen, label: "Total files", value: files.length.toLocaleString(), note: "Your uploaded and converted files", tone: "audio" as const },
  ];
  const points = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.now() - (13 - i) * 864e5);
    const key = date.toISOString().slice(0, 10);
    return { label: date.toLocaleDateString('en', { day: 'numeric', month: 'short' }), value: trend.filter(r => r.day === key).reduce((sum, r) => sum + countedViews(r.views, pct), 0) };
  });
  return <div className="space-y-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:justify-between"><div className="min-w-0"><h1 className="text-2xl font-bold">Welcome back!</h1><p className="mt-1 text-sm text-muted-foreground">Here's what's happening with your files.</p></div><span className="hidden rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-primary sm:block">Views + Referrals active</span></div>
    <div className="flex gap-2"><Button asChild><Link to="/content" search={{ upload: "document" }}><Upload className="h-4 w-4" />Upload files</Link></Button><Button variant="outline" asChild><Link to="/content"><FolderOpen className="h-4 w-4" />My files</Link></Button></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(s => <MetricCard key={s.label} {...s} />)}</div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><div className="min-w-0 space-y-6"><ActivityChart title="Views analytics" value={views14.toLocaleString()} points={points} /><ActivityChart title="View earnings analytics" value={money(earnings14)} points={points.map(p => ({ ...p, value: p.value * 3 / 1000 }))} money /></div>
      <section className="min-w-0 border-t pt-5"><h2 className="text-base font-semibold">Storage management</h2><div className="my-5 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm"><span className="text-muted-foreground">Storage used</span><span className="font-semibold">{formatSize(used)}</span></div><div className="space-y-3">{categories.map(c => { const size = files.filter(f => f.file_type === c.kind).reduce((s, f) => s + Number(f.size ?? 0), 0); return <Button key={c.kind} variant="ghost" asChild className={`category-tile ${c.tone} h-auto w-full justify-start rounded-lg p-4`}><Link to="/content" search={{ kind: c.kind }}><span className="w-full"><span className="flex items-center gap-2 text-sm"><c.icon className="h-4 w-4" />{c.label}</span><span className="mt-2 flex justify-between text-sm"><strong>{formatSize(size)}</strong><span>{used ? ((size / used) * 100).toFixed(1) : '0.0'}%</span></span></span></Link></Button>; })}</div></section>
    </div>
    <section className="border-t pt-5"><h2 className="mb-4 text-base font-semibold">Payout overview</h2><div className="grid gap-4 sm:grid-cols-3"><MetricCard icon={Clock} label="On hold" value={money(onHold)} note="Pending review" tone="audio" /><MetricCard icon={Wallet} label="Available to withdraw" value={money(balance)} note="Minimum withdrawal $5.00" tone="primary" /><MetricCard icon={CheckCircle2} label="Total paid" value={money(paid)} note="Completed payouts" tone="success" /></div></section>
    {recentSection}
    <Button variant="ghost" asChild className="h-14 w-full justify-between border-t"><Link to="/referrals"><span className="flex items-center gap-3"><Users className="h-5 w-5 text-primary" />Referrals</span><ArrowUpRight className="h-5 w-5" /></Link></Button>
  </div>;
}
