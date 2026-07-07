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
