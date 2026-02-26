"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatCurrency } from "@/lib/utils";

interface DataPoint {
  name: string;
  revenue: number;
  cogs: number;
  fixed: number;
  variable: number;
}

interface RevenueCostsChartProps {
  revenue: number;
  cogs: number;
  fixedCosts: number;
  variableCosts: number;
}

export function RevenueCostsChart({
  revenue,
  cogs,
  fixedCosts,
  variableCosts,
}: RevenueCostsChartProps) {
  const data: DataPoint[] = [
    {
      name: "Revenue",
      revenue,
      cogs: 0,
      fixed: 0,
      variable: 0,
    },
    {
      name: "COGS",
      revenue: 0,
      cogs,
      fixed: 0,
      variable: 0,
    },
    {
      name: "Fixed",
      revenue: 0,
      cogs: 0,
      fixed: fixedCosts,
      variable: 0,
    },
    {
      name: "Variable",
      revenue: 0,
      cogs: 0,
      fixed: 0,
      variable: variableCosts,
    },
  ];

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ left: 60 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis type="number" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
        <YAxis type="category" dataKey="name" width={55} />
        <Tooltip formatter={(v: number) => formatCurrency(v)} />
        <Legend />
        <Bar dataKey="revenue" fill="hsl(var(--primary))" name="Revenue" />
        <Bar dataKey="cogs" fill="#f59e0b" name="COGS" />
        <Bar dataKey="fixed" fill="#ef4444" name="Fixed Costs" />
        <Bar dataKey="variable" fill="#8b5cf6" name="Variable Costs" />
      </BarChart>
    </ResponsiveContainer>
  );
}
