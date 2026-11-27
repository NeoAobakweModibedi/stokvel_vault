import { Loader2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { stokvelVaultAbi } from "../contracts/abis";
import ProposalCard from "../components/ProposalCard";
import { Addr, Empty, PageHeader } from "../components/ui";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtToken, TOKEN_SYMBOL, toUnits } from "../lib/format";
import { useMyGroups } from "../lib/useMyGroups";

const DURATIONS = [{ l: "1 day", d: 1 }, { l: "3 days", d: 3 }, { l: "7 days", d: 7 }, { l: "14 days", d: 14 }, { l: "30 days", d: 30 }];

export default function Payouts() {
  const { account, connect, publicClient } = useWallet();
  const { proposals, groups, deployment } = useVaultData();
  const { send } = useTx();
  const mine = useMyGroups().filter((g) => !g.closed);
  const [sel, setSel] = useState("");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"open" | "done">("open");

  useEffect(() => { if (!sel && mine.length) setSel(mine[0].id.toString()); }, [mine, sel]);

  const g = mine.find((x) => x.id.toString() === sel);
  const rotating = g && Number(g.payoutMethod) === 1;
  const now = Math.floor(Date.now() / 1000);
  const myIds = new Set(useMyGroups().map((x) => x.id.toString()));
  const visible = proposals.filter((p) => myIds.has(p.groupId.toString())).slice().reverse();
  const open = visible.filter((p) => !p.executed && Number(p.deadline) > now);
  const done = visible.filter((p) => p.executed || Number(p.deadline) <= now);

  /** Deadline relative to the chain's clock, not the browser's. */
  async function chainDeadline() {
    const b = await publicClient.getBlock();
    return b.timestamp + BigInt(days * 86400);
  }

  async function propose() {
    if (!g || !deployment.vault) return;
    setBusy(true);
    try {
      const deadline = await chainDeadline();
      const ok = rotating
        ? await send(`Propose rotation payout (${g.name})`, { address: deployment.vault, abi: stokvelVaultAbi, functionName: "proposeRotationPayout", args: [g.id, deadline] })
        : await send(`Propose payout (${g.name})`, { address: deployment.vault, abi: stokvelVaultAbi, functionName: "proposePayout", args: [g.id, recipient, toUnits(amount), reason, deadline] });
      if (ok) { setAmount(""); setReason(""); }
    } finally {
      setBusy(false);
    }
  }

  if (!account) return <><PageHeader title="Payouts" /><Empty title="Connect your wallet" action={<button className="btn-primary" onClick={connect}>Connect</button>} /></>;

  const canSubmit = rotating ? true : isAddress(recipient) && Number(amount) > 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Payouts" subtitle="Funds are released by the smart contract only after the group's approval threshold is met. Not by an admin, not by a treasurer." />

      {mine.length > 0 && g && (
        <div className="card space-y-4 p-5">
          <h2 className="font-bold">New payout proposal</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Group</label>
              <select className="input" value={g.id.toString()} onChange={(e) => setSel(e.target.value)}>
                {mine.map((x) => <option key={x.id.toString()} value={x.id.toString()}>{x.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Voting window</label>
              <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>{DURATIONS.map((d) => <option key={d.d} value={d.d}>{d.l}</option>)}</select>
            </div>
          </div>

          {rotating ? (
            <div className="rounded-xl bg-emerald-50 p-4 text-sm">
              Cycle {g.currentCycle + 1} pays <b>{fmtToken(g.contributionAmount * BigInt(g.memberCount))} {TOKEN_SYMBOL}</b> to {g.currentRecipient ? <Addr address={g.currentRecipient} me={account} /> : "—"}. Recipient and amount are fixed by the contract.
              {g.cycleContributors < g.memberCount && <div className="mt-1 text-gold-600">Waiting for contributions: {g.cycleContributors}/{g.memberCount} members have paid this cycle.</div>}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Recipient (member)</label>
                <select className="input font-mono" value={recipient} onChange={(e) => setRecipient(e.target.value)}>
                  <option value="">Select member…</option>
                  {g.members.map((m) => <option key={m} value={m}>{m.slice(0, 8)}…{m.slice(-6)}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Amount ({TOKEN_SYMBOL}) · available {fmtToken(g.balance)}</label>
                <input className="input" type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Reason</label>
                <input className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="School fees for Thandi" />
              </div>
            </div>
          )}
          <button className="btn-primary" disabled={busy || !canSubmit} onClick={propose}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Submit proposal on-chain
          </button>
          <p className="text-xs text-navy-600">You must have contributed to propose a custom payout. Members then approve or reject.</p>
        </div>
      )}

      <div>
        <div className="mb-3 flex gap-2">
          <button className={tab === "open" ? "btn-primary" : "btn-secondary"} onClick={() => setTab("open")}>Open ({open.length})</button>
          <button className={tab === "done" ? "btn-primary" : "btn-secondary"} onClick={() => setTab("done")}>Completed & expired ({done.length})</button>
        </div>
        {(tab === "open" ? open : done).length === 0 ? <Empty title="Nothing here" /> : (
          <div className="space-y-4">{(tab === "open" ? open : done).map((p) => <ProposalCard key={p.id.toString()} p={p} group={groups.find((x) => x.id === p.groupId)} />)}</div>
        )}
      </div>
    </div>
  );
}
