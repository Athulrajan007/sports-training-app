"""
Loads ALL real TOCA Soccer CSV data into the database.
- All unique persons from Memberships 0904.csv
- All their bookings (Bookings 0904.csv)
- All their visits (Visits 0904.csv)
- All their TOCA app sessions (App_Sessions_Player 1004.csv)
- Membership-related transactions only (Transactions 0904.csv)
  Kept GL_REVENUE_CATEGORIES:
    TOCA         : TOCA Memberships, TOCA Training, TOCA Camps & Clinics
    Fitness      : CrossFit Memberships, Fitness Memberships
    Leagues      : Soccer Leagues Membership

Assigns reproducible dummy names to each HUB_PERSON_PK.
"""

import csv
import hashlib
import random
from datetime import datetime, date
from pathlib import Path
from sqlalchemy.orm import Session

DOWNLOADS = Path("C:/Users/AthulRajan/Downloads")

MEMBERSHIP_GL_CATEGORIES = {
    "TOCA Memberships",
    "TOCA Training",
    "TOCA Camps & Clinics",
    "CrossFit Memberships",
    "Fitness Memberships",
    "Soccer Leagues Membership",
}

# ── Reproducible dummy name generation ───────────────────────────────────────
FIRST_NAMES = [
    "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
    "William", "Barbara", "David", "Elizabeth", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna",
    "Kenneth", "Michelle", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa",
    "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason", "Sharon",
    "Jeffrey", "Laura", "Ryan", "Cynthia", "Jacob", "Kathleen", "Gary", "Amy",
    "Nicholas", "Angela", "Eric", "Shirley", "Jonathan", "Anna", "Stephen", "Brenda",
    "Tyler", "Emma", "Brandon", "Olivia", "Samuel", "Sophia", "Benjamin", "Isabella",
    "Nathan", "Mia", "Zachary", "Charlotte", "Logan", "Amelia", "Dylan", "Harper",
    "Aaron", "Evelyn", "Patrick", "Abigail", "Scott", "Luna", "Justin", "Ella",
    "Sean", "Chloe", "Kyle", "Penelope", "Ethan", "Grace", "Noah", "Zoe",
]
LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
    "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores",
    "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell",
    "Carter", "Roberts", "Turner", "Phillips", "Evans", "Parker", "Edwards", "Collins",
    "Stewart", "Morris", "Rogers", "Reed", "Cook", "Morgan", "Bell", "Murphy", "Bailey",
    "Cooper", "Richardson", "Cox", "Howard", "Ward", "Torres", "Peterson", "Gray",
]
DOMAINS = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com"]


def _rng(hub_pk: str, salt: str = "") -> random.Random:
    seed = int(hashlib.md5((hub_pk + salt).encode()).hexdigest(), 16) % (2 ** 31)
    return random.Random(seed)


def dummy_name(hub_pk: str) -> str:
    rng = _rng(hub_pk, "name")
    # Append last 4 hex chars of hub_pk to guarantee uniqueness across 36K members
    suffix = hub_pk[-4:].upper()
    return f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)} {suffix}"


def dummy_email(name: str, hub_pk: str) -> str:
    rng = _rng(hub_pk, "email")
    parts = name.lower().split()
    username = f"{parts[0]}.{parts[-1]}{rng.randint(1, 99)}"
    return f"{username}@{rng.choice(DOMAINS)}"


CENTER_REGION: dict[str, str] = {
    # Southeast
    "Loganville": "Southeast", "Peachtree City": "Southeast", "Braselton": "Southeast",
    "Perimeter": "Southeast", "Marietta": "Southeast", "Kennesaw": "Southeast",
    "Alpharetta": "Southeast", "Buford": "Southeast", "Sandy Springs": "Southeast",
    "Woodstock": "Southeast",
    # Southwest
    "Dallas": "Southwest", "Houston": "Southwest", "San Antonio": "Southwest",
    "Austin": "Southwest", "Fort Worth": "Southwest", "Plano": "Southwest",
    "Irving": "Southwest", "Frisco": "Southwest", "McKinney": "Southwest",
    "Garland": "Southwest", "Scottsdale": "Southwest", "Phoenix": "Southwest",
    "Chandler": "Southwest", "Gilbert": "Southwest", "Tempe": "Southwest",
    # Midwest
    "Chicago": "Midwest", "Columbus": "Midwest", "Indianapolis": "Midwest",
    "Detroit": "Midwest", "Milwaukee": "Midwest", "Kansas City": "Midwest",
    "Minneapolis": "Midwest", "Cleveland": "Midwest", "Cincinnati": "Midwest",
    "St. Louis": "Midwest", "St Louis": "Midwest", "Naperville": "Midwest",
    "Schaumburg": "Midwest",
    # Northeast
    "New York": "Northeast", "Philadelphia": "Northeast", "Boston": "Northeast",
    "Newark": "Northeast", "Pittsburgh": "Northeast", "Baltimore": "Northeast",
    "Washington": "Northeast", "Albany": "Northeast", "Buffalo": "Northeast",
    "Hartford": "Northeast", "Providence": "Northeast", "Colonie": "Northeast",
    # West
    "Los Angeles": "West", "San Diego": "West", "San Francisco": "West",
    "Seattle": "West", "Portland": "West", "Las Vegas": "West",
    "Sacramento": "West", "San Jose": "West", "Oakland": "West",
    "Denver": "West", "Salt Lake City": "West",
    # Mid-Atlantic / South
    "Charlotte": "Southeast", "Raleigh": "Southeast", "Nashville": "Southeast",
    "Memphis": "Southeast", "Jacksonville": "Southeast", "Tampa": "Southeast",
    "Orlando": "Southeast", "Miami": "Southeast", "Richmond": "Southeast",
    "Virginia Beach": "Southeast", "Norfolk": "Southeast",
}


def map_region(center_name: str) -> str:
    cn = (center_name or "").strip()
    if cn in CENTER_REGION:
        return CENTER_REGION[cn]
    # Partial match
    for key, region in CENTER_REGION.items():
        if key.lower() in cn.lower():
            return region
    return "Other"


def map_plan_type(product_line: str) -> str:
    pl = (product_line or "").lower()
    if "toca training" in pl:
        return "elite"
    elif "class" in pl:
        return "premium"
    else:
        return "basic"


def map_status(membership_status: str) -> str:
    return {
        "Active": "active",
        "Terminated": "churned",
        "Suspended": "inactive",
        "Declined": "inactive",
        "Pending": "inactive",
    }.get(membership_status, "inactive")


def _parse_date(s: str):
    if not s:
        return None
    try:
        return datetime.strptime(s[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _bulk_save(db, objects, batch_size=2000):
    for i in range(0, len(objects), batch_size):
        db.bulk_save_objects(objects[i:i + batch_size])
        db.flush()


# ── Main loader ───────────────────────────────────────────────────────────────

def load_real_data(db: Session) -> None:
    from app.models.member import Member
    from app.models.subscription import Subscription
    from app.models.booking import Booking
    from app.models.visit import Visit
    from app.models.app_session import AppSession
    from app.models.transaction import Transaction

    if db.query(Member).count() > 0:
        print("Database already populated — skipping real data load.")
        return

    print("=" * 60)
    print("  Loading ALL real TOCA data from CSVs")
    print("=" * 60)

    # ── Step 1: Read ALL membership rows, group by person ────────────────────
    print("\nStep 1/6  Reading memberships …")
    person_all: dict[str, list[dict]] = {}   # hub_pk → all rows

    with open(DOWNLOADS / "Memberships 0904.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            pk = row.get("HUB_PERSON_PK", "").strip()
            if not pk:
                continue
            person_all.setdefault(pk, []).append(row)

    print(f"          {len(person_all):,} unique persons found.")

    def _canonical_row(rows: list[dict]) -> dict:
        """Pick the best single row to represent a member's identity/plan.
        Prefer Active → most recent start date."""
        active = [r for r in rows if r.get("MEMBERSHIP_STATUS") == "Active"]
        pool = active if active else rows
        return max(pool, key=lambda r: _parse_date(r.get("MEMBERSHIP_START_DATE", "")) or date.min)

    def _member_status(rows: list[dict]) -> str:
        """If ANY membership is Active → active.
           If ANY membership is Suspended (and none Active) → inactive (temporary pause).
           All Terminated/Declined → churned."""
        statuses = {r.get("MEMBERSHIP_STATUS", "") for r in rows}
        if "Active" in statuses:
            return "active"
        if "Suspended" in statuses:
            return "inactive"
        if "Pending" in statuses:
            return "inactive"
        return "churned"

    # ── Step 2: Create Member + ALL Subscription records ─────────────────────
    print("Step 2/6  Creating members and subscriptions …")
    pk_to_id: dict[str, int] = {}
    used_emails: set[str] = set()
    member_objs = []
    sub_objs = []

    for hub_pk, rows in person_all.items():
        canon = _canonical_row(rows)
        name  = dummy_name(hub_pk)
        email = dummy_email(name, hub_pk)

        base_email = email
        counter = 1
        while email in used_emails:
            parts = base_email.split("@")
            email = f"{parts[0]}{counter}@{parts[1]}"
            counter += 1
        used_emails.add(email)

        # Earliest start date across all memberships = join date
        all_starts = [_parse_date(r.get("MEMBERSHIP_START_DATE", "")) for r in rows]
        join_date  = min((d for d in all_starts if d), default=date(2024, 1, 1))

        plan_type = map_plan_type(canon.get("MEMBERSHIP_PRODUCT_LINE", ""))
        status    = _member_status(rows)

        try:
            price = float(canon.get("NEXT_AUTO_PAYMENT_AMOUNT") or 0)
        except (ValueError, TypeError):
            price = 0.0
        if price < 1:
            price = {"elite": 125.0, "premium": 89.0, "basic": 49.0}[plan_type]

        rng    = _rng(hub_pk, "demo")
        age    = rng.randint(14, 60)
        gender = rng.choice(["Male", "Female", "Male", "Female", "Other"])
        phone  = f"+1{rng.randint(2000000000, 9999999999)}"

        center_name = canon.get("CENTER_NAME", "") or ""
        m = Member(
            hub_person_pk=hub_pk,
            name=name,
            email=email,
            phone=phone,
            join_date=join_date,
            plan_type=plan_type,
            plan_price=price,
            status=status,
            age=age,
            gender=gender,
            city=center_name,
            region=map_region(center_name),
            gl_product_line=canon.get("MEMBERSHIP_PRODUCT_LINE", "") or None,
        )
        member_objs.append(m)

    _bulk_save(db, member_objs)
    db.flush()

    # Build pk → DB id map
    for m in db.query(Member).all():
        if m.hub_person_pk:
            pk_to_id[m.hub_person_pk] = m.id

    print(f"          {len(pk_to_id):,} members created.")

    # Create ALL subscription rows per person (not just one)
    sub_status_map = {
        "Active": "active", "Terminated": "expired",
        "Suspended": "cancelled", "Declined": "cancelled", "Pending": "active",
    }
    for hub_pk, rows in person_all.items():
        mid = pk_to_id.get(hub_pk)
        if not mid:
            continue
        for row in rows:
            start_date = _parse_date(row.get("MEMBERSHIP_START_DATE", "")) or date(2024, 1, 1)
            end_date   = _parse_date(row.get("MEMBERSHIP_END_DATE", ""))
            plan_type  = map_plan_type(row.get("MEMBERSHIP_PRODUCT_LINE", ""))
            try:
                price = float(row.get("NEXT_AUTO_PAYMENT_AMOUNT") or 0)
            except (ValueError, TypeError):
                price = 0.0
            if price < 1:
                price = {"elite": 125.0, "premium": 89.0, "basic": 49.0}[plan_type]

            mem_status    = row.get("MEMBERSHIP_STATUS", "")
            sub_status    = sub_status_map.get(mem_status, "expired")
            is_auto_renew = str(row.get("IS_AUTO_RENEW", "")).strip().lower() in ("true", "1", "yes")
            is_winback    = str(row.get("IS_WINBACK", "")).strip().lower() in ("true", "1", "yes")
            last_payment  = _parse_date(row.get("LAST_SUCCESSFUL_PAYMENT_DATE", ""))
            next_payment  = _parse_date(row.get("NEXT_AUTO_PAYMENT_DATE", ""))
            has_declined  = bool(_parse_date(row.get("RECENT_DECLINED_PAYMENT_DATE", "")))
            suspension_dt = _parse_date(row.get("SUSPENSION_DATE", ""))

            sub_objs.append(Subscription(
                member_id=mid, start_date=start_date, end_date=end_date,
                plan_type=plan_type, price=price, status=sub_status,
                membership_name=row.get("MEMBERSHIP_NAME", "") or None,
                membership_product_line=row.get("MEMBERSHIP_PRODUCT_LINE", "") or None,
                is_auto_renew=is_auto_renew, is_winback=is_winback,
                last_payment_date=last_payment, next_payment_date=next_payment,
                has_declined_payment=has_declined,
                suspension_date=suspension_dt,
            ))

    _bulk_save(db, sub_objs)
    db.flush()
    print(f"          {len(sub_objs):,} subscriptions created.")

    # ── Step 3: Load Bookings ─────────────────────────────────────────────────
    print("\nStep 3/6  Streaming bookings (large file — please wait) …")
    booking_status_map = {
        "Completed":    (True,  False),
        "No Show":      (False, False),
        "Cancelled":    (False, True),
        "Early Cancel": (False, True),
        "Late Cancel":  (False, True),
        "Booked":       (False, False),
    }
    batch: list = []
    booking_count = 0

    with open(DOWNLOADS / "Bookings 0904.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            hub_pk = row.get("HUB_PERSON_PK", "")
            mid = pk_to_id.get(hub_pk)
            if not mid:
                continue
            sched = _parse_date(row.get("BOOKED_FOR_DATE", ""))
            if not sched:
                continue
            attended, cancelled = booking_status_map.get(row.get("BOOKING_STATUS", ""), (False, False))
            stype = (row.get("SERVICE_SUBCATEGORY") or row.get("SERVICE_CATEGORY") or "general")
            stype = stype.lower().replace(" ", "_")[:60]
            batch.append(Booking(
                member_id=mid,
                session_type=stype,
                booked_at=datetime.combine(sched, datetime.min.time()),
                scheduled_for=datetime.combine(sched, datetime.min.time()),
                attended=attended,
                cancelled=cancelled,
            ))
            if len(batch) >= 2000:
                db.bulk_save_objects(batch)
                db.flush()
                booking_count += len(batch)
                batch = []
                if booking_count % 50000 == 0:
                    print(f"          {booking_count:,} bookings …")

    if batch:
        db.bulk_save_objects(batch)
        db.flush()
        booking_count += len(batch)
    print(f"          {booking_count:,} bookings loaded.")

    # ── Step 4: Load Visits ───────────────────────────────────────────────────
    print("\nStep 4/6  Streaming visits (large file — please wait) …")
    batch = []
    visit_count = 0

    with open(DOWNLOADS / "Visits 0904.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            hub_pk = row.get("HUB_PERSON_PK", "")
            mid = pk_to_id.get(hub_pk)
            if not mid:
                continue
            vdate = _parse_date(row.get("VISIT_DATE", ""))
            if not vdate:
                continue
            try:
                dur = int(float(row.get("DURATION_MIN") or 0)) or None
            except (ValueError, TypeError):
                dur = None
            stype = (row.get("SERVICE_SUBCATEGORY") or row.get("SERVICE_CATEGORY") or "")
            stype = stype.lower().replace(" ", "_")[:60] or None
            batch.append(Visit(
                member_id=mid,
                check_in_time=datetime.combine(vdate, datetime.min.time()),
                check_out_time=None,
                session_type=stype,
                duration_mins=dur,
            ))
            if len(batch) >= 2000:
                db.bulk_save_objects(batch)
                db.flush()
                visit_count += len(batch)
                batch = []
                if visit_count % 50000 == 0:
                    print(f"          {visit_count:,} visits …")

    if batch:
        db.bulk_save_objects(batch)
        db.flush()
        visit_count += len(batch)
    print(f"          {visit_count:,} visits loaded.")

    # ── Step 5: Load App Sessions ─────────────────────────────────────────────
    print("\nStep 5/6  Loading TOCA app sessions …")
    batch = []
    session_count = 0

    def _int(val):
        try:
            return int(float(val)) if val else None
        except (ValueError, TypeError):
            return None

    with open(DOWNLOADS / "App_Sessions_Player 1004.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            hub_pk = row.get("HUB_PERSON_PK", "")
            mid = pk_to_id.get(hub_pk)
            if not mid:
                continue
            if row.get("IS_TEST_BOOKING", "").lower() == "true":
                continue
            sdate = _parse_date(
                row.get("HUB_BOOKED_FOR_DATE_PK", "") or
                row.get("HUB_SESSION_STARTED_AT_DATE_PK", "")
            )
            if not sdate:
                continue

            batch.append(AppSession(
                member_id=mid,
                session_date=sdate,
                duration_mins=_int(row.get("DURATION_MINUTES")),
                exercises_started=_int(row.get("EXERCISES_STARTED_COUNT")),
                exercises_completed=_int(row.get("EXERCISES_COMPLETED_COUNT")),
                balls_fired=_int(row.get("BALLS_FIRED_COUNT")),
                goals=_int(row.get("GOALS_COUNT")),
                recoveries=_int(row.get("RECOVERIES_COUNT")),
                passes_completed=_int(row.get("PASSES_COMPLETED_COUNT")),
                best_streak=_int(row.get("BEST_STREAK")),
                training_type=row.get("TRAINING_SESSION_TYPE") or None,
            ))
            if len(batch) >= 1000:
                db.bulk_save_objects(batch)
                db.flush()
                session_count += len(batch)
                batch = []

    if batch:
        db.bulk_save_objects(batch)
        db.flush()
        session_count += len(batch)
    print(f"          {session_count:,} app sessions loaded.")

    # ── Step 6: Load Transactions (membership categories only) ───────────────
    print(f"\nStep 6/6  Streaming transactions (keeping {len(MEMBERSHIP_GL_CATEGORIES)} revenue categories) …")
    batch = []
    txn_count = 0

    with open(DOWNLOADS / "Transactions 0904.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            gl = row.get("GL_PRODUCT_LINE", "")
            gl_cat = row.get("GL_REVENUE_CATEGORY", "")
            if gl_cat not in MEMBERSHIP_GL_CATEGORIES:
                continue
            hub_pk = row.get("HUB_PERSON_PK", "")
            mid = pk_to_id.get(hub_pk)  # may be None for persons not in memberships

            sale_date = _parse_date(
                (row.get("SALE_CREATED_AT") or "")[:10]
            )
            if not sale_date:
                continue
            try:
                net_price = float(row.get("NET_PRICE") or 0)
            except (ValueError, TypeError):
                net_price = 0.0

            batch.append(Transaction(
                member_id=mid,
                sale_date=sale_date,
                gl_product_line=gl,
                gl_revenue_category=row.get("GL_REVENUE_CATEGORY") or None,
                net_price=net_price,
                membership_name=row.get("MEMBERSHIP_NAME") or None,
                center_name=row.get("CENTER_NAME") or None,
            ))
            if len(batch) >= 2000:
                db.bulk_save_objects(batch)
                db.flush()
                txn_count += len(batch)
                batch = []
                if txn_count % 50000 == 0:
                    print(f"          {txn_count:,} transactions …")

    if batch:
        db.bulk_save_objects(batch)
        db.flush()
        txn_count += len(batch)
    print(f"          {txn_count:,} transactions loaded.")

    # ── Step 7: NPS surveys ───────────────────────────────────────────────────
    nps_count = 0
    nps_files = list(DOWNLOADS.glob("NPS*.csv")) + list(DOWNLOADS.glob("nps*.csv"))
    if nps_files:
        from app.models.nps_survey import NpsSurvey
        nps_path = nps_files[0]
        print(f"  [7/7] Loading NPS surveys from {nps_path.name} …")

        # Keep only the most recent survey per person
        best: dict[str, dict] = {}
        with open(nps_path, encoding="utf-8-sig", errors="replace") as f:
            reader = csv.DictReader(f)
            for row in reader:
                pk = (row.get("HUB_PERSON_PK") or "").strip()
                if not pk or pk not in pk_to_id:
                    continue
                raw_score = row.get("NPS_SCORE") or row.get("NPS") or ""
                try:
                    score = int(float(raw_score))
                except (ValueError, TypeError):
                    continue
                if not (0 <= score <= 10):
                    continue
                raw_date = row.get("SURVEY_DATE") or row.get("SURVEY_CREATED_AT") or ""
                survey_date = None
                for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y"):
                    try:
                        survey_date = datetime.strptime(raw_date[:10], fmt).date()
                        break
                    except (ValueError, TypeError):
                        pass
                existing = best.get(pk)
                if existing is None or (survey_date and (existing["date"] is None or survey_date > existing["date"])):
                    best[pk] = {"score": score, "date": survey_date,
                                "response": (row.get("RESPONSE") or row.get("COMMENT") or "").strip() or None}

        batch = []
        for pk, nps in best.items():
            mid = pk_to_id[pk]
            batch.append(NpsSurvey(
                member_id=mid,
                score=nps["score"],
                survey_date=nps["date"],
                response=nps["response"],
            ))
            if len(batch) >= 1000:
                db.bulk_save_objects(batch)
                db.flush()
                nps_count += len(batch)
                batch = []
        if batch:
            db.bulk_save_objects(batch)
            db.flush()
            nps_count += len(batch)
        print(f"          {nps_count:,} NPS surveys loaded.")
    else:
        print("  [7/7] No NPS CSV found in Downloads — skipping.")

    db.commit()
    print(f"""
{'=' * 60}
  ✓  Data load complete
     Members      : {len(pk_to_id):>8,}
     Bookings     : {booking_count:>8,}
     Visits       : {visit_count:>8,}
     App sessions : {session_count:>8,}
     Transactions : {txn_count:>8,}
     NPS surveys  : {nps_count:>8,}
{'=' * 60}
""")
