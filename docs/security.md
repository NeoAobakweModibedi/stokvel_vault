# Security notes

**Status: hackathon prototype. Not audited. Test tokens only. Do not deploy with real value.**

## Enforced on-chain
- Only members can contribute, propose (if they have contributed), vote and execute.
- Duplicate votes, double execution, execution before threshold, after deadline, or beyond the group balance all revert.
- The admin can register members and toggle open membership. The admin has **no** path to move funds and cannot change a group's rules after creation.
- `closeGroup` requires a zero balance, so closing can never strand funds.
- CEI ordering and `nonReentrant` on `contribute` and `executePayout`; `SafeERC20` for all transfers; custom errors for all failures.
- No personal data on-chain: only wallet addresses and a group name/description chosen by the creator.

## Known limitations
- **Sybil / collusion:** a threshold of *wallets* is only as meaningful as the people behind them. An admin who registers many wallets they control can approve their own payouts. Members should check who is registered before contributing. (Mitigation idea: member-proposed registration with votes.)
- **Approval threshold is snapshotted** at proposal creation. Membership changes later do not alter it.
- **Majority risk:** a threshold below 100% lets a majority pay out to a member. That is the group's choice, visible on-chain.
- **No refunds / exit:** members cannot withdraw their own contributions unilaterally. Funds leave only through approved payouts. Dormant groups can leave funds locked.
- **Proposal competition:** several proposals can target the same balance; whichever executes first wins, later ones revert on balance.
- **Dead rotation:** if a member never contributes, the rotating cycle cannot be completed. There is no skip mechanism.
- **Public data:** balances, contributions and votes are visible to anyone.
- **Frontend trust:** the UI is convenience only; verify on the explorer.
- The demo token faucet is unrestricted by design.
- Public RPCs may rate-limit `eth_getLogs`; the app pages requests but heavy usage may need your own RPC.
- Regulatory, KYC/AML and consumer-protection questions are out of scope.
