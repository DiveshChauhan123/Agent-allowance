"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CONTRACT_ID,
  connectFreighter,
  submitCreatePolicy,
  submitDeposit,
  submitRevoke,
  submitUpdatePolicy,
} from "../lib/soroban";

interface PolicyView {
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

interface FeedItem {
  id: string;
  status: "ON_CHAIN" | "BLOCKED";
  type?: string;
  txHash?: string;
  timestamp?: string;
  data?: Record<string, unknown>;
  endpoint?: string;
  amountUsdc?: string;
  errorName?: string;
  code?: number;
}

const formatUsdc = (stroops: string | number | undefined) => {
  if (stroops === undefined || stroops === null) return "0.00";
  return (Number(stroops) / 1e7).toFixed(2);
};

const shortAddr = (addr: string) =>
  addr && addr.length > 12 ? `${addr.slice(0, 6)}...${addr.slice(-6)}` : addr;

export default function DashboardPage() {
  const defaultAgent = process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY || "";
  const defaultPayee = process.env.NEXT_PUBLIC_PAYEE_PUBLIC_KEY || "";

  const [wallet, setWallet] = useState<string>("");
  const [agentInput, setAgentInput] = useState<string>(defaultAgent);
  const [policy, setPolicy] = useState<PolicyView | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [txStatus, setTxStatus] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Policy form state
  const [perTxUsdc, setPerTxUsdc] = useState("2.00");
  const [dailyUsdc, setDailyUsdc] = useState("5.00");
  const [expiryHours, setExpiryHours] = useState("168");
  const [allowlistText, setAllowlistText] = useState(defaultPayee);
  const [depositUsdc, setDepositUsdc] = useState("10.00");

  const refreshData = useCallback(async () => {
    try {
      const q = agentInput ? `?agent=${encodeURIComponent(agentInput)}` : "";
      const res = await fetch(`/api/events${q}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setPolicy(json.policy || null);

      const merged: FeedItem[] = [
        ...(json.rejections || []),
        ...(json.events || []),
      ];
      merged.sort((a, b) => {
        const ta = a.timestamp ? Date.parse(a.timestamp) : 0;
        const tb = b.timestamp ? Date.parse(b.timestamp) : 0;
        return tb - ta;
      });
      setFeed(merged);
    } catch {
      // ignore transient polling errors
    }
  }, [agentInput]);

  useEffect(() => {
    refreshData();
    const timer = setInterval(refreshData, 5000);
    return () => clearInterval(timer);
  }, [refreshData]);

  async function handleConnect() {
    setErrorMsg("");
    try {
      const addr = await connectFreighter();
      setWallet(addr);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }

  async function runOwnerAction(label: string, fn: () => Promise<string>) {
    if (!wallet) {
      setErrorMsg("Connect your Freighter wallet first.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setTxStatus(`Submitting ${label} via Freighter...`);
    try {
      const hash = await fn();
      setTxStatus(`${label} confirmed! Tx: ${hash}`);
      await refreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setTxStatus("");
    } finally {
      setLoading(false);
    }
  }

  const dailyPct =
    policy && Number(policy.daily_cap) > 0
      ? Math.min(
          100,
          Math.round((Number(policy.daily_spent) / Number(policy.daily_cap)) * 100)
        )
      : 0;

  return (
    <main style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 20px" }}>
      {/* Header */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 28,
          borderBottom: "1px solid #1f2633",
          paddingBottom: 20,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
              AgentAllowance
            </h1>
            <span
              style={{
                fontSize: 12,
                padding: "3px 8px",
                borderRadius: 999,
                backgroundColor: "#14263c",
                color: "#60a5fa",
                border: "1px solid #1e3a5f",
              }}
            >
              Stellar Testnet
            </span>
          </div>
          <p style={{ margin: "6px 0 0", color: "#8b949e", fontSize: 14 }}>
            On-chain USDC spending-policy layer for AI agents • Contract:{" "}
            <a
              href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: "#60a5fa", textDecoration: "none" }}
            >
              {shortAddr(CONTRACT_ID) || "Not configured"}
            </a>
          </p>
        </div>

        <button
          onClick={handleConnect}
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            border: "1px solid #30363d",
            backgroundColor: wallet ? "#132a1e" : "#2563eb",
            color: "#fff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {wallet ? `Connected: ${shortAddr(wallet)}` : "Connect Freighter"}
        </button>
      </header>

      {errorMsg && (
        <div
          style={{
            padding: 12,
            marginBottom: 16,
            borderRadius: 8,
            backgroundColor: "#2d1215",
            border: "1px solid #7f1d1d",
            color: "#fca5a5",
            fontSize: 14,
          }}
        >
          {errorMsg}
        </div>
      )}
      {txStatus && (
        <div
          style={{
            padding: 12,
            marginBottom: 16,
            borderRadius: 8,
            backgroundColor: "#10281d",
            border: "1px solid #14532d",
            color: "#86efac",
            fontSize: 14,
            wordBreak: "break-all",
          }}
        >
          {txStatus}
        </div>
      )}

      {/* Agent lookup */}
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 24,
          alignItems: "center",
        }}
      >
        <label style={{ fontSize: 13, color: "#8b949e", minWidth: 95 }}>
          Agent Address
        </label>
        <input
          value={agentInput}
          onChange={(e) => setAgentInput(e.target.value)}
          placeholder="G..."
          style={inputStyle}
        />
        <button onClick={refreshData} style={secondaryBtnStyle}>
          Refresh
        </button>
      </div>

      {/* Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: 20,
          marginBottom: 28,
        }}
      >
        {/* Policy Status Card */}
        <section style={cardStyle}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 18 }}>Active Policy</h2>
            {policy ? (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 999,
                  backgroundColor: policy.revoked ? "#3f1518" : "#122d1e",
                  color: policy.revoked ? "#f87171" : "#4ade80",
                }}
              >
                {policy.revoked ? "REVOKED" : "ACTIVE"}
              </span>
            ) : (
              <span style={{ fontSize: 12, color: "#8b949e" }}>NO POLICY</span>
            )}
          </div>

          {policy ? (
            <>
              <div style={statRow}>
                <span>Contract Balance</span>
                <strong>{formatUsdc(policy.balance)} USDC</strong>
              </div>
              <div style={statRow}>
                <span>Per-Tx Cap</span>
                <strong>{formatUsdc(policy.per_tx_cap)} USDC</strong>
              </div>
              <div style={statRow}>
                <span>Daily Usage</span>
                <strong>
                  {formatUsdc(policy.daily_spent)} / {formatUsdc(policy.daily_cap)} USDC
                </strong>
              </div>
              <div
                style={{
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: "#1f2633",
                  overflow: "hidden",
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    width: `${dailyPct}%`,
                    height: "100%",
                    backgroundColor: dailyPct > 85 ? "#ef4444" : "#3b82f6",
                  }}
                />
              </div>
              <div style={statRow}>
                <span>Owner</span>
                <code>{shortAddr(policy.owner)}</code>
              </div>
              <div style={statRow}>
                <span>Allowlist</span>
                <code>
                  {policy.allowlist?.length
                    ? policy.allowlist.map(shortAddr).join(", ")
                    : "Any payee"}
                </code>
              </div>

              <button
                disabled={loading || policy.revoked}
                onClick={() =>
                  runOwnerAction("Revoke Policy", () =>
                    submitRevoke({ owner: wallet, agent: agentInput })
                  )
                }
                style={{
                  marginTop: 18,
                  width: "100%",
                  padding: "14px 16px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: policy.revoked ? "#374151" : "#dc2626",
                  color: "#fff",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: policy.revoked ? "not-allowed" : "pointer",
                }}
              >
                {policy.revoked
                  ? "POLICY REVOKED"
                  : "REVOKE AGENT & REFUND USDC"}
              </button>
            </>
          ) : (
            <p style={{ color: "#8b949e", fontSize: 14 }}>
              No policy found for this agent address. Use the form to create one
              or run <code>npm run seed</code>.
            </p>
          )}
        </section>

        {/* Manage Policy Form */}
        <section style={cardStyle}>
          <h2 style={{ margin: "0 0 16px", fontSize: 18 }}>
            {policy ? "Update Policy / Deposit" : "Create Policy"}
          </h2>

          <div style={{ display: "grid", gap: 10 }}>
            <label style={labelStyle}>
              Per-Tx Cap (USDC)
              <input
                value={perTxUsdc}
                onChange={(e) => setPerTxUsdc(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Daily Cap (USDC)
              <input
                value={dailyUsdc}
                onChange={(e) => setDailyUsdc(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Expiry (hours from now, 0 = none)
              <input
                value={expiryHours}
                onChange={(e) => setExpiryHours(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Allowlisted Payees (comma-separated G... addresses)
              <input
                value={allowlistText}
                onChange={(e) => setAllowlistText(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Deposit Amount (USDC)
              <input
                value={depositUsdc}
                onChange={(e) => setDepositUsdc(e.target.value)}
                style={inputStyle}
              />
            </label>

            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              {!policy ? (
                <button
                  disabled={loading}
                  onClick={() =>
                    runOwnerAction("Create Policy", () =>
                      submitCreatePolicy({
                        owner: wallet,
                        agent: agentInput,
                        perTxUsdc,
                        dailyUsdc,
                        expiryHours: Number(expiryHours) || 0,
                        allowlist: allowlistText.split(",").filter(Boolean),
                        depositUsdc,
                      })
                    )
                  }
                  style={primaryBtnStyle}
                >
                  Create Policy & Deposit
                </button>
              ) : (
                <>
                  <button
                    disabled={loading || policy.revoked}
                    onClick={() =>
                      runOwnerAction("Update Policy", () =>
                        submitUpdatePolicy({
                          owner: wallet,
                          agent: agentInput,
                          perTxUsdc,
                          dailyUsdc,
                          expiryHours: Number(expiryHours) || 0,
                          allowlist: allowlistText.split(",").filter(Boolean),
                        })
                      )
                    }
                    style={primaryBtnStyle}
                  >
                    Update Policy
                  </button>
                  <button
                    disabled={loading || policy.revoked}
                    onClick={() =>
                      runOwnerAction("Deposit USDC", () =>
                        submitDeposit({
                          owner: wallet,
                          agent: agentInput,
                          amountUsdc: depositUsdc,
                        })
                      )
                    }
                    style={secondaryBtnStyle}
                  >
                    Deposit +{depositUsdc} USDC
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Live Event & Rejection Feed */}
      <section style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>
            Live Contract Events & Policy Rejections
          </h2>
          <span style={{ fontSize: 12, color: "#8b949e" }}>
            Auto-refreshes every 5s
          </span>
        </div>

        {feed.length === 0 ? (
          <p style={{ color: "#8b949e", fontSize: 14 }}>
            No events yet. Run <code>npm run demo</code> to trigger an allowed
            payment and a blocked payment.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {feed.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: "#0d1117",
                  border:
                    item.status === "BLOCKED"
                      ? "1px solid #7f1d1d"
                      : "1px solid #1f2633",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 999,
                      marginRight: 8,
                      backgroundColor:
                        item.status === "BLOCKED" ? "#3f1518" : "#122d1e",
                      color:
                        item.status === "BLOCKED" ? "#f87171" : "#4ade80",
                    }}
                  >
                    {item.status === "BLOCKED"
                      ? `BLOCKED: ${item.errorName}`
                      : (item.type || "EVENT").toUpperCase()}
                  </span>
                  <span style={{ fontSize: 13, color: "#c9d1d9" }}>
                    {item.status === "BLOCKED"
                      ? `${item.endpoint} requested ${item.amountUsdc} USDC`
                      : item.data?.amount
                        ? `${formatUsdc(String(item.data.amount))} USDC`
                        : JSON.stringify(item.data)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "#8b949e" }}>
                  {item.txHash && (
                    <a
                      href={`https://stellar.expert/explorer/testnet/tx/${item.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "#60a5fa", marginRight: 10 }}
                    >
                      {shortAddr(item.txHash)}
                    </a>
                  )}
                  {item.timestamp
                    ? new Date(item.timestamp).toLocaleTimeString()
                    : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  backgroundColor: "#111622",
  border: "1px solid #1f2633",
  borderRadius: 12,
  padding: 20,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 12px",
  borderRadius: 6,
  border: "1px solid #30363d",
  backgroundColor: "#0d1117",
  color: "#e6edf3",
  fontSize: 13,
  marginTop: 4,
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  color: "#8b949e",
  display: "block",
};

const statRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: 14,
  padding: "6px 0",
  borderBottom: "1px solid #1a202c",
};

const primaryBtnStyle: React.CSSProperties = {
  flex: 1,
  padding: "10px 14px",
  borderRadius: 8,
  border: "none",
  backgroundColor: "#2563eb",
  color: "#fff",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "10px 14px",
  borderRadius: 8,
  border: "1px solid #30363d",
  backgroundColor: "#161b22",
  color: "#e6edf3",
  fontWeight: 600,
  cursor: "pointer",
};
