# Architecture

```
 OKX Wallet (EIP-1193, window.okxwallet)
        │ eth_requestAccounts / wallet_switchEthereumChain / signs txs
        ▼
 React + Vite + Tailwind + viem  ──reads (HTTP RPC, no wallet needed)──► Avalanche Fuji C-Chain (43113)
        │ writeContract                                                    ├─ StokvelVault.sol
        └────────────────────────────────────────────────────────────────► └─ DemoToken.sol (tZAR, ERC-20)
```

## Contracts
- **DemoToken** (OpenZeppelin ERC20 + Ownable): "Stokvel Demo Rand" (tZAR), 18 decimals, public faucet (5,000 per hour per address), owner mint for seeding.
- **StokvelVault** (OpenZeppelin ReentrancyGuard + SafeERC20): a single contract holding all groups.
  - `createGroup(CreateParams)`: name, description, contribution, frequency, min/max members, payout method, approval %, open membership. Creator = admin + first member.
  - `addMember` (admin) / `joinGroup` (if open). Membership locks in rotating groups on the first contribution.
  - `contribute(groupId)`: exactly `contributionAmount`, members only, requires min members, pulls tokens via `transferFrom`.
  - `proposePayout`: contributing members, recipient must be a member, amount ≤ balance, deadline ≤ 90 days.
  - `proposeRotationPayout`: recipient = `members[cycle % n]`, amount = `contribution × n`, only when all `n` members have contributed this cycle.
  - `vote(proposalId, approve)`: one vote per member, before the deadline.
  - `executePayout`: requires `approvals ≥ approvalsRequired` (snapshotted at proposal time as `ceil(n × pct / 100)`), not executed, before deadline, and balance sufficient. Marks executed and debits balance **before** transferring.
  - `closeGroup`: admin only, only when balance is zero.
- **No withdraw function exists.** The only code path that moves tokens out is `executePayout`.

## Rotation example
10 members × 500 tZAR → pot 5,000. Cycle 0 recipient = member #1. Once all 10 contribute, any member proposes; with a 60% threshold, 6 approvals release the pot to member #1 and `currentCycle` becomes 1 (member #2 is next). After member #10 the order wraps.
`frequencySeconds` is informational (used to show a scheduled date); the contract enforces completion and approval, not wall-clock timing.

## Frontend
- `useWallet`: OKX provider detection, connect, account/chain events, network switch/add.
- `useTx`: simulate → sign → submit → wait for receipt; surfaces custom-error messages and the real tx hash.
- `useVaultData`: reads groups/proposals/token state via `readContract` and history via `getContractEvents` (paged in 2,000-block ranges). All history is from logs.
- `contracts/abis.ts` is hand-written to match the contract; `npm run export:frontend` regenerates it from the compiled artifacts.
