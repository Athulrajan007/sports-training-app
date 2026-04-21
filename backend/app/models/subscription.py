from sqlalchemy import Column, Integer, String, Float, Date, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False, index=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)   # NULL = ongoing
    plan_type = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    status = Column(String, nullable=False)  # active | expired | cancelled
    membership_name = Column(String, nullable=True)
    membership_product_line = Column(String, nullable=True)

    # Payment & renewal signals from CSV
    is_auto_renew = Column(Boolean, default=False)
    is_winback = Column(Boolean, default=False)
    last_payment_date = Column(Date, nullable=True)
    next_payment_date = Column(Date, nullable=True)
    has_declined_payment = Column(Boolean, default=False)
    suspension_date = Column(Date, nullable=True)   # set = currently/previously suspended

    member = relationship("Member", back_populates="subscriptions")
