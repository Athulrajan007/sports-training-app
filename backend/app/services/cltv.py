from datetime import date
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from app.models.member import Member
from app.models.visit import Visit

PLAN_PRIOR_MONTHS = {"basic": 12, "premium": 18, "elite": 24}


def calculate_cltv(db: Session, member: Member) -> dict:
    if member.status == "churned":
        return {"cltv": 0.0, "predicted_months_remaining": 0}

    today = date.today()
    tenure_days = (today - member.join_date).days
    total_months = max(tenure_days / 30.44, 0.01)

    if total_months < 2:
        predicted_months = PLAN_PRIOR_MONTHS.get(member.plan_type, 12)
        cltv = round(member.plan_price * predicted_months, 2)
        return {"cltv": cltv, "predicted_months_remaining": predicted_months}

    months_with_visit_row = db.execute(
        text(
            "SELECT COUNT(DISTINCT STRFTIME('%Y-%m', check_in_time)) "
            "FROM visits WHERE member_id = :mid"
        ),
        {"mid": member.id},
    ).scalar() or 0

    retention_rate = min(months_with_visit_row / total_months, 1.0)
    predicted_months = max(0, min(int(retention_rate * 24), 60))

    # An active paying member with zero visit history still has value —
    # floor at 1 month so CLTV is never $0 for someone actively subscribed.
    if member.status in ("active", "inactive") and predicted_months == 0:
        predicted_months = 1

    cltv = round(member.plan_price * predicted_months, 2)

    return {"cltv": cltv, "predicted_months_remaining": predicted_months}
