from sqlalchemy import Column, Integer, String, Date, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class NpsSurvey(Base):
    __tablename__ = "nps_surveys"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False, index=True)
    score = Column(Integer, nullable=False)        # 0–10
    survey_date = Column(Date, nullable=True)
    response = Column(Text, nullable=True)         # free-text comment if available

    member = relationship("Member", back_populates="nps_surveys")
