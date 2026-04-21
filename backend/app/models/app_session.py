from sqlalchemy import Column, Integer, String, Date, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class AppSession(Base):
    __tablename__ = "app_sessions"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False, index=True)
    session_date = Column(Date, nullable=False)
    duration_mins = Column(Integer)
    exercises_started = Column(Integer)
    exercises_completed = Column(Integer)
    balls_fired = Column(Integer)
    goals = Column(Integer)
    recoveries = Column(Integer)
    passes_completed = Column(Integer)
    best_streak = Column(Integer)
    training_type = Column(String)

    member = relationship("Member", back_populates="app_sessions")
