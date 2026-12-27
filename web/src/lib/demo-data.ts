import { AgentSummary, FeedItem, PolicyView, SpendingPoint } from "./stellar/types";

export const DEMO_CONTRACT_ID =
  process.env.NEXT_PUBLIC_CONTRACT_ID ||
  "CAVJIX55RHDJ7FBYZLE6XVZ3YHXFAHAKZWQJFKDIWGNPI5EUG4EMC42P";
export const DEMO_USDC_ID =
  process.env.NEXT_PUBLIC_USDC_TOKEN_ID ||
  "CBHDFXTIJ73GGNMNXUHMTSVB4V6VRQG7LQEHBMAOCUNZ2P3FCWDWFRRM";
export const DEMO_OWNER =
  "GCZXEZVXC6S7GSPOC7XT37NAATDSGZECCJUCBPRJK65QLKJBDLVY45PF";
export const DEMO_AGENT_1 =
  process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY ||
  "GASOUMTICAF5D6CULBOGMJH3EMA7ZZ4J6PNUQOHZ66VX62UCVA43HNSU";
export const DEMO_AGENT_2 =
  "GBX7KQ4T2M3R6PVH7M4Z2Q3N4K5L6M7N8P9Q0R1S2T3U4V5W6X7Y8Z9A";
export const DEMO_AGENT_3 =
  "GD5N3R7W8X9Y0Z1A2B3C4D5E6F7G8H9I0J1K2L3M4N5O6P7Q8R9S0T1U";
export const DEMO_PAYEE =
  process.env.NEXT_PUBLIC_PAYEE_PUBLIC_KEY ||
  "GB2JRD2ZNXNFC5IKNMI2QZQBDUB277NQDOYOH3HPZBPL2EEZ4DJBMVDL";

const NOW_SEC = Math.floor(Date.now() / 1000);

export const DEMO_POLICIES: Record<string, PolicyView> = {
  [DEMO_AGENT_1]: {
    owner: DEMO_OWNER,
    agent: DEMO_AGENT_1,
    token: DEMO_USDC_ID,
    per_tx_cap: "20000000", // 2.00 USDC
    daily_cap: "50000000",  // 5.00 USDC
    daily_spent: "20000000", // 2.00 USDC
    last_reset_day: String(Math.floor(NOW_SEC / 86400)),
    expiry: String(NOW_SEC + 86400 * 7),
    allowlist: [DEMO_PAYEE],
    balance: "80000000", // 8.00 USDC
    revoked: false,
  },
  [DEMO_AGENT_2]: {
    owner: DEMO_OWNER,
    agent: DEMO_AGENT_2,
    token: DEMO_USDC_ID,
    per_tx_cap: "50000000", // 5.00 USDC
    daily_cap: "200000000", // 20.00 USDC
    daily_spent: "125000000", // 12.50 USDC
    last_reset_day: String(Math.floor(NOW_SEC / 86400)),
    expiry: String(NOW_SEC + 86400 * 14),
    allowlist: [DEMO_PAYEE],
    balance: "275000000", // 27.50 USDC
    revoked: false,
  },
  [DEMO_AGENT_3]: {
    owner: DEMO_OWNER,
    agent: DEMO_AGENT_3,
    token: DEMO_USDC_ID,
    per_tx_cap: "10000000",
    daily_cap: "30000000",
    daily_spent: "0",
    last_reset_day: String(Math.floor(NOW_SEC / 86400)),
    expiry: String(NOW_SEC + 86400 * 3),
    allowlist: [DEMO_PAYEE],
    balance: "0",
    revoked: true,
  },
};

export const DEMO_AGENTS: AgentSummary[] = [
  {
    id: DEMO_AGENT_1,
    name: "Market Signal Agent",
    address: DEMO_AGENT_1,
    status: "Active",
    policy: DEMO_POLICIES[DEMO_AGENT_1],
  },
  {
    id: DEMO_AGENT_2,
    name: "Research & Audit Bot",
    address: DEMO_AGENT_2,
    status: "Active",
    policy: DEMO_POLICIES[DEMO_AGENT_2],
  },
  {
    id: DEMO_AGENT_3,
    name: "Legacy Scraper Agent",
    address: DEMO_AGENT_3,
    status: "Revoked",
    policy: DEMO_POLICIES[DEMO_AGENT_3],
  },
];

export const DEMO_FEED: FeedItem[] = [
  {
    id: "demo-ev-1",
    status: "APPROVED",
    rawStatus: "ON_CHAIN",
    type: "paid",
    txHash: "72f46d5f068003b62df310cac369e897c7af52dc50f4f1b1d8511810407e736c",
    ledger: 1482910,
    timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    agent: DEMO_AGENT_1,
    payee: DEMO_PAYEE,
    amountUsdc: "1.00",
    endpoint: "/api/market-signal",
    ruleReason: "Passed all on-chain checks: 1.00 USDC ≤ 2.00 per-tx cap, within 5.00 daily cap, payee allowlisted.",
  },
  {
    id: "demo-rej-1",
    status: "BLOCKED",
    rawStatus: "BLOCKED",
    type: "rejected",
    timestamp: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
    agent: DEMO_AGENT_1,
    payee: DEMO_PAYEE,
    amountUsdc: "3.50",
    endpoint: "/api/deep-audit",
    errorName: "ExceedsPerTxCap",
    code: 8,
    ruleReason: "Blocked by on-chain rule #8 (ExceedsPerTxCap): 3.50 USDC exceeds the 2.00 USDC per-transaction cap.",
  },
  {
    id: "demo-rej-2",
    status: "BLOCKED",
    rawStatus: "BLOCKED",
    type: "rejected",
    timestamp: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
    agent: DEMO_AGENT_2,
    payee: "GDRXE2BQUC3AZNPVFSCEZ76NJ3WWL25FYFK6RGZGIEKWE4SOOHSUJUJ6",
    amountUsdc: "1.50",
    endpoint: "/api/external-feed",
    errorName: "PayeeNotAllowed",
    code: 10,
    ruleReason: "Blocked by on-chain rule #10 (PayeeNotAllowed): destination address is not in the policy allowlist.",
  },
  {
    id: "demo-ev-2",
    status: "APPROVED",
    rawStatus: "ON_CHAIN",
    type: "paid",
    txHash: "89c7904f4e91f4814e541843294eec03e24d7570d2f7121a0c354e367afca86c",
    ledger: 1482840,
    timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    agent: DEMO_AGENT_1,
    payee: DEMO_PAYEE,
    amountUsdc: "1.00",
    endpoint: "/api/market-signal",
    ruleReason: "Passed all on-chain checks: 1.00 USDC ≤ 2.00 per-tx cap, within 5.00 daily cap, payee allowlisted.",
  },
  {
    id: "demo-ev-3",
    status: "POLICY",
    rawStatus: "ON_CHAIN",
    type: "created",
    txHash: "5068dfef01de7c5d8786bb07e4fded54bd98e04f5b37d89313110fc08b992ba1",
    ledger: 1482700,
    timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    agent: DEMO_AGENT_1,
    amountUsdc: "10.00",
    ruleReason: "Policy created on-chain with 2.00 USDC per-tx cap, 5.00 USDC daily cap, and 10.00 USDC initial deposit.",
  },
  {
    id: "demo-ev-4",
    status: "REVOKED",
    rawStatus: "ON_CHAIN",
    type: "revoked",
    txHash: "5c134291f99b09081524b386d6dd575d5bf1c0129b4da98556d58d0923843184",
    ledger: 1482510,
    timestamp: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    agent: DEMO_AGENT_3,
    amountUsdc: "4.50",
    ruleReason: "Owner revoked policy; remaining 4.50 USDC balance refunded atomically to owner.",
  },
];

export const DEMO_SPENDING_SERIES: SpendingPoint[] = [
  { label: "00:00", spent: 0.0, dailyCap: 5.0 },
  { label: "04:00", spent: 0.5, dailyCap: 5.0 },
  { label: "08:00", spent: 1.0, dailyCap: 5.0 },
  { label: "12:00", spent: 1.0, dailyCap: 5.0 },
  { label: "16:00", spent: 2.0, dailyCap: 5.0 },
  { label: "20:00", spent: 2.0, dailyCap: 5.0 },
];

export const DEMO_STATS = {
  totalPayments: 142,
  blockedAttempts: 27,
  usdcProtected: 4850.0,
};
