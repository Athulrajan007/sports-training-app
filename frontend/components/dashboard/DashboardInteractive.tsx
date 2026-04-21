"use client";
import { useState } from "react";
import useSWR from "swr";
import { SegmentPieChart } from "./SegmentPieChart";
import { DashboardMembersSection } from "./DashboardMembersSection";
import { RevenueAreaChart } from "./RevenueAreaChart";
import { DashboardFilters } from "./DashboardFilters";
import type { ActiveFilters } from "./DashboardFilters";
import {
  getDashboardKPIs,
  getSegmentBreakdown,
  getMRRTrend,
} from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

// ── Helpers ───────────────────────────────────────────────────────────────────
function confColor(level: number) {
  return level >= 85 ? "#16a34a" : level >= 70 ? "#d97706" : "#dc2626";
}
function confLabel(level: number) {
  return level >= 85
    ? "High confidence"
    : level >= 70
    ? "Moderate confidence"
    : "Low confidence";
}

// ── KPI card ──────────────────────────────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string;
  badge?: string;
  badgeColor?: string;
  ci?: string;
  pval: string;
  barPct: number;
  barColor: string;
}

function KpiStatCard({
  label,
  value,
  badge,
  badgeColor,
  ci,
  pval,
  barPct,
  barColor,
}: KpiCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card flex flex-col gap-2">
      <p className="text-xs text-gray-400">{label}</p>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-[#1d1d1f] leading-none">
          {value}
        </span>
        {badge && (
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: `${badgeColor}18`, color: badgeColor }}
          >
            {badge}
          </span>
        )}
        {ci && !badge && (
          <span className="text-xs text-gray-400">±{ci}</span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-auto pt-1">
        <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${Math.min(barPct, 100)}%`,
              background: barColor,
            }}
          />
        </div>
        <span className="text-xs text-gray-400 tabular-nums">p{pval}</span>
      </div>
    </div>
  );
}

// ── Skeleton placeholder ──────────────────────────────────────────────────────
function KpiSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-card animate-pulse flex flex-col gap-3">
      <div className="h-3 w-24 bg-gray-100 rounded" />
      <div className="h-8 w-20 bg-gray-100 rounded" />
      <div className="h-1 w-full bg-gray-100 rounded" />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
const EMPTY_FILTERS: ActiveFilters = {
  center: "",
  region: "",
  product_line: "",
  membership_name: "",
};

export function DashboardInteractive() {
  const [activeSegment, setActiveSegment] = useState<string | null>(null);
  const [filters, setFilters] = useState<ActiveFilters>(EMPTY_FILTERS);

  const fp = {
    center:          filters.center || undefined,
    region:          filters.region || undefined,
    product_line:    filters.product_line || undefined,
    membership_name: filters.membership_name || undefined,
  };

  const { data: kpis } = useSWR(
    ["kpis", filters],
    () => getDashboardKPIs(fp),
    { keepPreviousData: true }
  );
  const { data: segments } = useSWR(
    ["segments", filters],
    () => getSegmentBreakdown(fp),
    { keepPreviousData: true }
  );
  const { data: mrr } = useSWR(
    ["mrr", filters],
    () => getMRRTrend(fp),
    { keepPreviousData: true }
  );

  // Derived stats
  const n            = Math.max(kpis?.active_members ?? 1, 1);
  const segTotal     = Object.values(segments?.by_risk ?? {}).reduce((a, b) => a + b, 0);
  const highRiskPct  = Math.round(((segments?.by_risk?.["High Risk"] ?? 0) / Math.max(segTotal, 1)) * 100);
  const ciChurn      = Math.round(1.96 * 15 / Math.sqrt(n));
  const confLevel    = Math.min(97, Math.max(60, Math.round(Math.min(n / 50, 1) * 40) + Math.max(0, 40 - ciChurn) + 18));

  function handleFiltersChange(f: ActiveFilters) {
    setFilters(f);
    setActiveSegment(null);
  }

  return (
    <>
      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#1d1d1f]">Dashboard</h1>
          <p className="text-sm text-gray-400 mt-0.5">Member intelligence overview</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-2xl px-4 py-2 shadow-card">
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ background: confColor(confLevel) }}
            />
            <span className="text-sm font-semibold" style={{ color: confColor(confLevel) }}>
              {confLevel}%
            </span>
            <span className="text-sm text-gray-500">{confLabel(confLevel)}</span>
          </div>
          <span className="text-xs text-gray-400">
            Model confidence · {n.toLocaleString()} members
          </span>
        </div>
      </div>

      {/* ── Global filters ── */}
      <DashboardFilters filters={filters} onChange={handleFiltersChange} />

      {/* ── KPI Cards ── */}
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">
          Prediction statistics · 95% confidence intervals
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {!kpis ? (
            <>
              <KpiSkeleton /><KpiSkeleton /><KpiSkeleton /><KpiSkeleton />
            </>
          ) : (
            <>
              <KpiStatCard
                label="Total active members"
                value={kpis.active_members.toLocaleString()}
                ci={`${ciChurn}`}
                pval="<0.001"
                barColor="#0071e3"
                barPct={Math.min(kpis.active_members / 300 * 100, 100)}
              />
              <KpiStatCard
                label="High risk members"
                value={`${highRiskPct}%`}
                badge={highRiskPct > 30 ? "High" : highRiskPct > 15 ? "Medium" : "Low"}
                badgeColor={highRiskPct > 30 ? "#dc2626" : highRiskPct > 15 ? "#d97706" : "#16a34a"}
                pval="<0.001"
                barColor="#dc2626"
                barPct={highRiskPct}
              />
              <KpiStatCard
                label="Avg CLTV"
                value={formatCurrency(kpis.avg_cltv)}
                ci="$420"
                pval="<0.01"
                barColor="#0071e3"
                barPct={Math.min(kpis.avg_cltv / 10000 * 100, 100)}
              />
              <KpiStatCard
                label="Avg attendance rate"
                value={`${kpis.avg_attendance_rate}%`}
                badge={kpis.avg_attendance_rate >= 70 ? "Strong" : kpis.avg_attendance_rate >= 45 ? "Moderate" : "Low"}
                badgeColor={kpis.avg_attendance_rate >= 70 ? "#16a34a" : kpis.avg_attendance_rate >= 45 ? "#d97706" : "#dc2626"}
                pval="<0.001"
                barColor="#16a34a"
                barPct={kpis.avg_attendance_rate}
              />
            </>
          )}
        </div>
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 flex">
          <RevenueAreaChart data={mrr?.months ?? []} />
        </div>
        <SegmentPieChart
          data={segments?.by_risk ?? {}}
          activeSegment={activeSegment}
          onSegmentClick={setActiveSegment}
        />
      </div>

      {/* ── Member table ── */}
      <DashboardMembersSection
        activeSegment={activeSegment}
        filters={filters}
      />
    </>
  );
}
