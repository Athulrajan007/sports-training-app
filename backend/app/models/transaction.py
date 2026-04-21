from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=True, index=True)
    sale_date = Column(Date, nullable=False, index=True)
    gl_product_line = Column(String)
    gl_revenue_category = Column(String)
    net_price = Column(Float)
    membership_name = Column(String)
    center_name = Column(String)

    member = relationship("Member", back_populates="transactions")
