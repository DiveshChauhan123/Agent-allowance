"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageTransition } from "@/components/shared/page-transition";
import { PolicyBuilder } from "@/components/policy/policy-builder";

function NewPolicyContent() {
  const searchParams = useSearchParams();
  const agent = searchParams.get("agent") || undefined;

  return (
    <PageTransition>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create Spending Policy</h1>
        <p className="text-sm text-muted-foreground">
          Define hard on-chain guardrails and fund your agent&apos;s USDC allowance.
        </p>
      </div>
      <PolicyBuilder mode="create" initialAgent={agent} />
    </PageTransition>
  );
}

export default function NewPolicyPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading policy builder...</div>}>
      <NewPolicyContent />
    </Suspense>
  );
}
