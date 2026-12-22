"""Alembic, configured in code: the connection comes from app.db.upgrade(), so there's no alembic.ini."""

from alembic import context

from app import config as app_config
from app.db import make_engine
from app.tables import metadata

cfg = context.config
connection = cfg.attributes.get("connection")


def run(conn) -> None:  # noqa: ANN001
    context.configure(connection=conn, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if connection is not None:
    run(connection)
else:
    with make_engine(app_config.database_url()).begin() as conn:
        run(conn)
