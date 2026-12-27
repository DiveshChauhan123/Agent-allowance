"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SpendingPoint } from "@/lib/stellar/types";

export function SpendingChart({
  data,
  dailyCap,
}: {
  data: SpendingPoint[];
  dailyCap: number;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="spentGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(239, 84%, 67%)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="hsl(239, 84%, 67%)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12 }}
            className="text-muted-foreground fill-muted-foreground"
          />
          <YAxis
            tick={{ fontSize: 12 }}
            tickFormatter={(v) => `$${v}`}
            className="text-muted-foreground fill-muted-foreground"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "hsl(var(--card))",
              borderColor: "hsl(var(--border))",
              borderRadius: "0.75rem",
              fontSize: "12px",
            }}
            formatter={(value) => [`$${Number(value).toFixed(2)} USDC`, "Cumulative Spent"]}
          />
          <ReferenceLine
            y={dailyCap}
            stroke="#f59e0b"
            strokeDasharray="4 4"
            label={{
              value: `Daily Cap ($${dailyCap.toFixed(2)})`,
              position: "insideTopRight",
              fill: "#f59e0b",
              fontSize: 11,
            }}
          />
          <Area
            type="monotone"
            dataKey="spent"
            stroke="hsl(239, 84%, 67%)"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#spentGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
