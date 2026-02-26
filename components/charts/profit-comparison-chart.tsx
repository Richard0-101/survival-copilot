"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatCurrency } from "@/lib/utils";

interface ProfitComparisonChartProps {
  baselineProfit: number;
  scenarioProfit: number;
}

export function ProfitComparisonChart({
  baselineProfit,
  scenarioProfit,
}: ProfitComparisonChartProps) {
  const data = [
    { name: "Baseline", profit: baselineProfit },
    { name: "Scenario", profit: scenarioProfit },
  ];

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis dataKey="name" />
        <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
        <Tooltip formatter={(v: number) => formatCurrency(v)} />
        <Bar
          dataKey="profit"
          fill="hsl(var(--primary))"
          name="Profit"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
