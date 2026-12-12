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
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "";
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

export async function GET(req: NextRequest) {
  if (!CONTRACT_ID) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_CONTRACT_ID is not configured" },
      { status: 500 }
    );
  }

  const agentAddress =
    req.nextUrl.searchParams.get("agent") ||
    process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY ||
    "";

  const server = new rpc.Server(RPC_URL);

  // 1. Read current on-chain policy via simulation
  let policy: unknown = null;
  if (agentAddress) {
    try {
      const dummyKey = Keypair.random();
      const dummyAccount = await server.getAccount(
        process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY || dummyKey.publicKey()
      ).catch(() => null);

      if (dummyAccount) {
        const contract = new Contract(CONTRACT_ID);
        const tx = new TransactionBuilder(dummyAccount, {
          fee: "100",
          networkPassphrase: NETWORK_PASSPHRASE,
        })
          .addOperation(
            contract.call("get_policy", new Address(agentAddress).toScVal())
          )
          .setTimeout(30)
          .build();

        const sim = await server.simulateTransaction(tx);
        if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
          policy = serializeBigInt(scValToNative(sim.result.retval));
        }
      }
    } catch {
      // Policy may not exist yet
    }
  }

  // 2. Fetch recent contract events from Soroban RPC
  let events: Array<Record<string, unknown>> = [];
  try {
    const latest = await server.getLatestLedger();
    const startLedger = Math.max(1, latest.sequence - 15000);
    const resp = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
      limit: 30,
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
        let data: unknown = null;
        try {
          data = serializeBigInt(scValToNative(ev.value));
        } catch {
          data = ev.value.toXDR("base64");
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

  // 3. Fetch local x402 rejection log if agent server is running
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
    policy,
    events,
    rejections,
  });
}
