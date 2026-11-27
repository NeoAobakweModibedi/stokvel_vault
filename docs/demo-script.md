# 3-minute live demo

**Setup (before going on stage):** four wallets (A = admin, B, C, D) funded with Fuji AVAX for gas; each already claimed tZAR from **Wallet & Network → Get 5,000 test tokens**. Use OKX Wallet's account switcher, or four browser profiles for a smoother flow. Deployed to Fuji; the app points at Fuji.

**Rule for the story:** a group of 4 with a 60% threshold needs **3 approvals**.

| Time | Action | Say |
|---|---|---|
| 0:00 | Dashboard | "Stokvels run on trust in one treasurer and a WhatsApp group. Stokvel Vault puts the rules and the money on Avalanche so everyone can verify." |
| 0:20 | **Create Group** as A: "Ubuntu Savers", 500 tZAR, monthly, min 3, max 4, Proposal vote, 60%. Confirm in OKX. | "These rules are now on-chain. Not even I can change them." |
| 0:40 | Group page → admin tools: register B, C, D | "I only manage membership. The contract gives admins no way to move funds." |
| 1:00 | **Contributions**: A, B, C, D each contribute (first time = approve + contribute) | "Each is a real token transfer. Every member's total is publicly visible." |
| 1:30 | **Payouts** as B: propose 1,000 tZAR to C, reason "School fees", 7 days | "Anyone in the group sees the proposal." |
| 1:45 | As A: **Execute payout** *before* enough votes → toast shows the contract's refusal | **Key moment:** "A payout cannot be released until the group's agreed approval conditions are satisfied. The contract says no even to the admin." |
| 2:00 | A approves, B approves → still blocked at 2 of 3 | "Two of three. Still locked." |
| 2:20 | D approves (3 of 3 needed → met), then execute | "Threshold met. Now it releases." |
| 2:35 | **History** → click the executed transaction's hash → Snowtrace | "Anyone can verify this without trusting us: who contributed, who approved, who executed." |
| 2:50 | Close | "Blockchain here replaces trust in one person's records with a record the whole group can check." |

**Fallbacks:** if wallet switching is slow, pre-approve tokens and pre-register members before the demo. If Fuji is congested, run the same script on the local node (`npm run node`, `npm run deploy:local`).
