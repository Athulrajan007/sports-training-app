"use client";
import Link from "next/link";
import { ChurnBadge } from "./ChurnBadge";
import { formatCurrency, formatDate, churnScoreColor } from "@/lib/utils";
import type { MemberListItem } from "@/types";

interface Props {
  members: MemberListItem[];
  total: number;
  page: number;
  pages: number;
  onPage: (p: number) => void;
  loading?: boolean;
}

const statusStyles: Record<string, string> = {
  active:   "bg-green-50 text-green-700 border border-green-200",
  inactive: "bg-gray-100 text-gray-500",
  churned:  "bg-red-50 text-red-600 border border-red-200",
};

const planStyles: Record<string, string> = {
  basic:   "bg-gray-100 text-gray-600",
  premium: "bg-blue-50 text-blue-600 border border-blue-100",
  elite:   "bg-purple-50 text-purple-600 border border-purple-100",
};

export function MembersTable({ members, total, page, pages, onPage, loading }: Props) {
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Member", "Plan", "Status", "Churn Score", "CLTV", "Visits 30d", "Last Visit", "Segment", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-400">Loading…</td></tr>
            ) : members.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-400">No members found.</td></tr>
            ) : members.map((m) => (
              <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                      {m.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[#1d1d1f] truncate">{m.name}</p>
                      <p className="text-xs text-gray-400 truncate">{m.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${planStyles[m.plan_type] ?? ""}`}>
                    {m.plan_type}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusStyles[m.status] ?? ""}`}>
                    {m.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold w-7 text-right tabular-nums text-xs" style={{ color: churnScoreColor(m.churn_score) }}>{m.churn_score}%</span>
                    <div className="flex-1 h-1.5 bg-gray-100 rounded-full w-16 overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${m.churn_score}%`, backgroundColor: churnScoreColor(m.churn_score) }} />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-medium text-[#1d1d1f] tabular-nums">{formatCurrency(m.cltv)}</td>
                <td className="px-4 py-3 text-gray-600">{m.visits_30d}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(m.last_visit_date)}</td>
                <td className="px-4 py-3"><ChurnBadge segment={m.segment} /></td>
                <td className="px-4 py-3">
                  <Link href={`/members/${m.id}`} className="text-xs font-medium text-brand-500 hover:text-brand-600 hover:underline">
                    View →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
        <span>Showing {members.length} of {total} members</span>
        <div className="flex items-center gap-2">
          <button onClick={() => onPage(page - 1)} disabled={page <= 1}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors shadow-card">
            Previous
          </button>
          <span className="px-3 py-1.5 text-gray-600 font-medium">{page} / {pages}</span>
          <button onClick={() => onPage(page + 1)} disabled={page >= pages}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors shadow-card">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
