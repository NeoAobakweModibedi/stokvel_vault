import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ContributeBox from "../components/ContributeBox";
import { Addr, Empty, PageHeader, Progress, TxHash } from "../components/ui";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtDate, fmtToken, TOKEN_SYMBOL } from "../lib/format";
import { useMyGroups } from "../lib/useMyGroups";

export default function Contributions() {
  const { account, connect } = useWallet();
  const { activity, token } = useVaultData();
  const mine = useMyGroups();
  const [sel, setSel] = useState<string>("");

  useEffect(() => {
    if (!sel && mine.length) setSel(mine[0].id.toString());
  }, [mine, sel]);

  if (!account) return <><PageHeader title="Contributions" /><Empty title="Connect your wallet" action={<button className="btn-primary" onClick={connect}>Connect</button>} /></>;
  if (mine.length === 0) return <><PageHeader title="Contributions" /><Empty title="You're not in any group" hint="Join or create a group first." action={<Link to="/groups" className="btn-secondary">Browse groups</Link>} /></>;

  const g = mine.find((x) => x.id.toString() === sel) ?? mine[0];
  const history = activity.filter((a) => a.type === "contribution" && a.groupId === g.id);
  const myHistory = history.filter((a) => a.actor?.toLowerCase() === account.toLowerCase());
  const rotating = Number(g.payoutMethod) === 1;
  const mineTotal = g.contributions[account.toLowerCase()] ?? 0n;

  return (
    <div className="space-y-6">
      <PageHeader title="Contributions" subtitle="Each contribution is an on-chain token transfer into the group vault, tracked per member." />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card space-y-4 p-5 md:col-span-1">
          <div>
            <label className="label">Group</label>
            <select className="input" value={g.id.toString()} onChange={(e) => setSel(e.target.value)}>
              {mine.map((x) => <option key={x.id.toString()} value={x.id.toString()}>{x.name}</option>)}
            </select>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-navy-600">Required</dt><dd className="font-semibold">{fmtToken(g.contributionAmount)} {TOKEN_SYMBOL}</dd></div>
            <div className="flex justify-between"><dt className="text-navy-600">Your total</dt><dd className="font-semibold text-emerald-700">{fmtToken(mineTotal)} {TOKEN_SYMBOL}</dd></div>
            <div className="flex justify-between"><dt className="text-navy-600">Group total</dt><dd className="font-semibold">{fmtToken(g.balance)} {TOKEN_SYMBOL}</dd></div>
            <div className="flex justify-between"><dt className="text-navy-600">Wallet balance</dt><dd className="font-semibold">{fmtToken(token.balance)} {token.symbol}</dd></div>
          </dl>
          {rotating && (
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-navy-600"><span>Cycle {g.currentCycle + 1} progress</span><span>{g.cycleContributors}/{g.memberCount}</span></div>
              <Progress value={g.cycleContributors} max={g.memberCount} />
            </div>
          )}
          <ContributeBox group={g} />
          <p className="text-xs text-navy-600">First-time contributions need two wallet confirmations: a token approval, then the contribution.</p>
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="card overflow-x-auto">
            <div className="p-5 pb-2 font-bold">Your contribution history</div>
            {myHistory.length === 0 ? <p className="p-5 pt-0 text-sm text-navy-600">No contributions from you in this group yet.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-navy-600"><th className="px-5 py-2">Date</th><th className="px-5 py-2">Amount</th><th className="px-5 py-2">Transaction</th></tr></thead>
                <tbody className="divide-y divide-navy-100">
                  {myHistory.map((a) => <tr key={a.key}><td className="px-5 py-2.5">{fmtDate(a.timestamp, true)}</td><td className="px-5 py-2.5 font-semibold">{fmtToken(a.amount)} {TOKEN_SYMBOL}</td><td className="px-5 py-2.5"><TxHash hash={a.hash} /></td></tr>)}
                </tbody>
              </table>
            )}
          </div>
          <div className="card overflow-x-auto">
            <div className="p-5 pb-2 font-bold">Everyone's contributions (publicly verifiable)</div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-navy-100">
                {g.members.map((m) => <tr key={m}><td className="px-5 py-2.5"><Addr address={m} me={account} /></td><td className="px-5 py-2.5 text-right font-semibold">{fmtToken(g.contributions[m.toLowerCase()])} {TOKEN_SYMBOL}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
