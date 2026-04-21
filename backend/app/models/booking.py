from sqlalchemy import Column, Integer, String, DateTime, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False, index=True)
    session_type = Column(String, nullable=False)
    booked_at = Column(DateTime, nullable=False)
    scheduled_for = Column(DateTime, nullable=False)
    attended = Column(Boolean, default=False)
    cancelled = Column(Boolean, default=False)

    member = relationship("Member", back_populates="bookings")
