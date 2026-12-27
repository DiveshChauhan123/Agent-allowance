"use client";

import React, { useMemo, useState } from "react";
import { Activity, ExternalLink, Search, ShieldCheck, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageTransition } from "@/components/shared/page-transition";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { useApp } from "@/hooks/use-app";
import { FeedItem } from "@/lib/stellar/types";
import { formatTimestamp, shortAddr, stellarExpertTxUrl } from "@/lib/utils";

export default function ActivityPage() {
  const { network } = useApp();
  const { loading, feed, agents } = useAllowanceData();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [agentFilter, setAgentFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [selected, setSelected] = useState<FeedItem | null>(null);

  const filtered = useMemo(() => {
    return feed.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (agentFilter !== "ALL" && item.agent !== agentFilter) return false;
      if (dateFilter) {
        const itemDay = item.timestamp.slice(0, 10);
        if (itemDay !== dateFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          item.txHash,
          item.agent,
          item.payee,
          item.errorName,
          item.type,
          item.ruleReason,
          item.endpoint,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [feed, statusFilter, agentFilter, dateFilter, search]);

  return (
    <PageTransition>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Activity Feed</h1>
        <p className="text-sm text-muted-foreground">
          Real-time stream of Soroban contract events and blocked payment attempts.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search events"
              placeholder="Search tx hash, agent, rule..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All Statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="BLOCKED">Blocked</option>
            <option value="REVOKED">Revoked</option>
            <option value="POLICY">Policy Updates</option>
          </select>
          <select
            aria-label="Filter by agent"
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All Agents</option>
            {agents.map((a) => (
              <option key={a.address} value={a.address}>
                {a.name} ({shortAddr(a.address, 4)})
              </option>
            ))}
          </select>
          <Input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* Event List */}
      <Card>
        <CardHeader>
          <CardTitle>Events ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No matching events"
              description="Try clearing your filters or trigger a payment in the Simulator."
            />
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(item);
                    }
                  }}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 px-2 -mx-2 rounded-lg cursor-pointer hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.status} />
                      <span className="text-sm font-medium">
                        {item.errorName || item.type}
                      </span>
                      {item.agent && (
                        <span className="font-mono text-xs text-muted-foreground">
                          Agent: {shortAddr(item.agent, 4)}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground max-w-xl">
                      {item.ruleReason}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-semibold">
                        {item.amountUsdc ? `$${item.amountUsdc} USDC` : "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatTimestamp(item.timestamp)}
                      </div>
                    </div>
                    {item.txHash && (
                      <a
                        href={stellarExpertTxUrl(item.txHash, network)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="View transaction on Stellar Expert"
                        className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Event Inspection"
        subtitle={selected ? formatTimestamp(selected.timestamp) : undefined}
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center justify-between">
              <StatusBadge status={selected.status} />
              {selected.amountUsdc && (
                <span className="text-lg font-bold">${selected.amountUsdc} USDC</span>
              )}
            </div>

            <div
              className={`rounded-xl border p-4 ${
                selected.status === "BLOCKED"
                  ? "border-rose-500/30 bg-rose-500/10"
                  : "border-emerald-500/30 bg-emerald-500/10"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {selected.status === "BLOCKED" ? (
                  <ShieldAlert className="h-4 w-4 text-rose-500" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                )}
                <span>Policy Rule Evaluation</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-foreground">
                {selected.ruleReason}
              </p>
              {selected.code && (
                <Badge variant="outline" className="mt-3 font-mono text-[11px]">
                  AllowanceError #{selected.code}: {selected.errorName}
                </Badge>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-border p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Event Type</span>
                <span className="font-mono font-medium">{selected.type}</span>
              </div>
              {selected.agent && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Agent</span>
                  <span className="font-mono">{shortAddr(selected.agent, 6)}</span>
                </div>
              )}
              {selected.payee && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Payee</span>
                  <span className="font-mono">{shortAddr(selected.payee, 6)}</span>
                </div>
              )}
              {selected.ledger && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Ledger</span>
                  <span className="font-mono">#{selected.ledger}</span>
                </div>
              )}
              {selected.txHash && (
                <div className="pt-2 border-t border-border">
                  <a
                    href={stellarExpertTxUrl(selected.txHash, network)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm" className="w-full gap-2">
                      View on Stellar Expert
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </PageTransition>
  );
}
