"use client";

import React, { useState } from "react";
import { AlertTriangle, Bell, Globe, ShieldOff, Wallet } from "lucide-react";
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
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageTransition } from "@/components/shared/page-transition";
import { useApp } from "@/hooks/use-app";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { usePolicyTx } from "@/hooks/use-policy-tx";
import { submitRevoke } from "@/lib/stellar/client";
import { shortAddr } from "@/lib/utils";

export default function SettingsPage() {
  const {
    network,
    setNetwork,
    wallet,
    walletType,
    setWalletModalOpen,
    disconnectWallet,
    notifications,
    setNotifications,
  } = useApp();
  const { agents, refresh } = useAllowanceData();
  const { pending, execute } = usePolicyTx(refresh);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const activePolicies = agents.filter(
    (a) => a.policy && !a.policy.revoked
  );

  const handleRevokeAll = async () => {
    setConfirmOpen(false);
    if (activePolicies.length === 0) {
      toast.info("No active on-chain policies to revoke.");
      return;
    }
    for (const ag of activePolicies) {
      await execute(`Revoke ${ag.name}`, (owner) =>
        submitRevoke({ owner, agent: ag.address })
      );
    }
  };

  return (
    <PageTransition>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure Stellar network, wallet connection, alerts, and emergency controls.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Network */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <CardTitle>Stellar Network</CardTitle>
            </div>
            <CardDescription>
              Select which Stellar Soroban network to query and sign against.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button
              variant={network === "testnet" ? "default" : "outline"}
              onClick={() => setNetwork("testnet")}
            >
              Testnet (Active)
            </Button>
            <Button
              variant={network === "mainnet" ? "default" : "outline"}
              onClick={() => setNetwork("mainnet")}
            >
              Mainnet
            </Button>
          </CardContent>
        </Card>

        {/* Connected Wallet */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-primary" />
              <CardTitle>Connected Wallet</CardTitle>
            </div>
            <CardDescription>
              Connected MetaMask or Stellar Freighter wallet.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            {wallet ? (
              <>
                <div>
                  <Badge variant="success">{walletType === "metamask" ? "MetaMask Connected" : "Freighter Connected"}</Badge>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {shortAddr(wallet, 8)}
                  </p>
                </div>
                <Button variant="outline" onClick={disconnectWallet}>
                  Disconnect
                </Button>
              </>
            ) : (
              <>
                <span className="text-sm text-muted-foreground">
                  No wallet connected
                </span>
                <Button onClick={() => setWalletModalOpen(true)}>Connect Wallet</Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <CardTitle>Notification Preferences</CardTitle>
            </div>
            <CardDescription>
              Choose which real-time alerts appear in your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="notif-blocked">Blocked payment alerts</Label>
                <p className="text-xs text-muted-foreground">
                  Notify immediately when Soroban reverts an agent payment.
                </p>
              </div>
              <Switch
                id="notif-blocked"
                checked={notifications.blockedAlerts}
                onCheckedChange={(v) =>
                  setNotifications((p) => ({ ...p, blockedAlerts: v }))
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="notif-cap">Daily cap 80% warning</Label>
                <p className="text-xs text-muted-foreground">
                  Warn when an agent consumes 80% of its 24h UTC allowance.
                </p>
              </div>
              <Switch
                id="notif-cap"
                checked={notifications.dailyCapWarning}
                onCheckedChange={(v) =>
                  setNotifications((p) => ({ ...p, dailyCapWarning: v }))
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="notif-tx">Transaction confirmations</Label>
                <p className="text-xs text-muted-foreground">
                  Show toast notifications with Stellar Expert links after signing.
                </p>
              </div>
              <Switch
                id="notif-tx"
                checked={notifications.txConfirmed}
                onCheckedChange={(v) =>
                  setNotifications((p) => ({ ...p, txConfirmed: v }))
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="lg:col-span-2 border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              <CardTitle>Danger Zone</CardTitle>
            </div>
            <CardDescription>
              Immediately revoke all active agent policies and refund remaining
              USDC balances to your owner wallet.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {activePolicies.length} active on-chain{" "}
              {activePolicies.length === 1 ? "policy" : "policies"} found.
            </p>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => setConfirmOpen(true)}
              className="gap-2"
            >
              <ShieldOff className="h-4 w-4" />
              Revoke all access
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Revoke all agent access?"
        description="This submits an on-chain revoke() transaction for every active agent policy, freezing spending immediately and refunding remaining USDC."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleRevokeAll}>
            Confirm Revoke All
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}


