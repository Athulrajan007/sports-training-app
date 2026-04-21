from __future__ import annotations
from pydantic import BaseModel


class KPIs(BaseModel):
    total_members: int
    active_members: int
    churned_members: int
    avg_churn_score: float
    total_mrr: float
    avg_cltv: float
    new_members_30d: int
    avg_attendance_rate: float


class ChurnBucket(BaseModel):
    range: str
    count: int


class ChurnDistribution(BaseModel):
    buckets: list[ChurnBucket]


class SegmentBreakdown(BaseModel):
    by_risk: dict[str, int]
    by_plan: dict[str, int]


class MRRPoint(BaseModel):
    month: str
    mrr: float


class MRRTrend(BaseModel):
    months: list[MRRPoint]


class RecentActivity(BaseModel):
    member_id: int
    member_name: str
    session_type: str
    check_in_time: str
    duration_mins: int | None
