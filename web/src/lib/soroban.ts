import {
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import {
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";

export const RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE || Networks.TESTNET;
export const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || "";
export const USDC_TOKEN_ID = process.env.NEXT_PUBLIC_USDC_TOKEN_ID || "";

export async function connectFreighter(): Promise<string> {
  const conn = await isConnected();
  if (!conn.isConnected) {
    throw new Error("Freighter wallet extension is not installed or enabled.");
  }
  const access = await requestAccess();
  if (access.error) {
    throw new Error(access.error);
  }
  return access.address;
}

async function signAndSendWithFreighter(
  ownerAddress: string,
  operation: ReturnType<Contract["call"]>
): Promise<string> {
  const server = new rpc.Server(RPC_URL);
  const account = await server.getAccount(ownerAddress);

  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(tx);
  const signed = await signTransaction(prepared.toXDR(), {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: ownerAddress,
  });

  if (signed.error) {
    throw new Error(signed.error);
  }

  const signedTx = TransactionBuilder.fromXDR(
    signed.signedTxXdr,
    NETWORK_PASSPHRASE
  );
  const sendResp = await server.sendTransaction(signedTx);
  if (sendResp.status === "ERROR") {
    throw new Error(`Transaction rejected: ${JSON.stringify(sendResp)}`);
  }

  for (let i = 0; i < 30; i++) {
    const status = await server.getTransaction(sendResp.hash);
    if (status.status === "SUCCESS") return sendResp.hash;
    if (status.status === "FAILED") {
      throw new Error(`Transaction failed on-chain (${sendResp.hash})`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Timed out waiting for transaction ${sendResp.hash}`);
}

export function usdcToStroops(usdc: string): bigint {
  const num = Number(usdc);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error("Invalid USDC amount");
  }
  return BigInt(Math.round(num * 1e7));
}

export async function submitCreatePolicy(params: {
  owner: string;
  agent: string;
  perTxUsdc: string;
  dailyUsdc: string;
  expiryHours: number;
  allowlist: string[];
  depositUsdc: string;
}): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const expiry =
    params.expiryHours > 0
      ? BigInt(Math.floor(Date.now() / 1000) + params.expiryHours * 3600)
      : 0n;

  const op = contract.call(
    "create_policy",
    new Address(params.owner).toScVal(),
    new Address(params.agent).toScVal(),
    new Address(USDC_TOKEN_ID).toScVal(),
    nativeToScVal(usdcToStroops(params.perTxUsdc), { type: "i128" }),
    nativeToScVal(usdcToStroops(params.dailyUsdc), { type: "i128" }),
    nativeToScVal(expiry, { type: "u64" }),
    xdr.ScVal.scvVec(
      params.allowlist.filter(Boolean).map((a) => new Address(a.trim()).toScVal())
    ),
    nativeToScVal(usdcToStroops(params.depositUsdc), { type: "i128" })
  );

  return signAndSendWithFreighter(params.owner, op);
}

export async function submitUpdatePolicy(params: {
  owner: string;
  agent: string;
  perTxUsdc: string;
  dailyUsdc: string;
  expiryHours: number;
  allowlist: string[];
}): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const expiry =
    params.expiryHours > 0
      ? BigInt(Math.floor(Date.now() / 1000) + params.expiryHours * 3600)
      : 0n;

  const op = contract.call(
    "update_policy",
    new Address(params.agent).toScVal(),
    nativeToScVal(usdcToStroops(params.perTxUsdc), { type: "i128" }),
    nativeToScVal(usdcToStroops(params.dailyUsdc), { type: "i128" }),
    nativeToScVal(expiry, { type: "u64" }),
    xdr.ScVal.scvVec(
      params.allowlist.filter(Boolean).map((a) => new Address(a.trim()).toScVal())
    )
  );

  return signAndSendWithFreighter(params.owner, op);
}

export async function submitDeposit(params: {
  owner: string;
  agent: string;
  amountUsdc: string;
}): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const op = contract.call(
    "deposit",
    new Address(params.agent).toScVal(),
    nativeToScVal(usdcToStroops(params.amountUsdc), { type: "i128" })
  );
  return signAndSendWithFreighter(params.owner, op);
}

export async function submitRevoke(params: {
  owner: string;
  agent: string;
}): Promise<string> {
  const contract = new Contract(CONTRACT_ID);
  const op = contract.call("revoke", new Address(params.agent).toScVal());
  return signAndSendWithFreighter(params.owner, op);
}
