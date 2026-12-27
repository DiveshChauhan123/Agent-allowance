"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/hooks/use-app";
import { usePolicyTx } from "@/hooks/use-policy-tx";
import {
  submitCreatePolicy,
  submitUpdatePolicy,
} from "@/lib/stellar/client";
import { PolicyView } from "@/lib/stellar/types";
import { formatUsdc, shortAddr } from "@/lib/utils";

const STEPS = [
  "Agent Address",
  "Caps & Expiry",
  "Payee Allowlist",
  "Review & Sign",
];

export function PolicyBuilder({
  mode,
  initialAgent,
  existingPolicy,
}: {
  mode: "create" | "edit";
  initialAgent?: string;
  existingPolicy?: PolicyView | null;
}) {
  const router = useRouter();
  const { wallet, addTrackedAgent } = useApp();
  const { pending, execute } = usePolicyTx(() => router.push("/agents"));

  const defaultAgent =
    initialAgent ||
    process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY ||
    "GASOUMTICAF5D6CULBOGMJH3EMA7ZZ4J6PNUQOHZ66VX62UCVA43HNSU";
  const defaultPayee =
    process.env.NEXT_PUBLIC_PAYEE_PUBLIC_KEY ||
    "GB2JRD2ZNXNFC5IKNMI2QZQBDUB277NQDOYOH3HPZBPL2EEZ4DJBMVDL";

  const [step, setStep] = useState(0);
  const [agentAddr, setAgentAddr] = useState(defaultAgent);
  const [agentName, setAgentName] = useState("Market Signal Agent");
  const [perTxUsdc, setPerTxUsdc] = useState("2.00");
  const [dailyUsdc, setDailyUsdc] = useState("5.00");
  const [expiryHours, setExpiryHours] = useState("168");
  const [depositUsdc, setDepositUsdc] = useState("10.00");
  const [allowlist, setAllowlist] = useState<string[]>([defaultPayee]);
  const [newPayee, setNewPayee] = useState("");

  useEffect(() => {
    if (existingPolicy) {
      setAgentAddr(existingPolicy.agent);
      setPerTxUsdc(formatUsdc(existingPolicy.per_tx_cap));
      setDailyUsdc(formatUsdc(existingPolicy.daily_cap));
      setAllowlist(
        existingPolicy.allowlist.length > 0 ? existingPolicy.allowlist : []
      );
      if (Number(existingPolicy.expiry) > 0) {
        const hrs = Math.max(
          1,
          Math.round((Number(existingPolicy.expiry) - Date.now() / 1000) / 3600)
        );
        setExpiryHours(String(hrs));
      } else {
        setExpiryHours("0");
      }
    }
  }, [existingPolicy]);

  const addPayee = () => {
    const trimmed = newPayee.trim();
    if (!trimmed.startsWith("G") || trimmed.length < 50) {
      toast.error("Enter a valid Stellar G... payee address");
      return;
    }
    if (!allowlist.includes(trimmed)) {
      setAllowlist((prev) => [...prev, trimmed]);
    }
    setNewPayee("");
  };

  const diffItems = useMemo(() => {
    if (mode !== "edit" || !existingPolicy) return [];
    const diffs: Array<{ field: string; before: string; after: string }> = [];
    const oldPerTx = formatUsdc(existingPolicy.per_tx_cap);
    const oldDaily = formatUsdc(existingPolicy.daily_cap);
    if (oldPerTx !== Number(perTxUsdc).toFixed(2)) {
      diffs.push({
        field: "Per-tx cap",
        before: `$${oldPerTx} USDC`,
        after: `$${Number(perTxUsdc).toFixed(2)} USDC`,
      });
    }
    if (oldDaily !== Number(dailyUsdc).toFixed(2)) {
      diffs.push({
        field: "Daily cap",
        before: `$${oldDaily} USDC`,
        after: `$${Number(dailyUsdc).toFixed(2)} USDC`,
      });
    }
    if (existingPolicy.allowlist.join(",") !== allowlist.join(",")) {
      diffs.push({
        field: "Allowlist",
        before: `${existingPolicy.allowlist.length} payee(s)`,
        after: `${allowlist.length} payee(s)`,
      });
    }
    return diffs;
  }, [mode, existingPolicy, perTxUsdc, dailyUsdc, allowlist]);

  const handleSubmit = async () => {
    const hrs = Number(expiryHours) || 0;
    if (Number(dailyUsdc) < Number(perTxUsdc)) {
      toast.error("Daily cap must be greater than or equal to per-tx cap.");
      return;
    }
    addTrackedAgent({ address: agentAddr.trim(), name: agentName.trim() || "AI Agent" });

    if (mode === "create") {
      await execute("Create Spending Policy", (owner) =>
        submitCreatePolicy({
          owner,
          agent: agentAddr.trim(),
          perTxUsdc,
          dailyUsdc,
          expiryHours: hrs,
          allowlist,
          depositUsdc,
        })
      );
    } else {
      await execute("Update Spending Policy", (owner) =>
        submitUpdatePolicy({
          owner,
          agent: agentAddr.trim(),
          perTxUsdc,
          dailyUsdc,
          expiryHours: hrs,
          allowlist,
        })
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <nav aria-label="Policy steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((label, idx) => {
          const active = idx === step;
          const done = idx < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : done
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                  : "border-border bg-card text-muted-foreground hover:bg-accent"
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                {done ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Form Card */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{STEPS[step]}</CardTitle>
            <CardDescription>
              {mode === "create"
                ? "Configure on-chain guardrails enforced by Soroban."
                : "Modify existing policy limits and review changes before signing."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 0 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="pb-name">Agent Friendly Name</Label>
                  <Input
                    id="pb-name"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="e.g. Market Signal Agent"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pb-agent">Agent Stellar Address</Label>
                  <Input
                    id="pb-agent"
                    className="font-mono text-xs"
                    value={agentAddr}
                    disabled={mode === "edit"}
                    onChange={(e) => setAgentAddr(e.target.value)}
                  />
                </div>
              </>
            )}

            {step === 1 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pb-pertx">Per-Transaction Cap (USDC)</Label>
                  <Input
                    id="pb-pertx"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={perTxUsdc}
                    onChange={(e) => setPerTxUsdc(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pb-daily">Daily Cap (USDC)</Label>
                  <Input
                    id="pb-daily"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={dailyUsdc}
                    onChange={(e) => setDailyUsdc(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pb-expiry">Expiry (Hours, 0 = none)</Label>
                  <Input
                    id="pb-expiry"
                    type="number"
                    min="0"
                    value={expiryHours}
                    onChange={(e) => setExpiryHours(e.target.value)}
                  />
                </div>
                {mode === "create" && (
                  <div className="space-y-2">
                    <Label htmlFor="pb-deposit">Initial Deposit (USDC)</Label>
                    <Input
                      id="pb-deposit"
                      type="number"
                      step="0.01"
                      min="0"
                      value={depositUsdc}
                      onChange={(e) => setDepositUsdc(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Add payee G... address"
                    className="font-mono text-xs"
                    value={newPayee}
                    onChange={(e) => setNewPayee(e.target.value)}
                  />
                  <Button type="button" variant="outline" onClick={addPayee}>
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
                {allowlist.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                    Allowlist is empty — agent will be permitted to pay any valid
                    Stellar address within its caps.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {allowlist.map((addr) => (
                      <div
                        key={addr}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                      >
                        <span className="font-mono truncate">{addr}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAllowlist((prev) => prev.filter((a) => a !== addr))
                          }
                          aria-label="Remove payee"
                          className="ml-2 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                {mode === "edit" && (
                  <div className="rounded-lg border border-border bg-muted/40 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Changes Diff
                    </p>
                    {diffItems.length === 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        No changes detected from current on-chain policy.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2 text-xs">
                        {diffItems.map((d) => (
                          <div
                            key={d.field}
                            className="flex items-center justify-between"
                          >
                            <span className="font-medium">{d.field}</span>
                            <span>
                              <span className="text-rose-500 line-through mr-2">
                                {d.before}
                              </span>
                              <span className="text-emerald-500 font-semibold">
                                {d.after}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="rounded-lg border border-border p-4 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Signing Wallet</span>
                    <span className="font-mono">
                      {wallet ? shortAddr(wallet, 6) : "Not connected"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Agent</span>
                    <span className="font-mono">{shortAddr(agentAddr, 6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Per-Tx / Daily</span>
                    <span className="font-semibold">
                      ${perTxUsdc} / ${dailyUsdc} USDC
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={pending}
                  onClick={handleSubmit}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {pending
                    ? "Signing..."
                    : mode === "create"
                    ? "Sign & Create Policy"
                    : "Sign & Update Policy"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live Plain-English Policy Preview */}
        <Card className="lg:col-span-2 h-fit">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Policy Preview</CardTitle>
              <Badge variant="default">Plain English</Badge>
            </div>
            <CardDescription>
              Live summary of what your smart contract will enforce.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed">
            <p className="rounded-lg bg-muted/50 p-4 text-foreground">
              Agent <strong className="font-mono text-xs">{shortAddr(agentAddr, 5)}</strong>{" "}
              can spend up to <strong>${perTxUsdc || "0"} USDC</strong> per
              transaction and at most <strong>${dailyUsdc || "0"} USDC</strong>{" "}
              every 24h UTC day
              {Number(expiryHours) > 0
                ? `, expiring in ${expiryHours} hours`
                : ", with no expiry date"}
              .
            </p>
            <p className="text-xs text-muted-foreground">
              {allowlist.length > 0
                ? `Payments are restricted to ${allowlist.length} allowlisted payee address${
                    allowlist.length > 1 ? "es" : ""
                  }. Any other destination will revert atomically with PayeeNotAllowed (#10).`
                : "No payee allowlist is set; any valid address is permitted within the caps."}
            </p>
            {mode === "create" && (
              <p className="text-xs text-muted-foreground">
                You will deposit <strong>${depositUsdc || "0"} USDC</strong>{" "}
                into the Soroban contract vault when signing.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
