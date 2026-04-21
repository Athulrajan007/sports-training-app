from __future__ import annotations
from pydantic import BaseModel


class CohortRow(BaseModel):
    cohort: str
    count: int
    avg_churn_score: float
    avg_cltv: float
    retention_rate: float


class SegmentStats(BaseModel):
    segment: str
    count: int
    avg_churn_score: float
    avg_cltv: float
    avg_visits_30d: float
    plan_breakdown: dict[str, int]


class AtRiskMember(BaseModel):
    id: int
    name: str
    email: str
    plan_type: str
    churn_score: int
    cltv: float
    last_visit_date: str | None
    days_remaining: int
    segment: str
