import { CalendarClock, Clock, Coins, Layers, PiggyBank, PlusCircle, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { useMyGroups } from "../lib/useMyGroups";
import { fmtDate, fmtToken, nextPayoutDate, TOKEN_SYMBOL } from "../lib/format";
import { Addr, Badge, Empty, Stat, TxHash } from "../components/ui";

export default function Dashboard() {
  const { groups, proposals, activity, loading, deployed } = useVaultData();
  const { account } = useWallet();
  const mine = useMyGroups();
  const now = Math.floor(Date.now() / 1000);

  const totalSavings = groups.reduce((s, g) => s + g.balance, 0n);
  const totalContrib = groups.reduce((s, g) => s + g.totalContributed, 0n);
  const active = groups.filter((g) => !g.closed).length;
  const pending = proposals.filter((p) => !p.executed && Number(p.deadline) > now);
  const upcoming = groups
    .filter((g) => !g.closed && Number(g.payoutMethod) === 1)
    .map((g) => ({ g, date: nextPayoutDate(g.startedAt, g.currentCycle, g.frequencySeconds) }))
    .filter((x) => x.date !== null)
    .sort((a, b) => (a.date! - b.date!));

  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold-50" />
        <div className="relative max-w-2xl">
          <Badge tone="gold">Avalanche Fuji · test tokens only</Badge>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Your stokvel's money. Your group's rules. <span className="text-emerald-600">Everyone can verify.</span></h1>
          <p className="mt-3 text-navy-600">
            Stokvel Vault records every contribution and payout approval on a public blockchain. No single treasurer holds the books, and no payout leaves the vault until your group's agreed approvals are met.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/create" className="btn-primary"><PlusCircle className="h-4 w-4" /> Create a stokvel</Link>
            <Link to="/groups" className="btn-secondary">Browse groups</Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total savings" value={`${fmtToken(totalSavings)} ${TOKEN_SYMBOL}`} sub="Held by contract across groups" icon={<PiggyBank className="h-4 w-4" />} />
        <Stat label="Active groups" value={active} sub={`${groups.length} created in total`} icon={<Layers className="h-4 w-4" />} tone="gold" />
        <Stat label="Total contributions" value={`${fmtToken(totalContrib)} ${TOKEN_SYMBOL}`} sub="All-time, on-chain" icon={<Coins className="h-4 w-4" />} tone="navy" />
        <Stat label="Pending proposals" value={pending.length} sub="Awaiting votes or execution" icon={<Clock className="h-4 w-4" />} tone="gold" />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-3 text-lg font-bold">Your groups</h2>
          {!account ? (
            <Empty title="Connect your wallet" hint="Connect OKX Wallet to see the stokvels you belong to." />
          ) : mine.length === 0 ? (
            <Empty title="You're not in a group yet" hint={deployed ? "Create one, or ask an administrator to register your address." : "Contracts are not configured for this network yet."} action={<Link to="/create" className="btn-primary">Create a group</Link>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {mine.map((g) => (
                <Link key={g.id.toString()} to={`/groups/${g.id}`} className="card fade-up p-4 transition hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">{g.name}</div>
                    {g.closed ? <Badge tone="red">Closed</Badge> : <Badge tone="emerald">{Number(g.payoutMethod) === 1 ? "Rotating" : "Vote"}</Badge>}
                  </div>
                  <div className="mt-2 text-2xl font-bold text-emerald-700">{fmtToken(g.balance)} <span className="text-sm font-medium text-navy-600">{TOKEN_SYMBOL}</span></div>
                  <div className="mt-1 text-xs text-navy-600">{g.memberCount}/{g.maxMembers} members · {fmtToken(g.contributionAmount)} {TOKEN_SYMBOL} each</div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Upcoming payout dates</h2>
          {upcoming.length === 0 ? (
            <Empty title="Nothing scheduled" hint="Rotating groups show their next scheduled payout once contributions start." />
          ) : (
            <div className="card divide-y divide-navy-100">
              {upcoming.map(({ g, date }) => (
                <Link key={g.id.toString()} to={`/groups/${g.id}`} className="flex items-center gap-3 p-4">
                  <CalendarClock className="h-5 w-5 text-gold-500" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold">{g.name}</div>
                    <div className="text-xs text-navy-600">Cycle {g.currentCycle + 1}{g.currentRecipient && <> · <Addr address={g.currentRecipient} me={account} /></>}</div>
                  </div>
                  <div className="text-sm font-semibold">{fmtDate(date!)}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Recent transactions</h2>
        {activity.length === 0 ? (
          <Empty title={loading ? "Reading the chain…" : "No transactions yet"} hint="Everything here is read from contract events on the blockchain." />
        ) : (
          <div className="card divide-y divide-navy-100">
            {activity.slice(0, 6).map((a) => (
              <div key={a.key} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <div className="min-w-[10rem] flex-1">
                  <div className="font-semibold">{a.label}</div>
                  <div className="text-xs text-navy-600">{a.detail}</div>
                </div>
                {a.actor && <Addr address={a.actor} me={account} />}
                {a.amount !== undefined && <span className="font-semibold">{fmtToken(a.amount)} {TOKEN_SYMBOL}</span>}
                <span className="text-xs text-navy-600">{fmtDate(a.timestamp, true)}</span>
                <TxHash hash={a.hash} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
