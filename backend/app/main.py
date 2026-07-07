import os
import re

from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers import auth, category, transaction, settings as settings_router, users

app = FastAPI(
    title="Personal Finance Dashboard API",
    version="0.1.0",
    debug=settings.debug,
)

# allow frontend origins
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://personal-finance-ek67i6hat-hellopine.vercel.app",
]

# Add CORS_ORIGINS from environment if set (comma-separated)
extra_origins = os.environ.get("CORS_ORIGINS", "")
if extra_origins:
    origins.extend([o.strip() for o in extra_origins.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# register routers
app.include_router(auth.router)
app.include_router(category.router)
app.include_router(transaction.router)
app.include_router(settings_router.router)
app.include_router(users.router)

@app.api_route("/", methods=["GET", "HEAD"])
def read_root():
    return {"status": "ok", "message": "Personal Finance API is running"}


# Dedicated health endpoints for uptime monitors (UptimeRobot etc.). Registered
# at several common paths so the monitor returns 200 no matter which one it is
# pointed at, and accepting HEAD (the default method UptimeRobot sends) as well
# as GET.
@app.api_route("/health", methods=["GET", "HEAD"])
@app.api_route("/healthz", methods=["GET", "HEAD"])
@app.api_route("/ping", methods=["GET", "HEAD"])
def health_check():
    return {"status": "ok"}
