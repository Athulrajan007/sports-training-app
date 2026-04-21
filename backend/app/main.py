import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import dashboard, members, analytics, ai, retention

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Sports Training Intelligence API", version="1.0.0")

origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(members.router)
app.include_router(analytics.router)
app.include_router(ai.router)
app.include_router(retention.router)


@app.get("/health")
def health():
    return {"status": "ok"}
