"use client";
import { useState } from "react";
import useSWR from "swr";
import { getPortfolioInsights } from "@/lib/api";
import type { AIPortfolioResponse } from "@/lib/api";

const typeColors: Record<string, { border: string; title: string }> = {
  risk:        { border: "#dc2626", title: "#dc2626" },
  warning:     { border: "#d97706", title: "#d97706" },
  opportunity: { border: "#16a34a", title: "#16a34a" },
  trend:       { border: "#0071e3", title: "#0071e3" },
};

const impactStyles: Record<string, string> = {
  High:   "bg-red-50 text-red-600 border border-red-200",
  Medium: "bg-amber-50 text-amber-600 border border-amber-200",
};

const effortStyles: Record<string, string> = {
  Low:    "bg-green-50 text-green-700 border border-green-200",
  Medium: "bg-amber-50 text-amber-600 border border-amber-200",
  High:   "bg-red-50 text-red-600 border border-red-200",
};

export function PortfolioInsights() {
  const [open, setOpen] = useState(false);

  const { data, isLoading, mutate } = useSWR<AIPortfolioResponse>(
    open ? "portfolio-insights" : null,
    getPortfolioInsights,
    { revalidateOnFocus: false }
  );

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 bg-white border border-gray-200 shadow-card text-sm font-semibold text-[#1d1d1f] hover:bg-gray-50 transition-colors"
        style={{ borderRadius: open ? "16px 16px 0 0" : "16px" }}
      >
        <span>Portfolio insights & recommendations</span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 font-normal">AI-powered analysis</span>
          <span className="text-gray-400 text-xs">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="bg-white border border-gray-200 border-t-0 rounded-b-2xl p-5 shadow-card">
          {isLoading && (
            <div className="text-sm text-gray-400 py-4 text-center">Analysing portfolio…</div>
          )}
          {data && !data.available && !isLoading && (
            <div className="text-sm text-gray-500 py-2">
              Set <code className="text-gray-700 bg-gray-100 px-1 rounded">ANTHROPIC_API_KEY</code> environment variable to enable AI insights.
            </div>
          )}
          {data && data.available && !isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Insights</span>
                  <button onClick={() => mutate()} className="text-xs text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg px-2 py-0.5 transition-colors">
                    Refresh
                  </button>
                </div>
                <div className="space-y-2">
                  {data.insights?.map((ins, i) => {
                    const c = typeColors[ins.type] ?? typeColors.trend;
                    return (
                      <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100" style={{ borderLeft: `3px solid ${c.border}` }}>
                        <p className="text-xs font-semibold mb-1" style={{ color: c.title }}>{ins.title}</p>
                        <p className="text-xs text-gray-500 leading-relaxed">{ins.detail}</p>
                      </div>
                    );
                  })}
                  {!data.insights?.length && <p className="text-xs text-gray-400">No insights available.</p>}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide block mb-3">Recommendations</span>
                <div className="space-y-2">
                  {data.recommendations?.map((r, i) => (
                    <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                      <div className="flex items-start gap-2 mb-1.5 flex-wrap">
                        <p className="text-xs font-semibold text-[#1d1d1f] flex-1">{r.action}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap ${impactStyles[r.impact]}`}>Impact: {r.impact}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap ${effortStyles[r.effort]}`}>Effort: {r.effort}</span>
                      </div>
                      <p className="text-xs text-gray-500 leading-relaxed">{r.detail}</p>
                    </div>
                  ))}
                  {!data.recommendations?.length && <p className="text-xs text-gray-400">No recommendations available.</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
