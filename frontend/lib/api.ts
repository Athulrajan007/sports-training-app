const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

import type {
  DashboardKPIs,
  ChurnBucket,
  SegmentBreakdown,
  MRRPoint,
  RecentActivity,
  PaginatedMembers,
  MemberDetail,
  PaginatedBookings,
  PaginatedVisits,
  WeeklyVisit,
  AtRiskMember,
  SegmentStats,
  CohortRow,
} from "@/types";

// ---------- Dashboard ----------
export interface DashboardQueryParams {
  center?: string;
  region?: string;
  product_line?: string;
  membership_name?: string;
}

function dashboardQS(p: DashboardQueryParams): string {
  const q = new URLSearchParams();
  if (p.center)          q.set("center", p.center);
  if (p.region)          q.set("region", p.region);
  if (p.product_line)    q.set("product_line", p.product_line);
  if (p.membership_name) q.set("membership_name", p.membership_name);
  const s = q.toString();
  return s ? "?" + s : "";
}

export const getDashboardKPIs = (p: DashboardQueryParams = {}) =>
  fetchJSON<DashboardKPIs>(`/dashboard/kpis${dashboardQS(p)}`);
export const getChurnDistribution = (p: DashboardQueryParams = {}) =>
  fetchJSON<{ buckets: ChurnBucket[] }>(`/dashboard/churn-distribution${dashboardQS(p)}`);
export const getSegmentBreakdown = (p: DashboardQueryParams = {}) =>
  fetchJSON<SegmentBreakdown>(`/dashboard/segment-breakdown${dashboardQS(p)}`);
export const getMRRTrend = (p: DashboardQueryParams = {}) =>
  fetchJSON<{ months: MRRPoint[] }>(`/dashboard/mrr-trend${dashboardQS(p)}`);
export const getRecentActivity = () =>
  fetchJSON<RecentActivity[]>("/dashboard/recent-activity");

// ---------- Members ----------
export interface DashboardFilters {
  centers: string[];
  regions: string[];
  product_lines: string[];
  membership_names: string[];
}

export const getDashboardFilters = () => fetchJSON<DashboardFilters>("/dashboard/filters");

export interface MembersParams {
  page?: number;
  page_size?: number;
  search?: string;
  segment?: string;
  plan_type?: string;
  status?: string;
  sort_by?: string;
  sort_dir?: string;
  center?: string;
  region?: string;
  product_line?: string;
  membership_name?: string;
}

export function getMembers(params: MembersParams = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  });
  const qs = q.toString();
  return fetchJSON<PaginatedMembers>(`/members${qs ? "?" + qs : ""}`);
}

export const getMember = (id: number) => fetchJSON<MemberDetail>(`/members/${id}`);

export function getMemberBookings(id: number, page = 1) {
  return fetchJSON<PaginatedBookings>(`/members/${id}/bookings?page=${page}&page_size=10`);
}

export function getMemberVisitFrequency(id: number) {
  return fetchJSON<{ weeks: WeeklyVisit[] }>(`/members/${id}/visit-frequency`);
}

export interface SessionMonth {
  month: string;
  booked: number;
  attended: number;
  missed: number;
}

export function getMemberSessionHistory(id: number) {
  return fetchJSON<{ months: SessionMonth[] }>(`/members/${id}/session-history`);
}

export interface ChurnFactor {
  label: string;
  value: number;
  display: string;
  risk: 0 | 1 | 2;
  bar_pct: number;
  description: string;
}

export function getMemberChurnFactors(id: number) {
  return fetchJSON<{ factors: ChurnFactor[]; churn_score: number }>(`/members/${id}/churn-factors`);
}

// ---------- Analytics ----------
export const getAtRisk = () => fetchJSON<AtRiskMember[]>("/analytics/at-risk");
export const getSegmentStats = () => fetchJSON<SegmentStats[]>("/analytics/segments");
export const getCohorts = () => fetchJSON<CohortRow[]>("/analytics/cohorts");

// ---------- Retention ----------
export const getWinBack = (limit = 50) =>
  fetchJSON<import("@/types").WinBackMember[]>(`/retention/win-back?limit=${limit}`);
export const getRenewalForecast = (days = 90) =>
  fetchJSON<import("@/types").RenewalForecast>(`/retention/renewal-forecast?days=${days}`);
export const getMemberMilestones = (id: number) =>
  fetchJSON<import("@/types").MilestonesResponse>(`/members/${id}/milestones`);
export const getMemberLookAlikes = (id: number) =>
  fetchJSON<import("@/types").LookAlikeMember[]>(`/retention/look-alikes/${id}`);

// ---------- Member milestones (alias for SWR use) ----------
export const getMemberMilestonesById = getMemberMilestones;

// ---------- AI ----------
export interface AIRecommendation {
  action: string;
  detail: string;
  priority: "High" | "Medium" | "Low";
}

export interface AIRecommendationsResponse {
  recommendations: AIRecommendation[];
  available: boolean;
  error?: string;
}

export interface AIInsight {
  title: string;
  detail: string;
  type: "risk" | "opportunity" | "trend" | "warning";
}

export interface AIRecommendationItem {
  action: string;
  detail: string;
  impact: "High" | "Medium";
  effort: "Low" | "Medium" | "High";
}

export interface AIPortfolioResponse {
  insights: AIInsight[];
  recommendations: AIRecommendationItem[];
  available: boolean;
  error?: string;
}

export const getMemberRecommendations = (id: number) =>
  fetchJSON<AIRecommendationsResponse>(`/ai/member/${id}/recommendations`);

export const getPortfolioInsights = () =>
  fetchJSON<AIPortfolioResponse>("/ai/portfolio-insights");
