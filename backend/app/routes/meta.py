from fastapi import APIRouter

from .. import config, rules
from ..schemas import StagesOut

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/stages", response_model=StagesOut)
def stages() -> dict:
    """The stages in order, with names and usual probabilities, and today's date for the close date dialog."""
    return {
        "stages": [
            {"id": s, "name": rules.STAGE_NAMES[s], "probability": rules.USUAL_PROBABILITY[s], "open": rules.is_open(s)}
            for s in rules.STAGES
        ],
        "today": config.today(),
    }
