"use client";

import React from "react";
import { useParams } from "next/navigation";
import { PageTransition } from "@/components/shared/page-transition";
import { PolicyBuilder } from "@/components/policy/policy-builder";
import { useAllowanceData } from "@/hooks/use-allowance-data";
import { Skeleton } from "@/components/ui/skeleton";

export default function EditPolicyPage() {
  const params = useParams<{ id: string }>();
  const agentId = decodeURIComponent(params.id || "");
  const { loading, policies } = useAllowanceData();
  const existingPolicy = policies[agentId] || null;

  return (
    <PageTransition>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Edit Spending Policy</h1>
        <p className="text-sm text-muted-foreground">
          Update caps, expiry, or allowlisted payees for this agent.
        </p>
      </div>
      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <PolicyBuilder
          mode="edit"
          initialAgent={agentId}
          existingPolicy={existingPolicy}
        />
      )}
    </PageTransition>
  );
}
