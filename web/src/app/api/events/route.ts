import { NextRequest, NextResponse } from "next/server";
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE || Networks.TESTNET;
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "CAVJIX55RHDJ7FBYZLE6XVZ3YHXFAHAKZWQJFKDIWGNPI5EUG4EMC42P";
const USDC_TOKEN_ID = process.env.NEXT_PUBLIC_USDC_TOKEN_ID || "CBHDFXTIJ73GGNMNXUHMTSVB4V6VRQG7LQEHBMAOCUNZ2P3FCWDWFRRM";
const API_PORT = process.env.API_PORT || "4020";

function serializeBigInt(obj: unknown): unknown {
  if (typeof obj === "bigint") return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInt);
  if (obj && typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = serializeBigInt(v);
    }
    return out;
  }
  return obj;
}

async function simulateRead(
  server: rpc.Server,
  sourceAccount: Awaited<ReturnType<rpc.Server["getAccount"]>>,
  contractId: string,
  method: string,
  args: ReturnType<Address["toScVal"]>[]
): Promise<unknown | null> {
  try {
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(sourceAccount, {
      fee: "100",
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
      return serializeBigInt(scValToNative(sim.result.retval));
    }
  } catch {
    // ignore missing policy / balance
  }
  return null;
}

export async function GET(req: NextRequest) {
  if (!CONTRACT_ID) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_CONTRACT_ID is not configured" },
      { status: 500 }
    );
  }

  const singleAgent =
    req.nextUrl.searchParams.get("agent") ||
    process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY ||
    "";
  const agentsParam = req.nextUrl.searchParams.get("agents");
  const ownerAddress =
    req.nextUrl.searchParams.get("owner") ||
    process.env.OWNER_PUBLIC_KEY ||
    "";

  const agentList = agentsParam
    ? agentsParam.split(",").map((s) => s.trim()).filter(Boolean)
    : singleAgent
    ? [singleAgent]
    : [];

  const server = new rpc.Server(RPC_URL);

  let sourceAccount: Awaited<ReturnType<rpc.Server["getAccount"]>> | null = null;
  const fallbackKey =
    process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY || Keypair.random().publicKey();
  try {
    sourceAccount = await server.getAccount(fallbackKey);
  } catch {
    sourceAccount = null;
  }

  const policies: Record<string, unknown> = {};
  if (sourceAccount) {
    await Promise.all(
      agentList.map(async (addr) => {
        const res = await simulateRead(
          server,
          sourceAccount!,
          CONTRACT_ID,
          "get_policy",
          [new Address(addr).toScVal()]
        );
        if (res) policies[addr] = res;
      })
    );
  }

  let walletUsdcBalance: string | null = null;
  if (sourceAccount && ownerAddress && USDC_TOKEN_ID) {
    const bal = await simulateRead(
      server,
      sourceAccount,
      USDC_TOKEN_ID,
      "balance",
      [new Address(ownerAddress).toScVal()]
    );
    if (bal !== null && bal !== undefined) {
      walletUsdcBalance = String(bal);
    }
  }

  let events: Array<Record<string, unknown>> = [];
  try {
    const latest = await server.getLatestLedger();
    const startLedger = Math.max(1, latest.sequence - 15000);
    const resp = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
      limit: 50,
    });

    events = (resp.events || [])
      .map((ev) => {
        const topics = ev.topic.map((t) => {
          try {
            return String(scValToNative(t));
          } catch {
            return t.toXDR("base64");
          }
        });
        let data: Record<string, unknown> | null = null;
        try {
          const parsed = serializeBigInt(scValToNative(ev.value));
          data =
            parsed && typeof parsed === "object"
              ? (parsed as Record<string, unknown>)
              : { value: parsed };
        } catch {
          data = { raw: ev.value.toXDR("base64") };
        }
        return {
          id: ev.id,
          type: topics[1] || topics[0] || "event",
          topics,
          data,
          txHash: ev.txHash,
          ledger: ev.ledger,
          timestamp: ev.ledgerClosedAt,
          status: "ON_CHAIN",
        };
      })
      .reverse();
  } catch {
    // RPC getEvents may fail if ledger window is empty
  }

  let rejections: Array<Record<string, unknown>> = [];
  try {
    const rejRes = await fetch(`http://localhost:${API_PORT}/api/rejections`, {
      cache: "no-store",
    });
    if (rejRes.ok) {
      const json = (await rejRes.json()) as {
        rejections?: Array<Record<string, unknown>>;
      };
      rejections = (json.rejections || []).map((r) => ({
        ...r,
        status: "BLOCKED",
      }));
    }
  } catch {
    // Local API server not running; ignore
  }

  return NextResponse.json({
    contractId: CONTRACT_ID,
    policy: singleAgent ? policies[singleAgent] ?? null : null,
    policies,
    walletUsdcBalance,
    events,
    rejections,
  });
}

