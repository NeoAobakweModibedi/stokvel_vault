import type { ReactNode } from "react";
import { ExternalLink, Inbox } from "lucide-react";
import { txUrl, addressUrl } from "../lib/config";
import { shortAddr } from "../lib/format";
import { useWallet } from "../hooks/useWallet";

export function Stat({ label, value, sub, icon, tone = "emerald" }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: "emerald" | "gold" | "navy" }) {
  const tones = { emerald: "bg-emerald-50 text-emerald-700", gold: "bg-gold-50 text-gold-600", navy: "bg-navy-100 text-navy-800" };
  return (
    <div className="card fade-up p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-navy-600">{label}</span>
        {icon && <span className={`rounded-lg p-2 ${tones[tone]}`}>{icon}</span>}
      </div>
      <div className="mt-3 text-2xl font-bold text-navy-950">{value}</div>
      {sub && <div className="mt-1 text-xs text-navy-600">{sub}</div>}
    </div>
  );
}

export function Badge({ children, tone = "navy" }: { children: ReactNode; tone?: "emerald" | "gold" | "navy" | "red" }) {
  const t = {
    emerald: "bg-emerald-50 text-emerald-700",
    gold: "bg-gold-50 text-gold-600",
    navy: "bg-navy-100 text-navy-800",
    red: "bg-red-50 text-red-700",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${t[tone]}`}>{children}</span>;
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-navy-400" />
      <div className="font-semibold text-navy-900">{title}</div>
      {hint && <p className="max-w-sm text-sm text-navy-600">{hint}</p>}
      {action}
    </div>
  );
}

export function TxHash({ hash }: { hash: string }) {
  const { networkKey } = useWallet();
  const url = txUrl(networkKey, hash);
  const label = `${hash.slice(0, 10)}…${hash.slice(-6)}`;
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-emerald-700 hover:underline">
      {label} <ExternalLink className="h-3 w-3" />
    </a>
  ) : (
    <span className="font-mono text-xs text-navy-600" title="Local chain has no explorer">{label}</span>
  );
}

export function Addr({ address, me }: { address: string; me?: string | null }) {
  const { networkKey } = useWallet();
  const url = addressUrl(networkKey, address);
  const isMe = me && me.toLowerCase() === address.toLowerCase();
  const body = <span className="font-mono text-xs">{shortAddr(address)}</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {url ? <a href={url} target="_blank" rel="noreferrer" className="text-navy-800 hover:underline">{body}</a> : body}
      {isMe && <Badge tone="emerald">you</Badge>}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-navy-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max === 0 ? 0 : Math.min(100, (value / max) * 100);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100">
      <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}
