"use client";

import React from "react";
import { FlaskConical } from "lucide-react";
import { useApp } from "@/hooks/use-app";

export function DemoBanner() {
  const { demoMode, setDemoMode } = useApp();
  if (!demoMode) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300"
    >
      <div className="flex items-center gap-2 font-medium">
        <FlaskConical className="h-4 w-4 shrink-0" />
        <span>
          <strong>Demo Data Active:</strong> Displaying recorded Stellar Testnet
          snapshot for fast offline/presentation preview.
        </span>
      </div>
      <button
        type="button"
        onClick={() => setDemoMode(false)}
        className="font-semibold underline underline-offset-2 hover:opacity-80"
      >
        Switch to Live Testnet
      </button>
    </div>
  );
}
