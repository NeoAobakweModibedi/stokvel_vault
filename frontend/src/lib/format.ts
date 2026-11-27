import { formatUnits, parseUnits } from "viem";

export const TOKEN_DECIMALS = 18;
export const TOKEN_SYMBOL = "tZAR";

export function fmtToken(v: bigint | undefined, maxFrac = 2): string {
  if (v === undefined) return "0";
  const n = Number(formatUnits(v, TOKEN_DECIMALS));
  return n.toLocaleString("en-ZA", { maximumFractionDigits: maxFrac });
}
export const toUnits = (s: string) => parseUnits(s || "0", TOKEN_DECIMALS);

export function shortAddr(a?: string) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
}
export function fmtDate(ts: number | bigint, withTime = false) {
  const d = new Date(Number(ts) * 1000);
  return withTime
    ? d.toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })
    : d.toLocaleDateString("en-ZA", { dateStyle: "medium" });
}
export function timeLeft(deadline: bigint) {
  const s = Number(deadline) - Math.floor(Date.now() / 1000);
  if (s <= 0) return "expired";
  if (s < 3600) return `${Math.ceil(s / 60)} min left`;
  if (s < 86400) return `${Math.floor(s / 3600)} h left`;
  return `${Math.floor(s / 86400)} d left`;
}
export const FREQUENCIES = [
  { label: "Weekly", seconds: 7 * 86400 },
  { label: "Every 2 weeks", seconds: 14 * 86400 },
  { label: "Monthly", seconds: 30 * 86400 },
];
export function freqLabel(sec: bigint) {
  return FREQUENCIES.find((f) => BigInt(f.seconds) === sec)?.label ?? `${Number(sec) / 86400} days`;
}
/** Informational next payout date for rotating groups: startedAt + (cycle+1) * frequency. */
export function nextPayoutDate(startedAt: bigint, cycle: number, freq: bigint): number | null {
  if (startedAt === 0n || freq === 0n) return null;
  return Number(startedAt) + (cycle + 1) * Number(freq);
}
