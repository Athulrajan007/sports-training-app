export type PlanType = "basic" | "premium" | "elite";
export type MemberStatus = "active" | "inactive" | "churned";
export type Segment = "Low Risk" | "Medium Risk" | "High Risk" | "Churned";

export interface Subscription {
  id: number;
  plan_type: PlanType;
  price: number;
  start_date: string;
  end_date: string | null;
  status: string;
}

export interface MemberListItem {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  plan_type: PlanType;
  plan_price: number;
  status: MemberStatus;
  join_date: string;
  age: number | null;
  gender: string | null;
  city: string | null;
  region: string | null;
  churn_score: number;
  cltv: number;
  segment: Segment;
  last_visit_date: string | null;
  first_visit_date: string | null;
  visits_30d: number;
  visits_60d: number;
  total_visits: number;
  membership_name: string | null;
  membership_product_line: string | null;
  gl_product_line: string | null;
  nps_score: number | null;
  health_score: number | null;
  health_grade: string | null;
}

export interface MemberDetail extends MemberListItem {
  attendance_rate: number;
  weekly_frequency: number;
  total_bookings: number;
  avg_session_duration: number;
  favourite_session: string;
  predicted_months_remaining: number;
  tenure_days: number;
  subscription: Subscription | null;
  app_sessions_count: number;
  exercise_completion_rate: number | null;
  goal_accuracy: number | null;
  avg_best_streak: number | null;
  region: string | null;
  membership_name: string | null;
  membership_product_line: string | null;
  gl_product_line: string | null;
}

export interface PaginatedMembers {
  items: MemberListItem[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface Booking {
  id: number;
  session_type: string;
  booked_at: string;
  scheduled_for: string;
  attended: boolean;
  cancelled: boolean;
}

export interface PaginatedBookings {
  items: Booking[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface Visit {
  id: number;
  check_in_time: string;
  check_out_time: string | null;
  session_type: string | null;
  duration_mins: number | null;
}

export interface PaginatedVisits {
  items: Visit[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface DashboardKPIs {
  total_members: number;
  active_members: number;
  churned_members: number;
  avg_churn_score: number;
  total_mrr: number;
  avg_cltv: number;
  new_members_30d: number;
  avg_attendance_rate: number;
}

export interface ChurnBucket {
  range: string;
  count: number;
}

export interface SegmentBreakdown {
  by_risk: Record<string, number>;
  by_plan: Record<string, number>;
}

export interface MRRPoint {
  month: string;
  mrr: number;
}

export interface RecentActivity {
  member_id: number;
  member_name: string;
  session_type: string;
  check_in_time: string;
  duration_mins: number | null;
}

export interface WeeklyVisit {
  week: string;
  count: number;
  week_start: string;
}

export interface AtRiskMember {
  id: number;
  name: string;
  email: string;
  plan_type: PlanType;
  churn_score: number;
  cltv: number;
  last_visit_date: string | null;
  days_remaining: number;
  segment: Segment;
}

export interface SegmentStats {
  segment: string;
  count: number;
  avg_churn_score: number;
  avg_cltv: number;
  avg_visits_30d: number;
  plan_breakdown: Record<string, number>;
}

export interface CohortRow {
  cohort: string;
  count: number;
  avg_churn_score: number;
  avg_cltv: number;
  retention_rate: number;
}

export interface WinBackMember {
  id: number;
  name: string;
  email: string;
  plan_type: string;
  city: string | null;
  cltv: number;
  churn_score: number;
  nps_score: number | null;
  days_since_last_visit: number;
  win_back_score: number;
  is_winback: boolean;
}

export interface RenewalMember {
  id: number;
  name: string;
  plan_type: string;
  city: string | null;
  plan_price: number;
  end_date: string;
  days_remaining: number;
  churn_score: number;
  health_grade: string | null;
}

export interface RenewalForecast {
  summary: {
    members_at_risk: number;
    mrr_at_risk: number;
    avg_churn_score: number;
  };
  buckets: {
    "0-7": RenewalMember[];
    "8-30": RenewalMember[];
    "31-60": RenewalMember[];
    "61-90": RenewalMember[];
  };
}

export interface Milestone {
  type: string;
  label: string;
  achieved: boolean;
  achieved_at: string | null;
  icon: string;
  target?: number;
  current?: number;
  pct?: number;
}

export interface MilestonesResponse {
  achieved: Milestone[];
  upcoming: Milestone[];
}

export interface LookAlikeMember {
  id: number;
  name: string;
  plan_type: string;
  city: string | null;
  churn_score: number;
  visits_30d: number;
  health_grade: string | null;
}
