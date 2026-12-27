import { NextRequest, NextResponse } from "next/server";
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";

const RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE || Networks.TESTNET;
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "";
const AGENT_SECRET_KEY = process.env.AGENT_SECRET_KEY || "";
const PAYEE_PUBLIC_KEY = process.env.NEXT_PUBLIC_PAYEE_PUBLIC_KEY || "";

const ERROR_NAMES: Record<number, string> = {
  1: "PolicyAlreadyExists",
  2: "PolicyNotFound",
  3: "Unauthorized",
  4: "PolicyRevoked",
  5: "PolicyExpired",
  6: "InvalidAmount",
  7: "InvalidPolicy",
  8: "ExceedsPerTxCap",
  9: "ExceedsDailyCap",
  10: "PayeeNotAllowed",
  11: "InsufficientBalance",
  12: "Overflow",
};

function extractErrorCode(errStr: string): { code?: number; name?: string } {
  const match = errStr.match(/Error\(Contract,\s*#(\d+)\)/);
  if (match) {
    const code = Number(match[1]);
    return { code, name: ERROR_NAMES[code] || `ContractError#${code}` };
  }
  return {};
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      scenario?: "valid" | "over_limit" | "bad_payee";
    };
    const scenario = body.scenario || "valid";

    if (!CONTRACT_ID || !AGENT_SECRET_KEY || !PAYEE_PUBLIC_KEY) {
      return NextResponse.json(
        { error: "Server testnet keys not configured. Use Demo Mode." },
        { status: 400 }
      );
    }

    const agentKp = Keypair.fromSecret(AGENT_SECRET_KEY);
    const server = new rpc.Server(RPC_URL);
    const account = await server.getAccount(agentKp.publicKey());

    const amountUsdc = scenario === "over_limit" ? "3.50" : "1.00";
    const amountStroops = scenario === "over_limit" ? 35_000_000n : 10_000_000n;
    const targetPayee =
      scenario === "bad_payee"
        ? Keypair.random().publicKey()
        : PAYEE_PUBLIC_KEY;

    const contract = new Contract(CONTRACT_ID);
    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(
        contract.call(
          "pay",
          new Address(agentKp.publicKey()).toScVal(),
          new Address(targetPayee).toScVal(),
          nativeToScVal(amountStroops, { type: "i128" })
        )
      )
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      const errText = "error" in sim ? String(sim.error) : "Simulation failed";
      const parsed = extractErrorCode(errText);
      return NextResponse.json({
        scenario,
        allowed: false,
        errorName: parsed.name || "AllowanceError",
        errorCode: parsed.code,
        message: parsed.name
          ? `Soroban contract reverted atomically with ${parsed.name} (#${parsed.code})`
          : errText,
        amountUsdc,
        payee: targetPayee,
        timestamp: new Date().toISOString(),
        isDemoData: false,
      });
    }

    const prepared = rpc.assembleTransaction(tx, sim).build();
    prepared.sign(agentKp);
    const sendResp = await server.sendTransaction(prepared);

    if (sendResp.status === "ERROR") {
      return NextResponse.json({
        scenario,
        allowed: false,
        errorName: "TransactionRejected",
        message: `RPC rejected transaction: ${sendResp.status}`,
        amountUsdc,
        payee: targetPayee,
        timestamp: new Date().toISOString(),
        isDemoData: false,
      });
    }

    for (let i = 0; i < 20; i++) {
      const status = await server.getTransaction(sendResp.hash);
      if (status.status === "SUCCESS") {
        return NextResponse.json({
          scenario,
          allowed: true,
          txHash: sendResp.hash,
          message: `On-chain pay(${amountUsdc} USDC) confirmed in ledger.`,
          amountUsdc,
          payee: targetPayee,
          timestamp: new Date().toISOString(),
          isDemoData: false,
          explorerUrl: `https://stellar.expert/explorer/testnet/tx/${sendResp.hash}`,
        });
      }
      if (status.status === "FAILED") {
        return NextResponse.json({
          scenario,
          allowed: false,
          txHash: sendResp.hash,
          errorName: "OnChainFailure",
          message: `Transaction failed on-chain (${sendResp.hash})`,
          amountUsdc,
          payee: targetPayee,
          timestamp: new Date().toISOString(),
          isDemoData: false,
        });
      }
      await new Promise((r) => setTimeout(r, 1200));
    }

    return NextResponse.json({
      scenario,
      allowed: true,
      txHash: sendResp.hash,
      message: `Transaction submitted (${sendResp.hash}); confirmation pending.`,
      amountUsdc,
      payee: targetPayee,
      timestamp: new Date().toISOString(),
      isDemoData: false,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${sendResp.hash}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
