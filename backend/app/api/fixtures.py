from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.match_service import list_matches

router = APIRouter(tags=["fixtures"])


@router.get("/api/fixtures")
def get_fixtures(
    format: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="UPCOMING", format_filter=format, q=q, limit=limit, offset=offset)
    return {
        "data": items,
        "meta": {"total": total, "limit": limit, "offset": offset, "has_more": (offset + len(items)) < total},
    }
