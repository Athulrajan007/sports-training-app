import { getAtRisk } from "@/lib/api";
import { formatCurrency, formatDate, churnScoreColor } from "@/lib/utils";
import Link from "next/link";
import { ChurnBadge } from "@/components/members/ChurnBadge";
import { AlertTriangle } from "lucide-react";

export default async function AtRiskPage() {
  const members = await getAtRisk();

  return (
    <div className="p-6 space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5 text-red-500" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-[#1d1d1f]">At-Risk Members</h1>
          <p className="text-sm text-gray-400">Top 20 members most likely to churn — prioritise outreach</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {["#", "Member", "Plan", "Churn Score", "CLTV", "Last Visit", "Sub Expires", "Segment", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {members.map((m, i) => (
              <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-gray-400 font-medium">{i + 1}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-red-50 text-red-500 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                      {m.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[#1d1d1f] truncate">{m.name}</p>
                      <p className="text-xs text-gray-400 truncate">{m.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium capitalize bg-gray-100 text-gray-600">{m.plan_type}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="font-bold text-lg" style={{ color: churnScoreColor(m.churn_score) }}>{m.churn_score}</span>
                </td>
                <td className="px-4 py-3 font-medium text-[#1d1d1f]">{formatCurrency(m.cltv)}</td>
                <td className="px-4 py-3 text-xs text-gray-400">{formatDate(m.last_visit_date)}</td>
                <td className="px-4 py-3 text-xs">
                  {m.days_remaining < 0
                    ? <span className="text-red-600 font-medium">Expired {Math.abs(m.days_remaining)}d ago</span>
                    : <span className="text-gray-500">In {m.days_remaining}d</span>}
                </td>
                <td className="px-4 py-3"><ChurnBadge segment={m.segment} /></td>
                <td className="px-4 py-3">
                  <Link href={`/members/${m.id}`} className="text-xs font-medium text-brand-500 hover:text-brand-600 hover:underline">View →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
