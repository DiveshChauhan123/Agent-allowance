"use client";

import React, { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  connectFreighter,
  connectMetaMask,
  WalletProviderType,
} from "@/lib/stellar/client";
import { FeedItem, NetworkMode, NotificationPrefs } from "@/lib/stellar/types";

export interface TrackedAgentMeta {
  address: string;
  name: string;
  paused?: boolean;
}

interface AppContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  wallet: string | null;
  walletType: WalletProviderType | null;
  connecting: boolean;
  walletModalOpen: boolean;
  setWalletModalOpen: (open: boolean) => void;
  connectWallet: (provider?: WalletProviderType) => Promise<void>;
  disconnectWallet: () => void;
  demoMode: boolean;
  setDemoMode: (v: boolean) => void;
  network: NetworkMode;
  setNetwork: (n: NetworkMode) => void;
  notifications: NotificationPrefs;
  setNotifications: React.Dispatch<React.SetStateAction<NotificationPrefs>>;
  trackedAgents: TrackedAgentMeta[];
  addTrackedAgent: (agent: TrackedAgentMeta) => void;
  togglePauseAgent: (address: string) => void;
  localFeedItems: FeedItem[];
  addLocalFeedItem: (item: FeedItem) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_AGENT =
  process.env.NEXT_PUBLIC_AGENT_PUBLIC_KEY ||
  "GASOUMTICAF5D6CULBOGMJH3EMA7ZZ4J6PNUQOHZ66VX62UCVA43HNSU";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [wallet, setWallet] = useState<string | null>(null);
  const [walletType, setWalletType] = useState<WalletProviderType | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [network, setNetwork] = useState<NetworkMode>("testnet");
  const [notifications, setNotifications] = useState<NotificationPrefs>({
    blockedAlerts: true,
    dailyCapWarning: true,
    txConfirmed: true,
  });
  const [trackedAgents, setTrackedAgents] = useState<TrackedAgentMeta[]>([
    { address: DEFAULT_AGENT, name: "Market Signal Agent", paused: false },
  ]);
  const [localFeedItems, setLocalFeedItems] = useState<FeedItem[]>([]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("aa_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }
      const savedDemo = localStorage.getItem("aa_demo_mode");
      if (savedDemo === "true") setDemoMode(true);
      const savedNet = localStorage.getItem("aa_network");
      if (savedNet === "testnet" || savedNet === "mainnet") setNetwork(savedNet);
      const savedWallet = localStorage.getItem("aa_wallet");
      const savedWalletType = localStorage.getItem("aa_wallet_type") as WalletProviderType | null;
      if (savedWallet) {
        setWallet(savedWallet);
        setWalletType(savedWalletType || (savedWallet.startsWith("0x") ? "metamask" : "freighter"));
      }
      const savedAgents = localStorage.getItem("aa_tracked_agents");
      if (savedAgents) {
        const parsed = JSON.parse(savedAgents) as TrackedAgentMeta[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTrackedAgents(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Listen to MetaMask account changes
  useEffect(() => {
    if (typeof window === "undefined" || !window.ethereum?.on) return;
    const handleAccountsChanged = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      if (walletType === "metamask") {
        if (list.length === 0) {
          setWallet(null);
          setWalletType(null);
          localStorage.removeItem("aa_wallet");
          localStorage.removeItem("aa_wallet_type");
        } else {
          setWallet(list[0]);
          localStorage.setItem("aa_wallet", list[0]);
        }
      }
    };
    window.ethereum.on("accountsChanged", handleAccountsChanged);
    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleAccountsChanged);
    };
  }, [walletType]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("aa_theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleSetDemoMode = useCallback((v: boolean) => {
    setDemoMode(v);
    try {
      localStorage.setItem("aa_demo_mode", String(v));
    } catch {
      // ignore
    }
    toast.info(v ? "Demo Mode enabled (using recorded Testnet data)" : "Live Stellar Testnet mode enabled");
  }, []);

  const handleSetNetwork = useCallback((n: NetworkMode) => {
    setNetwork(n);
    try {
      localStorage.setItem("aa_network", n);
    } catch {
      // ignore
    }
    toast.info(`Switched network to Stellar ${n === "mainnet" ? "Mainnet" : "Testnet"}`);
  }, []);

  const connectWallet = useCallback(async (provider?: WalletProviderType) => {
    if (!provider) {
      setWalletModalOpen(true);
      return;
    }
    setConnecting(true);
    try {
      const addr =
        provider === "metamask"
          ? await connectMetaMask()
          : await connectFreighter();
      setWallet(addr);
      setWalletType(provider);
      setWalletModalOpen(false);
      try {
        localStorage.setItem("aa_wallet", addr);
        localStorage.setItem("aa_wallet_type", provider);
      } catch {
        // ignore
      }
      toast.success(
        provider === "metamask"
          ? "MetaMask wallet connected"
          : "Freighter wallet connected"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to connect ${provider}`
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    setWallet(null);
    setWalletType(null);
    try {
      localStorage.removeItem("aa_wallet");
      localStorage.removeItem("aa_wallet_type");
    } catch {
      // ignore
    }
    toast.info("Wallet disconnected");
  }, []);

  const addTrackedAgent = useCallback((agent: TrackedAgentMeta) => {
    setTrackedAgents((prev) => {
      const exists = prev.some((a) => a.address === agent.address);
      const next = exists
        ? prev.map((a) => (a.address === agent.address ? { ...a, ...agent } : a))
        : [...prev, agent];
      try {
        localStorage.setItem("aa_tracked_agents", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const togglePauseAgent = useCallback((address: string) => {
    setTrackedAgents((prev) => {
      const next = prev.map((a) =>
        a.address === address ? { ...a, paused: !a.paused } : a
      );
      try {
        localStorage.setItem("aa_tracked_agents", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const addLocalFeedItem = useCallback((item: FeedItem) => {
    setLocalFeedItems((prev) => [item, ...prev].slice(0, 50));
  }, []);

  return (
    <AppContext.Provider
      value={{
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
        setDemoMode: handleSetDemoMode,
        network,
        setNetwork: handleSetNetwork,
        notifications,
        setNotifications,
        trackedAgents,
        addTrackedAgent,
        togglePauseAgent,
        localFeedItems,
        addLocalFeedItem,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
