"use client";

import React, { useState } from "react";
import {
  Copy,
  FlaskConical,
  LogOut,
  Moon,
  Sun,
  Wallet,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApp } from "@/hooks/use-app";
import { shortAddr } from "@/lib/utils";

export function HeaderControls() {
  const {
    theme,
    toggleTheme,
    wallet,
    walletType,
    connecting,
    walletModalOpen,
    setWalletModalOpen,
    connectWallet,
    disconnectWallet,
    demoMode,
    setDemoMode,
    network,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleCopy = () => {
    if (!wallet) return;
    navigator.clipboard?.writeText(wallet);
    toast.success("Address copied");
    setMenuOpen(false);
  };

  return (
    <>
      <div className="flex items-center gap-2 sm:gap-3">
        <Badge
          variant={network === "testnet" ? "default" : "warning"}
          className="hidden sm:inline-flex"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          Stellar {network === "testnet" ? "Testnet" : "Mainnet"}
        </Badge>

        <button
          type="button"
          onClick={() => setDemoMode(!demoMode)}
          aria-pressed={demoMode}
          title="Toggle recorded Testnet demo data"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            demoMode
              ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span className="hidden md:inline">
            {demoMode ? "Demo Data" : "Demo Mode"}
          </span>
        </button>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>

        {wallet ? (
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMenuOpen((v) => !v)}
              className="gap-2 font-mono text-xs"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="hidden sm:inline font-sans text-[11px] text-muted-foreground">
                {walletType === "metamask" ? "MetaMask" : "Freighter"}
              </span>
              {shortAddr(wallet, 4)}
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 rounded-xl border border-border bg-card p-1.5 shadow-lg z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopy}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-accent"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy address
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setWalletModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-accent"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Switch wallet
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    disconnectWallet();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              </div>
            )}
          </div>
        ) : (
          <Button
            size="sm"
            onClick={() => setWalletModalOpen(true)}
            disabled={connecting}
            className="gap-1.5"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>{connecting ? "Connecting..." : "Connect Wallet"}</span>
          </Button>
        )}
      </div>

      <Dialog
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        title="Connect Wallet"
        description="Choose MetaMask or Stellar Freighter to connect to AgentAllowance."
      >
        <div className="space-y-3">
          <button
            type="button"
            disabled={connecting}
            onClick={() => connectWallet("metamask")}
            className="flex w-full items-center justify-between rounded-xl border border-border bg-background p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500/15 text-orange-500 font-bold text-sm">
                MM
              </div>
              <div>
                <div className="font-semibold text-sm">MetaMask</div>
                <div className="text-xs text-muted-foreground">
                  Connect your MetaMask browser extension
                </div>
              </div>
            </div>
            <Badge variant="outline">EIP-1193</Badge>
          </button>

          <button
            type="button"
            disabled={connecting}
            onClick={() => connectWallet("freighter")}
            className="flex w-full items-center justify-between rounded-xl border border-border bg-background p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">Freighter (Stellar)</div>
                <div className="text-xs text-muted-foreground">
                  Required for signing on-chain Soroban transactions
                </div>
              </div>
            </div>
            <Badge variant="default">Stellar</Badge>
          </button>
        </div>
      </Dialog>
    </>
  );
}
