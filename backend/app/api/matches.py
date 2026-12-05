from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.match_service import get_match_detail, get_match_scorecard, list_matches

router = APIRouter(tags=["matches"])


def _paginated_response(items: list[dict], total: int, limit: int, offset: int) -> dict:
    return {
        "data": items,
        "meta": {
            "total": total,
            "limit": limit,
            "offset": offset,
            "has_more": (offset + len(items)) < total,
        },
    }


@router.get("/api/matches")
def get_matches(
    status: Optional[str] = Query(default=None, description="ALL, LIVE, UPCOMING, RESULT, ABANDONED, POSTPONED, CANCELLED"),
    format: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status=status, format_filter=format, q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/matches/live")
def get_live_matches(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="LIVE", q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/matches/upcoming")
def get_upcoming_matches(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="UPCOMING", q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/matches/results")
def get_result_matches(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="RESULT", q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/matches/completed")
def get_completed_matches(
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="COMPLETED", q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/history")
def get_history(
    format: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = list_matches(db, status="RESULT", format_filter=format, q=q, limit=limit, offset=offset)
    return _paginated_response(items, total, limit, offset)


@router.get("/api/matches/{match_id}")
def get_match(match_id: str, db: Session = Depends(get_db)):
    detail = get_match_detail(db, match_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Match not found")
    return {"data": detail}


@router.get("/api/matches/{match_id}/scorecard")
def get_scorecard(match_id: str, db: Session = Depends(get_db)):
    sc = get_match_scorecard(db, match_id)
    if not sc:
        raise HTTPException(status_code=404, detail="Match not found")
    return {"data": sc}
