import {
  Address,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

export const ALLOWANCE_ERRORS: Record<number, string> = {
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

export function decodeContractError(err: unknown): { code?: number; name: string; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/Error\(Contract,\s*#(\d+)\)/);
  if (match) {
    const code = Number(match[1]);
    return {
      code,
      name: ALLOWANCE_ERRORS[code] ?? `ContractError#${code}`,
      message: msg,
    };
  }
  return { name: "TransactionError", message: msg };
}

export type PayResult =
  | { ok: true; txHash: string; remainingBalance: string }
  | { ok: false; code?: number; errorName: string; message: string };

export async function executeAgentPayment(params: {
  rpcUrl: string;
  networkPassphrase: string;
  contractId: string;
  agentKeypair: Keypair;
  payeePublicKey: string;
  amountStroops: bigint;
}): Promise<PayResult> {
  const { rpcUrl, networkPassphrase, contractId, agentKeypair, payeePublicKey, amountStroops } = params;
  const server = new rpc.Server(rpcUrl);
  const contract = new Contract(contractId);

  try {
    const account = await server.getAccount(agentKeypair.publicKey());
    const op = contract.call(
      "pay",
      new Address(agentKeypair.publicKey()).toScVal(),
      new Address(payeePublicKey).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" })
    );

    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase,
    })
      .addOperation(op)
      .setTimeout(60)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      const decoded = decodeContractError(sim.error);
      return { ok: false, code: decoded.code, errorName: decoded.name, message: decoded.message };
    }

    const prepared = rpc.assembleTransaction(tx, sim).build();
    prepared.sign(agentKeypair);

    const sendResp = await server.sendTransaction(prepared);
    if (sendResp.status === "ERROR") {
      const decoded = decodeContractError(JSON.stringify(sendResp));
      return { ok: false, code: decoded.code, errorName: decoded.name, message: decoded.message };
    }

    for (let i = 0; i < 30; i++) {
      const status = await server.getTransaction(sendResp.hash);
      if (status.status === "SUCCESS") {
        const remaining = status.returnValue ? String(scValToNative(status.returnValue)) : "unknown";
        return { ok: true, txHash: sendResp.hash, remainingBalance: remaining };
      }
      if (status.status === "FAILED") {
        const decoded = decodeContractError(JSON.stringify(status));
        return { ok: false, code: decoded.code, errorName: decoded.name, message: decoded.message };
      }
      await new Promise((r) => setTimeout(r, 1500));
    }

    return { ok: false, errorName: "Timeout", message: `Timed out waiting for tx ${sendResp.hash}` };
  } catch (err) {
    const decoded = decodeContractError(err);
    return { ok: false, code: decoded.code, errorName: decoded.name, message: decoded.message };
  }
}
