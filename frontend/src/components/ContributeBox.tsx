import { Loader2, PiggyBank } from "lucide-react";
import { useState } from "react";
import { demoTokenAbi, stokvelVaultAbi } from "../contracts/abis";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";
import { fmtToken, TOKEN_SYMBOL } from "../lib/format";
import type { GroupView } from "../lib/types";

/** Approve (if allowance is too low) then contribute. Both are real transactions. */
export default function ContributeBox({ group }: { group: GroupView }) {
  const { account } = useWallet();
  const { deployment, token } = useVaultData();
  const { send } = useTx();
  const [busy, setBusy] = useState(false);

  const isMember = !!account && group.members.some((m) => m.toLowerCase() === account.toLowerCase());
  const rotatingDone = Number(group.payoutMethod) === 1 && group.contributedThisCycle;
  const needsApproval = token.allowance < group.contributionAmount;
  const lowBalance = token.balance < group.contributionAmount;

  async function go() {
    if (!deployment.vault || !deployment.token) return;
    setBusy(true);
    try {
      if (needsApproval) {
        const ok = await send(`Approve ${fmtToken(group.contributionAmount)} ${TOKEN_SYMBOL}`, {
          address: deployment.token, abi: demoTokenAbi, functionName: "approve", args: [deployment.vault, group.contributionAmount],
        });
        if (!ok) return;
      }
      await send(`Contribute to ${group.name}`, { address: deployment.vault, abi: stokvelVaultAbi, functionName: "contribute", args: [group.id] });
    } finally {
      setBusy(false);
    }
  }

  let hint = "";
  if (!account) hint = "Connect your wallet to contribute.";
  else if (!isMember) hint = "Only members can contribute.";
  else if (group.closed) hint = "This group is closed.";
  else if (group.memberCount < group.minMembers) hint = `Waiting for ${group.minMembers - group.memberCount} more member(s).`;
  else if (rotatingDone) hint = "You've contributed for this cycle.";
  else if (lowBalance) hint = `Not enough ${TOKEN_SYMBOL}. Use the faucet in Wallet & Network.`;

  return (
    <div>
      <button className="btn-primary w-full" onClick={go} disabled={busy || !!hint}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PiggyBank className="h-4 w-4" />}
        {needsApproval && !hint ? `Approve & contribute ${fmtToken(group.contributionAmount)} ${TOKEN_SYMBOL}` : `Contribute ${fmtToken(group.contributionAmount)} ${TOKEN_SYMBOL}`}
      </button>
      {hint && <p className="mt-2 text-xs text-navy-600">{hint}</p>}
    </div>
  );
}
