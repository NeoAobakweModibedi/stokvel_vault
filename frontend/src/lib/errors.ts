const MESSAGES: Record<string, string> = {
  NotMember: "Only members of this group can do that.",
  NotAdmin: "Only the group administrator can do that.",
  AlreadyMember: "That wallet is already a member.",
  GroupFull: "This group is full.",
  MembershipLocked: "Membership is locked (rotation has started).",
  MembershipNotOpen: "This group is invite-only.",
  GroupNotActive: "The group needs its minimum number of members before contributions open.",
  AlreadyContributedThisCycle: "You already contributed for this cycle.",
  NoContributionYet: "You must contribute before you can propose a payout.",
  WrongPayoutMethod: "This action doesn't match the group's payout method.",
  RecipientNotMember: "The recipient must be a group member.",
  AmountExceedsBalance: "The amount is more than the group's balance.",
  InvalidDeadline: "Deadline must be in the future and within 90 days.",
  CycleNotFullyFunded: "Every member must contribute for this cycle first.",
  AlreadyVoted: "You already voted on this proposal.",
  VotingClosed: "The proposal deadline has passed.",
  AlreadyExecuted: "This payout was already executed.",
  ApprovalThresholdNotMet: "Not enough approvals yet. The contract will not release funds.",
  StaleRotationProposal: "This rotation proposal belongs to an earlier cycle.",
  BalanceNotEmpty: "A group can only be closed when its balance is zero.",
  InvalidParams: "One of the values is invalid.",
  GroupIsClosed: "This group is closed.",
  FaucetCooldown: "Faucet cooldown active. Try again later.",
};

export function explainError(e: unknown): string {
  const err = e as any;
  if (err?.code === 4001 || /user rejected|denied/i.test(err?.message ?? "")) return "Transaction rejected in wallet.";
  let cur = err;
  while (cur) {
    const name = cur?.data?.errorName ?? cur?.errorName;
    if (name && MESSAGES[name]) return MESSAGES[name];
    cur = cur.cause;
  }
  return err?.shortMessage ?? err?.message ?? "Transaction failed.";
}
