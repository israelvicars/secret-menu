import { useState } from "react";
import { cn } from "@/lib/utils";
import { Globe } from "lucide-react";
import { monogram } from "@/lib/site-data";

const MONOGRAM_TONES = [
  "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100",
  "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-100",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-100",
  "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-100",
  "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-100",
  "bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-100",
];

// A site's favicon when there is one, else a one-letter tile (letter from the name or host, tint from the host).
// With no host (error, not a web page), or an IP/localhost host whose name has no letter, a neutral globe. Never the Secret Menu mark: that stands only for Secret Menu.
// Decorative: the host is always shown as text.
export function SiteIcon({ host, src, size = "md", name }: { host: string; src?: string; size?: "sm" | "md"; name?: string }) {
  const [broken, setBroken] = useState(false);
  const box = size === "sm" ? "size-7 rounded-md text-[13px]" : "size-9 rounded-lg text-[15px]";
  if (src && !broken && !src.startsWith("chrome://")) {
    return (
      <div className={cn("flex flex-none items-center justify-center border bg-white dark:bg-white/90", box)} aria-hidden="true">
        <img src={src} alt="" className="size-5" onError={() => setBroken(true)} data-testid="site-favicon" />
      </div>
    );
  }
  const m = monogram(name ?? host.replace(/^www\./, ""), host);
  if (!host || !m.letter) return <div className={cn("flex flex-none items-center justify-center bg-muted text-muted-foreground", box)} aria-hidden="true" data-testid="site-globe"><Globe className="size-1/2" /></div>;
  return <div className={cn("flex flex-none items-center justify-center font-semibold", MONOGRAM_TONES[m.tone % MONOGRAM_TONES.length], box)} aria-hidden="true" data-testid="site-monogram">{m.letter}</div>;
}
