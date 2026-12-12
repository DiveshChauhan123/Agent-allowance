import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  Horizon,
} from "@stellar/stellar-sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const RPC_URL = process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";
const HORIZON_URL = process.env.STELLAR_HORIZON_URL || "https://horizon-testnet.stellar.org";
const NETWORK_PASSPHRASE = Networks.TESTNET;
const WASM_PATH = path.join(
  ROOT,
  "contracts",
  "agent_allowance",
  "target",
  "wasm32v1-none",
  "release",
  "agent_allowance.wasm"
);

const server = new rpc.Server(RPC_URL);
const horizon = new Horizon.Server(HORIZON_URL);

async function fundWithFriendbot(publicKey, label) {
  console.log(`Funding ${label} (${publicKey}) via Friendbot...`);
  const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Friendbot failed for ${label}: ${res.status} ${body}`);
  }
}

async function submitSorobanTx(txBuilder, signers, label) {
  const tx = txBuilder.setTimeout(60).build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(...signers);
  const sendResp = await server.sendTransaction(prepared);
  if (sendResp.status === "ERROR") {
    throw new Error(`${label} sendTransaction failed: ${JSON.stringify(sendResp)}`);
  }
  const hash = sendResp.hash;
  for (let i = 0; i < 30; i++) {
    const status = await server.getTransaction(hash);
    if (status.status === "SUCCESS") {
      console.log(`  [OK] ${label} -> tx: ${hash}`);
      return { hash, status };
    }
    if (status.status === "FAILED") {
      throw new Error(`${label} FAILED on-chain: ${JSON.stringify(status)}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`${label} timed out waiting for confirmation (${hash})`);
}

async function main() {
  if (!fs.existsSync(WASM_PATH)) {
    throw new Error(
      `Compiled WASM not found at ${WASM_PATH}. Run 'stellar contract build' in contracts/agent_allowance first.`
    );
  }

  const owner = Keypair.random();
  const agent = Keypair.random();
  const payee = Keypair.random();
  const issuer = Keypair.random();

  await fundWithFriendbot(owner.publicKey(), "owner");
  await fundWithFriendbot(agent.publicKey(), "agent");
  await fundWithFriendbot(payee.publicKey(), "payee");
  await fundWithFriendbot(issuer.publicKey(), "usdc-issuer");

  // 1. Issue Testnet USDC classic asset and establish trustlines for owner & payee
  const usdcAsset = new Asset("USDC", issuer.publicKey());
  console.log("Setting up USDC trustlines and minting 1,000 Testnet USDC to owner...");

  const ownerAccount = await horizon.loadAccount(owner.publicKey());
  const trustOwnerTx = new TransactionBuilder(ownerAccount, {
    fee: "1000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.changeTrust({ asset: usdcAsset }))
    .setTimeout(60)
    .build();
  trustOwnerTx.sign(owner);
  await horizon.submitTransaction(trustOwnerTx);

  const payeeAccount = await horizon.loadAccount(payee.publicKey());
  const trustPayeeTx = new TransactionBuilder(payeeAccount, {
    fee: "1000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.changeTrust({ asset: usdcAsset }))
    .setTimeout(60)
    .build();
  trustPayeeTx.sign(payee);
  await horizon.submitTransaction(trustPayeeTx);

  const issuerAccount = await horizon.loadAccount(issuer.publicKey());
  const mintTx = new TransactionBuilder(issuerAccount, {
    fee: "1000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination: owner.publicKey(),
        asset: usdcAsset,
        amount: "1000.0000000",
      })
    )
    .setTimeout(60)
    .build();
  mintTx.sign(issuer);
  await horizon.submitTransaction(mintTx);

  // 2. Deploy Stellar Asset Contract (SAC) for Testnet USDC
  console.log("Deploying Stellar Asset Contract (SAC) for Testnet USDC...");
  const ownerRpcAcc1 = await server.getAccount(owner.publicKey());
  const sacResult = await submitSorobanTx(
    new TransactionBuilder(ownerRpcAcc1, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    }).addOperation(Operation.createStellarAssetContract({ asset: usdcAsset })),
    [owner],
    "Deploy USDC SAC"
  );
  const usdcTokenId = usdcAsset.contractId(NETWORK_PASSPHRASE);
  console.log(`  USDC SAC Contract ID: ${usdcTokenId}`);

  // 3. Upload agent_allowance WASM
  console.log("Uploading agent_allowance.wasm to Stellar Testnet...");
  const wasmBytes = fs.readFileSync(WASM_PATH);
  const wasmHash = crypto.createHash("sha256").update(wasmBytes).digest();

  const ownerRpcAcc2 = await server.getAccount(owner.publicKey());
  const uploadResult = await submitSorobanTx(
    new TransactionBuilder(ownerRpcAcc2, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    }).addOperation(Operation.uploadContractWasm({ wasm: wasmBytes })),
    [owner],
    "Upload WASM"
  );

  // 4. Deploy agent_allowance contract instance
  console.log("Creating agent_allowance contract instance...");
  const salt = crypto.randomBytes(32);
  const ownerRpcAcc3 = await server.getAccount(owner.publicKey());
  const deployOp = Operation.createCustomContract({
    address: Address.fromString(owner.publicKey()),
    wasmHash,
    salt,
  });
  const deployResult = await submitSorobanTx(
    new TransactionBuilder(ownerRpcAcc3, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    }).addOperation(deployOp),
    [owner],
    "Deploy agent_allowance contract"
  );

  const contractId = Address.fromContractId
    ? deployResult.status.returnValue
        ? Address.fromScVal(deployResult.status.returnValue).toString()
        : ""
    : Address.fromScVal(deployResult.status.returnValue).toString();
  console.log(`  agent_allowance Contract ID: ${contractId}`);

  // 5. Create sample policy: 2 USDC per-tx cap, 5 USDC daily cap, 10 USDC initial deposit
  console.log("Creating sample policy (2 USDC per-tx, 5 USDC daily, 10 USDC deposit)...");
  const contract = new Contract(contractId);
  const ownerRpcAcc4 = await server.getAccount(owner.publicKey());
  const policyExpiry = BigInt(Math.floor(Date.now() / 1000) + 7 * 86400);
  const createPolicyOp = contract.call(
    "create_policy",
    new Address(owner.publicKey()).toScVal(),
    new Address(agent.publicKey()).toScVal(),
    new Address(usdcTokenId).toScVal(),
    nativeToScVal(20_000_000n, { type: "i128" }), // 2.00 USDC
    nativeToScVal(50_000_000n, { type: "i128" }), // 5.00 USDC
    nativeToScVal(policyExpiry, { type: "u64" }),
    nativeToScVal([new Address(payee.publicKey())], { type: "vec" }),
    nativeToScVal(100_000_000n, { type: "i128" }) // 10.00 USDC
  );

  const policyResult = await submitSorobanTx(
    new TransactionBuilder(ownerRpcAcc4, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    }).addOperation(createPolicyOp),
    [owner],
    "create_policy"
  );

  // 6. Write .env and web/.env.local
  const envContent = [
    `STELLAR_NETWORK=testnet`,
    `STELLAR_RPC_URL=${RPC_URL}`,
    `STELLAR_HORIZON_URL=${HORIZON_URL}`,
    `STELLAR_NETWORK_PASSPHRASE="${NETWORK_PASSPHRASE}"`,
    `AGENT_ALLOWANCE_CONTRACT_ID=${contractId}`,
    `USDC_TOKEN_CONTRACT_ID=${usdcTokenId}`,
    `OWNER_SECRET_KEY=${owner.secret()}`,
    `OWNER_PUBLIC_KEY=${owner.publicKey()}`,
    `AGENT_SECRET_KEY=${agent.secret()}`,
    `AGENT_PUBLIC_KEY=${agent.publicKey()}`,
    `PAYEE_PUBLIC_KEY=${payee.publicKey()}`,
    `API_PORT=4020`,
    `NEXT_PUBLIC_STELLAR_RPC_URL=${RPC_URL}`,
    `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE="${NETWORK_PASSPHRASE}"`,
    `NEXT_PUBLIC_CONTRACT_ID=${contractId}`,
    `NEXT_PUBLIC_USDC_TOKEN_ID=${usdcTokenId}`,
    `NEXT_PUBLIC_AGENT_PUBLIC_KEY=${agent.publicKey()}`,
    `NEXT_PUBLIC_PAYEE_PUBLIC_KEY=${payee.publicKey()}`,
    "",
  ].join("\n");

  fs.writeFileSync(path.join(ROOT, ".env"), envContent, "utf8");
  fs.mkdirSync(path.join(ROOT, "web"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "web", ".env.local"), envContent, "utf8");

  console.log("\n=== SEED COMPLETE (STELLAR TESTNET) ===");
  console.log(`Contract ID:       ${contractId}`);
  console.log(`USDC SAC ID:       ${usdcTokenId}`);
  console.log(`Owner Public Key:  ${owner.publicKey()}`);
  console.log(`Agent Public Key:  ${agent.publicKey()}`);
  console.log(`Payee Public Key:  ${payee.publicKey()}`);
  console.log(`SAC Deploy Tx:     ${sacResult.hash}`);
  console.log(`WASM Upload Tx:    ${uploadResult.hash}`);
  console.log(`Contract Deploy Tx:${deployResult.hash}`);
  console.log(`Create Policy Tx:  ${policyResult.hash}`);
  console.log("Written .env and web/.env.local (gitignored).");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
