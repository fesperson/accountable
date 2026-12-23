"""What the routes ask FastAPI to pass in."""

from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine


def engine(request: Request) -> Engine:
    return request.app.state.engine


# A route with a `db: Database` parameter is given the app's database engine: FastAPI sees `Depends`,
# calls `engine` for each request and passes in what it returns
Database = Annotated[Engine, Depends(engine)]
