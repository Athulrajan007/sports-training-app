"use client";
import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { getRenewalForecast } from "@/lib/api";
import type { RenewalMember } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";

const gradeColors: Record<string, { text: string; bg: string }> = {
  A: { text: "#16a34a", bg: "#f0fdf4" },
  B: { text: "#0d9488", bg: "#f0fdfa" },
  C: { text: "#d97706", bg: "#fffbeb" },
  D: { text: "#ea580c", bg: "#fff7ed" },
  F: { text: "#dc2626", bg: "#fef2f2" },
};

const bucketMeta = {
  "0-7":   { label: "Critical (0–7 days)",   color: "#dc2626", bg: "#fef2f2" },
  "8-30":  { label: "Urgent (8–30 days)",    color: "#d97706", bg: "#fffbeb" },
  "31-60": { label: "Planned (31–60 days)",  color: "#0071e3", bg: "#eff6ff" },
  "61-90": { label: "Horizon (61–90 days)",  color: "#6b7280", bg: "#f9fafb" },
} as const;

function MemberRow({ m }: { m: RenewalMember }) {
  const gc = m.health_grade ? gradeColors[m.health_grade] : null;
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center font-semibold text-xs flex-shrink-0">
            {m.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <p className="font-medium text-[#1d1d1f] text-sm">{m.name}</p>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 capitalize">
          {m.plan_type}
        </span>
      </td>
      <td className="px-4 py-3 text-xs text-gray-500">{m.city ?? "—"}</td>
      <td className="px-4 py-3 font-semibold text-[#1d1d1f] tabular-nums">{formatCurrency(m.plan_price)}/mo</td>
      <td className="px-4 py-3 text-xs text-gray-400">{formatDate(m.end_date)}</td>
      <td className="px-4 py-3">
        <span className={`text-xs font-bold tabular-nums ${m.days_remaining <= 7 ? "text-red-600" : m.days_remaining <= 30 ? "text-amber-600" : "text-gray-500"}`}>
          {m.days_remaining}d
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold tabular-nums" style={{ color: m.churn_score >= 60 ? "#dc2626" : m.churn_score >= 30 ? "#d97706" : "#16a34a" }}>
            {m.churn_score}%
          </span>
          <div className="w-12 h-1.5 rounded-full overflow-hidden bg-gray-100">
            <div className="h-full rounded-full" style={{ width: `${m.churn_score}%`, background: m.churn_score >= 60 ? "#dc2626" : m.churn_score >= 30 ? "#d97706" : "#16a34a" }} />
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        {gc && m.health_grade ? (
          <span className="px-2 py-0.5 rounded-full text-xs font-bold border" style={{ color: gc.text, background: gc.bg, borderColor: `${gc.text}30` }}>
            {m.health_grade}
          </span>
        ) : <span className="text-xs text-gray-400">—</span>}
      </td>
      <td className="px-4 py-3">
        <Link href={`/members/${m.id}`} className="text-xs text-brand-500 hover:text-brand-600 font-medium">
          View →
        </Link>
      </td>
    </tr>
  );
}

function BucketTable({ bucketKey, members }: { bucketKey: keyof typeof bucketMeta; members: RenewalMember[] }) {
  const meta = bucketMeta[bucketKey];
  if (members.length === 0) return null;
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-card overflow-hidden">
      <div className="px-5 py-3 border-b flex items-center justify-between" style={{ background: meta.bg }}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
          <span className="text-sm font-semibold" style={{ color: meta.color }}>{meta.label}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span>{members.length} members</span>
          <span>{formatCurrency(members.reduce((s, m) => s + m.plan_price, 0))}/mo MRR at risk</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Member", "Plan", "Center", "MRR", "Renews", "Days Left", "Churn Risk", "Health", ""].map((h) => (
                <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {members.map((m) => <MemberRow key={m.id} m={m} />)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function RenewalForecastPage() {
  const [days, setDays] = useState<30 | 60 | 90>(90);

  const { data, isLoading } = useSWR(
    ["renewal-forecast", days],
    () => getRenewalForecast(days),
    { revalidateOnFocus: false }
  );

  const summary = data?.summary;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center">
              <CalendarClock className="w-4 h-4 text-blue-500" />
            </div>
            <h1 className="text-xl font-semibold text-[#1d1d1f]">Renewal Forecast</h1>
          </div>
          <p className="text-sm text-gray-400">
            Active members whose subscriptions expire within the selected window
          </p>
        </div>
        {/* Window selector */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1">
          {([30, 60, 90] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${days === d ? "bg-brand-500 text-white" : "text-gray-500 hover:bg-gray-100"}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Summary strip */}
      {summary && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Members renewing soon", value: summary.members_at_risk.toLocaleString() },
            { label: "MRR at renewal risk", value: formatCurrency(summary.mrr_at_risk) + "/mo" },
            { label: "Avg churn score", value: `${summary.avg_churn_score}%` },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-card">
              <p className="text-xs text-gray-400 mb-1">{s.label}</p>
              <p className="text-2xl font-bold text-[#1d1d1f]">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {isLoading && (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-400">Loading…</div>
      )}

      {data && (
        <>
          <BucketTable bucketKey="0-7"   members={data.buckets["0-7"]} />
          <BucketTable bucketKey="8-30"  members={data.buckets["8-30"]} />
          <BucketTable bucketKey="31-60" members={data.buckets["31-60"]} />
          <BucketTable bucketKey="61-90" members={data.buckets["61-90"]} />
          {summary?.members_at_risk === 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-400">
              No renewals due in the next {days} days.
            </div>
          )}
        </>
      )}
    </div>
  );
}
