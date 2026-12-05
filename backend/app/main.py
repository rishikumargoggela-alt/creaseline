import logging
import time
from collections import defaultdict
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import api_router
from app.config import get_settings
from app.database.session import engine
from app.models import Base
from app.realtime import router as realtime_router
from app.workers import SyncScheduler

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
)
logger = logging.getLogger("creaseline")

scheduler = SyncScheduler(settings)
_rate_buckets: dict[str, list[float]] = defaultdict(list)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting CreaseLine backend (env=%s)", settings.app_env)
    Base.metadata.create_all(bind=engine)
    scheduler.start()
    try:
        yield
    finally:
        logger.info("Shutting down CreaseLine backend")
        await scheduler.stop()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next) -> Response:
    if request.url.path.startswith("/api/stream") or request.url.path == "/api/health":
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = [t for t in _rate_buckets[client_ip] if now - t < 60.0]
    if len(bucket) >= settings.rate_limit_per_minute:
        return JSONResponse(
            status_code=429,
            content={"detail": "Rate limit exceeded. Please retry shortly."},
        )
    bucket.append(now)
    _rate_buckets[client_ip] = bucket
    return await call_next(request)


app.include_router(api_router)
app.include_router(realtime_router)
