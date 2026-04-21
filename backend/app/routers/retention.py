from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db

router = APIRouter(prefix="/retention", tags=["retention"])


@router.get("/win-back")
def get_win_back(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    today = date.today().isoformat()
    rows = db.execute(text("""
        SELECT
            m.id,
            m.name,
            m.email,
            m.plan_type,
            m.city,
            COALESCE(t.historical_revenue, 0.0)  AS cltv,
            COALESCE(m.churn_score, 0)            AS churn_score,
            m.nps_score_cached                    AS nps_score,
            m.health_grade_cached                 AS health_grade,
            CAST(
                julianday(:today) - julianday(COALESCE(m.last_visit_cached, '1970-01-01'))
            AS INTEGER)                           AS days_since_last_visit,
            COALESCE(
                MAX(CASE WHEN s.status = 'cancelled' AND s.is_winback = 1 THEN 1 ELSE 0 END),
                0
            )                                     AS is_winback,
            ROUND(
                COALESCE(t.historical_revenue, 0.0)
                / MAX(
                    CAST(julianday(:today) - julianday(COALESCE(m.last_visit_cached, '1970-01-01')) AS REAL) / 30.0,
                    1.0
                )
                * CASE WHEN MAX(CASE WHEN s.status='cancelled' AND s.is_winback=1 THEN 1 ELSE 0 END) = 1
                        THEN 1.2 ELSE 1.0 END,
                2
            ) AS win_back_score
        FROM members m
        LEFT JOIN subscriptions s ON s.member_id = m.id
        LEFT JOIN (
            SELECT member_id, SUM(net_price) AS historical_revenue
            FROM transactions
            WHERE net_price > 0
            GROUP BY member_id
        ) t ON t.member_id = m.id
        WHERE m.status = 'churned'
          AND COALESCE(t.historical_revenue, 0.0) > 0
        GROUP BY m.id
        ORDER BY win_back_score DESC
        LIMIT :limit
    """), {"today": today, "limit": limit}).mappings().all()

    return [
        {
            "id": r["id"],
            "name": r["name"],
            "email": r["email"],
            "plan_type": r["plan_type"],
            "city": r["city"],
            "cltv": r["cltv"],
            "churn_score": r["churn_score"],
            "nps_score": r["nps_score"],
            "health_grade": r["health_grade"],
            "days_since_last_visit": r["days_since_last_visit"],
            "win_back_score": r["win_back_score"],
            "is_winback": bool(r["is_winback"]),
        }
        for r in rows
    ]


@router.get("/renewal-forecast")
def get_renewal_forecast(
    days: int = Query(90, ge=7, le=180),
    db: Session = Depends(get_db),
):
    today = date.today()
    cutoff = (today + timedelta(days=days)).isoformat()
    today_iso = today.isoformat()

    rows = db.execute(text("""
        SELECT
            m.id,
            m.name,
            m.plan_type,
            m.city,
            m.plan_price,
            s.end_date,
            CAST(julianday(s.end_date) - julianday(:today) AS INTEGER) AS days_remaining,
            COALESCE(m.churn_score, 0)   AS churn_score,
            m.health_grade_cached        AS health_grade
        FROM members m
        INNER JOIN subscriptions s ON s.member_id = m.id AND s.status = 'active'
        WHERE m.status = 'active'
          AND s.end_date IS NOT NULL
          AND s.end_date >= :today
          AND s.end_date <= :cutoff
        GROUP BY m.id
        HAVING MIN(days_remaining)
        ORDER BY days_remaining ASC
    """), {"today": today_iso, "cutoff": cutoff}).mappings().all()

    buckets: dict[str, list] = {"0-7": [], "8-30": [], "31-60": [], "61-90": []}
    total_mrr = 0.0
    total_churn = 0

    for r in rows:
        dr = r["days_remaining"]
        member = {
            "id": r["id"],
            "name": r["name"],
            "plan_type": r["plan_type"],
            "city": r["city"],
            "plan_price": r["plan_price"],
            "end_date": r["end_date"],
            "days_remaining": dr,
            "churn_score": r["churn_score"],
            "health_grade": r["health_grade"],
        }
        if dr <= 7:
            buckets["0-7"].append(member)
        elif dr <= 30:
            buckets["8-30"].append(member)
        elif dr <= 60:
            buckets["31-60"].append(member)
        else:
            buckets["61-90"].append(member)
        total_mrr += r["plan_price"]
        total_churn += r["churn_score"]

    n = len(rows)
    return {
        "summary": {
            "members_at_risk": n,
            "mrr_at_risk": round(total_mrr, 2),
            "avg_churn_score": round(total_churn / n, 1) if n > 0 else 0,
        },
        "buckets": buckets,
    }


@router.get("/look-alikes/{member_id}")
def get_look_alikes(member_id: int, db: Session = Depends(get_db)):
    """Active members in same plan + center with similar visit frequency — churn risk mirrors."""
    target = db.execute(text("""
        SELECT plan_type, city, COALESCE(visits_30d_cached, 0) AS v30
        FROM members WHERE id = :mid
    """), {"mid": member_id}).mappings().first()

    if not target:
        return []

    v30_low  = max(0, target["v30"] - 3)
    v30_high = target["v30"] + 3

    rows = db.execute(text("""
        SELECT id, name, plan_type, city,
               COALESCE(churn_score, 0)   AS churn_score,
               COALESCE(visits_30d_cached, 0) AS visits_30d,
               health_grade_cached        AS health_grade
        FROM members
        WHERE status = 'active'
          AND id != :mid
          AND plan_type = :plan
          AND city = :city
          AND COALESCE(visits_30d_cached, 0) BETWEEN :v30_low AND :v30_high
        ORDER BY churn_score DESC
        LIMIT 10
    """), {
        "mid": member_id,
        "plan": target["plan_type"],
        "city": target["city"],
        "v30_low": v30_low,
        "v30_high": v30_high,
    }).mappings().all()

    return [dict(r) for r in rows]
