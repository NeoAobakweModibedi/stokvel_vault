import { useState } from "react";
import { Link } from "react-router-dom";
import { Addr, Badge, Empty, PageHeader, TxHash } from "../components/ui";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtDate, fmtToken, TOKEN_SYMBOL } from "../lib/format";

const TYPES = [["all", "All"], ["group", "Groups"], ["member", "Members"], ["contribution", "Contributions"], ["proposal", "Proposals"], ["vote", "Votes"], ["payout", "Payouts"]] as const;

export default function HistoryPage() {
  const { activity, loading, groups } = useVaultData();
  const { account } = useWallet();
  const [type, setType] = useState<string>("all");
  const [mineOnly, setMineOnly] = useState(false);

  const rows = activity.filter((a) => (type === "all" || a.type === type) && (!mineOnly || a.actor?.toLowerCase() === account?.toLowerCase()));

  return (
    <div>
      <PageHeader title="Transaction history" subtitle="Read directly from the contract's event logs. Nothing here is stored off-chain or invented by the app." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TYPES.map(([k, l]) => <button key={k} onClick={() => setType(k)} className={type === k ? "btn-primary !py-1.5" : "btn-secondary !py-1.5"}>{l}</button>)}
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" className="accent-emerald-600" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Only my actions</label>
      </div>
      {rows.length === 0 ? <Empty title={loading ? "Reading the chain…" : "No matching transactions"} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-navy-600">
              <th className="px-4 py-3">Action</th><th className="px-4 py-3">Group</th><th className="px-4 py-3">Wallet</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Transaction</th>
            </tr></thead>
            <tbody className="divide-y divide-navy-100">
              {rows.map((a) => {
                const g = groups.find((x) => x.id === a.groupId);
                return (
                  <tr key={a.key}>
                    <td className="px-4 py-3"><div className="font-semibold">{a.label}</div>{a.detail && <div className="text-xs text-navy-600">{a.detail}</div>}</td>
                    <td className="px-4 py-3">{g ? <Link className="text-emerald-700 hover:underline" to={`/groups/${g.id}`}>{g.name}</Link> : <Badge>—</Badge>}</td>
                    <td className="px-4 py-3">{a.actor ? <Addr address={a.actor} me={account} /> : "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{a.amount !== undefined ? `${fmtToken(a.amount)} ${TOKEN_SYMBOL}` : "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-navy-600">{fmtDate(a.timestamp, true)}</td>
                    <td className="px-4 py-3"><TxHash hash={a.hash} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
