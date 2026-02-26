"use client";

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ZAxis,
} from "recharts";

const IMPACT_MAP = { Low: 1, Medium: 2, High: 3 };
const LIKELIHOOD_MAP = { Low: 1, Medium: 2, High: 3 };

export interface Risk {
  risk: string;
  likelihood: "Low" | "Medium" | "High";
  impact: "Low" | "Medium" | "High";
  mitigation: string;
}

interface RiskQuadrantChartProps {
  risks: Risk[];
}

export function RiskQuadrantChart({ risks }: RiskQuadrantChartProps) {
  const data = risks.map((r) => ({
    ...r,
    x: LIKELIHOOD_MAP[r.likelihood],
    y: IMPACT_MAP[r.impact],
    z: 100,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          type="number"
          dataKey="x"
          domain={[0.5, 3.5]}
          tickFormatter={(v) =>
            v === 1 ? "Low" : v === 2 ? "Medium" : v === 3 ? "High" : ""
          }
          name="Likelihood"
        />
        <YAxis
          type="number"
          dataKey="y"
          domain={[0.5, 3.5]}
          tickFormatter={(v) =>
            v === 1 ? "Low" : v === 2 ? "Medium" : v === 3 ? "High" : ""
          }
          name="Impact"
        />
        <ZAxis type="number" dataKey="z" range={[50, 400]} />
        <Tooltip
          formatter={(_, __, props: { payload?: { risk: string; mitigation: string } }) =>
            props?.payload?.risk
          }
          content={({ active, payload }) => {
            if (!active || !payload?.[0]) return null;
            const p = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="font-medium">{p.risk}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {p.mitigation}
                </p>
              </div>
            );
          }}
        />
        <Scatter
          name="Risks"
          data={data}
          fill="hsl(var(--primary))"
          fillOpacity={0.7}
        />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
