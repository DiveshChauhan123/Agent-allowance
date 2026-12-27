"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Bot, Edit3, Pause, Play, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageTransition } from "@/components/shared/page-transition";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { useApp } from "@/hooks/use-app";
import { usePolicyTx } from "@/hooks/use-policy-tx";
import { submitRevoke } from "@/lib/stellar/client";
import { formatExpiry, formatUsdc, shortAddr } from "@/lib/utils";

export default function AgentsPage() {
  const router = useRouter();
  const { addTrackedAgent, togglePauseAgent } = useApp();
  const { loading, agents, refresh } = useAllowanceData();
  const { pending, execute } = usePolicyTx(refresh);

  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAddr, setNewAddr] = useState("");

  const handleAddAgent = (e: React.FormEvent) => {
    e.preventDefault();
    const addr = newAddr.trim();
    if (!addr.startsWith("G") || addr.length < 50) {
      toast.error("Enter a valid Stellar G... public key");
      return;
    }
    addTrackedAgent({
      address: addr,
      name: newName.trim() || "Custom AI Agent",
      paused: false,
    });
    setModalOpen(false);
    setNewName("");
    setNewAddr("");
    toast.success("Agent added to workspace");
    router.push(`/policy/new?agent=${encodeURIComponent(addr)}`);
  };

  const handleRevoke = async (agentAddr: string) => {
    await execute("Revoke Agent Policy", (owner) =>
      submitRevoke({ owner, agent: agentAddr })
    );
  };

  return (
    <PageTransition>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Delegated Agents</h1>
          <p className="text-sm text-muted-foreground">
            Manage agent keypairs, daily budget utilization, and instant revocation.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add agent
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active &amp; Historical Agents</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : agents.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="No agents configured"
              description="Add an AI agent public key and create its on-chain spending policy."
              action={
                <Button onClick={() => setModalOpen(true)}>Add agent</Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="pb-3 pr-4 font-medium">Agent</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 pr-4 font-medium">Budget Used (Daily)</th>
                    <th className="pb-3 pr-4 font-medium">Vault Balance</th>
                    <th className="pb-3 pr-4 font-medium">Expiry</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {agents.map((agent) => {
                    const p = agent.policy;
                    const spent = p ? Number(formatUsdc(p.daily_spent)) : 0;
                    const cap = p ? Number(formatUsdc(p.daily_cap)) : 0;
                    const pct = cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0;

                    return (
                      <tr key={agent.address} className="group">
                        <td className="py-4 pr-4">
                          <div className="font-medium">{agent.name}</div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {shortAddr(agent.address, 6)}
                          </div>
                        </td>
                        <td className="py-4 pr-4">
                          <Badge
                            variant={
                              agent.status === "Active"
                                ? "success"
                                : agent.status === "Paused"
                                ? "warning"
                                : "destructive"
                            }
                          >
                            {agent.status}
                          </Badge>
                        </td>
                        <td className="py-4 pr-4 min-w-[180px]">
                          {p ? (
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-xs">
                                <span>${spent.toFixed(2)}</span>
                                <span className="text-muted-foreground">
                                  / ${cap.toFixed(2)} USDC
                                </span>
                              </div>
                              <Progress value={pct} />
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              No on-chain policy
                            </span>
                          )}
                        </td>
                        <td className="py-4 pr-4 font-medium">
                          {p ? `$${formatUsdc(p.balance)}` : "—"}
                        </td>
                        <td className="py-4 pr-4 text-xs text-muted-foreground">
                          {p ? formatExpiry(p.expiry) : "—"}
                        </td>
                        <td className="py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link href={`/policy/${encodeURIComponent(agent.address)}`}>
                              <Button variant="outline" size="sm" className="gap-1">
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={agent.status === "Revoked"}
                              onClick={() => {
                                togglePauseAgent(agent.address);
                                toast.info(
                                  agent.status === "Paused"
                                    ? "Agent resumed locally"
                                    : "Agent paused locally"
                                );
                              }}
                              className="gap-1"
                            >
                              {agent.status === "Paused" ? (
                                <>
                                  <Play className="h-3.5 w-3.5" />
                                  Resume
                                </>
                              ) : (
                                <>
                                  <Pause className="h-3.5 w-3.5" />
                                  Pause
                                </>
                              )}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={pending || agent.status === "Revoked" || !p}
                              onClick={() => handleRevoke(agent.address)}
                              className="gap-1"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Revoke
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add AI Agent"
        description="Register an agent keypair and configure its on-chain spending policy."
      >
        <form onSubmit={handleAddAgent} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="agent-name">Agent Label</Label>
            <Input
              id="agent-name"
              placeholder="e.g. Research & Audit Bot"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-address">Agent Stellar Public Key</Label>
            <Input
              id="agent-address"
              placeholder="G..."
              className="font-mono text-xs"
              value={newAddr}
              onChange={(e) => setNewAddr(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Continue to Policy Builder</Button>
          </div>
        </form>
      </Dialog>
    </PageTransition>
  );
}
