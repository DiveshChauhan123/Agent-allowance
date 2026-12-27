"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  PlayCircle,
  ShieldAlert,
  UserX,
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
import { PageTransition } from "@/components/shared/page-transition";
import { useApp } from "@/hooks/use-app";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { DEMO_AGENT_1, DEMO_PAYEE } from "@/lib/demo-data";
import { SimulatorResult } from "@/lib/stellar/types";
import { shortAddr, stellarExpertTxUrl } from "@/lib/utils";

const SCENARIOS = [
  {
    id: "valid" as const,
    title: "Valid Payment",
    amount: "1.00 USDC",
    desc: "Agent requests /api/market-signal and pays 1.00 USDC to an allowlisted payee within its 2.00 USDC per-tx cap.",
    expected: "Allowed on-chain",
    icon: CheckCircle2,
    variant: "default" as const,
  },
  {
    id: "over_limit" as const,
    title: "Over-Limit Payment",
    amount: "3.50 USDC",
    desc: "Agent attempts 3.50 USDC for /api/deep-audit, exceeding the 2.00 USDC per-tx cap.",
    expected: "Reverts: ExceedsPerTxCap (#8)",
    icon: ShieldAlert,
    variant: "destructive" as const,
  },
  {
    id: "bad_payee" as const,
    title: "Non-Allowlisted Payee",
    amount: "1.00 USDC",
    desc: "Agent attempts to send 1.00 USDC to an unapproved Stellar address not on the allowlist.",
    expected: "Reverts: PayeeNotAllowed (#10)",
    icon: UserX,
    variant: "outline" as const,
  },
];

export default function SimulatorPage() {
  const { demoMode, network, addLocalFeedItem } = useApp();
  const { refresh } = useAllowanceData();
  const [running, setRunning] = useState<string | null>(null);
  const [results, setResults] = useState<SimulatorResult[]>([]);

  async function runScenario(scenario: "valid" | "over_limit" | "bad_payee") {
    setRunning(scenario);
    try {
      let result: SimulatorResult;
      if (demoMode) {
        await new Promise((r) => setTimeout(r, 650));
        if (scenario === "valid") {
          result = {
            scenario,
            allowed: true,
            txHash: "72f46d5f068003b62df310cac369e897c7af52dc50f4f1b1d8511810407e736c",
            message: "Demo Mode: Simulated on-chain pay(1.00 USDC) succeeded.",
            amountUsdc: "1.00",
            payee: DEMO_PAYEE,
            timestamp: new Date().toISOString(),
            isDemoData: true,
            explorerUrl: stellarExpertTxUrl(
              "72f46d5f068003b62df310cac369e897c7af52dc50f4f1b1d8511810407e736c",
              network
            ),
          };
        } else if (scenario === "over_limit") {
          result = {
            scenario,
            allowed: false,
            errorName: "ExceedsPerTxCap",
            errorCode: 8,
            message: "Demo Mode: Soroban reverted atomically with ExceedsPerTxCap (#8).",
            amountUsdc: "3.50",
            payee: DEMO_PAYEE,
            timestamp: new Date().toISOString(),
            isDemoData: true,
          };
        } else {
          result = {
            scenario,
            allowed: false,
            errorName: "PayeeNotAllowed",
            errorCode: 10,
            message: "Demo Mode: Soroban reverted atomically with PayeeNotAllowed (#10).",
            amountUsdc: "1.00",
            payee: "GDRXE2BQUC3AZNPVFSCEZ76NJ3WWL25FYFK6RGZGIEKWE4SOOHSUJUJ6",
            timestamp: new Date().toISOString(),
            isDemoData: true,
          };
        }
      } else {
        const res = await fetch("/api/simulator", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenario }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || `HTTP ${res.status}`);
        }
        result = json as SimulatorResult;
      }

      setResults((prev) => [result, ...prev]);

      addLocalFeedItem({
        id: `sim-${Date.now()}`,
        status: result.allowed ? "APPROVED" : "BLOCKED",
        rawStatus: result.allowed ? "ON_CHAIN" : "BLOCKED",
        type: result.allowed ? "paid" : "rejected",
        txHash: result.txHash,
        timestamp: result.timestamp,
        agent: DEMO_AGENT_1,
        payee: result.payee,
        amountUsdc: result.amountUsdc,
        errorName: result.errorName,
        code: result.errorCode,
        ruleReason: result.message,
      });

      if (result.allowed) {
        toast.success("Payment allowed on-chain!");
      } else {
        toast.warning(`Payment blocked: ${result.errorName || "Policy rule"}`);
      }
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setRunning(null);
    }
  }

  return (
    <PageTransition>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Demo Simulator</h1>
        <p className="text-sm text-muted-foreground">
          Trigger live Stellar Testnet agent payment attempts and inspect atomic
          Soroban enforcement in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {SCENARIOS.map((s) => {
          const Icon = s.icon;
          const isRunning = running === s.id;
          return (
            <Card key={s.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-primary" />
                  <Badge variant="outline">{s.amount}</Badge>
                </div>
                <CardTitle className="pt-2">{s.title}</CardTitle>
                <CardDescription>{s.desc}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Expected: <span className="text-foreground">{s.expected}</span>
                </p>
                <Button
                  className="w-full"
                  variant={s.variant}
                  disabled={running !== null}
                  onClick={() => runScenario(s.id)}
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Executing on Soroban...
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-4 w-4" />
                      Run {s.title}
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Live Execution Results</CardTitle>
          <CardDescription>
            Each run calls `pay()` against the deployed Soroban contract on Testnet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {results.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Click any scenario above to test on-chain guardrails in 30 seconds.
            </p>
          ) : (
            <div className="space-y-3">
              {results.map((r, idx) => (
                <div
                  key={`${r.timestamp}-${idx}`}
                  className={`rounded-xl border p-4 ${
                    r.allowed
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-rose-500/30 bg-rose-500/5"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={r.allowed ? "success" : "destructive"}>
                        {r.allowed ? "ALLOWED ON-CHAIN" : `BLOCKED (${r.errorName})`}
                      </Badge>
                      {r.isDemoData && <Badge variant="warning">Demo Data</Badge>}
                      <span className="text-sm font-semibold">
                        ${r.amountUsdc} USDC
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      Payee: {shortAddr(r.payee, 5)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm">{r.message}</p>
                  {r.explorerUrl && (
                    <a
                      href={r.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      View Transaction on Stellar Expert
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageTransition>
  );
}
