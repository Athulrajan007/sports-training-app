from __future__ import annotations
from datetime import date
from typing import Optional
from pydantic import BaseModel


class SubscriptionOut(BaseModel):
    id: int
    plan_type: str
    price: float
    start_date: date
    end_date: Optional[date]
    status: str
    membership_name: Optional[str]
    membership_product_line: Optional[str]

    model_config = {"from_attributes": True}


class MemberListItem(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str]
    plan_type: str
    plan_price: float
    status: str
    join_date: date
    age: Optional[int]
    gender: Optional[str]
    city: Optional[str]
    region: Optional[str]
    churn_score: int
    cltv: float
    segment: str
    last_visit_date: Optional[str]
    first_visit_date: Optional[str]
    visits_30d: int
    visits_60d: int
    total_visits: int
    membership_name: Optional[str]
    membership_product_line: Optional[str]
    gl_product_line: Optional[str]
    nps_score: Optional[int] = None
    health_score: Optional[float] = None
    health_grade: Optional[str] = None

    model_config = {"from_attributes": True}


class MemberDetail(MemberListItem):
    attendance_rate: float
    weekly_frequency: float
    total_bookings: int
    avg_session_duration: float
    favourite_session: str
    predicted_months_remaining: int
    tenure_days: int
    subscription: Optional[SubscriptionOut]
    app_sessions_count: int
    exercise_completion_rate: Optional[float]
    goal_accuracy: Optional[float]
    avg_best_streak: Optional[float]

    model_config = {"from_attributes": True}


class BookingOut(BaseModel):
    id: int
    session_type: str
    booked_at: str
    scheduled_for: str
    attended: bool
    cancelled: bool

    model_config = {"from_attributes": True}


class VisitOut(BaseModel):
    id: int
    check_in_time: str
    check_out_time: Optional[str]
    session_type: Optional[str]
    duration_mins: Optional[int]

    model_config = {"from_attributes": True}


class PaginatedMembers(BaseModel):
    items: list[MemberListItem]
    total: int
    page: int
    page_size: int
    pages: int


class PaginatedBookings(BaseModel):
    items: list[BookingOut]
    total: int
    page: int
    page_size: int
    pages: int


class PaginatedVisits(BaseModel):
    items: list[VisitOut]
    total: int
    page: int
    page_size: int
    pages: int
