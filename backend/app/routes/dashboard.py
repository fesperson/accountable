from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from .. import dashboard
from ..schemas import DashboardOut
from .deps import engine

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard(db: Engine = Depends(engine)) -> dict:
    with db.connect() as conn:
        return dashboard.figures(conn)
