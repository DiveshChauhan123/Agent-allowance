import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "AgentAllowance — On-Chain AI Spending Policy on Stellar",
  description:
    "Safely delegate a USDC budget to an AI agent on Stellar Soroban with per-tx caps, daily limits, allowlists, and instant revocation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          backgroundColor: "#090b10",
          color: "#e6edf3",
          fontFamily:
            'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          minHeight: "100vh",
        }}
      >
        {children}
      </body>
    </html>
  );
}
