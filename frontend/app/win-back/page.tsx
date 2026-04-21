"use client";
import React, { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { RefreshCw, Users, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { getWinBack, getMemberLookAlikes } from "@/lib/api";
import type { WinBackMember, LookAlikeMember } from "@/types";
import { formatCurrency } from "@/lib/utils";

const gradeColors: Record<string, string> = {
  A: "#16a34a", B: "#0d9488", C: "#d97706", D: "#ea580c", F: "#dc2626",
};

function npsLabel(score: number | null) {
  if (score === null) return null;
  if (score >= 9) return { label: "Promoter", color: "#16a34a" };
  if (score >= 7) return { label: "Passive", color: "#d97706" };
  return { label: "Detractor", color: "#dc2626" };
}

function LookAlikesPanel({ memberId, onClose }: { memberId: number; onClose: () => void }) {
  const { data, isLoading } = useSWR(
    `look-alikes:${memberId}`,
    () => getMemberLookAlikes(memberId),
    { revalidateOnFocus: false }
  );

  return (
    <tr>
      <td colSpan={8} className="px-4 py-4 bg-amber-50 border-b border-amber-100">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs font-semibold text-amber-800">Look-alike Active Members</p>
            <p className="text-xs text-amber-600 mt-0.5">
              Active members with same plan, center & similar visit frequency — at risk of following the same churn path
            </p>
          </div>
          <button onClick={onClose} className="text-xs text-amber-500 hover:text-amber-700 font-medium">
            Close ✕
          </button>
        </div>
        {isLoading && <p className="text-xs text-amber-600">Loading…</p>}
        {data && data.length === 0 && (
          <p className="text-xs text-amber-600">No close look-alikes found.</p>
        )}
        {data && data.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {data.map((la: LookAlikeMember) => (
              <Link
                key={la.id}
                href={`/members/${la.id}`}
                className="flex items-center gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2 hover:border-amber-400 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {la.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#1d1d1f]">{la.name}</p>
                  <p className="text-[10px] text-gray-400">
                    {la.churn_score}% churn · {la.visits_30d}v/mo
                    {la.health_grade && (
                      <span style={{ color: gradeColors[la.health_grade] }}> · {la.health_grade}</span>
                    )}
                  </p>
                </div>
                <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </td>
    </tr>
  );
}

export default function WinBackPage() {
  const [limit, setLimit] = useState(50);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data, isLoading, mutate } = useSWR(
    ["win-back", limit],
    () => getWinBack(limit),
    { revalidateOnFocus: false }
  );

  const members = data ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center">
              <Users className="w-4 h-4 text-purple-500" />
            </div>
            <h1 className="text-xl font-semibold text-[#1d1d1f]">Win-back Pipeline</h1>
          </div>
          <p className="text-sm text-gray-400">
            Churned members ranked by re-engagement potential — high CLTV + recently churned = highest priority
          </p>
        </div>
        <button
          onClick={() => mutate()}
          className="flex items-center gap-1.5 text-xs text-gray-400 border border-gray-200 rounded-xl px-3 py-2 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Summary strip */}
      {members.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Churned members with CLTV > 0", value: members.length.toLocaleString() },
            { label: "Total CLTV at stake", value: formatCurrency(members.reduce((s, m) => s + m.cltv, 0)) },
            { label: "Avg days since last visit", value: `${Math.round(members.reduce((s, m) => s + m.days_since_last_visit, 0) / members.length)}d` },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-card">
              <p className="text-xs text-gray-400 mb-1">{s.label}</p>
              <p className="text-2xl font-bold text-[#1d1d1f]">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1d1d1f]">
            {members.length} churned members
          </h3>
          <p className="text-xs text-gray-400">Click "Look-alikes" to find active members at similar risk</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {["#", "Member", "Plan", "Center", "CLTV", "Win-back Score", "NPS", "Days Since Visit", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-xs text-gray-400">Loading…</td></tr>
              )}
              {members.map((m: WinBackMember, i: number) => {
                const nps = npsLabel(m.nps_score);
                const isExpanded = expandedId === m.id;
                return (
                  <React.Fragment key={m.id}>
                    <tr className={`transition-colors ${isExpanded ? "bg-purple-50" : "hover:bg-gray-50"}`}>
                      <td className="px-4 py-3 text-xs text-gray-400 font-mono">{i + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-purple-50 text-purple-500 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                            {m.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-[#1d1d1f]">{m.name}</p>
                            <p className="text-xs text-gray-400">{m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 capitalize">
                          {m.plan_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{m.city ?? "—"}</td>
                      <td className="px-4 py-3 font-semibold text-[#1d1d1f]">{formatCurrency(m.cltv)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-purple-600 tabular-nums w-12">
                            {m.win_back_score.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </span>
                          <div className="w-16 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-purple-500"
                              style={{ width: `${Math.min((m.win_back_score / (members[0]?.win_back_score || 1)) * 100, 100)}%` }}
                            />
                          </div>
                          {m.is_winback && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-600 font-semibold">Flagged</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {nps ? (
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium border"
                            style={{ color: nps.color, background: `${nps.color}12`, borderColor: `${nps.color}30` }}>
                            {m.nps_score} · {nps.label}
                          </span>
                        ) : <span className="text-xs text-gray-400">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold ${m.days_since_last_visit > 90 ? "text-red-500" : m.days_since_last_visit > 30 ? "text-amber-500" : "text-gray-500"}`}>
                          {m.days_since_last_visit}d
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link href={`/members/${m.id}`} className="text-xs text-brand-500 hover:text-brand-600 font-medium whitespace-nowrap">
                            View →
                          </Link>
                          <button
                            onClick={() => setExpandedId(isExpanded ? null : m.id)}
                            className="flex items-center gap-1 text-xs text-amber-600 hover:text-amber-800 font-medium whitespace-nowrap border border-amber-200 rounded-lg px-2 py-0.5 hover:bg-amber-50 transition-colors"
                          >
                            Look-alikes {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <LookAlikesPanel memberId={m.id} onClose={() => setExpandedId(null)} />
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
