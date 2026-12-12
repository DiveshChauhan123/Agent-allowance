# AGENTS.md

Instructions for AI agents, automated reviewers, and judges working with **AgentAllowance**.

## Project Layout

- `contracts/agent_allowance/` — Soroban smart contract (`soroban-sdk` 30.0.0, `wasm32v1-none`)
- `scripts/seed.mjs` — Funds Testnet accounts via Friendbot, deploys Testnet USDC SAC + `agent_allowance`, creates sample policy, writes `.env` and `web/.env.local`
- `scripts/run-demo.mjs` — Single-command demo runner (seeds if needed, starts API server, runs agent demo)
- `agent/` — Local x402-style HTTP 402 paywalled Express server + TypeScript agent client
- `web/` — Next.js App Router dashboard with Freighter wallet integration and `/api/events`

## Common Commands

```bash
# Run Soroban contract unit tests
cd contracts/agent_allowance && cargo test

# Build optimized WASM (requires stellar-cli v30.0.0+)
cd contracts/agent_allowance && stellar contract build

# Seed fresh Testnet deployment & sample policy
npm run seed

# One-command end-to-end demo (1 allowed payment + 1 blocked payment)
npm run demo

# Run web dashboard (http://localhost:3000)
npm run web:dev

# Typecheck TypeScript packages
npm --prefix agent run typecheck
npm --prefix web run typecheck
```

## Security Rules

- Never commit `.env`, `web/.env.local`, or secret keys (`S...`). Only `.env.example` is tracked.
- All contract rules (`per_tx_cap`, `daily_cap`, `expiry`, `allowlist`, `revoked`, `balance`) are enforced on-chain in `contracts/agent_allowance/src/lib.rs`.
