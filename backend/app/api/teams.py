from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.match_service import list_teams

router = APIRouter(tags=["teams"])


@router.get("/api/teams")
def get_teams(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_teams(db, q=q, limit=limit, offset=offset)
    return {"data": items, "meta": {"total": total, "limit": limit, "offset": offset}}
