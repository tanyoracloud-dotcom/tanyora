import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { pageHead, site } from "@/lib/site";
import { publicChannelLinks } from "@/lib/channels.functions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/channels")({
  head: () => pageHead("Channels", "Join Tanyora on Telegram and Discord for product updates, earning news and community support.", "/channels"),
  component: Channels,
});

function Channels() {
  const { data, isLoading } = useQuery({ queryKey: ["channel-links"], queryFn: publicChannelLinks, staleTime: 60_000 });
  const telegram = data?.telegram ?? "";
  const discord = data?.discord ?? "";

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-14">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{site.name}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Channels</h1>
      <p className="mt-2 text-sm text-muted-foreground">Follow Tanyora for product updates, earning news and community support.</p>

      {isLoading ? <Skeleton className="mt-8 h-28 w-full rounded-2xl" /> : !telegram && !discord ? (
        <div className="mt-8 rounded-2xl border bg-card p-8 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">No channels have been announced yet. Please check back soon.</p>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {telegram && <ChannelCard label="Telegram" href={telegram} note="Official announcements channel." />}
          {discord && <ChannelCard label="Discord" href={discord} note="Community chat and support." />}
        </div>
      )}

      <p className="mt-8 text-sm text-muted-foreground">
        Need help instead? <Link to="/contact" className="font-medium text-primary">Contact support</Link>.
      </p>
    </main>
  );
}

function ChannelCard({ label, href, note }: { label: string; href: string; note: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Send className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className="truncate text-xs text-muted-foreground">{note} {href}</p>
      </div>
      <Button asChild size="sm" className="shrink-0 rounded-xl"><a href={href} target="_blank" rel="noopener noreferrer">Join</a></Button>
    </div>
  );
}
