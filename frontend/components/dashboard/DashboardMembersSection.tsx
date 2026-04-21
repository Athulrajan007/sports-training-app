"use client";
import { useState, useEffect } from "react";
import useSWR from "swr";
import Link from "next/link";
import { getMember, getMemberRecommendations, getMemberSessionHistory, getMemberChurnFactors } from "@/lib/api";
import type { AIRecommendationsResponse, SessionMonth, ChurnFactor } from "@/lib/api";
import { formatCurrency, formatDate, tenureLabel } from "@/lib/utils";
import { ChurnBadge } from "@/components/members/ChurnBadge";
import type { MemberListItem, MemberDetail } from "@/types";
import { X, ExternalLink, RefreshCw } from "lucide-react";
import type { ActiveFilters } from "./DashboardFilters";

// ── Style maps ────────────────────────────────────────────────────────────────
const planStyles: Record<string, string> = {
  basic:   "bg-gray-100 text-gray-600",
  premium: "bg-blue-50 text-blue-600 border border-blue-100",
  elite:   "bg-purple-50 text-purple-600 border border-purple-100",
};
const statusStyles: Record<string, string> = {
  active:   "bg-green-50 text-green-700 border border-green-200",
  inactive: "bg-gray-100 text-gray-500",
  churned:  "bg-red-50 text-red-600 border border-red-200",
};
const priorityStyles: Record<string, string> = {
  High:   "bg-red-50 text-red-600 border border-red-200",
  Medium: "bg-amber-50 text-amber-600 border border-amber-200",
  Low:    "bg-green-50 text-green-700 border border-green-200",
};

function riskColor(score: number) {
  return score >= 70 ? "#dc2626" : score >= 40 ? "#d97706" : "#16a34a";
}

// ── Thick progress bar with tinted track ─────────────────────────────────────
function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div className="h-2.5 rounded-full overflow-hidden" style={{ background: `${color}1a` }}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

// ── Session history stacked bar chart ─────────────────────────────────────────
function SessionHistoryChart({ months }: { months: SessionMonth[] }) {
  const maxVal = Math.max(...months.map((m) => m.booked), 1);
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Session History</p>
      <div className="flex gap-2 items-end h-16 mb-2">
        {months.map((m, i) => (
          <div key={i} className="flex-1 flex flex-col justify-end items-center gap-px">
            <div className="w-full flex flex-col justify-end" style={{ height: 52 }}>
              {m.missed > 0 && (
                <div className="w-full" style={{ height: `${Math.round((m.missed / maxVal) * 52)}px`, background: "rgba(220,38,38,0.4)", minHeight: 3, borderRadius: "2px 2px 0 0" }} />
              )}
              {m.attended > 0 && (
                <div className="w-full" style={{ height: `${Math.round((m.attended / maxVal) * 52)}px`, background: "rgba(22,163,74,0.55)", minHeight: 3 }} />
              )}
            </div>
            <span className="text-[9px] text-gray-400 mt-1">{m.month}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 mt-1">
        <span className="flex items-center gap-1.5 text-xs text-gray-400">
          <span className="w-3 h-3 rounded-sm inline-block" style={{ background: "rgba(22,163,74,0.55)" }} />Attended
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-400">
          <span className="w-3 h-3 rounded-sm inline-block" style={{ background: "rgba(220,38,38,0.4)" }} />Missed
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="bg-white rounded-lg p-2.5 border border-gray-100">
          <p className="text-[10px] text-gray-400">Avg attended / mo</p>
          <p className="text-sm font-semibold text-[#1d1d1f] mt-0.5">
            {(months.reduce((a, m) => a + m.attended, 0) / 6).toFixed(1)}
          </p>
        </div>
        <div className="bg-white rounded-lg p-2.5 border border-gray-100">
          <p className="text-[10px] text-gray-400">Missed last mo</p>
          <p className="text-sm font-semibold mt-0.5" style={{ color: (months[5]?.missed ?? 0) > 0 ? "#dc2626" : "#16a34a" }}>
            {months[5]?.missed ?? 0}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Skill Journey ─────────────────────────────────────────────────────────────
function SkillJourney({ member }: { member: MemberDetail }) {
  const visits = member.total_visits;

  // Current level index (0–4)
  const lvl = visits >= 100 ? 4 : visits >= 50 ? 3 : visits >= 25 ? 2 : visits >= 10 ? 1 : 0;
  const levelNames = ["Foundation", "Beginner", "Intermediate", "Advanced", "Elite"];
  const milestones  = [0, 10, 25, 50, 100];

  // Skill track based on favourite session
  const fav = (member.favourite_session ?? "").toLowerCase();
  let skills: string[];
  if (fav.includes("yoga"))                         skills = ["Breathing basics", "Flexibility foundation", "Core flow", "Advanced postures", "Master flow"];
  else if (fav.includes("spin") || fav.includes("cycl")) skills = ["Endurance base", "Interval training", "Power output", "Sprint technique", "Elite track"];
  else if (fav.includes("cross") || fav.includes("hiit")) skills = ["Basic movements", "Conditioning", "Olympic lifting", "Gymnastics skills", "Competition prep"];
  else if (fav.includes("box") || fav.includes("martial")) skills = ["Stance & footwork", "Basic combinations", "Defense mastery", "Advanced technique", "Sparring"];
  else if (fav.includes("swim"))                    skills = ["Freestyle basics", "Stroke technique", "Endurance laps", "Speed training", "Competitive swim"];
  else                                              skills = ["Foundations", "Body conditioning", "Technique & form", "Performance training", "Elite athlete"];

  const levelBadgeColor = lvl >= 3 ? "#0d9488" : lvl >= 2 ? "#0071e3" : "#6b7280";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Skill Journey</p>
        <span className="text-xs px-2 py-0.5 rounded-full font-semibold border" style={{ background: `${levelBadgeColor}12`, color: levelBadgeColor, borderColor: `${levelBadgeColor}30` }}>
          {levelNames[lvl]}
        </span>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical connector line */}
        <div className="absolute left-[5px] top-2 bottom-2 w-px bg-gray-200" />
        <div className="space-y-3.5">
          {skills.map((skill, i) => {
            const completed = i < lvl;
            const current   = i === lvl;
            const future    = i > lvl;
            const dotColor  = completed ? "#16a34a" : current ? "#d97706" : "#d1d5db";
            return (
              <div key={i} className="flex items-center gap-3 relative">
                {/* Dot */}
                <div className="w-3 h-3 rounded-full flex-shrink-0 z-10 border-2 transition-all"
                  style={{ background: future ? "white" : dotColor, borderColor: dotColor }} />
                <span className={`text-xs flex-1 ${future ? "text-gray-300" : completed ? "text-gray-500" : "font-semibold text-[#1d1d1f]"}`}>
                  {skill}
                </span>
                {current && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-600 border border-amber-200 flex-shrink-0">
                    Current
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Milestones footer */}
      <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
        <div className="flex justify-between text-xs">
          <span className="text-gray-400">Sessions completed</span>
          <span className="font-semibold text-[#1d1d1f]">{visits}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-gray-400">Next milestone</span>
          <span className="font-semibold text-[#1d1d1f]">
            {lvl < 4 ? `${milestones[lvl + 1]} sessions → ${levelNames[lvl + 1]}` : "Max level reached"}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-gray-400">Predicted months left</span>
          <span className="font-semibold text-[#1d1d1f]">~{member.predicted_months_remaining} months</span>
        </div>
      </div>
    </div>
  );
}

// ── AI Recommendations ────────────────────────────────────────────────────────
function AIRecs({ memberId }: { memberId: number }) {
  const { data, isLoading, mutate } = useSWR<AIRecommendationsResponse>(
    `ai-recs:${memberId}`,
    () => getMemberRecommendations(memberId),
    { revalidateOnFocus: false }
  );
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">AI Recommended Actions</p>
        <button onClick={() => mutate()} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg px-2 py-0.5 transition-colors">
          <RefreshCw className="w-3 h-3" />Refresh
        </button>
      </div>
      {isLoading && <p className="text-xs text-gray-400 py-2">Generating…</p>}
      {data && !data.available && !isLoading && (
        <p className="text-xs text-gray-500 bg-gray-50 rounded-xl p-3 border border-gray-100">
          Set <code className="bg-gray-100 px-1 rounded text-gray-700">ANTHROPIC_API_KEY</code> to enable AI recommendations.
        </p>
      )}
      {data?.available && !isLoading && (
        <div className="space-y-2">
          {data.recommendations.map((r, i) => (
            <div key={i} className="flex gap-2.5 p-3 bg-white rounded-xl border border-gray-100">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 self-start ${priorityStyles[r.priority] ?? ""}`}>{r.priority}</span>
              <div>
                <p className="text-xs font-semibold text-[#1d1d1f] mb-0.5">{r.action}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{r.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── API-driven Churn Factors ──────────────────────────────────────────────────
function ChurnFactors({ memberId, churnScore }: { memberId: number; churnScore: number }) {
  const { data, isLoading } = useSWR(
    `churn-factors:${memberId}`,
    () => getMemberChurnFactors(memberId),
    { revalidateOnFocus: false }
  );
  const riskColor2 = (risk: 0 | 1 | 2) =>
    risk === 2 ? "#dc2626" : risk === 1 ? "#d97706" : "#16a34a";

  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Churn risk factors</p>
      <p className="text-xs text-gray-400 mb-4">What contributed to the {churnScore}% churn score</p>
      {isLoading && <p className="text-xs text-gray-400 py-2">Loading…</p>}
      {data && (
        <div className="space-y-3.5">
          {data.factors.map((f) => {
            const c = riskColor2(f.risk);
            return (
              <div key={f.label}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-gray-500">{f.label}</span>
                  <span className="text-xs font-bold" style={{ color: c }}>{f.display}</span>
                </div>
                <Bar value={f.bar_pct} max={100} color={c} />
                {f.description && <p className="text-[10px] text-gray-400 mt-1">{f.description}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Member Detail Panel ───────────────────────────────────────────────────────
function MemberDetailPanel({ member, onClose }: { member: MemberDetail; onClose: () => void }) {
  const { data: sessionData } = useSWR(
    `session-history:${member.id}`,
    () => getMemberSessionHistory(member.id),
    { revalidateOnFocus: false }
  );

  const score = member.churn_score;
  const scoreColor = riskColor(score);

  const recencyDays = member.last_visit_date
    ? Math.floor((Date.now() - new Date(member.last_visit_date).getTime()) / 86400000)
    : null;

  const subDaysRemaining = member.subscription?.end_date
    ? Math.floor((new Date(member.subscription.end_date).getTime() - Date.now()) / 86400000)
    : null;

  // In-session performance
  const performance = [
    {
      label: "Attendance rate",
      fmt: `${member.attendance_rate}%`,
      value: member.attendance_rate, max: 100,
      color: member.attendance_rate > 60 ? "#16a34a" : member.attendance_rate > 35 ? "#d97706" : "#dc2626",
    },
    {
      label: "Weekly frequency",
      fmt: `${member.weekly_frequency}×/wk`,
      value: member.weekly_frequency, max: 7,
      color: member.weekly_frequency >= 4 ? "#16a34a" : member.weekly_frequency >= 2 ? "#d97706" : "#dc2626",
    },
    {
      label: "Avg session duration",
      fmt: `${member.avg_session_duration} min`,
      value: member.avg_session_duration, max: 90,
      color: member.avg_session_duration >= 60 ? "#16a34a" : member.avg_session_duration >= 30 ? "#d97706" : "#dc2626",
    },
    {
      label: "Booking completion",
      fmt: `${member.attendance_rate}%`,
      value: member.attendance_rate, max: 100,
      color: member.attendance_rate > 60 ? "#16a34a" : member.attendance_rate > 35 ? "#d97706" : "#dc2626",
    },
  ];

  return (
    <div className="p-5 space-y-4 bg-[#fafafa]">
      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h4 className="font-bold text-[#1d1d1f] text-lg leading-tight">{member.name}</h4>
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${planStyles[member.plan_type] ?? "bg-gray-100 text-gray-600"}`}>
              {member.membership_product_line ?? member.plan_type}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${statusStyles[member.status] ?? ""}`}>{member.status}</span>
            <ChurnBadge segment={member.segment} />
            {member.city && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">{member.city}</span>}
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">{tenureLabel(member.tenure_days)} tenure</span>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <Link href={`/members/${member.id}`} className="flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 font-medium">
            <ExternalLink className="w-3.5 h-3.5" />Full Profile
          </Link>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── 6 key metrics ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-gray-100 rounded-2xl overflow-hidden">
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">Churn probability</p>
          <p className="text-2xl font-bold leading-none" style={{ color: scoreColor }}>{score}%</p>
          <p className="text-xs mt-1" style={{ color: scoreColor }}>{member.segment}</p>
        </div>
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">CLTV</p>
          <p className="text-2xl font-bold leading-none text-[#1d1d1f]">{formatCurrency(member.cltv)}</p>
          <p className="text-xs text-gray-400 mt-1">~{member.predicted_months_remaining} mo</p>
        </div>
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">Rev / month</p>
          <p className="text-2xl font-bold leading-none text-[#1d1d1f]">${member.plan_price}</p>
          <p className="text-xs text-gray-400 mt-1 truncate max-w-[100px]" title={member.membership_product_line ?? member.plan_type}>
            {member.membership_product_line ?? member.plan_type}
          </p>
        </div>
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">Last visit</p>
          <p className="text-2xl font-bold leading-none" style={{ color: recencyDays !== null && recencyDays > 20 ? "#dc2626" : "#1d1d1f" }}>
            {recencyDays !== null ? `${recencyDays}d` : "—"}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {member.last_visit_date ? formatDate(member.last_visit_date) : "no data"}
          </p>
        </div>
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">First visit</p>
          <p className="text-2xl font-bold leading-none text-[#1d1d1f]">
            {member.first_visit_date
              ? `${Math.floor((Date.now() - new Date(member.first_visit_date).getTime()) / 86400000 / 30)}mo`
              : "—"}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {member.first_visit_date ? formatDate(member.first_visit_date) : "no data"}
          </p>
        </div>
        <div className="bg-white px-4 py-4">
          <p className="text-xs text-gray-400 mb-1">Visits (30d / 60d)</p>
          <p className="text-2xl font-bold leading-none text-[#1d1d1f]">{member.visits_30d}</p>
          <p className="text-xs text-gray-400 mt-1">{member.visits_60d} in 60d · {member.total_visits} total</p>
        </div>
      </div>

      {/* ── Risk factors + Session history ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <ChurnFactors memberId={member.id} churnScore={score} />
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          {sessionData ? (
            <SessionHistoryChart months={sessionData.months} />
          ) : (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Session History</p>
              <p className="text-xs text-gray-400">Loading…</p>
            </div>
          )}
        </div>
      </div>

      {/* ── In-session performance + Skill journey ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">In-session performance</p>
          {member.app_sessions_count > 0 ? (
            /* Real TOCA machine metrics */
            <div className="space-y-3.5">
              {[
                {
                  label: "Exercise completion",
                  fmt: `${member.exercise_completion_rate ?? 0}%`,
                  value: member.exercise_completion_rate ?? 0, max: 100,
                  color: (member.exercise_completion_rate ?? 0) >= 70 ? "#16a34a" : (member.exercise_completion_rate ?? 0) >= 40 ? "#d97706" : "#dc2626",
                },
                {
                  label: "Goal accuracy",
                  fmt: `${member.goal_accuracy ?? 0}%`,
                  value: member.goal_accuracy ?? 0, max: 100,
                  color: (member.goal_accuracy ?? 0) >= 50 ? "#16a34a" : (member.goal_accuracy ?? 0) >= 25 ? "#d97706" : "#dc2626",
                },
                {
                  label: "Avg best streak",
                  fmt: `${member.avg_best_streak ?? 0}`,
                  value: member.avg_best_streak ?? 0, max: 30,
                  color: (member.avg_best_streak ?? 0) >= 15 ? "#16a34a" : (member.avg_best_streak ?? 0) >= 8 ? "#d97706" : "#dc2626",
                },
                {
                  label: "Sessions on machine",
                  fmt: `${member.app_sessions_count}`,
                  value: member.app_sessions_count, max: 50,
                  color: "#0071e3",
                },
              ].map((f) => (
                <div key={f.label}>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs text-gray-500">{f.label}</span>
                    <span className="text-xs font-bold" style={{ color: f.color }}>{f.fmt}</span>
                  </div>
                  <Bar value={f.value} max={f.max} color={f.color} />
                </div>
              ))}
            </div>
          ) : (
            /* Fallback generic activity metrics */
            <div className="space-y-3.5">
              {performance.map((f) => (
                <div key={f.label}>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs text-gray-500">{f.label}</span>
                    <span className="text-xs font-bold" style={{ color: f.color }}>{f.fmt}</span>
                  </div>
                  <Bar value={f.value} max={f.max} color={f.color} />
                </div>
              ))}
            </div>
          )}

          {/* Mini stat grid */}
          <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-gray-100">
            {[
              { label: "Total visits", value: member.total_visits.toLocaleString() },
              { label: "Total bookings", value: member.total_bookings.toLocaleString() },
              { label: "Fav session", value: member.favourite_session ?? "—" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide">{s.label}</p>
                <p className="text-xs font-semibold text-[#1d1d1f] mt-0.5 capitalize">{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <SkillJourney member={member} />
        </div>
      </div>

      {/* ── AI Recommendations (full width) ── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4">
        <AIRecs memberId={member.id} />
      </div>
    </div>
  );
}

// ── Pagination bar ────────────────────────────────────────────────────────────
function Pagination({ page, pages, total, pageSize, onChange }: {
  page: number; pages: number; total: number; pageSize: number; onChange: (p: number) => void;
}) {
  const start = (page - 1) * pageSize + 1;
  const end   = Math.min(page * pageSize, total);

  // Show at most 5 page numbers centred around current page
  const pageNums: number[] = [];
  const range = 2;
  for (let i = Math.max(1, page - range); i <= Math.min(pages, page + range); i++) {
    pageNums.push(i);
  }

  return (
    <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
      <span className="text-xs text-gray-400">
        {start}–{end} of {total.toLocaleString()} members
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(page - 1)} disabled={page === 1}
          className="px-2.5 py-1 text-xs rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
        >← Prev</button>

        {pageNums[0] > 1 && (
          <>
            <button onClick={() => onChange(1)} className="px-2.5 py-1 text-xs rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">1</button>
            {pageNums[0] > 2 && <span className="text-xs text-gray-400 px-1">…</span>}
          </>
        )}

        {pageNums.map((n) => (
          <button
            key={n} onClick={() => onChange(n)}
            className={`px-2.5 py-1 text-xs rounded-lg border font-medium transition-colors ${
              n === page
                ? "bg-brand-500 border-brand-500 text-white"
                : "border-gray-200 text-gray-500 hover:bg-gray-50"
            }`}
          >{n}</button>
        ))}

        {pageNums[pageNums.length - 1] < pages && (
          <>
            {pageNums[pageNums.length - 1] < pages - 1 && <span className="text-xs text-gray-400 px-1">…</span>}
            <button onClick={() => onChange(pages)} className="px-2.5 py-1 text-xs rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">{pages}</button>
          </>
        )}

        <button
          onClick={() => onChange(page + 1)} disabled={page === pages}
          className="px-2.5 py-1 text-xs rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
        >Next →</button>
      </div>
    </div>
  );
}

// ── Main section ──────────────────────────────────────────────────────────────
const PAGE_SIZE = 5;

interface DashboardMembersSectionProps {
  activeSegment?: string | null;
  filters: ActiveFilters;
}

export function DashboardMembersSection({ activeSegment, filters }: DashboardMembersSectionProps) {
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => { setPage(1); setSelectedId(null); }, [activeSegment, filters]);

  const { data: pageData, isLoading: tableLoading } = useSWR(
    ["dashboard-members", page, activeSegment ?? null, filters],
    () => import("@/lib/api").then(({ getMembers }) =>
      getMembers({
        page,
        page_size: PAGE_SIZE,
        sort_by: "churn_score",
        sort_dir: "desc",
        status: "active",
        segment: activeSegment ?? undefined,
        center: filters.center || undefined,
        region: filters.region || undefined,
        product_line: filters.product_line || undefined,
        membership_name: filters.membership_name || undefined,
      })
    ),
    { keepPreviousData: true }
  );

  const members = pageData?.items ?? [];
  const total   = pageData?.total ?? 0;
  const pages   = pageData?.pages ?? 1;

  const { data: detail, isLoading: detailLoading } = useSWR(
    selectedId ? `member:${selectedId}` : null,
    () => getMember(selectedId!)
  );

  function handlePageChange(p: number) {
    setPage(p);
    setSelectedId(null);
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-card">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#1d1d1f]">Members</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {total > 0 ? `${total.toLocaleString()} active members` : "Loading…"} · sorted by churn risk · click a row to expand
          </p>
        </div>
        <Link href="/members" className="text-xs text-brand-500 hover:text-brand-600 font-medium">View all →</Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-gray-100 bg-gray-50">
              {["Member", "Membership", "Product Line", "Center", "Region", "Churn Score", "CLTV", "Last Visit", "Segment"].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {tableLoading && members.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-xs text-gray-400">Loading…</td></tr>
            ) : members.map((m) => (
              <tr
                key={m.id}
                onClick={() => setSelectedId((p) => p === m.id ? null : m.id)}
                className={`transition-colors cursor-pointer ${selectedId === m.id ? "bg-brand-50" : "hover:bg-gray-50"}`}
              >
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
                  <p className="text-xs font-medium text-[#1d1d1f] max-w-[160px] truncate" title={m.membership_name ?? "—"}>
                    {m.membership_name ?? "—"}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${planStyles[m.plan_type] ?? "bg-gray-100 text-gray-600"}`}>
                    {m.membership_product_line ?? "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{m.city ?? "—"}</td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{m.region ?? "—"}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold w-8 text-right tabular-nums text-sm" style={{ color: riskColor(m.churn_score) }}>{m.churn_score}%</span>
                    <div className="w-16 h-2 rounded-full overflow-hidden" style={{ background: `${riskColor(m.churn_score)}1a` }}>
                      <div className="h-full rounded-full" style={{ width: `${m.churn_score}%`, backgroundColor: riskColor(m.churn_score) }} />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-medium text-[#1d1d1f] tabular-nums">{formatCurrency(m.cltv)}</td>
                <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{formatDate(m.last_visit_date)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <ChurnBadge segment={m.segment} />
                    {m.health_grade && (() => {
                      const gc: Record<string, string> = { A: "#16a34a", B: "#0d9488", C: "#d97706", D: "#ea580c", F: "#dc2626" };
                      const c = gc[m.health_grade] ?? "#6b7280";
                      return (
                        <span className="text-xs px-1.5 py-0.5 rounded-full font-bold border" style={{ color: c, background: `${c}12`, borderColor: `${c}30` }}>
                          {m.health_grade}
                        </span>
                      );
                    })()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pages={pages} total={total} pageSize={PAGE_SIZE} onChange={handlePageChange} />

      {selectedId && (
        <div className="border-t border-gray-200">
          {detailLoading || !detail ? (
            <div className="px-5 py-6 text-gray-400 text-sm">Loading member details…</div>
          ) : (
            <MemberDetailPanel member={detail} onClose={() => setSelectedId(null)} />
          )}
        </div>
      )}
    </div>
  );
}
