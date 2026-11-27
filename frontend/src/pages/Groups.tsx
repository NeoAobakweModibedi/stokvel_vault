import { Loader2, Lock, UserPlus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { isAddress } from "viem";
import { stokvelVaultAbi } from "../contracts/abis";
import ContributeBox from "../components/ContributeBox";
import ProposalCard from "../components/ProposalCard";
import { Addr, Badge, Empty, PageHeader, Progress } from "../components/ui";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtDate, fmtToken, freqLabel, nextPayoutDate, TOKEN_SYMBOL } from "../lib/format";
import { PAYOUT_METHODS } from "../lib/types";

function GroupList() {
  const { groups, loading } = useVaultData();
  const { account } = useWallet();
  return (
    <>
      <PageHeader title="Groups" subtitle="Every stokvel registered on this network. Anyone can read them; only members can act." action={<Link to="/create" className="btn-primary">Create group</Link>} />
      {groups.length === 0 ? (
        <Empty title={loading ? "Reading the chain…" : "No groups yet"} hint="Create the first one." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const member = !!account && g.members.some((m) => m.toLowerCase() === account.toLowerCase());
            return (
              <Link key={g.id.toString()} to={`/groups/${g.id}`} className="card fade-up p-5 transition hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold">{g.name}</div>
                  {member ? <Badge tone="emerald">member</Badge> : g.openMembership && !g.membershipLocked && g.memberCount < g.maxMembers ? <Badge tone="gold">open</Badge> : null}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-navy-600">{g.description || "No description"}</p>
                <div className="mt-3 text-xl font-bold text-emerald-700">{fmtToken(g.balance)} {TOKEN_SYMBOL}</div>
                <div className="mt-1 text-xs text-navy-600">{g.memberCount}/{g.maxMembers} members · {PAYOUT_METHODS[Number(g.payoutMethod)]}</div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

function GroupDetail({ id }: { id: string }) {
  const { groups, proposals, deployment, deployed } = useVaultData();
  const { account } = useWallet();
  const { send } = useTx();
  const [newMember, setNewMember] = useState("");
  const [busy, setBusy] = useState(false);

  const g = groups.find((x) => x.id.toString() === id);
  if (!g) return <Empty title={deployed ? "Group not found" : "No contracts configured"} hint="It may still be loading, or the id doesn't exist on this network." action={<Link to="/groups" className="btn-secondary">All groups</Link>} />;

  const me = account?.toLowerCase();
  const isMember = !!me && g.members.some((m) => m.toLowerCase() === me);
  const isAdmin = !!me && g.admin.toLowerCase() === me;
  const rotating = Number(g.payoutMethod) === 1;
  const gp = proposals.filter((p) => p.groupId === g.id).reverse();
  const canJoin = !!account && !isMember && g.openMembership && !g.membershipLocked && !g.closed && g.memberCount < g.maxMembers;
  const next = rotating ? nextPayoutDate(g.startedAt, g.currentCycle, g.frequencySeconds) : null;
  const required = Math.max(1, Math.ceil((g.memberCount * g.approvalThresholdPercent) / 100));

  async function act(label: string, functionName: string, args: unknown[]) {
    if (!deployment.vault) return false;
    setBusy(true);
    try {
      return await send(label, { address: deployment.vault, abi: stokvelVaultAbi, functionName, args });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={g.name}
        subtitle={g.description}
        action={
          <div className="flex gap-2">
            {g.closed && <Badge tone="red">Closed</Badge>}
            {g.membershipLocked && <Badge tone="gold"><Lock className="mr-1 h-3 w-3" /> Membership locked</Badge>}
            <Badge tone="emerald">{PAYOUT_METHODS[Number(g.payoutMethod)]}</Badge>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5 md:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-navy-600">Group balance</div>
          <div className="mt-1 text-3xl font-bold text-emerald-700">{fmtToken(g.balance)} {TOKEN_SYMBOL}</div>
          <div className="mt-1 text-xs text-navy-600">Contributed {fmtToken(g.totalContributed)} · Paid out {fmtToken(g.totalPaidOut)}</div>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div><dt className="text-navy-600">Contribution</dt><dd className="font-semibold">{fmtToken(g.contributionAmount)} {TOKEN_SYMBOL}</dd></div>
            <div><dt className="text-navy-600">Frequency</dt><dd className="font-semibold">{freqLabel(g.frequencySeconds)}</dd></div>
            <div><dt className="text-navy-600">Members</dt><dd className="font-semibold">{g.memberCount} (min {g.minMembers}, max {g.maxMembers})</dd></div>
            <div><dt className="text-navy-600">Approval rule</dt><dd className="font-semibold">{g.approvalThresholdPercent}% = {required} of {g.memberCount}</dd></div>
            <div><dt className="text-navy-600">Administrator</dt><dd><Addr address={g.admin} me={account} /></dd></div>
            <div><dt className="text-navy-600">Created</dt><dd className="font-semibold">{fmtDate(g.createdAt)}</dd></div>
          </dl>
        </div>
        <div className="card space-y-3 p-5">
          <div className="text-sm font-semibold">Your actions</div>
          {isMember && <ContributeBox group={g} />}
          {canJoin && (
            <button className="btn-gold w-full" disabled={busy} onClick={() => act(`Join ${g.name}`, "joinGroup", [g.id])}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Join this group
            </button>
          )}
          {!account && <p className="text-sm text-navy-600">Connect your wallet to join or contribute.</p>}
          {account && !isMember && !canJoin && <p className="text-sm text-navy-600">This group is invite-only (or full). Ask the administrator to register your address.</p>}
          {isMember && <Link to="/payouts" className="btn-secondary w-full">Payouts & proposals</Link>}
        </div>
      </div>

      {rotating && (
        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Rotation: cycle {g.currentCycle + 1}</h2>
            {next && <span className="text-sm text-navy-600">Scheduled payout ≈ {fmtDate(next)} (informational)</span>}
          </div>
          <div className="mb-1 flex justify-between text-xs font-semibold text-navy-600"><span>Contributions this cycle</span><span>{g.cycleContributors} / {g.memberCount}</span></div>
          <Progress value={g.cycleContributors} max={g.memberCount} />
          <div className="mt-3 text-sm">
            This cycle's recipient: {g.currentRecipient ? <Addr address={g.currentRecipient} me={account} /> : "—"} · Pot: <b>{fmtToken(g.contributionAmount * BigInt(g.memberCount))} {TOKEN_SYMBOL}</b>
          </div>
          <ol className="mt-3 flex flex-wrap gap-2 text-xs">
            {g.members.map((m, i) => (
              <li key={m} className={`rounded-full px-2.5 py-1 font-semibold ${i === g.currentCycle % g.memberCount ? "bg-emerald-600 text-white" : "bg-navy-100 text-navy-800"}`}>
                #{i + 1} {m.slice(0, 6)}…{m.slice(-4)}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="card overflow-x-auto">
        <div className="p-5 pb-2 font-bold">Members & contributions</div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase tracking-wide text-navy-600"><th className="px-5 py-2">#</th><th className="px-5 py-2">Wallet</th><th className="px-5 py-2 text-right">Contributed</th></tr></thead>
          <tbody className="divide-y divide-navy-100">
            {g.members.map((m, i) => (
              <tr key={m}>
                <td className="px-5 py-2.5 text-navy-600">{i + 1}</td>
                <td className="px-5 py-2.5"><Addr address={m} me={account} /> {m.toLowerCase() === g.admin.toLowerCase() && <Badge tone="gold">admin</Badge>}</td>
                <td className="px-5 py-2.5 text-right font-semibold">{fmtToken(g.contributions[m.toLowerCase()])} {TOKEN_SYMBOL}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAdmin && !g.closed && (
        <div className="card space-y-4 p-5">
          <div>
            <h2 className="font-bold">Administrator tools</h2>
            <p className="text-xs text-navy-600">The administrator manages membership only. The contract gives admins no way to move funds.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input className="input flex-1 font-mono" placeholder="0x… member wallet address" value={newMember} onChange={(e) => setNewMember(e.target.value)} disabled={g.membershipLocked} />
            <button className="btn-primary" disabled={busy || !isAddress(newMember) || g.membershipLocked} onClick={async () => { if (await act("Register member", "addMember", [g.id, newMember])) setNewMember(""); }}>
              <UserPlus className="h-4 w-4" /> Register member
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {!g.membershipLocked && (
              <button className="btn-secondary" disabled={busy} onClick={() => act(g.openMembership ? "Close membership" : "Open membership", "setOpenMembership", [g.id, !g.openMembership])}>
                {g.openMembership ? "Make invite-only" : "Open membership"}
              </button>
            )}
            <button className="btn-secondary" disabled={busy || g.balance !== 0n} title="Only possible when the balance is zero" onClick={() => act("Close group", "closeGroup", [g.id])}>Close group</button>
          </div>
        </div>
      )}

      <div>
        <h2 className="mb-3 text-lg font-bold">Payout proposals</h2>
        {gp.length === 0 ? <Empty title="No proposals yet" hint="Members propose payouts from the Payouts page." /> : <div className="space-y-4">{gp.map((p) => <ProposalCard key={p.id.toString()} p={p} group={g} />)}</div>}
      </div>
    </div>
  );
}

export default function Groups() {
  const { id } = useParams();
  return id ? <GroupDetail id={id} /> : <GroupList />;
}
