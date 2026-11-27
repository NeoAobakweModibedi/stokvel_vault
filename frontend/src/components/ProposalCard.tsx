import { Check, Loader2, Play, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { stokvelVaultAbi } from "../contracts/abis";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtDate, fmtToken, timeLeft, TOKEN_SYMBOL } from "../lib/format";
import type { GroupView, ProposalView } from "../lib/types";
import { Addr, Badge, Progress } from "./ui";

export default function ProposalCard({ p, group }: { p: ProposalView; group?: GroupView }) {
  const { account } = useWallet();
  const { deployment } = useVaultData();
  const { send } = useTx();
  const [busy, setBusy] = useState(false);

  const isMember = !!account && !!group?.members.some((m) => m.toLowerCase() === account.toLowerCase());
  const expired = Number(p.deadline) < Math.floor(Date.now() / 1000);
  const thresholdMet = p.approvals >= p.approvalsRequired;
  const open = !p.executed && !expired && !group?.closed;

  async function call(label: string, functionName: string, args: unknown[]) {
    if (!deployment.vault) return;
    setBusy(true);
    try {
      await send(label, { address: deployment.vault, abi: stokvelVaultAbi, functionName, args });
    } finally {
      setBusy(false);
    }
  }

  const status = p.executed ? <Badge tone="emerald">Paid out</Badge> : expired ? <Badge tone="red">Expired</Badge> : thresholdMet ? <Badge tone="gold">Ready to execute</Badge> : <Badge>Voting</Badge>;

  return (
    <div className="card fade-up p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-xs text-navy-600">
            Proposal #{p.id.toString()} · {group ? <Link className="text-emerald-700 hover:underline" to={`/groups/${group.id}`}>{group.name}</Link> : `Group ${p.groupId}`}
            {p.isRotation && <> · rotation cycle {p.cycle + 1}</>}
          </div>
          <div className="mt-1 text-lg font-bold">{fmtToken(p.amount)} {TOKEN_SYMBOL}</div>
          <div className="text-sm text-navy-600">{p.description || "—"}</div>
        </div>
        {status}
      </div>

      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div><span className="text-navy-600">Recipient: </span><Addr address={p.recipient} me={account} /></div>
        <div><span className="text-navy-600">Proposed by: </span><Addr address={p.proposer} me={account} /></div>
        <div><span className="text-navy-600">Deadline: </span>{fmtDate(p.deadline, true)} {!p.executed && <span className="text-xs text-navy-400">({timeLeft(p.deadline)})</span>}</div>
        <div><span className="text-navy-600">Rejections: </span>{p.rejections}</div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs font-semibold text-navy-600">
          <span>Approvals</span><span>{p.approvals} / {p.approvalsRequired} required</span>
        </div>
        <Progress value={p.approvals} max={p.approvalsRequired} />
      </div>

      {open && isMember && (
        <div className="mt-4 flex flex-wrap gap-2">
          {!p.votedByMe && (
            <>
              <button className="btn-primary" disabled={busy} onClick={() => call(`Approve proposal #${p.id}`, "vote", [p.id, true])}><Check className="h-4 w-4" /> Approve</button>
              <button className="btn-secondary" disabled={busy} onClick={() => call(`Reject proposal #${p.id}`, "vote", [p.id, false])}><X className="h-4 w-4" /> Reject</button>
            </>
          )}
          {p.votedByMe && <Badge>You voted</Badge>}
          {/* Always clickable on purpose: the contract itself refuses to release funds below the threshold. */}
          <button className="btn-gold" disabled={busy} onClick={() => call(`Execute payout #${p.id}`, "executePayout", [p.id])}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Execute payout
          </button>
        </div>
      )}
      {open && !thresholdMet && isMember && (
        <p className="mt-2 text-xs text-navy-600">Executing before the threshold is met will be rejected by the smart contract.</p>
      )}
    </div>
  );
}
