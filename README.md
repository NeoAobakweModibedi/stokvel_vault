# Stokvel Vault

**Your stokvel's money. Your group's rules. Everyone can verify.**

Stokvel Vault is a prototype for transparent community savings. It records group rules, member contributions and payout approvals on-chain. The contracts are designed for Avalanche Fuji C-Chain and local Hardhat development. The included **tZAR** token is a demo token with no real-world value. This project is not audited and must not be used to hold real funds.

A payout cannot be released until the group's approval threshold is met. The smart contract enforces this rule; the administrator cannot bypass it or withdraw funds.

## What the app does

- **Create a group:** choose its contribution amount and frequency, member limits, payout style, approval threshold and whether membership is open. The creator becomes the first member and administrator.
- **Manage membership:** the administrator can register wallet addresses. Members can join themselves only while membership is open. In rotating groups, membership locks when the first contribution is made.
- **Contribute:** any registered member can contribute the group's fixed amount. Contributions require enough tZAR and a token allowance. The first contribution from a wallet requires two transactions: approve the vault to spend tZAR, then contribute.
- **Manage payouts:** in proposal groups, a member who has contributed can propose a payment to a group member. Members vote; a group member can execute it once the threshold is met. In rotating groups, all members contribute once per cycle before the next member in join order can receive the pot through an approved payout.
- **Verify activity:** the app reads balances, contributions, proposals and transaction history from contracts and their events. Anyone can inspect the on-chain state.
- **Manage wallet and network:** connect an EIP-1193 wallet (OKX Wallet is preferred), switch between local Hardhat and Fuji, claim demo tZAR, and view contract addresses.

Contribution frequency is informational: it is used to display an estimated schedule, but the contract does not enforce payment dates. See [docs/security.md](docs/security.md) for limitations, including public data, lost-key risk and groups whose members collude.

## Architecture

```text
Browser wallet (EIP-1193) ── signs transactions ──┐
                                                  ▼
React + TypeScript + Vite + viem ───────────► EVM chain / HTTP RPC
            │                                     ├─ StokvelVault.sol
            └──────── reads contract state ───────└─ DemoToken.sol (tZAR)
```

- **`StokvelVault.sol`** holds group funds and enforces membership, contribution, voting, payout and closure rules. It uses OpenZeppelin `ReentrancyGuard` and `SafeERC20`.
- **`DemoToken.sol`** is an 18-decimal ERC-20 demo token. Any address can claim 5,000 tZAR once per hour; the deployer also receives 50,000 tZAR at deployment.
- **Frontend reads** use viem's public HTTP RPC client; wallet transactions are simulated, signed by the connected wallet, submitted and confirmed on-chain.
- **History** is reconstructed from contract events. No application server or off-chain database is required.
- **Deployment artifacts** are written to `deployments/`. `npm run export:frontend` exports compiled contract ABIs and deployment addresses to `frontend/src/contracts/`.

The approval threshold is calculated as `ceil(member count × threshold percent / 100)` and snapshotted when a payout is proposed. A group can be closed only when its balance is zero. There is no admin withdrawal function.

## Local quick start

Requires Node.js 20 or 22 (Hardhat may warn on newer, unsupported Node versions).

```bash
npm install
npm test
```

Start the local chain and keep it running:

```bash
npm run node
```

In a second terminal, deploy the demo token and vault to that chain and export their addresses and ABIs:

```bash
npm run deploy:local
npm run export:frontend
```

In a third terminal, start the app:

```bash
npm run dev
```

Open the URL Vite prints (usually <http://localhost:5173>). If that port is in use, Vite may select another port.

### Connect and use the local app

1. In **Wallet & Network**, select **Local Hardhat node** and connect your wallet. The app can prompt to add or switch to chain ID `31337`.
2. Import one of the funded accounts printed by `npm run node` into your wallet. These development private keys are public and must only be used on the local chain—never use them on Fuji or any real network.
3. Create a group. The creating wallet is automatically its administrator and first member. Register other members' wallet addresses in the group page, or enable open membership so they can join.
4. Each member must connect the wallet address registered for them, have enough **tZAR** for the group's required contribution and use that wallet to contribute. Local Hardhat accounts have ETH for gas, but non-deployer accounts may not have tZAR. In **Wallet & Network**, claim **Get 5,000 test tokens** separately for each member's wallet. The faucet is limited to once per hour per address.
5. On each wallet's first contribution, confirm both the tZAR approval and contribution transactions. For rotating groups, register all members before the first contribution because that contribution locks membership.
6. Members can propose and vote on payouts according to the group's payout method and rules. Only a group member can execute a payout, and the approval threshold is still enforced by the contract.

The local chain stores state in memory. Keep the `npm run node` process running while using the app. If the node stops or restarts, its contracts and group data are lost; start it again, rerun `npm run deploy:local` and `npm run export:frontend`, then refresh the app.

To seed additional local wallets during deployment instead of claiming from the faucet, set `DEMO_RECIPIENTS` to a comma-separated list of addresses before `npm run deploy:local`:

```bash
DEMO_RECIPIENTS=0xabc...,0xdef... npm run deploy:local
```

## Avalanche Fuji testnet

Fuji is a public test network. Use only a **throwaway testnet key** with no real funds.

1. Copy `.env.example` to `.env` and set `DEPLOYER_PRIVATE_KEY`. The default Fuji RPC is configured in the example file.
2. Get test AVAX for gas from the [Avalanche Fuji faucet](https://core.app/tools/testnet-faucet/) (Fuji C-Chain).
3. Deploy the contracts and export their addresses and ABIs:

   ```bash
   npm run deploy:fuji
   npm run export:frontend
   npm run dev
   ```

4. In the app, select **Avalanche Fuji** in **Wallet & Network** and connect a Fuji wallet. Each member needs Fuji AVAX for gas and tZAR; claim tZAR from the app's demo-token faucet using each member's wallet.

The deployment is saved to `deployments/fuji.json`. Contract addresses are also available in **Wallet & Network**. Transactions can be checked on [Snowtrace Fuji](https://testnet.snowtrace.io). To use a different RPC or override frontend addresses, copy the relevant `VITE_*` settings from `.env.example` into `frontend/.env`. Public RPC endpoints may rate-limit history queries.

## Verification

- `npm test`: **34 Hardhat tests passed**, including a Solidity compile.
- `npm run build:frontend`: production frontend build succeeded.
- Fuji deployment and independent security audit: **not performed**.

## Repository layout

```text
contracts/    StokvelVault.sol, DemoToken.sol
scripts/      Local/Fuji deployment and frontend artifact export
deployments/  Per-network deployment records
test/         Hardhat contract tests
frontend/     React + TypeScript + Vite + Tailwind + viem app
docs/         Architecture, business model, demo script and security notes
```

Useful commands:

| Command | Purpose |
|---|---|
| `npm test` | Compile contracts and run Hardhat tests |
| `npm run compile` | Compile Solidity contracts |
| `npm run node` | Start the local Hardhat chain |
| `npm run deploy:local` | Deploy contracts to the local chain |
| `npm run deploy:fuji` | Deploy contracts to Avalanche Fuji |
| `npm run export:frontend` | Export compiled ABIs and deployment addresses |
| `npm run dev` | Start the frontend development server |
| `npm run build:frontend` | Build the frontend for production |

`viaIR` is enabled in `hardhat.config.ts` to support contract compilation.
