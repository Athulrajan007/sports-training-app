import logging
from pathlib import Path
import uvicorn
from app.database import engine, SessionLocal
from app.models import Member, Subscription, Booking, Visit
from app.models.app_session import AppSession
from app.models.transaction import Transaction
from app.models.nps_survey import NpsSurvey  # noqa: F401 — registers table with Base
from app.database import Base
from app.services import churn as churn_svc

logging.basicConfig(level=logging.INFO)

DOWNLOADS = Path("C:/Users/AthulRajan/Downloads")
CSV_FILES = [
    DOWNLOADS / "Memberships 0904.csv",
    DOWNLOADS / "Bookings 0904.csv",
    DOWNLOADS / "Visits 0904.csv",
    DOWNLOADS / "App_Sessions_Player 1004.csv",
]

if __name__ == "__main__":
    # Always drop and recreate the DB so any schema changes are applied cleanly.
    # This is safe because data is always reloaded from CSVs or re-seeded below.
    from app.database import DATABASE_URL
    real_csvs = all(f.exists() for f in CSV_FILES)
    # Strip sqlite:/// or sqlite:// prefix and resolve relative path
    db_rel = DATABASE_URL.replace("sqlite:///", "").replace("sqlite://", "")
    db_path = Path(db_rel) if Path(db_rel).is_absolute() else Path(__file__).parent / db_rel
    if db_path.exists():
        print("Dropping old database to apply updated schema …")
        db_path.unlink()

    # Create all tables with current schema
    Base.metadata.create_all(bind=engine)

    # Seed / load data
    db = SessionLocal()
    try:
        if all(f.exists() for f in CSV_FILES):
            print("CSV files detected — loading real data.")
            from app.seed.load_real_data import load_real_data
            load_real_data(db)
        else:
            print("CSV files not found — using synthetic demo data.")
            from app.seed.seeder import seed
            seed(db)
    finally:
        db.close()

    # Train churn model (uses bulk SQL — fast for any member count)
    print("\nTraining churn model …")
    db = SessionLocal()
    try:
        churn_svc.train_model(db)
    finally:
        db.close()

    # Pre-compute and cache scores for all members
    print("Computing and caching analytics for all members …")
    db = SessionLocal()
    try:
        churn_svc.bulk_update_scores(db)
    finally:
        db.close()

    print("\nStarting API server at http://localhost:8000\n")
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=False)
