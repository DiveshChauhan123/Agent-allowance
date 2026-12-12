import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import { rpc } from "@stellar/stellar-sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const PORT = Number(process.env.API_PORT || 4020);
const RPC_URL = process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const CONTRACT_ID = process.env.AGENT_ALLOWANCE_CONTRACT_ID || "";
const USDC_TOKEN_ID = process.env.USDC_TOKEN_CONTRACT_ID || "";
const PAYEE_PUBLIC_KEY = process.env.PAYEE_PUBLIC_KEY || "";

const server = new rpc.Server(RPC_URL);
const usedTxHashes = new Set<string>();

interface RejectionRecord {
  id: string;
  timestamp: string;
  endpoint: string;
  agent: string;
  payee: string;
  amountUsdc: string;
  errorName: string;
  code?: number;
}

const rejections: RejectionRecord[] = [];

const app = express();
app.use(express.json());

app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Payment-Tx");
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, contractId: CONTRACT_ID, network: "stellar:testnet" });
});

app.get("/api/rejections", (_req, res) => {
  res.json({ rejections });
});

app.post("/api/rejections", (req, res) => {
  const { endpoint, agent, payee, amountUsdc, errorName, code } = req.body ?? {};
  const record: RejectionRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    endpoint: String(endpoint ?? "unknown"),
    agent: String(agent ?? ""),
    payee: String(payee ?? ""),
    amountUsdc: String(amountUsdc ?? "0"),
    errorName: String(errorName ?? "UnknownError"),
    code: typeof code === "number" ? code : undefined,
  };
  rejections.unshift(record);
  if (rejections.length > 50) rejections.pop();
  res.status(201).json(record);
});

function x402Paywall(amountStroops: bigint, amountUsdc: string, description: string) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const txHash = req.header("X-Payment-Tx");
    if (!txHash) {
      res.status(402).json({
        error: "Payment Required",
        x402Version: 2,
        paymentRequirements: {
          scheme: "soroban-agent-allowance",
          network: "stellar:testnet",
          contractId: CONTRACT_ID,
          asset: USDC_TOKEN_ID,
          payTo: PAYEE_PUBLIC_KEY,
          amountStroops: amountStroops.toString(),
          amountUsdc,
          description,
        },
      });
      return;
    }

    if (usedTxHashes.has(txHash)) {
      res.status(402).json({ error: "Payment tx already redeemed", txHash });
      return;
    }

    try {
      const txStatus = await server.getTransaction(txHash);
      if (txStatus.status !== "SUCCESS") {
        res.status(402).json({ error: "Payment tx not confirmed on Stellar Testnet", status: txStatus.status });
        return;
      }
      usedTxHashes.add(txHash);
      next();
    } catch (err) {
      res.status(502).json({
        error: "Failed to verify payment tx on Soroban RPC",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };
}

app.get(
  "/api/market-signal",
  x402Paywall(10_000_000n, "1.00", "AI market signal feed (1.00 USDC)"),
  (_req, res) => {
    res.json({
      signal: "BULLISH_SOROBAN_VELOCITY",
      confidence: 0.87,
      paidWith: "agent_allowance (Stellar Testnet)",
      timestamp: new Date().toISOString(),
    });
  }
);

app.get(
  "/api/deep-audit",
  x402Paywall(35_000_000n, "3.50", "Deep smart-contract audit report (3.50 USDC)"),
  (_req, res) => {
    res.json({
      report: "Full formal verification summary",
      timestamp: new Date().toISOString(),
    });
  }
);

app.listen(PORT, () => {
  console.log(`x402-style paywalled API listening on http://localhost:${PORT}`);
  console.log(`  Contract: ${CONTRACT_ID}`);
  console.log(`  Payee:    ${PAYEE_PUBLIC_KEY}`);
});
