from sqlalchemy import Column, Integer, String, Float, Date
from sqlalchemy.orm import relationship
from app.database import Base


class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    phone = Column(String)
    join_date = Column(Date, nullable=False)
    plan_type = Column(String, nullable=False)   # basic | premium | elite
    plan_price = Column(Float, nullable=False)
    status = Column(String, nullable=False)       # active | inactive | churned
    age = Column(Integer)
    gender = Column(String)
    city = Column(String)
    hub_person_pk = Column(String, nullable=True, index=True)
    region = Column(String, nullable=True)
    gl_product_line = Column(String, nullable=True)

    # Pre-computed / cached analytics (updated by bulk_update_scores)
    churn_score = Column(Integer, nullable=True, index=True)
    cltv_value = Column(Float, nullable=True)
    segment = Column(String, nullable=True, index=True)
    last_visit_cached = Column(String, nullable=True)   # ISO date string
    first_visit_cached = Column(String, nullable=True)  # ISO date string
    visits_30d_cached = Column(Integer, default=0)
    visits_60d_cached = Column(Integer, default=0)
    total_visits_cached = Column(Integer, default=0)

    # NPS & health (updated by bulk_update_scores)
    nps_score_cached = Column(Integer, nullable=True)      # latest NPS score 0–10
    health_score_cached = Column(Float, nullable=True)     # 0–100 composite
    health_grade_cached = Column(String, nullable=True)    # A / B / C / D / F

    subscriptions = relationship("Subscription", back_populates="member", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="member", cascade="all, delete-orphan")
    visits = relationship("Visit", back_populates="member", cascade="all, delete-orphan")
    app_sessions = relationship("AppSession", back_populates="member", cascade="all, delete-orphan")
    transactions = relationship("Transaction", back_populates="member", cascade="all, delete-orphan")
    nps_surveys = relationship("NpsSurvey", back_populates="member", cascade="all, delete-orphan")
