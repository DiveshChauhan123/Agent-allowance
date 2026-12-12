import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Keypair, Networks } from "@stellar/stellar-sdk";
import { executeAgentPayment } from "./stellar.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const API_BASE = `http://localhost:${process.env.API_PORT || 4020}`;
const RPC_URL = process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = process.env.STELLAR_NETWORK_PASSPHRASE || Networks.TESTNET;
const CONTRACT_ID = process.env.AGENT_ALLOWANCE_CONTRACT_ID || "";
const AGENT_SECRET = process.env.AGENT_SECRET_KEY || "";

if (!CONTRACT_ID || !AGENT_SECRET) {
  console.error("Missing AGENT_ALLOWANCE_CONTRACT_ID or AGENT_SECRET_KEY in .env. Run 'npm run seed' first.");
  process.exit(1);
}

const agentKeypair = Keypair.fromSecret(AGENT_SECRET);

async function callPaywalledEndpoint(endpoint: string) {
  console.log(`\n[Agent] Requesting ${API_BASE}${endpoint} ...`);
  const initialRes = await fetch(`${API_BASE}${endpoint}`);

  if (initialRes.status !== 402) {
    console.log(`[Agent] Unexpected status ${initialRes.status}:`, await initialRes.text());
    return;
  }

  const challenge = (await initialRes.json()) as {
    paymentRequirements: {
      payTo: string;
      amountStroops: string;
      amountUsdc: string;
      description: string;
    };
  };

  const { payTo, amountStroops, amountUsdc, description } = challenge.paymentRequirements;
  console.log(`[Agent] Received HTTP 402 Payment Required: ${amountUsdc} USDC (${description})`);
  console.log(`[Agent] Invoking agent_allowance::pay() on Stellar Testnet...`);

  const payResult = await executeAgentPayment({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    contractId: CONTRACT_ID,
    agentKeypair,
    payeePublicKey: payTo,
    amountStroops: BigInt(amountStroops),
  });

  if (!payResult.ok) {
    console.log(
      `[Agent] BLOCKED by on-chain spending policy! Error: ${payResult.errorName}` +
        (payResult.code ? ` (#${payResult.code})` : "")
    );
    await fetch(`${API_BASE}/api/rejections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint,
        agent: agentKeypair.publicKey(),
        payee: payTo,
        amountUsdc,
        errorName: payResult.errorName,
        code: payResult.code,
      }),
    }).catch(() => {});
    return;
  }

  console.log(`[Agent] Payment confirmed! Tx Hash: ${payResult.txHash}`);
  console.log(`[Agent] Remaining contract allowance: ${(Number(payResult.remainingBalance) / 1e7).toFixed(2)} USDC`);

  const paidRes = await fetch(`${API_BASE}${endpoint}`, {
    headers: { "X-Payment-Tx": payResult.txHash },
  });
  const payload = await paidRes.json();
  console.log(`[Agent] Unlocked API response (${paidRes.status}):`, JSON.stringify(payload));
}

async function main() {
  console.log("=== AgentAllowance x402-Style Demo ===");
  console.log(`Agent:    ${agentKeypair.publicKey()}`);
  console.log(`Contract: ${CONTRACT_ID}`);

  // 1. Allowed payment (1.00 USDC <= 2.00 USDC per-tx cap)
  await callPaywalledEndpoint("/api/market-signal");

  // 2. Blocked payment (3.50 USDC > 2.00 USDC per-tx cap)
  await callPaywalledEndpoint("/api/deep-audit");

  console.log("\n=== Demo Complete ===");
}

main().catch((err) => {
  console.error("Agent demo failed:", err);
  process.exit(1);
});
