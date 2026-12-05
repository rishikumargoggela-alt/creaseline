from fastapi import APIRouter

from app.api import fixtures, health, matches, players, series, teams

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(matches.router)
api_router.include_router(fixtures.router)
api_router.include_router(series.router)
api_router.include_router(players.router)
api_router.include_router(teams.router)
