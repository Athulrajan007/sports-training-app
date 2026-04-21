"use client";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { MRRPoint } from "@/types";

interface Props { data: MRRPoint[] }

export function RevenueAreaChart({ data }: Props) {
  const formatted = data.map((d) => ({
    ...d,
    month: d.month.slice(0, 7),
  }));

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card flex-1 flex flex-col">
      <h3 className="text-sm font-semibold text-[#1d1d1f] mb-4">Monthly Recurring Revenue</h3>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#0071e3" stopOpacity={0.12} />
              <stop offset="95%" stopColor="#0071e3" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} tickLine={false} axisLine={false}
            tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
          <Tooltip
            formatter={(v: number) => [`$${v.toLocaleString()}`, "MRR"]}
            contentStyle={{ borderRadius: "12px", border: "1px solid #e5e7eb", background: "#fff", color: "#1d1d1f", fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          />
          <Area type="monotone" dataKey="mrr" stroke="#0071e3" strokeWidth={2} fill="url(#mrrGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
