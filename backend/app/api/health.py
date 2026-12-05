from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database.session import get_db
from app.models import DataSourceMetadata, Match, SyncHistory
from app.realtime.broadcaster import broadcaster

router = APIRouter(tags=["health"])


@router.get("/api/health")
def health(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    settings = get_settings()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "environment": settings.app_env,
        "realtime_subscribers": broadcaster.subscriber_count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/api/data-status")
def data_status(db: Session = Depends(get_db)):
    settings = get_settings()
    providers = db.scalars(select(DataSourceMetadata)).all()
    counts = {
        "total_matches": db.scalar(select(func.count(Match.id))) or 0,
        "live": db.scalar(select(func.count(Match.id)).where(Match.status == "LIVE")) or 0,
        "upcoming": db.scalar(select(func.count(Match.id)).where(Match.status == "UPCOMING")) or 0,
        "results": db.scalar(select(func.count(Match.id)).where(Match.status.in_(["RESULT", "COMPLETED"]))) or 0,
    }
    latest_match_update = db.scalar(select(func.max(Match.last_updated_at)))
    return {
        "sportscore_enabled": settings.sportscore_enabled,
        "opencricket_configured": settings.has_opencricket_key,
        "opencricket_plan": settings.opencricket_plan,
        "supports_live_polling": settings.sportscore_enabled or settings.supports_live_polling,
        "cricsheet_enabled": settings.cricsheet_enabled,
        "counts": counts,
        "latest_data_update": latest_match_update.isoformat() if latest_match_update else None,
        "providers": [
            {
                "provider": p.provider_name,
                "display_name": p.display_name,
                "is_configured": p.is_configured,
                "plan_name": p.plan_name,
                "last_success_at": p.last_success_at.isoformat() if p.last_success_at else None,
                "last_error_at": p.last_error_at.isoformat() if p.last_error_at else None,
                "last_error_message": p.last_error_message,
                "licence_notice": p.licence_notice,
            }
            for p in providers
        ],
    }


@router.get("/api/sync-status")
def sync_status(limit: int = 20, db: Session = Depends(get_db)):
    rows = db.scalars(
        select(SyncHistory).order_by(SyncHistory.started_at.desc()).limit(min(max(limit, 1), 100))
    ).all()
    return {
        "runs": [
            {
                "id": r.id,
                "provider": r.provider_name,
                "sync_type": r.sync_type,
                "status": r.status,
                "started_at": r.started_at.isoformat(),
                "finished_at": r.finished_at.isoformat() if r.finished_at else None,
                "records_fetched": r.records_fetched,
                "records_upserted": r.records_upserted,
                "error_message": r.error_message,
            }
            for r in rows
        ]
    }
