"use client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine,
  Brush, ResponsiveContainer,
} from "recharts";
import type { WeeklyVisit } from "@/types";

interface Props { data: WeeklyVisit[]; avgVisits: number }

export function VisitFrequencyChart({ data, avgVisits }: Props) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card">
      <h3 className="text-sm font-semibold text-[#1d1d1f] mb-4">Visit Frequency (Last 52 Weeks)</h3>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 30 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
          <XAxis dataKey="week" tick={{ fontSize: 9, fill: "#9ca3af" }} tickLine={false} axisLine={false} interval={7} />
          <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            formatter={(v: number) => [v, "Visits"]}
            labelFormatter={(l) => `Week: ${l}`}
            contentStyle={{ borderRadius: "12px", border: "1px solid #e5e7eb", background: "#fff", color: "#1d1d1f", fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          />
          <ReferenceLine y={avgVisits} stroke="#d1d5db" strokeDasharray="4 4" label={{ value: "Avg", position: "right", fontSize: 10, fill: "#9ca3af" }} />
          <Bar dataKey="count" fill="#0071e3" radius={[2, 2, 0, 0]} />
          <Brush dataKey="week" height={20} stroke="#e5e7eb" travellerWidth={6} fill="#f9fafb" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
