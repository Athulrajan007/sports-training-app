import { getSegmentStats, getCohorts } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

export default async function AnalyticsPage() {
  const [segments, cohorts] = await Promise.all([getSegmentStats(), getCohorts()]);

  const segmentColors: Record<string, string> = {
    "Low Risk":    "text-green-700 bg-green-50 border-green-200",
    "Medium Risk": "text-amber-700 bg-amber-50 border-amber-200",
    "High Risk":   "text-red-600  bg-red-50   border-red-200",
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold text-[#1d1d1f]">Analytics</h1>
        <p className="text-sm text-gray-400 mt-0.5">Segment and cohort breakdowns</p>
      </div>

      <section>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Risk Segments</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {segments.map((seg) => (
            <div key={seg.segment} className={`rounded-2xl border p-5 shadow-card ${segmentColors[seg.segment] ?? "bg-white border-gray-200"}`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-sm">{seg.segment}</h3>
                <span className="text-2xl font-bold">{seg.count}</span>
              </div>
              <div className="space-y-1 text-xs opacity-75">
                <div className="flex justify-between"><span>Avg Churn Score</span><span className="font-medium">{seg.avg_churn_score}</span></div>
                <div className="flex justify-between"><span>Avg CLTV</span><span className="font-medium">{formatCurrency(seg.avg_cltv)}</span></div>
                <div className="flex justify-between"><span>Avg Visits/30d</span><span className="font-medium">{seg.avg_visits_30d}</span></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {Object.entries(seg.plan_breakdown).map(([plan, count]) => (
                  <span key={plan} className="text-xs px-1.5 py-0.5 rounded-full bg-white/60 border border-current/20 capitalize font-medium">
                    {plan}: {count}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quarterly Cohorts</h2>
        <div className="bg-white rounded-2xl border border-gray-200 shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {["Cohort", "Members", "Avg Churn Score", "Avg CLTV", "Retention Rate"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {cohorts.map((c) => (
                <tr key={c.cohort} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-[#1d1d1f]">{c.cohort}</td>
                  <td className="px-4 py-3 text-gray-500">{c.count}</td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${c.avg_churn_score > 60 ? "text-red-600" : c.avg_churn_score > 30 ? "text-amber-600" : "text-green-600"}`}>
                      {c.avg_churn_score}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#1d1d1f]">{formatCurrency(c.avg_cltv)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full w-20 overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full" style={{ width: `${c.retention_rate}%` }} />
                      </div>
                      <span className="text-gray-700 font-medium text-xs w-10">{c.retention_rate}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
