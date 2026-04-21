import random
from datetime import date, datetime, timedelta

from faker import Faker
from sqlalchemy.orm import Session

from app.models.member import Member
from app.models.subscription import Subscription
from app.models.booking import Booking
from app.models.visit import Visit

fake = Faker()
Faker.seed(42)
random.seed(42)

PLAN_PRICES = {"basic": 39.99, "premium": 79.99, "elite": 149.99}
SESSION_TYPES = ["yoga", "strength", "cardio", "personal_training", "spin"]
TODAY = date.today()
TODAY_DT = datetime.combine(TODAY, datetime.min.time())


def _rand_datetime_in_day(d: date) -> datetime:
    hour = random.randint(6, 20)
    minute = random.choice([0, 15, 30, 45])
    return datetime(d.year, d.month, d.day, hour, minute)


def _months_between(start: date, end: date) -> int:
    return max(1, int((end - start).days / 30.44))


def _generate_visits_for_period(
    member_id: int,
    start: date,
    end: date,
    avg_visits_per_month: float,
) -> list[Visit]:
    visits = []
    current = start
    while current < end:
        next_month = date(current.year, current.month + 1, 1) if current.month < 12 \
                     else date(current.year + 1, 1, 1)
        month_end = min(next_month, end)
        num_days = (month_end - current).days
        if num_days <= 0:
            break
        num_visits = max(0, int(random.gauss(avg_visits_per_month * (num_days / 30), 2)))
        visit_days = sorted(random.sample(range(num_days), min(num_visits, num_days)))
        for d in visit_days:
            visit_date = current + timedelta(days=d)
            check_in = _rand_datetime_in_day(visit_date)
            duration = random.randint(45, 90)
            visits.append(Visit(
                member_id=member_id,
                check_in_time=check_in,
                check_out_time=check_in + timedelta(minutes=duration),
                session_type=random.choice(SESSION_TYPES),
                duration_mins=duration,
            ))
        current = month_end
    return visits


def _generate_bookings(member_id: int, visits: list[Visit], no_show_rate: float) -> list[Booking]:
    bookings = []
    for v in visits:
        bookings.append(Booking(
            member_id=member_id,
            session_type=v.session_type,
            booked_at=v.check_in_time - timedelta(hours=random.randint(1, 48)),
            scheduled_for=v.check_in_time,
            attended=True,
            cancelled=False,
        ))
    # Add some no-show bookings
    extra_count = int(len(visits) * no_show_rate / (1 - no_show_rate + 0.001))
    for _ in range(min(extra_count, 30)):
        days_back = random.randint(1, 365)
        sched = TODAY_DT - timedelta(days=days_back)
        bookings.append(Booking(
            member_id=member_id,
            session_type=random.choice(SESSION_TYPES),
            booked_at=sched - timedelta(hours=random.randint(1, 48)),
            scheduled_for=sched,
            attended=False,
            cancelled=True,
        ))
    return bookings


def seed(db: Session, n: int = 250) -> None:
    if db.query(Member).count() > 0:
        print("Database already seeded. Skipping.")
        return

    print(f"Seeding {n} members...")
    total_visits = 0
    total_bookings = 0

    for i in range(n):
        # Assign population: A=healthy, B=at-risk, C=churned
        if i < int(n * 0.50):
            pop = "A"
        elif i < int(n * 0.75):
            pop = "B"
        else:
            pop = "C"

        plan_type = random.choice(list(PLAN_PRICES.keys()))
        plan_price = PLAN_PRICES[plan_type]

        # -- Join date --
        if pop == "A":
            join_days_ago = random.randint(180, 1080)  # 6–36 months
        elif pop == "B":
            join_days_ago = random.randint(90, 720)    # 3–24 months
        else:
            join_days_ago = random.randint(180, 900)   # 6–30 months

        join_date = TODAY - timedelta(days=join_days_ago)

        # -- Status & subscription --
        if pop == "C":
            status = "churned"
            churn_days_ago = random.randint(60, 180)
            churn_date = TODAY - timedelta(days=churn_days_ago)
            sub_end = churn_date
            sub_status = "expired"
        elif pop == "B":
            status = "active"
            sub_end = TODAY + timedelta(days=random.randint(0, 30))
            sub_status = "active"
        else:
            status = "active"
            sub_end = TODAY + timedelta(days=random.randint(30, 90))
            sub_status = "active"

        member = Member(
            name=fake.name(),
            email=fake.unique.email(),
            phone=fake.phone_number()[:20],
            join_date=join_date,
            plan_type=plan_type,
            plan_price=plan_price,
            status=status,
            age=random.randint(18, 65),
            gender=random.choice(["Male", "Female", "Other"]),
            city=fake.city(),
        )
        db.add(member)
        db.flush()

        sub = Subscription(
            member_id=member.id,
            start_date=join_date,
            end_date=sub_end,
            plan_type=plan_type,
            price=plan_price,
            status=sub_status,
        )
        db.add(sub)

        # -- Generate visits --
        if pop == "A":
            visits = _generate_visits_for_period(member.id, join_date, TODAY, avg_visits_per_month=random.uniform(8, 20))
            no_show_rate = random.uniform(0.05, 0.15)
        elif pop == "B":
            # Declining pattern: good early, declining recently
            mid_point = join_date + timedelta(days=(TODAY - join_date).days // 2)
            visits_early = _generate_visits_for_period(member.id, join_date, mid_point, avg_visits_per_month=random.uniform(8, 12))
            visits_late = _generate_visits_for_period(member.id, mid_point, TODAY, avg_visits_per_month=random.uniform(1, 4))
            visits = visits_early + visits_late
            no_show_rate = random.uniform(0.25, 0.50)
        else:
            # Churned: visits up to churn_date, then nothing
            visits = _generate_visits_for_period(member.id, join_date, churn_date, avg_visits_per_month=random.uniform(4, 15))
            no_show_rate = random.uniform(0.10, 0.35)

        bookings = _generate_bookings(member.id, visits, no_show_rate)

        db.bulk_save_objects(visits)
        db.bulk_save_objects(bookings)
        total_visits += len(visits)
        total_bookings += len(bookings)

    db.commit()
    print(f"Seeded {n} members, {total_visits} visits, {total_bookings} bookings.")
