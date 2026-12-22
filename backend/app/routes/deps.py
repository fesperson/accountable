from fastapi import Request
from sqlalchemy import Engine


def engine(request: Request) -> Engine:
    return request.app.state.engine
