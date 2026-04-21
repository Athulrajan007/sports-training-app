import math
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.member import Member
from app.models.booking import Booking
from app.models.visit import Visit
from app.models.subscription import Subscription
from app.services import churn as churn_svc
from app.services.cltv import calculate_cltv
from app.services.activity import get_member_activity, get_visit_frequency_weekly, get_app_session_stats
from app.schemas.member import (
    PaginatedMembers, MemberListItem, MemberDetail,
    PaginatedBookings, BookingOut,
    PaginatedVisits, VisitOut,
    SubscriptionOut,
)

router = APIRouter(prefix="/members", tags=["members"])


def _list_item_from_cache(m: Member, sub: Subscription = None) -> MemberListItem:
    """Build a list item directly from cached DB columns — no extra queries."""
    return MemberListItem(
        id=m.id,
        name=m.name,
        email=m.email,
        phone=m.phone,
        plan_type=m.plan_type,
        plan_price=m.plan_price,
        status=m.status,
        join_date=m.join_date,
        age=m.age,
        gender=m.gender,
        city=m.city,
        region=m.region,
        churn_score=m.churn_score if m.churn_score is not None else 0,
        cltv=m.cltv_value if m.cltv_value is not None else 0.0,
        segment=m.segment if m.segment else ("Churned" if m.status == "churned" else churn_svc.get_segment(m.churn_score or 0)),
        last_visit_date=m.last_visit_cached,
        first_visit_date=m.first_visit_cached,
        visits_30d=m.visits_30d_cached or 0,
        visits_60d=m.visits_60d_cached or 0,
        total_visits=m.total_visits_cached or 0,
        membership_name=sub.membership_name if sub else None,
        membership_product_line=sub.membership_product_line if sub else None,
        gl_product_line=m.gl_product_line,
        nps_score=m.nps_score_cached,
        health_score=m.health_score_cached,
        health_grade=m.health_grade_cached,
    )


@router.get("", response_model=PaginatedMembers)
def list_members(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: Optional[str] = None,
    segment: Optional[str] = None,
    plan_type: Optional[str] = None,
    status: Optional[str] = None,
    sort_by: str = Query("name", pattern="^(name|churn_score|cltv|join_date)$"),
    sort_dir: str = Query("asc", pattern="^(asc|desc)$"),
    center: Optional[str] = None,
    region: Optional[str] = None,
    product_line: Optional[str] = None,
    membership_name: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Member)

    if search:
        like = f"%{search}%"
        query = query.filter(
            (Member.name.ilike(like)) | (Member.email.ilike(like))
        )
    if plan_type:
        query = query.filter(Member.plan_type == plan_type)
    if status:
        query = query.filter(Member.status == status)
    if segment:
        query = query.filter(Member.segment == segment)
    if center:
        query = query.filter(Member.city == center)
    if region:
        query = query.filter(Member.region == region)
    if product_line or membership_name:
        sub_ids = db.query(Subscription.member_id)
        if product_line:
            sub_ids = sub_ids.filter(Subscription.membership_product_line == product_line)
        if membership_name:
            sub_ids = sub_ids.filter(Subscription.membership_name == membership_name)
        query = query.filter(Member.id.in_(sub_ids))

    # SQL-level sort using cached columns
    sort_map = {
        "name":         Member.name,
        "churn_score":  Member.churn_score,
        "cltv":         Member.cltv_value,
        "join_date":    Member.join_date,
    }
    sort_col = sort_map.get(sort_by, Member.name)
    query = query.order_by(sort_col.desc() if sort_dir == "desc" else sort_col.asc())

    total = query.count()
    pages = math.ceil(total / page_size) if total > 0 else 1
    members = query.offset((page - 1) * page_size).limit(page_size).all()

    # Batch-load latest subscription per member (one query)
    member_ids = [m.id for m in members]
    from sqlalchemy import text as _text
    sub_map: dict[int, Subscription] = {}
    if member_ids:
        subs = (
            db.query(Subscription)
            .filter(Subscription.member_id.in_(member_ids))
            # active first, then most recent start_date — first-seen wins per member
            .order_by(
                (Subscription.status == "active").desc(),
                Subscription.start_date.desc(),
            )
            .all()
        )
        for s in subs:
            if s.member_id not in sub_map:
                sub_map[s.member_id] = s

    items = [_list_item_from_cache(m, sub_map.get(m.id)) for m in members]

    return PaginatedMembers(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.get("/{member_id}", response_model=MemberDetail)
def get_member(member_id: int, db: Session = Depends(get_db)):
    m = db.query(Member).filter(Member.id == member_id).first()
    if not m:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Member not found")

    score    = churn_svc.score_member(db, m)
    activity = get_member_activity(db, m.id)
    app_stats = get_app_session_stats(db, m.id)

    # Use cached CLTV from bulk_update_scores (already has active-member floor).
    # Fall back to live calculation only when cache is empty (e.g. first run).
    if m.cltv_value is not None:
        cltv_val = m.cltv_value
        # Infer predicted_months from cached cltv / plan_price
        pred_months = round(cltv_val / m.plan_price) if m.plan_price else 0
    else:
        cltv_data = calculate_cltv(db, m)
        cltv_val  = cltv_data["cltv"]
        pred_months = cltv_data["predicted_months_remaining"]

    # Prefer active subscription; fall back to most recent
    sub = (
        db.query(Subscription)
        .filter(Subscription.member_id == m.id, Subscription.status == "active")
        .order_by(Subscription.start_date.desc())
        .first()
    ) or (
        db.query(Subscription)
        .filter(Subscription.member_id == m.id)
        .order_by(Subscription.start_date.desc())
        .first()
    )

    return MemberDetail(
        id=m.id,
        name=m.name,
        email=m.email,
        phone=m.phone,
        plan_type=m.plan_type,
        plan_price=m.plan_price,
        status=m.status,
        join_date=m.join_date,
        age=m.age,
        gender=m.gender,
        city=m.city,
        churn_score=score,
        cltv=cltv_val,
        segment="Churned" if m.status == "churned" else churn_svc.get_segment(score),
        last_visit_date=activity["last_visit_date"],
        first_visit_date=m.first_visit_cached,
        visits_30d=activity["visits_30d"],
        visits_60d=m.visits_60d_cached or 0,
        total_visits=activity["total_visits"],
        attendance_rate=activity["attendance_rate"],
        weekly_frequency=activity["weekly_frequency"],
        total_bookings=activity["total_bookings"],
        avg_session_duration=activity["avg_session_duration"],
        favourite_session=activity["favourite_session"],
        predicted_months_remaining=pred_months,
        region=m.region,
        membership_name=sub.membership_name if sub else None,
        membership_product_line=sub.membership_product_line if sub else None,
        gl_product_line=m.gl_product_line,
        tenure_days=(date.today() - m.join_date).days,
        subscription=SubscriptionOut.model_validate(sub) if sub else None,
        app_sessions_count=app_stats["app_sessions_count"],
        exercise_completion_rate=app_stats["exercise_completion_rate"],
        goal_accuracy=app_stats["goal_accuracy"],
        avg_best_streak=app_stats["avg_best_streak"],
        nps_score=m.nps_score_cached,
        health_score=m.health_score_cached,
        health_grade=m.health_grade_cached,
    )


@router.get("/{member_id}/bookings", response_model=PaginatedBookings)
def get_member_bookings(
    member_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    session_type: Optional[str] = None,
    attended: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Booking).filter(Booking.member_id == member_id)
    if session_type:
        query = query.filter(Booking.session_type == session_type)
    if attended is not None:
        query = query.filter(Booking.attended == attended)

    query = query.order_by(Booking.scheduled_for.desc())
    total = query.count()
    pages = math.ceil(total / page_size) if total > 0 else 1
    rows  = query.offset((page - 1) * page_size).limit(page_size).all()

    items = [
        BookingOut(
            id=b.id,
            session_type=b.session_type.replace("_", " ").title(),
            booked_at=b.booked_at.isoformat(),
            scheduled_for=b.scheduled_for.isoformat(),
            attended=b.attended,
            cancelled=b.cancelled,
        )
        for b in rows
    ]
    return PaginatedBookings(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.get("/{member_id}/visits", response_model=PaginatedVisits)
def get_member_visits(
    member_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Visit)
        .filter(Visit.member_id == member_id)
        .order_by(Visit.check_in_time.desc())
    )
    total = query.count()
    pages = math.ceil(total / page_size) if total > 0 else 1
    rows  = query.offset((page - 1) * page_size).limit(page_size).all()

    items = [
        VisitOut(
            id=v.id,
            check_in_time=v.check_in_time.isoformat(),
            check_out_time=v.check_out_time.isoformat() if v.check_out_time else None,
            session_type=(v.session_type or "").replace("_", " ").title() or None,
            duration_mins=v.duration_mins,
        )
        for v in rows
    ]
    return PaginatedVisits(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.get("/{member_id}/churn-factors")
def get_churn_factors(member_id: int, db: Session = Depends(get_db)):
    """Return the per-feature contributions to the churn score for a member."""
    from datetime import datetime, timedelta
    from sqlalchemy import func
    from app.models.visit import Visit as VisitModel
    from app.models.booking import Booking as BookingModel
    from app.models.subscription import Subscription as SubscriptionModel

    m = db.query(Member).filter(Member.id == member_id).first()
    if not m:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Member not found")

    today = datetime.utcnow()
    today_date = date.today()

    last_visit = db.query(func.max(VisitModel.check_in_time)).filter(VisitModel.member_id == member_id).scalar()
    recency_days = (today - last_visit).days if last_visit else 365

    freq_30d = db.query(func.count(VisitModel.id)).filter(
        VisitModel.member_id == member_id,
        VisitModel.check_in_time >= today - timedelta(days=30),
    ).scalar() or 0

    total_bookings = db.query(func.count(BookingModel.id)).filter(BookingModel.member_id == member_id).scalar() or 0
    cancelled = db.query(func.count(BookingModel.id)).filter(
        BookingModel.member_id == member_id, BookingModel.cancelled == True
    ).scalar() or 0
    no_show_rate = round(cancelled / total_bookings * 100, 1) if total_bookings > 0 else 0.0

    # Prefer active subscription; fall back to most recent by start_date
    sub = db.query(SubscriptionModel).filter(
        SubscriptionModel.member_id == member_id, SubscriptionModel.status == "active"
    ).order_by(SubscriptionModel.start_date.desc()).first()
    if not sub:
        sub = db.query(SubscriptionModel).filter(
            SubscriptionModel.member_id == member_id
        ).order_by(SubscriptionModel.start_date.desc()).first()

    if sub and sub.status == "active":
        # Active membership: if end_date is in the past the contract auto-renews —
        # treat as 30 days remaining so it doesn't falsely show as expired.
        if sub.end_date:
            raw = (sub.end_date - today_date).days
            days_remaining = max(raw, 30) if raw < 0 else raw
        else:
            days_remaining = 30
    elif sub and sub.end_date:
        days_remaining = (sub.end_date - today_date).days
    else:
        days_remaining = -30

    tenure_days = (today_date - m.join_date).days

    bookings_90d = db.query(func.count(BookingModel.id)).filter(
        BookingModel.member_id == member_id,
        BookingModel.booked_at >= today - timedelta(days=90),
    ).scalar() or 0

    # Payment signals from active subscription
    days_since_last_payment = None  # None = no data
    days_to_next_payment = None     # None = no data
    has_declined = False
    is_auto_renew = False
    is_winback = False
    if sub:
        if sub.last_payment_date:
            days_since_last_payment = max((today_date - sub.last_payment_date).days, 0)
        if sub.next_payment_date:
            days_to_next_payment = (sub.next_payment_date - today_date).days
        elif sub.status == "active" and sub.end_date:
            # No explicit next payment date in CSV — infer from end_date
            # (annual memberships only bill once; monthly show null when no upcoming charge)
            days_to_next_payment = (sub.end_date - today_date).days
        has_declined  = bool(sub.has_declined_payment)
        is_auto_renew = bool(sub.is_auto_renew)
        is_winback    = bool(sub.is_winback)

    # Risk level per factor (0=good, 1=warning, 2=bad)
    def risk(val, good, warn):
        return 0 if val <= good else 1 if val <= warn else 2

    factors = [
        {
            "label": "Days since last visit",
            "value": recency_days,
            "display": f"{recency_days}d ago" if recency_days < 365 else "Never",
            "risk": risk(recency_days, 14, 30),
            "bar_pct": min(100, round(recency_days / 60 * 100)),
            "description": "Members who haven't visited recently are more likely to churn.",
        },
        {
            "label": "Visits last 30 days",
            "value": freq_30d,
            "display": str(freq_30d),
            "risk": 0 if freq_30d >= 4 else 1 if freq_30d >= 1 else 2,
            "bar_pct": min(100, round(freq_30d / 8 * 100)),
            "description": "Low visit frequency signals disengagement.",
        },
        {
            "label": "No-show / cancel rate",
            "value": no_show_rate,
            "display": f"{no_show_rate}%",
            "risk": risk(no_show_rate, 15, 35),
            "bar_pct": min(100, round(no_show_rate)),
            "description": "High cancellation rate indicates declining commitment.",
        },
        {
            "label": "Subscription days left",
            "value": days_remaining,
            "display": f"{days_remaining}d" if days_remaining > 0 else "Expired",
            "risk": 2 if days_remaining < 0 else 1 if days_remaining < 14 else 0,
            "bar_pct": min(100, max(0, round((30 - days_remaining) / 30 * 100))),
            "description": "Members near or past expiry are at high churn risk.",
        },
        {
            "label": "Days since last payment",
            "value": days_since_last_payment or 0,
            "display": (
                f"{days_since_last_payment}d ago" if days_since_last_payment is not None
                else "No data"
            ),
            "risk": risk(days_since_last_payment or 0, 35, 60) if days_since_last_payment is not None else 0,
            "bar_pct": min(100, round((days_since_last_payment or 0) / 90 * 100)),
            "description": "Time since the last successful payment was recorded in the system.",
        },
        {
            "label": "Next payment due",
            "value": days_to_next_payment or 0,
            "display": (
                f"in {days_to_next_payment}d" if days_to_next_payment is not None and days_to_next_payment > 0
                else "today" if days_to_next_payment == 0
                else "overdue" if days_to_next_payment is not None and days_to_next_payment < 0
                else "—"
            ),
            "risk": (
                2 if days_to_next_payment is not None and days_to_next_payment < 0
                else 1 if days_to_next_payment is not None and days_to_next_payment < 7
                else 0
            ),
            "bar_pct": min(100, max(0, round((14 - (days_to_next_payment or 14)) / 14 * 100))),
            "description": "Next scheduled payment date based on subscription end date.",
        },
        {
            "label": "Recent declined payment",
            "value": int(has_declined),
            "display": "Yes — declined" if has_declined else "None",
            "risk": 2 if has_declined else 0,
            "bar_pct": 100 if has_declined else 0,
            "description": "A declined payment is a strong leading indicator of cancellation.",
        },
        {
            "label": "Auto-renew",
            "value": int(is_auto_renew),
            "display": "Enabled" if is_auto_renew else "Disabled",
            "risk": 0 if is_auto_renew else 1,
            "bar_pct": 0 if is_auto_renew else 60,
            "description": "Members without auto-renew must manually re-subscribe each cycle.",
        },
        {
            "label": "Winback member",
            "value": int(is_winback),
            "display": "Yes" if is_winback else "No",
            "risk": 1 if is_winback else 0,
            "bar_pct": 50 if is_winback else 0,
            "description": "Previously churned members have a higher likelihood of churning again.",
        },
        {
            "label": "Bookings last 90 days",
            "value": bookings_90d,
            "display": str(bookings_90d),
            "risk": 0 if bookings_90d >= 8 else 1 if bookings_90d >= 2 else 2,
            "bar_pct": min(100, round(bookings_90d / 12 * 100)),
            "description": "Fewer bookings over time suggests reduced engagement.",
        },
        {
            "label": "Tenure",
            "value": tenure_days,
            "display": f"{tenure_days // 30}mo",
            "risk": 0 if tenure_days >= 180 else 1 if tenure_days >= 60 else 2,
            "bar_pct": min(100, round(tenure_days / 365 * 100)),
            "description": "Newer members churn at higher rates before establishing habits.",
        },
    ]

    return {"factors": factors, "churn_score": m.churn_score or 0}


@router.get("/{member_id}/visit-frequency")
def get_visit_frequency(member_id: int, db: Session = Depends(get_db)):
    return {"weeks": get_visit_frequency_weekly(db, member_id)}


@router.get("/{member_id}/session-history")
def get_session_history(member_id: int, db: Session = Depends(get_db)):
    from datetime import datetime, timedelta
    from sqlalchemy import func as sqlfunc

    today = datetime.utcnow()
    months = []
    for i in range(5, -1, -1):
        month_num = (today.month - i - 1) % 12 + 1
        year_num  = today.year + ((today.month - i - 1) // 12)
        mm = f"{month_num:02d}"
        yy = str(year_num)

        booked = (
            db.query(sqlfunc.count(Booking.id))
            .filter(
                Booking.member_id == member_id,
                sqlfunc.strftime("%Y", Booking.scheduled_for) == yy,
                sqlfunc.strftime("%m", Booking.scheduled_for) == mm,
            )
            .scalar() or 0
        )
        attended = (
            db.query(sqlfunc.count(Booking.id))
            .filter(
                Booking.member_id == member_id,
                Booking.attended == True,
                sqlfunc.strftime("%Y", Booking.scheduled_for) == yy,
                sqlfunc.strftime("%m", Booking.scheduled_for) == mm,
            )
            .scalar() or 0
        )
        import calendar
        label = calendar.month_abbr[month_num]
        months.append({"month": label, "booked": booked, "attended": attended, "missed": max(0, booked - attended)})
    return {"months": months}


@router.get("/{member_id}/milestones")
def get_milestones(member_id: int, db: Session = Depends(get_db)):
    from sqlalchemy import func as sqlfunc, text as _text

    m = db.query(Member).filter(Member.id == member_id).first()
    if not m:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Member not found")

    today = date.today()
    tenure_days = (today - m.join_date).days
    total_visits = m.total_visits_cached or 0

    # ── Visit-count milestones ──
    VISIT_MILESTONES = [
        (1,   "First Visit",    "🏃"),
        (10,  "10 Sessions",    "🔥"),
        (25,  "25 Sessions",    "⚡"),
        (50,  "50 Sessions",    "🏆"),
        (100, "100 Sessions",   "🌟"),
        (200, "200 Sessions",   "💎"),
    ]

    # ── Tenure milestones ──
    TENURE_MILESTONES = [
        (30,  "1 Month Member",  "📅"),
        (90,  "3 Month Member",  "🗓️"),
        (180, "6 Month Member",  "🎯"),
        (365, "1 Year Member",   "🎖️"),
        (730, "2 Year Member",   "👑"),
    ]

    # ── Streak: 4 consecutive weeks with ≥1 visit ──
    streak_row = db.execute(_text("""
        WITH weekly AS (
            SELECT STRFTIME('%Y-%W', check_in_time) AS wk,
                   COUNT(*) AS cnt
            FROM visits WHERE member_id = :mid
            GROUP BY wk
        ),
        numbered AS (
            SELECT wk,
                   ROW_NUMBER() OVER (ORDER BY wk) AS rn,
                   ROW_NUMBER() OVER (ORDER BY wk) -
                   CAST(SUBSTR(wk, 6) AS INTEGER) AS grp
            FROM weekly WHERE cnt > 0
        )
        SELECT MAX(streak_len) AS max_streak FROM (
            SELECT COUNT(*) AS streak_len FROM numbered GROUP BY grp
        )
    """), {"mid": member_id}).scalar()
    max_streak = int(streak_row or 0)

    # ── Perfect month: all attended bookings in any calendar month ──
    perfect_months = db.execute(_text("""
        SELECT STRFTIME('%Y-%m', scheduled_for) AS mo
        FROM bookings
        WHERE member_id = :mid
          AND cancelled = 0
        GROUP BY mo
        HAVING SUM(CASE WHEN attended = 1 THEN 1 ELSE 0 END) = COUNT(*)
           AND COUNT(*) >= 4
        LIMIT 1
    """), {"mid": member_id}).scalar()

    achieved = []
    upcoming = []

    for target, label, icon in VISIT_MILESTONES:
        if total_visits >= target:
            achieved.append({"type": "visit", "label": label, "achieved": True,
                             "achieved_at": None, "icon": icon})
        else:
            upcoming.append({"type": "visit", "label": label, "achieved": False,
                            "achieved_at": None, "icon": icon,
                            "target": target, "current": total_visits,
                            "pct": round(min(total_visits / target * 100, 99))})

    for target, label, icon in TENURE_MILESTONES:
        if tenure_days >= target:
            achieved.append({"type": "tenure", "label": label, "achieved": True,
                             "achieved_at": (m.join_date + timedelta(days=target)).isoformat(), "icon": icon})
        else:
            upcoming.append({"type": "tenure", "label": label, "achieved": False,
                            "achieved_at": None, "icon": icon,
                            "target": target, "current": tenure_days,
                            "pct": round(min(tenure_days / target * 100, 99))})

    if max_streak >= 4:
        achieved.append({"type": "streak", "label": "4-Week Streak", "achieved": True,
                        "achieved_at": None, "icon": "🔄"})
    else:
        upcoming.append({"type": "streak", "label": "4-Week Streak", "achieved": False,
                        "achieved_at": None, "icon": "🔄",
                        "target": 4, "current": max_streak,
                        "pct": round(min(max_streak / 4 * 100, 99))})

    if perfect_months:
        achieved.append({"type": "perfect_month", "label": "Perfect Month", "achieved": True,
                        "achieved_at": None, "icon": "✨"})
    else:
        upcoming.append({"type": "perfect_month", "label": "Perfect Month", "achieved": False,
                        "achieved_at": None, "icon": "✨",
                        "target": 1, "current": 0, "pct": 0})

    # Sort upcoming by pct desc so closest milestones appear first
    upcoming.sort(key=lambda x: x.get("pct", 0), reverse=True)

    return {"achieved": achieved, "upcoming": upcoming[:4]}
