export type NetworkMode = "testnet" | "mainnet";

export interface PolicyView {
  owner: string;
  agent: string;
  token: string;
  per_tx_cap: string;
  daily_cap: string;
  daily_spent: string;
  last_reset_day: string;
  expiry: string;
  allowlist: string[];
  balance: string;
  revoked: boolean;
}

export interface AgentSummary {
  id: string;
  name: string;
  address: string;
  status: "Active" | "Paused" | "Revoked" | "Expired";
  policy: PolicyView | null;
}

export interface FeedItem {
  id: string;
  status: "APPROVED" | "BLOCKED" | "REVOKED" | "POLICY";
  rawStatus: "ON_CHAIN" | "BLOCKED";
  type: string;
  txHash?: string;
  ledger?: number;
  timestamp: string;
  agent?: string;
  payee?: string;
  amountUsdc?: string;
  endpoint?: string;
  errorName?: string;
  code?: number;
  ruleReason: string;
  data?: Record<string, unknown>;
}

export interface SpendingPoint {
  label: string;
  spent: number;
  dailyCap: number;
}

export interface NotificationPrefs {
  blockedAlerts: boolean;
  dailyCapWarning: boolean;
  txConfirmed: boolean;
}

export interface SimulatorResult {
  scenario: "valid" | "over_limit" | "bad_payee";
  allowed: boolean;
  txHash?: string;
  errorName?: string;
  errorCode?: number;
  message: string;
  amountUsdc: string;
  payee: string;
  timestamp: string;
  isDemoData: boolean;
  explorerUrl?: string;
}
