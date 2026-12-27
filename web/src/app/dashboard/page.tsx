"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Coins,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTransition } from "@/components/shared/page-transition";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { SpendingChart } from "@/components/dashboard/spending-chart";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { formatTimestamp, shortAddr } from "@/lib/utils";

export default function DashboardPage() {
  const { loading, error, isDemoData, refresh, totals, spendingSeries, feed } =
    useAllowanceData();

  const metrics = [
    {
      label: "Wallet Balance",
      value:
        totals.walletBalanceUsdc === "—"
          ? "—"
          : `$${totals.walletBalanceUsdc}`,
      sub: "Owner USDC (SAC)",
      icon: Wallet,
    },
    {
      label: "Total Allowance",
      value: `$${totals.totalAllowanceUsdc}`,
      sub: "Locked in Soroban vault",
      icon: ShieldCheck,
    },
    {
      label: "Spent Today",
      value: `$${totals.spentTodayUsdc}`,
      sub: "Current UTC 24h window",
      icon: TrendingUp,
    },
    {
      label: "Remaining Daily Cap",
      value: `$${totals.remainingDailyUsdc}`,
      sub: `of $${totals.dailyCapUsdc} daily limit`,
      icon: Coins,
    },
  ];

  return (
    <PageTransition>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">
            Monitor delegated agent budgets, daily velocity, and on-chain guardrails.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/policy/new">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              New Policy
            </Button>
          </Link>
        </div>
      </div>

      {error && !isDemoData && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to sync with Stellar Testnet: {error}
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  {m.label}
                </CardDescription>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-8 w-28" />
                ) : (
                  <div className="text-2xl font-bold">{m.value}</div>
                )}
                <p className="mt-1 text-xs text-muted-foreground">{m.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Spending Chart + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Spending vs Daily Cap</CardTitle>
              <CardDescription>
                Cumulative USDC spent across active policies against the daily cap.
              </CardDescription>
            </div>
            {isDemoData && <Badge variant="warning">Demo Data</Badge>}
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <SpendingChart
                data={spendingSeries}
                dailyCap={Number(totals.dailyCapUsdc) || 5}
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest payments &amp; blocked calls</CardDescription>
            </div>
            <Link
              href="/activity"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : feed.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity yet"
                description="Run a payment in the Simulator to see live Soroban events."
                action={
                  <Link href="/simulator">
                    <Button size="sm">Open Simulator</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {feed.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={item.status} />
                        <span className="truncate font-mono text-xs text-muted-foreground">
                          {item.agent ? shortAddr(item.agent, 4) : item.type}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {formatTimestamp(item.timestamp)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold">
                        {item.amountUsdc ? `$${item.amountUsdc}` : "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">USDC</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
