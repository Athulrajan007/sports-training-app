from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.member import Member
from app.models.visit import Visit
from app.models.subscription import Subscription
from app.services import churn as churn_svc
from app.services.cltv import calculate_cltv
from app.services.activity import get_member_activity
from app.schemas.analytics import CohortRow, SegmentStats, AtRiskMember

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/at-risk", response_model=list[AtRiskMember])
def get_at_risk(db: Session = Depends(get_db)):
    today = date.today()

    rows = db.execute(text("""
        SELECT
            m.id,
            m.name,
            m.email,
            m.plan_type,
            COALESCE(m.churn_score, 0)  AS churn_score,
            COALESCE(m.cltv_value, 0.0) AS cltv,
            m.last_visit_cached         AS last_visit_date,
            COALESCE(m.segment, 'Low Risk') AS segment,
            COALESCE(
                MAX(CASE WHEN s.status = 'active' AND s.end_date IS NOT NULL
                         THEN CAST(julianday(s.end_date) - julianday(:today) AS INTEGER)
                         ELSE NULL END),
                0
            ) AS days_remaining
        FROM members m
        LEFT JOIN subscriptions s
               ON s.member_id = m.id
              AND s.status = 'active'
        WHERE m.status != 'churned'
          AND m.churn_score IS NOT NULL
        GROUP BY
            m.id, m.name, m.email, m.plan_type,
            m.churn_score, m.cltv_value, m.last_visit_cached, m.segment
        ORDER BY m.churn_score DESC
        LIMIT 20
    """), {"today": today.isoformat()}).mappings().all()

    return [
        AtRiskMember(
            id=row["id"],
            name=row["name"],
            email=row["email"],
            plan_type=row["plan_type"],
            churn_score=row["churn_score"],
            cltv=row["cltv"],
            last_visit_date=row["last_visit_date"],
            days_remaining=row["days_remaining"],
            segment=row["segment"],
        )
        for row in rows
    ]


@router.get("/segments", response_model=list[SegmentStats])
def get_segments(db: Session = Depends(get_db)):
    # Main aggregates per segment
    agg_rows = db.execute(text("""
        SELECT
            COALESCE(segment, 'Low Risk')        AS segment,
            COUNT(*)                             AS count,
            ROUND(AVG(COALESCE(churn_score, 0)), 1)  AS avg_churn_score,
            ROUND(AVG(COALESCE(cltv_value, 0.0)), 2) AS avg_cltv,
            ROUND(AVG(COALESCE(visits_30d_cached, 0)), 1) AS avg_visits_30d
        FROM members
        GROUP BY COALESCE(segment, 'Low Risk')
    """)).mappings().all()

    # Plan breakdown per segment: one query, no per-member loop
    plan_rows = db.execute(text("""
        SELECT
            COALESCE(segment, 'Low Risk') AS segment,
            plan_type,
            COUNT(*) AS cnt
        FROM members
        GROUP BY COALESCE(segment, 'Low Risk'), plan_type
    """)).mappings().all()

    # Build plan_breakdown lookup: {segment -> {plan_type -> count}}
    plan_breakdown: dict[str, dict[str, int]] = {}
    for pr in plan_rows:
        seg = pr["segment"]
        plan_breakdown.setdefault(seg, {})[pr["plan_type"]] = pr["cnt"]

    # Preserve canonical ordering
    segment_order = ["Low Risk", "Medium Risk", "High Risk"]
    agg_by_seg = {r["segment"]: r for r in agg_rows}

    result = []
    for seg_name in segment_order:
        if seg_name not in agg_by_seg:
            continue
        r = agg_by_seg[seg_name]
        result.append(SegmentStats(
            segment=seg_name,
            count=r["count"],
            avg_churn_score=r["avg_churn_score"],
            avg_cltv=r["avg_cltv"],
            avg_visits_30d=r["avg_visits_30d"],
            plan_breakdown=plan_breakdown.get(seg_name, {}),
        ))

    return result


@router.get("/cohorts", response_model=list[CohortRow])
def get_cohorts(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
            'Q' || ((CAST(strftime('%m', join_date) AS INTEGER) - 1) / 3 + 1)
                || ' ' || strftime('%Y', join_date)          AS cohort,
            COUNT(*)                                         AS count,
            ROUND(AVG(COALESCE(churn_score, 0)), 1)         AS avg_churn_score,
            ROUND(AVG(COALESCE(cltv_value, 0.0)), 2)        AS avg_cltv,
            ROUND(
                100.0 * SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)
                / COUNT(*),
                1
            )                                                AS retention_rate,
            -- sort key: year then quarter number (both embedded in the label)
            strftime('%Y', join_date)                        AS _year,
            (CAST(strftime('%m', join_date) AS INTEGER) - 1) / 3 + 1 AS _quarter
        FROM members
        WHERE join_date IS NOT NULL
        GROUP BY cohort
        ORDER BY _year, _quarter
    """)).mappings().all()

    return [
        CohortRow(
            cohort=row["cohort"],
            count=row["count"],
            avg_churn_score=row["avg_churn_score"],
            avg_cltv=row["avg_cltv"],
            retention_rate=row["retention_rate"],
        )
        for row in rows
    ]
