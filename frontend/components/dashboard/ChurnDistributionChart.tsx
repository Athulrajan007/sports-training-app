"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer } from "recharts";
import type { ChurnBucket } from "@/types";

interface Props { buckets: ChurnBucket[] }

function bucketColor(range: string): string {
  const start = parseInt(range.split("-")[0], 10);
  if (start < 30) return "#22c55e";
  if (start < 60) return "#f59e0b";
  return "#ef4444";
}

export function ChurnDistributionChart({ buckets }: Props) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Churn Score Distribution</h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={buckets} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="range" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            formatter={(v: number) => [v, "Members"]}
            contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: 12 }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {buckets.map((b) => (
              <Cell key={b.range} fill={bucketColor(b.range)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
