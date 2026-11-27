import { Loader2, PlusCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { stokvelVaultAbi } from "../contracts/abis";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { FREQUENCIES, TOKEN_SYMBOL, toUnits } from "../lib/format";
import { PageHeader } from "../components/ui";

export default function CreateGroup() {
  const { account, connect } = useWallet();
  const { deployment } = useVaultData();
  const { send } = useTx();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    name: "", description: "", amount: "500", freq: String(FREQUENCIES[2].seconds),
    min: "3", max: "10", method: "0", threshold: "60", open: false,
  });
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  const min = Number(f.min), max = Number(f.max), th = Number(f.threshold);
  const requiredExample = Math.max(1, Math.ceil((max * th) / 100));
  const problem =
    !f.name.trim() ? "Give your group a name." :
    !(Number(f.amount) > 0) ? "Contribution must be greater than zero." :
    !(min >= 2) ? "Minimum members must be at least 2." :
    !(max >= min && max <= 100) ? "Maximum must be ≥ minimum and ≤ 100." :
    !(th >= 1 && th <= 100) ? "Threshold must be between 1 and 100%." : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!deployment.vault || problem) return;
    setBusy(true);
    try {
      const ok = await send(`Create group “${f.name.trim()}”`, {
        address: deployment.vault,
        abi: stokvelVaultAbi,
        functionName: "createGroup",
        args: [{
          name: f.name.trim(),
          description: f.description.trim(),
          contributionAmount: toUnits(f.amount),
          frequencySeconds: BigInt(f.freq),
          minMembers: min,
          maxMembers: max,
          payoutMethod: Number(f.method),
          approvalThresholdPercent: th,
          openMembership: f.open,
        }],
      });
      if (ok) nav("/groups");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Create a stokvel" subtitle="These rules are written to the blockchain when you create the group and cannot be changed by anyone, including you." />
      <form onSubmit={submit} className="card space-y-5 p-6">
        <div>
          <label className="label">Group name</label>
          <input className="input" maxLength={64} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Ubuntu Savers Circle" />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input" rows={2} maxLength={280} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Monthly savings for school fees and December groceries" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Contribution ({TOKEN_SYMBOL})</label>
            <input className="input" type="number" min="1" step="any" value={f.amount} onChange={(e) => set("amount", e.target.value)} />
          </div>
          <div>
            <label className="label">Frequency</label>
            <select className="input" value={f.freq} onChange={(e) => set("freq", e.target.value)}>
              {FREQUENCIES.map((x) => <option key={x.seconds} value={x.seconds}>{x.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Minimum members</label>
            <input className="input" type="number" min="2" value={f.min} onChange={(e) => set("min", e.target.value)} />
          </div>
          <div>
            <label className="label">Maximum members</label>
            <input className="input" type="number" min="2" max="100" value={f.max} onChange={(e) => set("max", e.target.value)} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Payout method</label>
            <select className="input" value={f.method} onChange={(e) => set("method", e.target.value)}>
              <option value="0">Proposal vote: members propose, group approves</option>
              <option value="1">Rotating: one member per cycle, in join order</option>
            </select>
          </div>
          <div>
            <label className="label">Approval threshold (%)</label>
            <input className="input" type="number" min="1" max="100" value={f.threshold} onChange={(e) => set("threshold", e.target.value)} />
            <p className="mt-1 text-xs text-navy-600">With {max} members, a payout needs {requiredExample} approval{requiredExample > 1 ? "s" : ""}.</p>
          </div>
        </div>
        {f.method === "1" && (
          <p className="rounded-xl bg-gold-50 p-3 text-xs text-gold-600">
            Rotating groups lock membership at the first contribution. Each cycle every member contributes once, then the pot ({f.amount || 0} × members) goes to the next member in join order, once the group approves it.
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.open} onChange={(e) => set("open", e.target.checked)} className="h-4 w-4 accent-emerald-600" />
          Open membership: anyone with the group link can join until it's full
        </label>
        {problem && <p className="text-sm text-red-600">{problem}</p>}
        {account ? (
          <button className="btn-primary w-full" disabled={busy || !!problem || !deployment.vault}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />} Create group on-chain
          </button>
        ) : (
          <button type="button" className="btn-primary w-full" onClick={connect}>Connect wallet to continue</button>
        )}
      </form>
    </div>
  );
}
