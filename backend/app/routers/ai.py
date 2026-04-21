import os
import json
import logging
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.member import Member
from app.services.churn import score_member, get_segment
from app.services.cltv import calculate_cltv
from app.services.activity import get_member_activity

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ai", tags=["ai"])


def _get_client():
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        return None
    try:
        import anthropic
        return anthropic.Anthropic(api_key=api_key)
    except ImportError:
        logger.warning("anthropic package not installed. Run: pip install anthropic")
        return None


def _call_claude(client, prompt: str, max_tokens: int = 800) -> str:
    import anthropic
    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=max_tokens,
        messages=[{"role": "user", "content": prompt}],
    )
    return message.content[0].text


@router.get("/member/{member_id}/recommendations")
def get_member_recommendations(member_id: int, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    activity = get_member_activity(db, member_id)
    churn_score = score_member(db, member)
    cltv_data = calculate_cltv(db, member)
    segment = get_segment(churn_score)
    from datetime import date as _date
    tenure_months = (_date.today() - member.join_date).days // 30

    # Derive no_show_rate and days_remaining from activity + subscription
    total_bookings = activity["total_bookings"]
    from app.models.booking import Booking
    from app.models.subscription import Subscription
    from sqlalchemy import func
    from datetime import date
    cancelled = db.query(func.count(Booking.id)).filter(
        Booking.member_id == member_id, Booking.cancelled == True
    ).scalar() or 0
    no_show_rate = cancelled / total_bookings if total_bookings > 0 else 0.0

    sub = db.query(Subscription).filter(
        Subscription.member_id == member_id, Subscription.status == "active"
    ).order_by(Subscription.end_date.desc().nullsfirst()).first()
    if sub and sub.end_date:
        days_remaining = (sub.end_date - date.today()).days
    elif sub:
        days_remaining = 30
    else:
        days_remaining = -30

    # NPS & health context
    nps_score = member.nps_score_cached
    health_grade = member.health_grade_cached
    nps_label = (
        "Promoter (9–10)" if nps_score is not None and nps_score >= 9 else
        "Passive (7–8)" if nps_score is not None and nps_score >= 7 else
        "Detractor (0–6)" if nps_score is not None else
        "No NPS data"
    )

    # Recent milestones for context
    from sqlalchemy import text as _text
    total_visits = member.total_visits_cached or 0
    next_milestone = (
        "10 sessions" if total_visits < 10 else
        "25 sessions" if total_visits < 25 else
        "50 sessions" if total_visits < 50 else
        "100 sessions" if total_visits < 100 else
        "200 sessions" if total_visits < 200 else
        "Elite (200+ sessions achieved)"
    )

    client = _get_client()
    if not client:
        return {"recommendations": [], "available": False}

    prompt = f"""You are a sports training retention specialist. Give exactly 3 specific recommended actions to prevent this member from churning.
Return ONLY a valid JSON array, no markdown, no explanation:
[{{"action":"short action title","detail":"specific actionable detail (1-2 sentences)","priority":"High"|"Medium"|"Low"}}]

Member profile:
- Name: {member.name}, Plan: {member.plan_type} (${member.plan_price}/mo), Tenure: {tenure_months} months
- Churn risk: {churn_score}% ({segment}), CLTV: ${cltv_data['cltv']}
- Member health grade: {health_grade or "N/A"} (A=excellent, F=critical)
- Attendance rate: {activity['attendance_rate']}%, Visits last 30d: {activity['visits_30d']}
- Last visit: {activity['recency_days']} days ago, No-show rate: {round(no_show_rate*100)}%
- Weekly frequency: {activity['weekly_frequency']}x/wk, Favourite session: {activity['favourite_session']}
- Subscription days remaining: {days_remaining}
- NPS score: {nps_score if nps_score is not None else "N/A"} ({nps_label})
- Total sessions: {total_visits}, Next milestone: {next_milestone}

Use NPS sentiment and milestone proximity to tailor the suggestions (e.g. a Promoter who is close to a milestone should be celebrated and encouraged; a Detractor with high churn risk needs a different approach)."""

    try:
        text = _call_claude(client, prompt, max_tokens=600)
        text = text.replace("```json", "").replace("```", "").strip()
        # find the JSON array
        start = text.find("[")
        end = text.rfind("]") + 1
        if start != -1 and end > start:
            text = text[start:end]
        recommendations = json.loads(text)
        return {"recommendations": recommendations, "available": True}
    except Exception as e:
        logger.error("AI recommendations failed: %s", e)
        return {"recommendations": [], "available": True, "error": "Generation failed"}


@router.get("/portfolio-insights")
def get_portfolio_insights(db: Session = Depends(get_db)):
    members = db.query(Member).filter(Member.status == "active").all()
    if not members:
        return {"insights": [], "recommendations": [], "available": False}

    scored = []
    for m in members:
        try:
            s = score_member(db, m)
            scored.append((m, s))
        except Exception:
            pass

    if not scored:
        return {"insights": [], "recommendations": [], "available": False}

    n = len(scored)
    high = [(m, s) for m, s in scored if s >= 70]
    med = [(m, s) for m, s in scored if 40 <= s < 70]
    low = [(m, s) for m, s in scored if s < 40]
    avg_churn = round(sum(s for _, s in scored) / n)

    by_plan = {}
    for plan in ["basic", "premium", "elite"]:
        ps = [(m, s) for m, s in scored if m.plan_type == plan]
        if ps:
            by_plan[plan] = {
                "count": len(ps),
                "avg_churn": round(sum(s for _, s in ps) / len(ps)),
                "rev_at_risk": round(sum(m.plan_price for m, _ in ps)),
            }

    rev_at_risk = round(sum(m.plan_price for m, _ in high))

    client = _get_client()
    if not client:
        return {"insights": [], "recommendations": [], "available": False}

    prompt = f"""You are a retention analytics expert for a sports training subscription company.
Analyze this member data and provide insights. Return ONLY valid JSON, no markdown:
{{"insights":[{{"title":"...","detail":"...","type":"risk"|"opportunity"|"trend"|"warning"}}],"recommendations":[{{"action":"...","detail":"...","impact":"High"|"Medium","effort":"Low"|"Medium"|"High"}}]}}

Give 3 insights and 2 recommendations.

Portfolio data:
- Total active members: {n}
- High risk (≥70%): {len(high)} ({round(len(high)/n*100)}%)
- Medium risk (40-69%): {len(med)} ({round(len(med)/n*100)}%)
- Low risk (<40%): {len(low)} ({round(len(low)/n*100)}%)
- Average churn score: {avg_churn}%
- Monthly revenue at risk (high risk members): ${rev_at_risk}
- By plan: {json.dumps(by_plan)}"""

    try:
        text = _call_claude(client, prompt, max_tokens=1200)
        text = text.replace("```json", "").replace("```", "").strip()
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            text = text[start:end]
        result = json.loads(text)
        result["available"] = True
        return result
    except Exception as e:
        logger.error("Portfolio insights failed: %s", e)
        return {"insights": [], "recommendations": [], "available": True, "error": "Generation failed"}
