import type { Metadata } from "next";
import { Inter } from "next/font/google";
import React from "react";
import { Toaster } from "sonner";
import { AppProvider } from "@/components/providers/app-provider";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgentAllowance — On-Chain AI Spending Policy on Stellar",
  description:
    "Give your AI agent a budget, not your wallet. Enforce per-tx caps, daily limits, allowlists, and instant revocation on Stellar Soroban.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} dark`} suppressHydrationWarning>
      <body className="font-sans min-h-screen bg-background text-foreground">
        <AppProvider>
          <AppShell>{children}</AppShell>
          <Toaster richColors position="bottom-right" />
        </AppProvider>
      </body>
    </html>
  );
}
