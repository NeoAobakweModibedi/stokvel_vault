import type { Address, Hash } from "viem";

export const PAYOUT_METHODS = ["Proposal vote", "Rotating"] as const;

export interface Group {
  id: bigint;
  name: string;
  description: string;
  admin: Address;
  contributionAmount: bigint;
  frequencySeconds: bigint;
  minMembers: number;
  maxMembers: number;
  memberCount: number;
  payoutMethod: number;
  approvalThresholdPercent: number;
  openMembership: boolean;
  membershipLocked: boolean;
  closed: boolean;
  currentCycle: number;
  createdAt: bigint;
  startedAt: bigint;
  balance: bigint;
  totalContributed: bigint;
  totalPaidOut: bigint;
}

export interface GroupView extends Group {
  members: Address[];
  contributions: Record<string, bigint>; // lowercased address -> total contributed
  currentRecipient: Address | null;
  cycleContributors: number;
  contributedThisCycle: boolean; // for the connected account
}

export interface Proposal {
  id: bigint;
  groupId: bigint;
  proposer: Address;
  recipient: Address;
  amount: bigint;
  description: string;
  createdAt: bigint;
  deadline: bigint;
  approvalsRequired: number;
  approvals: number;
  rejections: number;
  executed: boolean;
  isRotation: boolean;
  cycle: number;
}

export interface ProposalView extends Proposal {
  executable: boolean;
  votedByMe: boolean;
}

export interface Activity {
  key: string;
  type: string;
  label: string;
  actor?: Address;
  amount?: bigint;
  groupId?: bigint;
  hash: Hash;
  blockNumber: bigint;
  timestamp: number;
  detail?: string;
}
