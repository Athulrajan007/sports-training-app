from __future__ import annotations
import logging
from datetime import date, datetime, timedelta
from typing import Optional

import numpy as np
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.member import Member

logger = logging.getLogger(__name__)

_model = None
_feature_names = [
    "recency_days",
    "frequency_30d",
    "no_show_rate",
    "days_remaining",
    "tenure_days",
    "booking_rate_90d",
    "days_since_last_payment",
    "has_declined_payment",
    "no_auto_renew",
    "days_to_next_payment",
    "is_winback",
]

PLAN_PRIOR_MONTHS = {"basic": 12, "premium": 18, "elite": 24}


# ── Bulk feature extraction (4 SQL queries for ALL members) ──────────────────

def _bulk_extract_features(db: Session) -> dict[int, dict]:
    today = datetime.utcnow()
    today_date = date.today()
    thirty_ago = (today - timedelta(days=30)).strftime("%Y-%m-%d")
    sixty_ago  = (today - timedelta(days=60)).strftime("%Y-%m-%d")
    ninety_ago = (today - timedelta(days=90)).strftime("%Y-%m-%d")

    # Visit stats
    visit_rows = db.execute(text("""
        SELECT member_id,
               MAX(check_in_time)                                              AS last_visit,
               MIN(check_in_time)                                              AS first_visit,
               SUM(CASE WHEN check_in_time >= :thirty_ago THEN 1 ELSE 0 END)  AS freq_30d,
               SUM(CASE WHEN check_in_time >= :sixty_ago  THEN 1 ELSE 0 END)  AS freq_60d,
               COUNT(*)                                                        AS total_visits,
               COUNT(DISTINCT STRFTIME('%Y-%m', check_in_time))                AS months_visited
        FROM visits
        GROUP BY member_id
    """), {"thirty_ago": thirty_ago, "sixty_ago": sixty_ago}).fetchall()

    # Booking stats
    booking_rows = db.execute(text("""
        SELECT member_id,
               COUNT(*)                                                          AS total_bookings,
               SUM(CASE WHEN cancelled = 1 THEN 1 ELSE 0 END)                   AS cancelled_count,
               SUM(CASE WHEN booked_at >= :ninety_ago THEN 1 ELSE 0 END)        AS bookings_90d
        FROM bookings
        GROUP BY member_id
    """), {"ninety_ago": ninety_ago}).fetchall()

    # Best subscription per member: active one if it exists, else most recent by start_date.
    # This ensures a member with 1 active + 2 terminated memberships is scored on the active one.
    sub_rows = db.execute(text("""
        SELECT s.member_id,
               s.end_date          AS latest_end_date,
               CASE WHEN s.end_date IS NULL THEN 1 ELSE 0 END AS has_open,
               s.last_payment_date,
               s.next_payment_date,
               s.has_declined_payment AS has_declined,
               s.is_auto_renew,
               s.is_winback
        FROM subscriptions s
        INNER JOIN (
            SELECT member_id,
                   COALESCE(
                       MAX(CASE WHEN status = 'active' THEN start_date END),
                       MAX(start_date)
                   ) AS best_start,
                   MAX(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS has_active
            FROM subscriptions
            GROUP BY member_id
        ) best ON s.member_id = best.member_id
               AND s.start_date = best.best_start
               AND (best.has_active = 0 OR s.status = 'active')
        GROUP BY s.member_id
    """)).fetchall()

    visit_map   = {r.member_id: r for r in visit_rows}
    booking_map = {r.member_id: r for r in booking_rows}
    sub_map     = {r.member_id: r for r in sub_rows}

    members = db.query(Member).all()
    result: dict[int, dict] = {}

    for m in members:
        v = visit_map.get(m.id)
        b = booking_map.get(m.id)
        s = sub_map.get(m.id)

        # Recency
        last_visit_raw = v.last_visit if v else None
        if last_visit_raw:
            if isinstance(last_visit_raw, str):
                last_visit_dt = datetime.strptime(last_visit_raw[:19], "%Y-%m-%d %H:%M:%S")
            else:
                last_visit_dt = last_visit_raw
            recency_days = max((today - last_visit_dt).days, 0)
            last_visit_date_str = last_visit_dt.date().isoformat()
        else:
            recency_days = 365
            last_visit_date_str = None

        # First visit
        first_visit_raw = v.first_visit if v else None
        if first_visit_raw:
            if isinstance(first_visit_raw, str):
                first_visit_dt = datetime.strptime(first_visit_raw[:19], "%Y-%m-%d %H:%M:%S")
            else:
                first_visit_dt = first_visit_raw
            first_visit_date_str = first_visit_dt.date().isoformat()
        else:
            first_visit_date_str = None

        freq_30d      = int(v.freq_30d      or 0) if v else 0
        freq_60d      = int(v.freq_60d      or 0) if v else 0
        total_visits  = int(v.total_visits  or 0) if v else 0
        months_visited= int(v.months_visited or 0) if v else 0

        total_bookings = int(b.total_bookings  or 0) if b else 0
        cancelled      = int(b.cancelled_count or 0) if b else 0
        bookings_90d   = int(b.bookings_90d    or 0) if b else 0
        no_show_rate   = cancelled / total_bookings if total_bookings > 0 else 0.0
        booking_rate_90d = bookings_90d / 90.0

        if s:
            if bool(s.has_open):
                days_remaining = 30
            elif s.latest_end_date:
                end_str = s.latest_end_date
                end_date = (
                    datetime.strptime(end_str[:10], "%Y-%m-%d").date()
                    if isinstance(end_str, str) else end_str
                )
                raw = (end_date - today_date).days
                # Active membership with past end_date = auto-renewing contract
                is_active_sub = (m.status == "active")
                days_remaining = max(raw, 30) if (is_active_sub and raw < 0) else raw
            else:
                days_remaining = -30 if m.status != "active" else 30

            # Payment signals
            raw_lp = s.last_payment_date
            if raw_lp:
                lp = datetime.strptime(raw_lp[:10], "%Y-%m-%d").date() if isinstance(raw_lp, str) else raw_lp
                days_since_last_payment = max((today_date - lp).days, 0)
            else:
                days_since_last_payment = 365

            raw_np = s.next_payment_date
            if raw_np:
                np_ = datetime.strptime(raw_np[:10], "%Y-%m-%d").date() if isinstance(raw_np, str) else raw_np
                days_to_next_payment = (np_ - today_date).days
            else:
                days_to_next_payment = -30

            has_declined_payment = int(bool(s.has_declined))
            is_auto_renew        = int(bool(s.is_auto_renew))
            is_winback           = int(bool(s.is_winback))
        else:
            days_remaining           = -30
            days_since_last_payment  = 365
            days_to_next_payment     = -30
            has_declined_payment     = 0
            is_auto_renew            = 0
            is_winback               = 0

        tenure_days = max((today_date - m.join_date).days, 1)

        result[m.id] = {
            "corrected_status":         m.status,  # refreshed after step-0 UPDATE
            "recency_days":             recency_days,
            "frequency_30d":            freq_30d,
            "no_show_rate":             no_show_rate,
            "days_remaining":           days_remaining,
            "tenure_days":              tenure_days,
            "booking_rate_90d":         booking_rate_90d,
            "days_since_last_payment":  days_since_last_payment,
            "has_declined_payment":     has_declined_payment,
            "no_auto_renew":            1 - is_auto_renew,   # risk factor: 1 = no auto-renew
            "days_to_next_payment":     days_to_next_payment,
            "is_winback":               is_winback,
            "frequency_60d":            freq_60d,
            "total_visits":             total_visits,
            "months_visited":           months_visited,
            "last_visit_date":          last_visit_date_str,
            "first_visit_date":         first_visit_date_str,
            "member":                   m,
        }

    return result


# ── Rule-based fallback ───────────────────────────────────────────────────────

def _rule_based_score(feat: dict) -> int:
    score = 0
    # Visit behaviour
    if feat["recency_days"] > 60:
        score += 35
    elif feat["recency_days"] > 30:
        score += 18
    if feat["frequency_30d"] == 0:
        score += 15
    if feat["no_show_rate"] > 0.4:
        score += 10
    # Subscription
    if feat["days_remaining"] < 0:
        score += 20
    # Payment signals
    if feat.get("has_declined_payment", 0):
        score += 20
    if feat.get("days_since_last_payment", 0) > 60:
        score += 10
    if feat.get("no_auto_renew", 0):
        score += 8
    if feat.get("days_to_next_payment", 0) < 0:
        score += 5
    if feat.get("is_winback", 0):
        score += 5
    return min(score, 100)


# ── Model training ────────────────────────────────────────────────────────────

def train_model(db: Session) -> None:
    global _model
    try:
        from sklearn.linear_model import LogisticRegression
        from sklearn.preprocessing import StandardScaler
        from sklearn.pipeline import Pipeline

        all_feats = _bulk_extract_features(db)
        if not all_feats:
            return

        X_rows, y_rows = [], []
        for feat in all_feats.values():
            m = feat["member"]
            label = 1 if (
                m.status == "churned"
                or (feat["recency_days"] > 60 and feat["days_remaining"] < 0)
            ) else 0
            X_rows.append([feat[f] for f in _feature_names])
            y_rows.append(label)

        X = np.array(X_rows, dtype=float)
        y = np.array(y_rows)

        if y.sum() < 5:
            logger.warning("Too few churned examples (%d) — using rule-based scoring.", int(y.sum()))
            _model = None
            return

        from sklearn.calibration import CalibratedClassifierCV

        pipe = Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=500, random_state=42, C=0.1)),
        ])
        # CalibratedClassifierCV with isotonic regression redistributes
        # probabilities away from 0/1 extremes, giving spread scores across members.
        calibrated = CalibratedClassifierCV(pipe, cv=5, method="isotonic")
        calibrated.fit(X, y)
        _model = calibrated
        logger.info("Churn model trained on %d members (%d churned).", len(X_rows), int(y.sum()))

    except Exception as exc:
        logger.error("Churn model training failed: %s", exc)
        _model = None


# ── Bulk score update (call once after train_model) ───────────────────────────

def _compute_health(score: int, attendance_rate: float, plan_price: float,
                    cltv: float, has_declined: bool, is_auto_renew: bool,
                    nps: Optional[int]) -> tuple:
    """Return (health_score 0–100, grade A–F)."""
    # Payment health: 1.0 = clean, 0.5 = one issue, 0.0 = both bad
    payment_health = 1.0
    if has_declined:
        payment_health -= 0.5
    if not is_auto_renew:
        payment_health -= 0.5
    payment_health = max(payment_health, 0.0)

    # CLTV relative to benchmark (plan_price × 18 months)
    benchmark = plan_price * 18
    cltv_rel = min(cltv / benchmark, 1.0) if benchmark > 0 else 0.0

    if nps is not None:
        nps_component = nps / 10.0
        h = (
            (100 - score) / 100 * 0.40 +
            (attendance_rate / 100) * 0.25 +
            payment_health * 0.15 +
            cltv_rel * 0.10 +
            nps_component * 0.10
        ) * 100
    else:
        # Redistribute NPS weight to churn risk and attendance
        h = (
            (100 - score) / 100 * 0.45 +
            (attendance_rate / 100) * 0.30 +
            payment_health * 0.15 +
            cltv_rel * 0.10
        ) * 100

    h = round(min(max(h, 0), 100), 1)
    grade = "A" if h >= 85 else "B" if h >= 70 else "C" if h >= 55 else "D" if h >= 40 else "F"
    return h, grade


def bulk_update_scores(db: Session) -> None:
    """Compute and cache churn_score, cltv_value, segment for every member."""
    # ── Step 0: Re-derive status from subscriptions (self-healing) ────────────
    # Rules (in priority order):
    #   1. ANY active sub            → active
    #   2. ANY suspended sub (cancelled with future end_date + suspension_date set)
    #                                → inactive  (temporary pause, not churned)
    #   3. Was active but no active sub → inactive
    #   4. Everything else           → leave as-is (churned stays churned)
    db.execute(text("""
        UPDATE members SET status = 'active'
        WHERE EXISTS (
            SELECT 1 FROM subscriptions s
            WHERE s.member_id = members.id AND s.status = 'active'
        )
    """))
    db.execute(text("""
        UPDATE members SET status = 'inactive'
        WHERE status = 'churned'
        AND EXISTS (
            SELECT 1 FROM subscriptions s
            WHERE s.member_id = members.id
              AND s.status = 'cancelled'
              AND s.suspension_date IS NOT NULL
              AND (s.end_date IS NULL OR s.end_date > DATE('now'))
        )
    """))
    db.commit()
    logger.info("Re-derived member status from subscriptions.")
    db.expire_all()  # force SQLAlchemy to re-read updated status from DB

    all_feats = _bulk_extract_features(db)
    today_date = date.today()

    if _model is not None:
        X = np.array([[f[fn] for fn in _feature_names] for f in all_feats.values()], dtype=float)
        probs = _model.predict_proba(X)[:, 1]
    else:
        probs = None

    # Bulk-load latest NPS score per member (table may be empty on first run)
    try:
        nps_rows = db.execute(text("""
            SELECT member_id, MAX(score) AS score
            FROM nps_surveys
            GROUP BY member_id
        """)).fetchall()
        nps_map: dict[int, int] = {r.member_id: r.score for r in nps_rows}
    except Exception:
        nps_map = {}

    # Bulk-load attendance rate per member from bookings
    att_rows = db.execute(text("""
        SELECT member_id,
               ROUND(100.0 * SUM(CASE WHEN attended = 1 THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1) AS att_rate
        FROM bookings
        GROUP BY member_id
    """)).fetchall()
    att_map: dict[int, float] = {r.member_id: float(r.att_rate or 0) for r in att_rows}

    # Bulk-load payment signals per member (from best active sub)
    pay_rows = db.execute(text("""
        SELECT s.member_id,
               COALESCE(MAX(CASE WHEN s.status='active' THEN s.has_declined_payment END), 0) AS has_declined,
               COALESCE(MAX(CASE WHEN s.status='active' THEN s.is_auto_renew END), 0)        AS is_auto_renew
        FROM subscriptions s
        GROUP BY s.member_id
    """)).fetchall()
    pay_map: dict[int, dict] = {
        r.member_id: {"has_declined": bool(r.has_declined), "is_auto_renew": bool(r.is_auto_renew)}
        for r in pay_rows
    }

    updates = []
    for i, (member_id, feat) in enumerate(all_feats.items()):
        m = feat["member"]

        score = (
            min(100, int(round(probs[i] * 100))) if probs is not None
            else _rule_based_score(feat)
        )

        # CLTV — use corrected_status (reflects post-step-0 DB state)
        corrected_status = feat["corrected_status"]
        if corrected_status == "churned":
            score = 100  # already churned — override model prediction
            cltv = 0.0
            pred_months = 0
        else:
            tenure_months = max(feat["tenure_days"] / 30.44, 0.01)
            if tenure_months < 2:
                pred_months = PLAN_PRIOR_MONTHS.get(m.plan_type, 12)
            else:
                retention = min(feat["months_visited"] / tenure_months, 1.0)
                pred_months = max(0, min(int(retention * 24), 60))
            # Active paying member should never show $0 CLTV — floor at 1 month
            if corrected_status == "active" and pred_months == 0:
                pred_months = 1
            cltv = round(m.plan_price * pred_months, 2)

        # Health score — not meaningful for churned members
        pay = pay_map.get(member_id, {})
        att = att_map.get(member_id, 0.0)
        nps = nps_map.get(member_id)
        if corrected_status == "churned":
            health, grade = None, None
        else:
            health, grade = _compute_health(
                score=score,
                attendance_rate=att,
                plan_price=m.plan_price,
                cltv=cltv,
                has_declined=pay.get("has_declined", False),
                is_auto_renew=pay.get("is_auto_renew", False),
                nps=nps,
            )

        updates.append({
            "id":                  member_id,
            "churn_score":         score,
            "cltv_value":          cltv,
            "segment":             "Churned" if corrected_status == "churned" else get_segment(score),
            "last_visit_cached":   feat["last_visit_date"],
            "first_visit_cached":  feat["first_visit_date"],
            "visits_30d_cached":   feat["frequency_30d"],
            "visits_60d_cached":   feat["frequency_60d"],
            "total_visits_cached": feat["total_visits"],
            "nps_score_cached":    nps,
            "health_score_cached": health,
            "health_grade_cached": grade,
        })

    db.bulk_update_mappings(Member, updates)
    db.commit()
    logger.info("Cached analytics for %d members.", len(updates))


# ── Per-member scoring (used by detail endpoint) ──────────────────────────────

def score_member(db: Session, member: Member) -> int:
    """Use cached score if available, otherwise compute on the fly."""
    if member.churn_score is not None:
        return member.churn_score

    from app.models.booking import Booking
    from app.models.visit import Visit
    from app.models.subscription import Subscription
    from sqlalchemy import func

    today = datetime.utcnow()
    today_date = date.today()

    last_visit = db.query(func.max(Visit.check_in_time)).filter(Visit.member_id == member.id).scalar()
    recency_days = (today - last_visit).days if last_visit else 365

    freq_30d = db.query(func.count(Visit.id)).filter(
        Visit.member_id == member.id,
        Visit.check_in_time >= today - timedelta(days=30),
    ).scalar() or 0

    total_bookings = db.query(func.count(Booking.id)).filter(Booking.member_id == member.id).scalar() or 0
    cancelled = db.query(func.count(Booking.id)).filter(Booking.member_id == member.id, Booking.cancelled == True).scalar() or 0
    no_show_rate = cancelled / total_bookings if total_bookings > 0 else 0.0

    active_sub = db.query(Subscription).filter(
        Subscription.member_id == member.id, Subscription.status == "active"
    ).order_by(Subscription.end_date.desc().nullsfirst()).first()
    if active_sub and active_sub.end_date:
        days_remaining = (active_sub.end_date - today_date).days
    elif active_sub:
        days_remaining = 30
    else:
        days_remaining = -30

    tenure_days = (today_date - member.join_date).days
    bookings_90d = db.query(func.count(Booking.id)).filter(
        Booking.member_id == member.id,
        Booking.booked_at >= today - timedelta(days=90),
    ).scalar() or 0

    feat = {
        "recency_days": recency_days, "frequency_30d": freq_30d,
        "no_show_rate": no_show_rate, "days_remaining": days_remaining,
        "tenure_days": tenure_days, "booking_rate_90d": bookings_90d / 90.0,
    }

    if _model is not None:
        X = np.array([[feat[f] for f in _feature_names]], dtype=float)
        return min(100, int(round(_model.predict_proba(X)[0][1] * 100)))
    return _rule_based_score(feat)


def get_segment(churn_score: int) -> str:
    if churn_score < 30:
        return "Low Risk"
    elif churn_score <= 60:
        return "Medium Risk"
    return "High Risk"
