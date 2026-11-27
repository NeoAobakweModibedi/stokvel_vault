import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Address, PublicClient } from "viem";
import { demoTokenAbi, stokvelVaultAbi } from "../contracts/abis";
import { getDeployment, type Deployment } from "../lib/config";
import type { Activity, Group, GroupView, Proposal, ProposalView } from "../lib/types";
import { useWallet } from "./useWallet";

interface TokenInfo {
  symbol: string;
  balance: bigint;
  allowance: bigint;
}

interface VaultData {
  deployment: Deployment;
  deployed: boolean;
  loading: boolean;
  error: string | null;
  groups: GroupView[];
  proposals: ProposalView[];
  activity: Activity[];
  token: TokenInfo;
  refresh: () => void;
}

const empty: TokenInfo = { symbol: "tZAR", balance: 0n, allowance: 0n };
const Ctx = createContext<VaultData | null>(null);

async function fetchEvents(client: PublicClient, vault: Address, from: bigint) {
  const latest = await client.getBlockNumber();
  const STEP = 2000n; // public RPCs cap eth_getLogs ranges, so we page
  const out: any[] = [];
  for (let start = from; start <= latest; start += STEP) {
    const end = start + STEP - 1n > latest ? latest : start + STEP - 1n;
    out.push(...(await client.getContractEvents({ address: vault, abi: stokvelVaultAbi, fromBlock: start, toBlock: end })));
  }
  return out;
}

function toActivity(log: any, ts: number): Activity | null {
  const a = log.args ?? {};
  const base = { key: `${log.transactionHash}-${log.logIndex}`, hash: log.transactionHash, blockNumber: log.blockNumber, timestamp: ts, groupId: a.groupId as bigint | undefined };
  switch (log.eventName) {
    case "GroupCreated":
      return { ...base, type: "group", label: "Group created", actor: a.admin, detail: a.name };
    case "MemberAdded":
      return { ...base, type: "member", label: "Member registered", actor: a.member };
    case "Contributed":
      return { ...base, type: "contribution", label: "Contribution", actor: a.member, amount: a.amount };
    case "PayoutProposed":
      return { ...base, type: "proposal", label: a.isRotation ? "Rotation payout proposed" : "Payout proposed", actor: a.proposer, amount: a.amount, detail: `Proposal #${a.proposalId}` };
    case "ProposalVoted":
      return { ...base, type: "vote", label: a.approve ? "Payout approved" : "Payout rejected", actor: a.voter, detail: `Proposal #${a.proposalId}` };
    case "PayoutExecuted":
      return { ...base, type: "payout", label: "Payout executed", actor: a.executedBy, amount: a.amount, detail: `Proposal #${a.proposalId} → ${a.recipient}` };
    case "CycleAdvanced":
      return { ...base, type: "cycle", label: "Rotation cycle advanced", detail: `Now cycle ${Number(a.newCycle) + 1}` };
    case "GroupClosed":
      return { ...base, type: "group", label: "Group closed", actor: a.closedBy };
    case "MembershipOpenChanged":
      return { ...base, type: "group", label: a.open ? "Membership opened" : "Membership closed" };
    default:
      return null;
  }
}

export function VaultDataProvider({ children }: { children: ReactNode }) {
  const { publicClient, networkKey, account } = useWallet();
  const deployment = getDeployment(networkKey);
  const deployed = !!deployment.vault;

  const [groups, setGroups] = useState<GroupView[]>([]);
  const [proposals, setProposals] = useState<ProposalView[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [token, setToken] = useState<TokenInfo>(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    if (!deployment.vault) {
      setGroups([]); setProposals([]); setActivity([]); setToken(empty); setError(null);
      return;
    }
    const vault = deployment.vault;
    setLoading(true);
    try {
      const read = (functionName: string, args: unknown[] = []) =>
        publicClient.readContract({ address: vault, abi: stokvelVaultAbi, functionName, args } as any) as Promise<any>;

      const groupCount = Number(await read("groupCount"));
      const gs: GroupView[] = await Promise.all(
        Array.from({ length: groupCount }, (_, i) => BigInt(i + 1)).map(async (id) => {
          const g = (await read("getGroup", [id])) as Group;
          const rotating = Number(g.payoutMethod) === 1;
          const [members, recipient, cycleContributors, mine] = await Promise.all([
            read("getMembers", [id]) as Promise<Address[]>,
            rotating ? read("currentRecipient", [id]) : Promise.resolve(null),
            rotating ? read("cycleContributorCount", [id, g.currentCycle]) : Promise.resolve(0),
            account ? read("hasContributedThisCycle", [id, account]) : Promise.resolve(false),
          ]);
          const amounts = await Promise.all(members.map((m) => read("contributionOf", [id, m]) as Promise<bigint>));
          const contributions: Record<string, bigint> = {};
          members.forEach((m, i) => (contributions[m.toLowerCase()] = amounts[i]));
          return {
            ...g,
            members,
            contributions,
            currentRecipient: recipient as Address | null,
            cycleContributors: Number(cycleContributors),
            contributedThisCycle: !!mine,
          };
        })
      );

      const proposalCount = Number(await read("proposalCount"));
      const ps: ProposalView[] = await Promise.all(
        Array.from({ length: proposalCount }, (_, i) => BigInt(i + 1)).map(async (id) => {
          const [p, executable, voted] = await Promise.all([
            read("getProposal", [id]) as Promise<Proposal>,
            read("isExecutable", [id]) as Promise<boolean>,
            account ? (read("hasVoted", [id, account]) as Promise<boolean>) : Promise.resolve(false),
          ]);
          return { ...p, executable, votedByMe: voted };
        })
      );

      const logs = await fetchEvents(publicClient, vault, deployment.deployBlock);
      const blocks = [...new Set(logs.map((l) => l.blockNumber as bigint))];
      const stamps = new Map<bigint, number>();
      await Promise.all(blocks.map(async (b) => stamps.set(b, Number((await publicClient.getBlock({ blockNumber: b })).timestamp))));
      const acts = logs
        .map((l) => toActivity(l, stamps.get(l.blockNumber) ?? 0))
        .filter((x): x is Activity => !!x)
        .sort((a, b) => Number(b.blockNumber - a.blockNumber) || b.key.localeCompare(a.key));

      let tk = empty;
      if (deployment.token) {
        const t = (fn: string, args: unknown[] = []) =>
          publicClient.readContract({ address: deployment.token!, abi: demoTokenAbi, functionName: fn, args } as any) as Promise<any>;
        const [symbol, balance, allowance] = await Promise.all([
          t("symbol"),
          account ? t("balanceOf", [account]) : Promise.resolve(0n),
          account ? t("allowance", [account, vault]) : Promise.resolve(0n),
        ]);
        tk = { symbol, balance, allowance };
      }

      if (my !== seq.current) return; // a newer load superseded this one
      setGroups(gs); setProposals(ps); setActivity(acts); setToken(tk); setError(null);
    } catch (e: any) {
      if (my === seq.current) setError(e?.shortMessage ?? e?.message ?? "Failed to load on-chain data");
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [publicClient, deployment.vault, deployment.token, deployment.deployBlock, account]);

  useEffect(() => {
    load();
    const onTx = () => load();
    window.addEventListener("stokvel:tx", onTx);
    const t = setInterval(load, 20000);
    return () => {
      window.removeEventListener("stokvel:tx", onTx);
      clearInterval(t);
    };
  }, [load]);

  return (
    <Ctx.Provider value={{ deployment, deployed, loading, error, groups, proposals, activity, token, refresh: load }}>
      {children}
    </Ctx.Provider>
  );
}

export function useVaultData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useVaultData outside VaultDataProvider");
  return c;
}
