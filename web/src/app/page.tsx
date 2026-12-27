"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  Lock,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DemoBanner } from "@/components/shared/demo-banner";
import { useAllowanceData } from "@/hooks/use-allowance-data";

const STEPS = [
  {
    step: "01",
    title: "Set rules",
    description:
      "Deposit USDC into the Soroban vault and define per-tx caps, daily limits, expiry, and allowlisted payees.",
    icon: Sliders,
  },
  {
    step: "02",
    title: "Agent pays",
    description:
      "Your AI agent signs pay() for HTTP 402 APIs using its own keypair—zero access to your main wallet.",
    icon: Bot,
  },
  {
    step: "03",
    title: "You stay in control",
    description:
      "Out-of-policy calls revert atomically on-chain. Pause, edit caps, or revoke & refund in one click.",
    icon: ShieldCheck,
  },
];

const FEATURES = [
  {
    title: "Per-Tx & Daily Caps",
    desc: "Hard i128 bounds enforced in Rust on Soroban, with automatic UTC 24h counter resets.",
    icon: Lock,
  },
  {
    title: "Payee Allowlists",
    desc: "Restrict agent spending exclusively to verified API vendors and treasury addresses.",
    icon: CheckCircle2,
  },
  {
    title: "Instant Revocation",
    desc: "Freeze any agent immediately and atomically refund all remaining USDC to your wallet.",
    icon: Ban,
  },
  {
    title: "x402 HTTP 402 Ready",
    desc: "Drop-in payment verification for autonomous API calls and paywalled machine commerce.",
    icon: Zap,
  },
  {
    title: "Expiring Mandates",
    desc: "Time-bound sessions automatically expire after your chosen ledger timestamp.",
    icon: Clock,
  },
  {
    title: "Real-Time Telemetry",
    desc: "Stream committed Soroban events and blocked attempt logs directly in your dashboard.",
    icon: ShieldAlert,
  },
];

export default function LandingPage() {
  const { loading, isDemoData, totals } = useAllowanceData();

  return (
    <div className="flex flex-col">
      <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
        <DemoBanner />
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Badge variant="default" className="mb-6 px-3 py-1 text-xs">
              On-Chain Spending Policy Layer on Stellar Soroban
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
              Give your AI agent a budget,{" "}
              <span className="text-primary">not your wallet</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Delegate USDC allowances with hard on-chain per-transaction caps,
              daily limits, payee allowlists, and one-click atomic revocation.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/dashboard">
                <Button size="lg" className="gap-2">
                  Launch App
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/simulator">
                <Button size="lg" variant="outline" className="gap-2">
                  <PlayCircle className="h-4 w-4" />
                  Watch Demo
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Live Testnet Stats */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Card className="bg-card/80">
              <CardContent className="p-6 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Total Payments
                  </span>
                  {isDemoData && <Badge variant="warning">Demo</Badge>}
                </div>
                {loading ? (
                  <Skeleton className="mt-3 h-8 w-24" />
                ) : (
                  <p className="mt-2 text-3xl font-bold">{totals.totalPayments}</p>
                )}
              </CardContent>
            </Card>
            <Card className="bg-card/80">
              <CardContent className="p-6 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Blocked Attempts
                  </span>
                  {isDemoData && <Badge variant="warning">Demo</Badge>}
                </div>
                {loading ? (
                  <Skeleton className="mt-3 h-8 w-24" />
                ) : (
                  <p className="mt-2 text-3xl font-bold text-rose-500">
                    {totals.blockedAttempts}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="bg-card/80">
              <CardContent className="p-6 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    USDC Protected
                  </span>
                  {isDemoData && <Badge variant="warning">Demo</Badge>}
                </div>
                {loading ? (
                  <Skeleton className="mt-3 h-8 w-32" />
                ) : (
                  <p className="mt-2 text-3xl font-bold text-emerald-500">
                    ${totals.usdcProtected}
                  </p>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-border bg-muted/30 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How it works
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Three steps to safe autonomous agent payments.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.25, delay: idx * 0.08 }}
                >
                  <Card className="h-full">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          STEP {item.step}
                        </span>
                      </div>
                      <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Built for real-world agent security
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Every guardrail is enforced on-chain—never just in client prompts.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title}>
                  <CardContent className="p-6">
                    <Icon className="h-5 w-5 text-primary" />
                    <h3 className="mt-3 text-base font-semibold">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {f.desc}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Built on Stellar */}
      <section className="border-t border-border bg-muted/30 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Built on Stellar
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Fast finality, sub-cent fees, and native SEP-41 asset support.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <Card>
              <CardContent className="p-6">
                <ShieldCheck className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-base font-semibold">Soroban Smart Contracts</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Written in Rust (`soroban-sdk` v30) with typed `AllowanceError`
                  codes and atomic state reverts.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <Zap className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-base font-semibold">x402 HTTP 402 Protocol</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Autonomous paywall negotiation where agents pay on-chain and
                  retry with `X-Payment-Tx`.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <Coins className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-base font-semibold">Native USDC (SAC)</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Deterministic USD-denominated budgets settled in Stellar Asset
                  Contract USDC.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row text-sm text-muted-foreground">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            AgentAllowance · Stellar Testnet
          </div>
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/simulator" className="hover:text-foreground">
              Simulator
            </Link>
            <a
              href="https://github.com/DiveshChauhan123/Agent-allowance"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-foreground"
            >
              <ExternalLink className="h-4 w-4" />
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}


