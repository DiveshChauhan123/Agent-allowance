"use client";

import { useState } from "react";
import { toast } from "sonner";
import { stellarExpertTxUrl } from "@/lib/utils";
import { useApp } from "./use-app";

export function usePolicyTx(onSuccess?: () => void) {
  const { wallet, network } = useApp();
  const [pending, setPending] = useState(false);

  async function execute(label: string, fn: (owner: string) => Promise<string>) {
    if (!wallet) {
      toast.error("Connect your Freighter wallet first.");
      return null;
    }
    setPending(true);
    const toastId = toast.loading(`Signing "${label}" with Freighter...`);
    try {
      const txHash = await fn(wallet);
      toast.success(`${label} confirmed on Stellar!`, {
        id: toastId,
        action: {
          label: "View Tx",
          onClick: () => window.open(stellarExpertTxUrl(txHash, network), "_blank"),
        },
      });
      onSuccess?.();
      return txHash;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `${label} failed`, {
        id: toastId,
      });
      return null;
    } finally {
      setPending(false);
    }
  }

  return { pending, execute };
}
