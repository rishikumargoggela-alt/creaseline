from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.match_service import list_series
from app.services.standings_service import get_series_standings

router = APIRouter(tags=["series"])


@router.get("/api/series")
def get_series(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_series(db, limit=limit, offset=offset)
    return {"data": items, "meta": {"total": total, "limit": limit, "offset": offset}}


@router.get("/api/series/{series_id}/standings")
def get_standings(series_id: str, db: Session = Depends(get_db)):
    data = get_series_standings(db, series_id)
    if not data:
        raise HTTPException(status_code=404, detail="Series not found")
    return {"data": data}
