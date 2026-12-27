"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DEMO_AGENTS,
  DEMO_FEED,
  DEMO_POLICIES,
  DEMO_SPENDING_SERIES,
  DEMO_STATS,
} from "@/lib/demo-data";
import {
  AgentSummary,
  FeedItem,
  PolicyView,
  SpendingPoint,
} from "@/lib/stellar/types";
import { formatUsdc } from "@/lib/utils";
import { useApp } from "./use-app";

interface ApiEventsResponse {
  contractId?: string;
  policy?: PolicyView | null;
  policies?: Record<string, PolicyView>;
  walletUsdcBalance?: string | null;
  events?: Array<Record<string, unknown>>;
  rejections?: Array<Record<string, unknown>>;
  error?: string;
}

function normalizeRawEvents(
  events: Array<Record<string, unknown>>,
  rejections: Array<Record<string, unknown>>
): FeedItem[] {
  const out: FeedItem[] = [];

  for (const ev of events) {
    const type = String(ev.type || "event");
    const data = (ev.data as Record<string, unknown>) || {};
    const amountRaw = data.amount ?? data.refunded_amount ?? data.new_balance;
    const amountUsdc = amountRaw !== undefined ? formatUsdc(String(amountRaw)) : undefined;

    let status: FeedItem["status"] = "POLICY";
    let ruleReason = `On-chain ${type} event recorded on Stellar Soroban.`;

    if (type === "paid") {
      status = "APPROVED";
      ruleReason = `Passed all on-chain rules: ${amountUsdc ?? "0.00"} USDC transferred to payee.`;
    } else if (type === "revoked") {
      status = "REVOKED";
      ruleReason = `Policy revoked by owner; remaining ${amountUsdc ?? "0.00"} USDC refunded.`;
    } else if (type === "created") {
      ruleReason = "Spending policy created on-chain.";
    } else if (type === "updated") {
      ruleReason = "Policy limits or allowlist updated by owner.";
    } else if (type === "deposited") {
      ruleReason = `Owner deposited ${amountUsdc ?? "0.00"} USDC into agent allowance.`;
    }

    out.push({
      id: String(ev.id || ev.txHash || Math.random()),
      status,
      rawStatus: "ON_CHAIN",
      type,
      txHash: ev.txHash ? String(ev.txHash) : undefined,
      ledger: typeof ev.ledger === "number" ? ev.ledger : undefined,
      timestamp: ev.timestamp ? String(ev.timestamp) : new Date().toISOString(),
      agent: data.agent ? String(data.agent) : undefined,
      payee: data.payee ? String(data.payee) : undefined,
      amountUsdc,
      ruleReason,
      data,
    });
  }

  for (const rej of rejections) {
    const errName = String(rej.errorName || "AllowanceError");
    const code = typeof rej.code === "number" ? rej.code : undefined;
    out.push({
      id: String(rej.id || Math.random()),
      status: "BLOCKED",
      rawStatus: "BLOCKED",
      type: "rejected",
      timestamp: rej.timestamp ? String(rej.timestamp) : new Date().toISOString(),
      agent: rej.agent ? String(rej.agent) : undefined,
      payee: rej.payee ? String(rej.payee) : undefined,
      amountUsdc: rej.amountUsdc ? String(rej.amountUsdc) : undefined,
      endpoint: rej.endpoint ? String(rej.endpoint) : undefined,
      errorName: errName,
      code,
      ruleReason: `Blocked by on-chain rule${code ? ` #${code}` : ""} (${errName}).`,
    });
  }

  out.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return out;
}

export function useAllowanceData() {
  const { demoMode, wallet, trackedAgents, localFeedItems } = useApp();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rawPolicies, setRawPolicies] = useState<Record<string, PolicyView>>({});
  const [walletBalanceStroops, setWalletBalanceStroops] = useState<string | null>(null);
  const [liveFeed, setLiveFeed] = useState<FeedItem[]>([]);

  const fetchLive = useCallback(async () => {
    if (demoMode) {
      setLoading(false);
      setError(null);
      return;
    }
    try {
      const agentsQuery = trackedAgents.map((a) => a.address).join(",");
      const params = new URLSearchParams();
      if (agentsQuery) params.set("agents", agentsQuery);
      if (wallet && wallet.startsWith("G")) params.set("owner", wallet);

      const res = await fetch(`/api/events?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as ApiEventsResponse;
      setRawPolicies(json.policies || {});
      setWalletBalanceStroops(json.walletUsdcBalance ?? null);
      setLiveFeed(
        normalizeRawEvents(json.events || [], json.rejections || [])
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Stellar data");
    } finally {
      setLoading(false);
    }
  }, [demoMode, trackedAgents, wallet]);

  useEffect(() => {
    setLoading(true);
    fetchLive();
    if (demoMode) return;
    const id = setInterval(fetchLive, 8000);
    return () => clearInterval(id);
  }, [fetchLive, demoMode]);

  const policies = demoMode ? DEMO_POLICIES : rawPolicies;

  const agents: AgentSummary[] = useMemo(() => {
    if (demoMode) return DEMO_AGENTS;
    const nowSec = Math.floor(Date.now() / 1000);
    return trackedAgents.map((meta) => {
      const p = rawPolicies[meta.address] || null;
      let status: AgentSummary["status"] = "Active";
      if (p?.revoked) status = "Revoked";
      else if (meta.paused) status = "Paused";
      else if (p && Number(p.expiry) > 0 && nowSec > Number(p.expiry)) status = "Expired";
      return {
        id: meta.address,
        name: meta.name,
        address: meta.address,
        status,
        policy: p,
      };
    });
  }, [demoMode, trackedAgents, rawPolicies]);

  const feed: FeedItem[] = useMemo(() => {
    const base = demoMode ? DEMO_FEED : liveFeed;
    const combined = [...localFeedItems, ...base];
    combined.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    return combined;
  }, [demoMode, liveFeed, localFeedItems]);

  const totals = useMemo(() => {
    const policyList = Object.values(policies);
    const totalAllowance = policyList.reduce(
      (acc, p) => acc + Number(p.balance || 0),
      0
    );
    const totalDailyCap = policyList.reduce(
      (acc, p) => acc + Number(p.daily_cap || 0),
      0
    );
    const totalSpentToday = policyList.reduce(
      (acc, p) => acc + Number(p.daily_spent || 0),
      0
    );
    const remainingDaily = Math.max(0, totalDailyCap - totalSpentToday);

    const paidCount = feed.filter((f) => f.status === "APPROVED").length;
    const blockedCount = feed.filter((f) => f.status === "BLOCKED").length;

    return {
      walletBalanceUsdc: demoMode
        ? "125.00"
        : walletBalanceStroops !== null
        ? formatUsdc(walletBalanceStroops)
        : "—",
      totalAllowanceUsdc: formatUsdc(totalAllowance),
      spentTodayUsdc: formatUsdc(totalSpentToday),
      remainingDailyUsdc: formatUsdc(remainingDaily),
      dailyCapUsdc: formatUsdc(totalDailyCap),
      totalPayments: demoMode ? DEMO_STATS.totalPayments : paidCount,
      blockedAttempts: demoMode ? DEMO_STATS.blockedAttempts : blockedCount,
      usdcProtected: demoMode
        ? DEMO_STATS.usdcProtected.toFixed(2)
        : formatUsdc(totalAllowance),
    };
  }, [policies, feed, demoMode, walletBalanceStroops]);

  const spendingSeries: SpendingPoint[] = useMemo(() => {
    if (demoMode) return DEMO_SPENDING_SERIES;
    const cap = Number(totals.dailyCapUsdc) || 5;
    const paidEvents = feed
      .filter((f) => f.status === "APPROVED")
      .slice(0, 8)
      .reverse();
    if (paidEvents.length === 0) {
      return [
        { label: "Start", spent: 0, dailyCap: cap },
        { label: "Now", spent: Number(totals.spentTodayUsdc) || 0, dailyCap: cap },
      ];
    }
    let running = 0;
    return paidEvents.map((ev) => {
      running += Number(ev.amountUsdc || 0);
      return {
        label: new Date(ev.timestamp).toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        }),
        spent: Number(running.toFixed(2)),
        dailyCap: cap,
      };
    });
  }, [demoMode, feed, totals]);

  return {
    loading,
    error,
    isDemoData: demoMode,
    refresh: fetchLive,
    policies,
    agents,
    feed,
    totals,
    spendingSeries,
  };
}

