from datetime import date, timedelta
from typing import Optional
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from fastapi import APIRouter, Depends, Query

from app.database import get_db
from app.models.member import Member
from app.models.visit import Visit
from app.models.subscription import Subscription
from app.models.transaction import Transaction
from app.services import churn as churn_svc
from app.schemas.dashboard import (
    KPIs, ChurnDistribution, ChurnBucket, SegmentBreakdown,
    MRRTrend, MRRPoint, RecentActivity,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


# ── Filter helpers ─────────────────────────────────────────────────────────────

def _filter_q(q, db: Session, center, region, product_line, membership_name):
    """Apply global dashboard filters to an ORM query on the Member model."""
    if center:
        q = q.filter(Member.city == center)
    if region:
        q = q.filter(Member.region == region)
    if product_line or membership_name:
        sub = db.query(Subscription.member_id)
        if product_line:
            sub = sub.filter(Subscription.membership_product_line == product_line)
        if membership_name:
            sub = sub.filter(Subscription.membership_name == membership_name)
        q = q.filter(Member.id.in_(sub))
    return q


def _mid_subq_sql(center, region, product_line, membership_name):
    """
    Returns (snippet, params) where snippet is an extra SQL fragment like
    "AND member_id IN (SELECT id FROM members WHERE ...)" for raw SQL queries
    that join via member_id.  Returns ("", {}) when no filters are active.
    """
    if not any([center, region, product_line, membership_name]):
        return "", {}
    parts, params = [], {}
    if center:
        parts.append("city = :_fc")
        params["_fc"] = center
    if region:
        parts.append("region = :_fr")
        params["_fr"] = region
    if product_line or membership_name:
        sp = []
        if product_line:
            sp.append("membership_product_line = :_fpl")
            params["_fpl"] = product_line
        if membership_name:
            sp.append("membership_name = :_fmn")
            params["_fmn"] = membership_name
        parts.append(f"id IN (SELECT DISTINCT member_id FROM subscriptions WHERE {' AND '.join(sp)})")
    return f"AND member_id IN (SELECT id FROM members WHERE {' AND '.join(parts)})", params


def _member_where_sql(center, region, product_line, membership_name):
    """
    Like _mid_subq_sql but for raw SQL queries that already SELECT directly
    from the members table.  Returns (" AND ...", params) or ("", {}).
    """
    if not any([center, region, product_line, membership_name]):
        return "", {}
    parts, params = [], {}
    if center:
        parts.append("city = :_fc")
        params["_fc"] = center
    if region:
        parts.append("region = :_fr")
        params["_fr"] = region
    if product_line or membership_name:
        sp = []
        if product_line:
            sp.append("membership_product_line = :_fpl")
            params["_fpl"] = product_line
        if membership_name:
            sp.append("membership_name = :_fmn")
            params["_fmn"] = membership_name
        parts.append(f"id IN (SELECT DISTINCT member_id FROM subscriptions WHERE {' AND '.join(sp)})")
    return " AND " + " AND ".join(parts), params


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.get("/kpis", response_model=KPIs)
def get_kpis(
    center: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    product_line: Optional[str] = Query(None),
    membership_name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    thirty_days_ago = date.today() - timedelta(days=30)

    def fq(q):
        return _filter_q(q, db, center, region, product_line, membership_name)

    total   = fq(db.query(func.count(Member.id))).scalar() or 0
    active  = fq(db.query(func.count(Member.id)).filter(Member.status == "active")).scalar() or 0
    churned = fq(db.query(func.count(Member.id)).filter(Member.status == "churned")).scalar() or 0
    new_30d = fq(db.query(func.count(Member.id)).filter(Member.join_date >= thirty_days_ago)).scalar() or 0

    avg_churn = fq(db.query(func.avg(Member.churn_score)).filter(Member.churn_score.isnot(None))).scalar() or 0
    avg_cltv  = fq(db.query(func.avg(Member.cltv_value)).filter(Member.cltv_value.isnot(None))).scalar() or 0

    # MRR: prefer transaction data
    mid_snip, mid_params = _mid_subq_sql(center, region, product_line, membership_name)
    txn_mrr = db.execute(text(f"""
        SELECT SUM(net_price) FROM transactions
        WHERE sale_date >= :thirty_ago AND net_price > 0
        {mid_snip}
    """), {"thirty_ago": thirty_days_ago.isoformat(), **mid_params}).scalar()

    if txn_mrr and float(txn_mrr) > 0:
        total_mrr = float(txn_mrr)
    else:
        sub_q = db.query(func.sum(Subscription.price)).filter(Subscription.status == "active")
        if any([center, region, product_line, membership_name]):
            sub_q = sub_q.filter(
                Subscription.member_id.in_(fq(db.query(Member.id)))
            )
        total_mrr = float(sub_q.scalar() or 0.0)

    # Avg attendance rate
    att_snip, att_params = _mid_subq_sql(center, region, product_line, membership_name)
    att_row = db.execute(text(f"""
        SELECT AVG(CAST(attended_count AS REAL) / NULLIF(total_count, 0) * 100)
        FROM (
            SELECT member_id,
                   SUM(CASE WHEN attended = 1 THEN 1 ELSE 0 END) AS attended_count,
                   COUNT(*) AS total_count
            FROM bookings
            WHERE 1=1 {att_snip}
            GROUP BY member_id
            HAVING total_count > 0
        )
    """), att_params).scalar() or 0

    return KPIs(
        total_members=total,
        active_members=active,
        churned_members=churned,
        avg_churn_score=round(float(avg_churn), 1),
        total_mrr=round(total_mrr, 2),
        avg_cltv=round(float(avg_cltv), 2),
        new_members_30d=new_30d,
        avg_attendance_rate=round(float(att_row), 1),
    )


@router.get("/churn-distribution", response_model=ChurnDistribution)
def get_churn_distribution(
    center: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    product_line: Optional[str] = Query(None),
    membership_name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    where_snip, where_params = _member_where_sql(center, region, product_line, membership_name)
    rows = db.execute(text(f"""
        SELECT (churn_score / 10) AS bucket, COUNT(*) AS cnt
        FROM members
        WHERE churn_score IS NOT NULL {where_snip}
        GROUP BY bucket
    """), where_params).fetchall()

    buckets_count = [0] * 10
    for r in rows:
        idx = min(int(r.bucket or 0), 9)
        buckets_count[idx] = int(r.cnt)

    buckets = [
        ChurnBucket(range=f"{i*10}-{i*10+10}", count=buckets_count[i])
        for i in range(10)
    ]
    return ChurnDistribution(buckets=buckets)


@router.get("/segment-breakdown", response_model=SegmentBreakdown)
def get_segment_breakdown(
    center: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    product_line: Optional[str] = Query(None),
    membership_name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    where_snip, where_params = _member_where_sql(center, region, product_line, membership_name)

    risk_rows = db.execute(text(f"""
        SELECT segment, COUNT(*) AS cnt FROM members
        WHERE segment IS NOT NULL AND status = 'active' {where_snip}
        GROUP BY segment
    """), where_params).fetchall()

    plan_rows = db.execute(text(f"""
        SELECT plan_type, COUNT(*) AS cnt FROM members
        WHERE status = 'active' {where_snip}
        GROUP BY plan_type
    """), where_params).fetchall()

    by_risk = {"Low Risk": 0, "Medium Risk": 0, "High Risk": 0}
    for r in risk_rows:
        by_risk[r.segment] = int(r.cnt)

    by_plan = {r.plan_type: int(r.cnt) for r in plan_rows}
    return SegmentBreakdown(by_risk=by_risk, by_plan=by_plan)


@router.get("/mrr-trend", response_model=MRRTrend)
def get_mrr_trend(
    center: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    product_line: Optional[str] = Query(None),
    membership_name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    txn_count = db.execute(text("SELECT COUNT(*) FROM transactions")).scalar() or 0
    points = []
    today = date.today()
    mid_snip, mid_params = _mid_subq_sql(center, region, product_line, membership_name)

    if txn_count > 0:
        rows = db.execute(text(f"""
            SELECT STRFTIME('%Y-%m', sale_date) AS month, SUM(net_price) AS mrr
            FROM transactions
            WHERE net_price > 0 {mid_snip}
            GROUP BY month
            ORDER BY month DESC
            LIMIT 12
        """), mid_params).fetchall()
        month_map = {r.month: round(float(r.mrr), 2) for r in rows}

        for i in range(11, -1, -1):
            d = date(today.year, today.month, 1)
            month_num = (d.month - i - 1) % 12 + 1
            year_num  = d.year + ((d.month - i - 1) // 12)
            key = f"{year_num}-{month_num:02d}"
            points.append(MRRPoint(month=key, mrr=month_map.get(key, 0.0)))
    else:
        def fq(q):
            return _filter_q(q, db, center, region, product_line, membership_name)
        for i in range(11, -1, -1):
            month_start = date(today.year, today.month, 1) - timedelta(days=i * 30)
            month_start = date(month_start.year, month_start.month, 1)
            month_end   = date(
                month_start.year + (1 if month_start.month == 12 else 0),
                (month_start.month % 12) + 1, 1,
            )
            sub_q = db.query(func.sum(Subscription.price)).filter(
                Subscription.start_date <= month_end,
                (Subscription.end_date >= month_start) | (Subscription.end_date.is_(None)),
            )
            if any([center, region, product_line, membership_name]):
                sub_q = sub_q.filter(
                    Subscription.member_id.in_(fq(db.query(Member.id)))
                )
            mrr = sub_q.scalar() or 0.0
            points.append(MRRPoint(month=month_start.strftime("%Y-%m"), mrr=round(float(mrr), 2)))

    return MRRTrend(months=points)


@router.get("/filters")
def get_filter_options(db: Session = Depends(get_db)):
    """Return distinct values for dashboard filter dropdowns."""
    centers = db.execute(text(
        "SELECT DISTINCT city FROM members WHERE city IS NOT NULL AND city != '' ORDER BY city"
    )).scalars().all()
    regions = db.execute(text(
        "SELECT DISTINCT region FROM members WHERE region IS NOT NULL AND region != '' ORDER BY region"
    )).scalars().all()
    product_lines = db.execute(text(
        "SELECT DISTINCT membership_product_line FROM subscriptions WHERE membership_product_line IS NOT NULL ORDER BY membership_product_line"
    )).scalars().all()
    membership_names = db.execute(text(
        "SELECT DISTINCT membership_name FROM subscriptions WHERE membership_name IS NOT NULL AND TRIM(membership_name) != '' ORDER BY membership_name"
    )).scalars().all()
    return {
        "centers": list(centers),
        "regions": list(regions),
        "product_lines": list(product_lines),
        "membership_names": list(membership_names),
    }


@router.get("/recent-activity", response_model=list[RecentActivity])
def get_recent_activity(db: Session = Depends(get_db)):
    rows = (
        db.query(Visit, Member)
        .join(Member, Visit.member_id == Member.id)
        .order_by(Visit.check_in_time.desc())
        .limit(10)
        .all()
    )
    return [
        RecentActivity(
            member_id=m.id,
            member_name=m.name,
            session_type=(v.session_type or "").replace("_", " ").title(),
            check_in_time=v.check_in_time.isoformat(),
            duration_mins=v.duration_mins,
        )
        for v, m in rows
    ]
