<div align="center">

<img src="docs/assets/logo.svg" alt="AgentAllowance Logo" width="88" height="88" />

# AgentAllowance

**Give your AI agent a budget, not your wallet.**  
On-chain spending-policy layer that lets humans safely delegate a USDC budget to AI agents on **Stellar Soroban**.

[![Stellar Testnet](https://img.shields.io/badge/Network-Stellar%20Testnet-blue)](https://stellar.expert/explorer/testnet/contract/CAVJIX55RHDJ7FBYZLE6XVZ3YHXFAHAKZWQJFKDIWGNPI5EUG4EMC42P)
[![Soroban SDK](https://img.shields.io/badge/Soroban%20SDK-v30.0.0-purple)](contracts/agent_allowance/src/lib.rs)
[![Protocol](https://img.shields.io/badge/Protocol-x402%20HTTP%20402-emerald)](agent/src/server.ts)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[**Launch Live App**](https://agent-allowance-two.vercel.app/) &nbsp;|&nbsp;
[**30-Second Judge Guide**](#how-to-run-one-command) &nbsp;|&nbsp;
[**Verify On-Chain Evidence**](#deployed-stellar-testnet-artifacts) &nbsp;|&nbsp;
[**Testnet Manifest**](config/testnet.manifest.json) &nbsp;|&nbsp;
[**Screenshots**](#web-app-lighthouse-scores--screenshots)

</div>

> **Public Stellar Testnet deployment Â· Unaudited Â· Test assets only.** Read [Known Limitations & Honest Notes](#known-limitations--honest-notes) before relying on any claim below.

---

## The Problem

Autonomous AI agents increasingly need to pay for APIs, market feeds, and compute on demand (e.g., via HTTP `402 Payment Required` / x402). Today, builders face an unsafe binary choice:
- **Give the agent a hot wallet keypair (`S...`):** A single prompt injection, hallucinated loop, or malicious API response can drain the entire wallet.
- **Keep a human in the loop for every request:** Breaks autonomous workflows and real-time machine-to-machine payments.

Off-chain prompt instructions ("never spend more than $5") are **not** securityâ€”the blockchain will still execute whatever the agent signs.

## How AgentAllowance Solves It

**AgentAllowance** separates **custody** (your wallet) from **execution** (the agent's keypair) using a **Soroban smart contract** (`agent_allowance`) that enforces hard spending rules on-chain:
- **Policy-Scoped Vault:** You deposit USDC into the contract for a specific agent address, with a **per-tx cap**, **daily cap** (auto-resets every 24h UTC), **expiry timestamp**, and **payee allowlist**.
- **Isolated Agent Keypair:** The agent only signs `pay(agent, payee, amount)`â€”it cannot withdraw, change rules, or touch funds outside its policy.
- **Atomic On-Chain Guardrails:** Any out-of-policy call reverts atomically with a typed `AllowanceError` (`#1`â€“`#12`) before any token transfer occurs.
- **Instant Kill Switch:** Calling `revoke()` freezes the agent immediately and refunds all remaining USDC back to your wallet in the same transaction.

## Why Stellar?

- **Sub-Cent Fees for Micro-Payments:** Autonomous x402 API calls are often \$0.10â€“\$2.00; Stellar's fraction-of-a-cent fees make frequent agent payments economical where high-gas L1s would cost more than the API call itself.
- **~5-Second Finality:** Agents receive `HTTP 402`, settle on-chain, and retry with `X-Payment-Tx` in seconds without waiting for long block confirmations.
- **Native USDC via SAC (SEP-41):** Stellar Asset Contracts give deterministic, USD-denominated budgets without wrapped-token bridge risk.
- **Soroban Atomic Reverts & Typed Errors:** Failed policy checks roll back state cleanly and surface exact `AllowanceError` codes (`ExceedsPerTxCap`, `PayeeNotAllowed`, `PolicyRevoked`) to both the agent and dashboard.

## AgentAllowance in 30 Seconds

| Without AgentAllowance | With AgentAllowance |
| :--- | :--- |
| Agent holds your hot wallet keypair (`S...`) | Agent has its own keypair that can **only** call `pay()` |
| One prompt injection or bug can drain 100% of funds | **Per-tx cap** & **daily cap** (UTC 24h auto-reset) enforced on-chain |
| Agent can send funds to any arbitrary address | **Payee allowlist** blocks unapproved destinations atomically |
| Must manually sweep funds to stop an agent | **One-click `revoke()`** freezes the agent and refunds remaining USDC |

---

## Architecture

```mermaid
flowchart LR
  H["Human Owner (Freighter / Keypair)"] -->|"create_policy / deposit / update_policy / revoke"| C["Soroban Contract: agent_allowance (Testnet)"]
  A["AI Agent (TypeScript)"] -->|"1. GET /api/market-signal or /api/deep-audit"| S["Local x402-Style Paywalled API"]
  S -->|"2. HTTP 402 Payment Required (payee, amount, asset)"| A
  A -->|"3. pay(agent, payee, amount)"| C
  C -->|"4a. Rules pass -> token::Client::transfer + PaymentExecuted event"| P["Payee Address"]
  C -->|"4b. Rule fails -> Err(AllowanceError) atomic revert"| A
  A -->|"5. Retry with X-Payment-Tx: <txHash>"| S
  S -->|"6. Verify tx on Soroban RPC -> 200 OK"| A
  W["Next.js Dashboard"] -->|"Read policy & getEvents + send owner tx"| C
```

---

## Deployed Stellar Testnet Artifacts

Machine-readable manifest: [`config/testnet.manifest.json`](config/testnet.manifest.json)

| Artifact | ID / Hash | Explorer |
| :--- | :--- | :--- |
| **`agent_allowance` Contract** | `CAVJIX55RHDJ7FBYZLE6XVZ3YHXFAHAKZWQJFKDIWGNPI5EUG4EMC42P` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CAVJIX55RHDJ7FBYZLE6XVZ3YHXFAHAKZWQJFKDIWGNPI5EUG4EMC42P) |
| **Testnet USDC SAC** | `CBHDFXTIJ73GGNMNXUHMTSVB4V6VRQG7LQEHBMAOCUNZ2P3FCWDWFRRM` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBHDFXTIJ73GGNMNXUHMTSVB4V6VRQG7LQEHBMAOCUNZ2P3FCWDWFRRM) |
| **USDC SAC Deploy Tx** | `cf4f890067b87c581811408a1477315b3a4b7020a93ae3a8c079cda69f4e8ef2` | [Ledger 6209666](https://stellar.expert/explorer/testnet/tx/cf4f890067b87c581811408a1477315b3a4b7020a93ae3a8c079cda69f4e8ef2) |
| **WASM Upload Tx** | `5c134291f99b09081524b386d6dd575d5bf1c0129b4da98556d58d0923843184` | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/5c134291f99b09081524b386d6dd575d5bf1c0129b4da98556d58d0923843184) |
| **Contract Deploy Tx** | `89c7904f4e91f4814e541843294eec03e24d7570d2f7121a0c354e367afca86c` | [Ledger 6209668](https://stellar.expert/explorer/testnet/tx/89c7904f4e91f4814e541843294eec03e24d7570d2f7121a0c354e367afca86c) |
| **Sample `create_policy` Tx** | `5068dfef01de7c5d8786bb07e4fded54bd98e04f5b37d89313110fc08b992ba1` | [Ledger 6209669](https://stellar.expert/explorer/testnet/tx/5068dfef01de7c5d8786bb07e4fded54bd98e04f5b37d89313110fc08b992ba1) |
| **Allowed `pay()` Tx (1.00 USDC)** | `72f46d5f068003b62df310cac369e897c7af52dc50f4f1b1d8511810407e736c` | [Ledger 6209720](https://stellar.expert/explorer/testnet/tx/72f46d5f068003b62df310cac369e897c7af52dc50f4f1b1d8511810407e736c) |
| **Owner USDC Transfer (50.00 USDC)** | `bc604d169bf354561aa2cce2f76e34b1307e66a0a5a6d9a76d108d761facbf4b` | [Ledger 6431710](https://stellar.expert/explorer/testnet/tx/bc604d169bf354561aa2cce2f76e34b1307e66a0a5a6d9a76d108d761facbf4b) |

---

## How to Run (One Command)

Prerequisites: Node.js 20+ (tested on v24.21.0). For building/testing the Rust contract: Rust (`wasm32v1-none`) and `stellar-cli` v30+.

```bash
# 1. Install dependencies
npm install && npm --prefix agent install && npm --prefix web install

# 2. Run the end-to-end demo (auto-seeds Stellar Testnet if .env is missing,
#    starts the x402-style API server, runs 1 allowed payment + 1 blocked payment)
npm run demo
```

### Beginner Guide: How to Make Real Stellar Testnet Transactions

#### Option 1 â€” Fastest (No Browser Wallet Needed, 30 Seconds)
1. **Run the CLI demo first:** `npm run demo` automatically creates `.env` and `web/.env.local`, funds fresh Stellar Testnet accounts via Friendbot, deploys/seeds the contracts, and executes real `create_policy` + `pay()` transactions on Stellar Testnet.
2. **Start the Web App:** Run `npm run web:dev` and open `http://localhost:3000/simulator`.
3. Ensure **Demo Mode** in the top bar is **OFF**, then click **Run Valid Payment** (1.00 USDC), **Run Over-Limit Payment**, or **Run Non-Allowlisted Payee**. Each click runs against `soroban-testnet.stellar.org` and returns a live **Stellar Expert** link for real on-chain transactions.

#### Option 2 â€” Sign Owner Transactions with Freighter Wallet
1. Install the **Freighter** browser extension and switch it to **Testnet** (**Settings â†’ Network â†’ Testnet**).
2. In Freighter, choose **Import Wallet (Secret Key)** and paste `OWNER_SECRET_KEY` from your generated `web/.env.local` (that account is already funded with Testnet XLM and Testnet USDC).
3. Open `http://localhost:3000`, click **Connect Wallet â†’ Freighter (Stellar)**, and approve.
4. Use **Agents** (`/agents`) or **Policy Builder** (`/policy/new` / `/policy/[id]`) to sign real `create_policy`, `update_policy`, and `revoke` transactions on Testnet.

To launch the **Web Dashboard**:

```bash
npm run web:dev
# Open http://localhost:3000
```

To run **Soroban Contract Unit Tests**:

```bash
cd contracts/agent_allowance
cargo test
```

### Environment Variables (No Secrets)

`npm run demo` (via `scripts/seed.mjs`) automatically generates `.env` and `web/.env.local` with fresh Testnet accounts if they do not exist. See [`.env.example`](.env.example) for all variables:

| Variable | Description |
| :--- | :--- |
| `STELLAR_NETWORK` | `testnet` |
| `STELLAR_RPC_URL` | `https://soroban-testnet.stellar.org` |
| `STELLAR_HORIZON_URL` | `https://horizon-testnet.stellar.org` |
| `STELLAR_NETWORK_PASSPHRASE` | `"Test SDF Network ; September 2015"` |
| `AGENT_ALLOWANCE_CONTRACT_ID` / `NEXT_PUBLIC_CONTRACT_ID` | Deployed Soroban `agent_allowance` contract ID |
| `USDC_TOKEN_CONTRACT_ID` / `NEXT_PUBLIC_USDC_TOKEN_ID` | Testnet USDC SAC contract ID |
| `API_PORT` | Local x402 Express API port (default `4020`) |

---

## Known Limitations & Honest Notes

- **Local x402-style API**: The demo uses a self-contained Express server (`agent/src/server.ts`) implementing HTTP `402 Payment Required` challenges and on-chain Soroban RPC tx verification (`X-Payment-Tx`), rather than relying on an external x402 facilitator, so judges can run everything locally without external API keys.
- **Testnet USDC SAC**: `scripts/seed.mjs` creates and funds a fresh Testnet `USDC` Stellar Asset Contract via Friendbot so seeding requires zero manual faucet steps. The contract itself works with any SEP-41 / SAC token address.
- **Soroban Atomic Reverts**: When `pay()` rejects a transaction (e.g., `ExceedsPerTxCap`), Soroban atomically rolls back state and events for that invocation. The contract returns typed `AllowanceError` codes (`#1`â€“`#12`), and the agent/dashboard logs rejected attempts alongside committed `getEvents` history.
- **Price Oracle Stretch**: Optional USD-denominated oracle checks (Reflector/Pyth) for non-USDC assets are not yet implemented.
- **Demo Mode & Mainnet Toggle**: The web app includes a **Demo Mode** toggle that displays clearly labeled recorded Testnet data when toggled on, and a **Mainnet** selector in Settings (the contract is currently deployed on Stellar Testnet only).

---

## Roadmap

1. **Reflector / Pyth Oracle Integration**: Allow policies to set USD-denominated caps for non-USDC Stellar assets (XLM, EURC, PYUSD).
2. **Full `@x402/stellar` Facilitator Mode**: Support delegated Soroban auth-entry signing with fee sponsorship.
3. **Multi-Agent Sub-Policies**: Per-endpoint or per-category budgets under a single owner vault.

---

## Web App Lighthouse Scores & Screenshots

Measured against the production Next.js build (`npm --prefix web run start`) using headless Chrome Lighthouse:

| Route | Performance | Accessibility | Best Practices | SEO |
| :--- | :---: | :---: | :---: | :---: |
| `/` (Landing) | 74 | 96 | 96 | 100 |
| `/dashboard` (Overview) | 74 | 94 | 96 | 100 |

### Page Screenshots

#### Landing (`/`)
![Landing Page](docs/screenshots/landing.png)

#### Dashboard Overview (`/dashboard`)
![Dashboard Overview](docs/screenshots/dashboard.png)

#### Delegated Agents (`/agents`)
![Agents Page](docs/screenshots/agents.png)

#### Policy Builder (`/policy/new` & `/policy/[id]`)
![Policy Builder](docs/screenshots/policy-builder.png)

#### Activity Feed (`/activity`)
![Activity Feed](docs/screenshots/activity.png)

#### Demo Simulator (`/simulator`)
![Demo Simulator](docs/screenshots/simulator.png)

#### Settings (`/settings`)
![Settings Page](docs/screenshots/settings.png)

