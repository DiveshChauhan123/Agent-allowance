import React from "react";
import { CheckCircle2, ShieldAlert, Ban, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FeedItem } from "@/lib/stellar/types";

export function StatusBadge({ status }: { status: FeedItem["status"] }) {
  if (status === "APPROVED") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" />
        Approved
      </Badge>
    );
  }
  if (status === "BLOCKED") {
    return (
      <Badge variant="destructive">
        <ShieldAlert className="h-3 w-3" />
        Blocked
      </Badge>
    );
  }
  if (status === "REVOKED") {
    return (
      <Badge variant="warning">
        <Ban className="h-3 w-3" />
        Revoked
      </Badge>
    );
  }
  return (
    <Badge variant="default">
      <FileText className="h-3 w-3" />
      Policy
    </Badge>
  );
}
