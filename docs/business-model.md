# Stokvel Vault: Business Model

> Prototype for Avalanche Uncharted (Johannesburg). Test tokens only. No real money is charged or held.

**Promise:** *"Your stokvel's money. Your group's rules. Everyone can verify."*

## Target customers
- Community stokvels (grocery, burial, savings and rotating "round" stokvels)
- Savings clubs and informal savings groups, including diaspora groups whose members live in different cities
- Community organisations and cooperatives that pool member money
- Group treasurers who want to *prove* their records instead of being trusted on word alone

## Problems solved
| Problem | How Stokvel Vault addresses it |
|---|---|
| Unclear contribution records | Every contribution is an on-chain transfer, tracked per member and emitted as an event |
| Disputes over balances | The group balance is held by the contract and readable by anyone |
| Dependence on one treasurer | Funds sit in the contract. No individual can withdraw them |
| Unclear payout approval | Approval threshold is set at group creation and enforced by the contract |
| Hard to verify group activity | Full history is public contract events with explorer links |

## Existing alternatives (research notes)
Claims below are limited to what public sources state. We have **not** audited these products.

- **StokFella** (Pluritone, South Africa). Mobile and web app for managing stokvel payments, claims, meetings and member communication. Press coverage describes a model where claims or withdrawals need approval from the stokvel's executives (three, per a 2022 Sowetan interview) before payment is processed, and the company markets "100% transparency" to members. A 2020-era article describes subscription fees after an initial free period. *Takeaway: approval workflows and transparency already exist in a polished, locally adopted product. Stokvel Vault does not claim to be first at either.* Sources: howwemadeitinafrica.com, sowetan.co.za (2022-09-28), apps.apple.com listing.
- **Franc** (investment-oriented stokvel app, per a 2020 Mail & Guardian article). Focus is pooled investment in funds rather than rule-enforced payouts.
- **Bank savings / group accounts.** Regulated, familiar, deposit-protected where applicable. Rules are typically the bank's, not the group's, and members rely on the account holder(s) and bank statements.
- **WhatsApp groups, paper ledgers, spreadsheets.** Free and universal; the record is only as trustworthy as whoever maintains it and is easy to dispute or alter.

## How Stokvel Vault differs (honestly)
The difference is **who you have to trust**, not a longer feature list:
1. **Rules enforced by code, not by an operator.** In a conventional app, approvals are enforced by the provider's servers and admins; members trust the provider. Here the approval threshold is enforced by a public contract nobody (including us) can override.
2. **Independently verifiable records.** Any member can check balances, contributions and approvals on a public explorer without our app or permission.
3. **Portable records.** History lives on a public chain and survives the app provider shutting down.
4. **Group-configured rules** (threshold %, membership caps, rotating vs vote-based payouts) recorded on-chain at creation.

**Real trade-offs we must be upfront about:** wallets and gas are unfamiliar to many stokvel members; on-chain data is public (pseudonymous addresses); lost keys mean lost access; ZAR on/off-ramps, KYC and regulatory treatment (stokvels, financial-services and crypto-asset rules in South Africa) must be properly assessed before any real-money version. Incumbents have distribution and trust we don't.

## Business model (proposed, not implemented)
- **Free basic group:** create a group, contribute, vote, execute. Core verification is never paywalled.
- **Premium group administration:** reminders, member onboarding flows, multi-group dashboards, role management.
- **Paid reporting and reconciliation:** exportable statements, audit packs for cooperatives and funders.
- **White-label community savings tools:** branded deployments for cooperatives, churches, NGOs.
- **Partnerships:** community organisations, cooperatives and, later, regulated on/off-ramp providers for ZAR-backed stablecoins.

Nothing in this prototype charges fees. A production version would require legal review first.
