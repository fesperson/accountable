from fastapi import APIRouter

from .. import dashboard
from ..schemas import DashboardOut
from .deps import Database

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard(db: Database) -> dict:
    with db.connect() as conn:
        return dashboard.figures(conn)
