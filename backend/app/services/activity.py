from datetime import date, datetime, timedelta
from sqlalchemy import func, desc
from sqlalchemy.orm import Session
from app.models.booking import Booking
from app.models.visit import Visit
from app.models.app_session import AppSession


def get_member_activity(db: Session, member_id: int) -> dict:
    today = datetime.utcnow()
    thirty_days_ago = today - timedelta(days=30)
    ninety_days_ago = today - timedelta(days=90)

    total_bookings = (
        db.query(func.count(Booking.id))
        .filter(Booking.member_id == member_id)
        .scalar() or 0
    )

    attended_count = (
        db.query(func.count(Booking.id))
        .filter(Booking.member_id == member_id, Booking.attended == True)
        .scalar() or 0
    )

    attendance_rate = round((attended_count / total_bookings * 100), 1) if total_bookings > 0 else 0.0

    visits_30d = (
        db.query(func.count(Visit.id))
        .filter(Visit.member_id == member_id, Visit.check_in_time >= thirty_days_ago)
        .scalar() or 0
    )

    visits_90d = (
        db.query(func.count(Visit.id))
        .filter(Visit.member_id == member_id, Visit.check_in_time >= ninety_days_ago)
        .scalar() or 0
    )

    total_visits = (
        db.query(func.count(Visit.id))
        .filter(Visit.member_id == member_id)
        .scalar() or 0
    )

    last_visit_row = (
        db.query(func.max(Visit.check_in_time))
        .filter(Visit.member_id == member_id)
        .scalar()
    )
    last_visit_date = last_visit_row.date().isoformat() if last_visit_row else None

    recency_days = (today - last_visit_row).days if last_visit_row else 9999

    avg_duration_row = (
        db.query(func.avg(Visit.duration_mins))
        .filter(Visit.member_id == member_id)
        .scalar()
    )
    avg_session_duration = round(float(avg_duration_row), 1) if avg_duration_row else 0.0

    weekly_frequency = round(visits_30d / 4.0, 1)

    fav_session_row = (
        db.query(Visit.session_type, func.count(Visit.session_type).label("cnt"))
        .filter(Visit.member_id == member_id)
        .group_by(Visit.session_type)
        .order_by(desc("cnt"))
        .first()
    )
    favourite_session = fav_session_row[0].replace("_", " ").title() if fav_session_row else "N/A"

    return {
        "total_bookings": total_bookings,
        "total_visits": total_visits,
        "visits_30d": visits_30d,
        "visits_90d": visits_90d,
        "attendance_rate": attendance_rate,
        "weekly_frequency": weekly_frequency,
        "last_visit_date": last_visit_date,
        "recency_days": recency_days,
        "avg_session_duration": avg_session_duration,
        "favourite_session": favourite_session,
    }


def get_app_session_stats(db: Session, member_id: int) -> dict:
    """Aggregate TOCA machine session metrics for a member."""
    rows = db.query(AppSession).filter(AppSession.member_id == member_id).all()
    if not rows:
        return {
            "app_sessions_count": 0,
            "exercise_completion_rate": None,
            "goal_accuracy": None,
            "avg_best_streak": None,
        }

    completion_rates = [
        r.exercises_completed / r.exercises_started * 100
        for r in rows
        if r.exercises_started and r.exercises_started > 0 and r.exercises_completed is not None
    ]
    goal_rates = [
        r.goals / r.balls_fired * 100
        for r in rows
        if r.balls_fired and r.balls_fired > 0 and r.goals is not None
    ]
    streaks = [r.best_streak for r in rows if r.best_streak is not None]

    return {
        "app_sessions_count": len(rows),
        "exercise_completion_rate": round(sum(completion_rates) / len(completion_rates), 1) if completion_rates else None,
        "goal_accuracy": round(sum(goal_rates) / len(goal_rates), 1) if goal_rates else None,
        "avg_best_streak": round(sum(streaks) / len(streaks), 1) if streaks else None,
    }


def get_visit_frequency_weekly(db: Session, member_id: int) -> list[dict]:
    """Return weekly visit counts for the last 52 weeks."""
    weeks = []
    today = date.today()
    for i in range(51, -1, -1):
        week_start = today - timedelta(weeks=i + 1)
        week_end = today - timedelta(weeks=i)
        count = (
            db.query(func.count(Visit.id))
            .filter(
                Visit.member_id == member_id,
                Visit.check_in_time >= datetime.combine(week_start, datetime.min.time()),
                Visit.check_in_time < datetime.combine(week_end, datetime.min.time()),
            )
            .scalar() or 0
        )
        iso_week = week_start.strftime("%Y-W%W")
        weeks.append({"week": iso_week, "count": count, "week_start": week_start.isoformat()})
    return weeks
