"""Every error becomes the spec's one shape: {message, fields}."""

import logging
import traceback

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

log = logging.getLogger("accountable")

CHECK_FIELDS = "Check the highlighted fields."

REQUIRED = {
    "name": "Enter a name.",
    "organization_id": "Choose an organization.",
    "value_cents": "Enter a value.",
    "expected_close_date": "Enter an expected close date.",
    "actual_close_date": "Enter the actual close date.",
    "description": "Enter a description.",
    "occurred_at": "Enter when it happened.",
    "type": "Choose a type.",
    "stage": "Choose a stage.",
}

RANGES = {
    "probability": "Enter a whole number from 0 to 100.",
    "value_cents": "Enter a value from $0 to $1,000,000,000.",
}


class ApiError(Exception):
    def __init__(self, status: int, message: str, fields: dict[str, str] | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}


def not_found(what: str) -> ApiError:
    return ApiError(404, f"That {what} wasn't found. It may have been deleted.")


def invalid(field: str, message: str) -> ApiError:
    return ApiError(422, CHECK_FIELDS, {field: message})


def body(message: str, fields: dict[str, str] | None = None) -> dict:
    return {"message": message, "fields": fields or {}}


def _plain(error: dict) -> str:
    kind = error["type"]
    field = str(error["loc"][-1]) if error["loc"] else ""
    ctx = error.get("ctx") or {}
    if kind in ("missing", "string_too_short", "none_required") or (
        kind.endswith("_type") and error.get("input") is None
    ):
        return REQUIRED.get(field, "This field is required.")
    if kind == "string_too_long":
        return f"Use {ctx.get('max_length')} characters or fewer."
    if kind == "extra_forbidden":
        return "This field isn't allowed."
    if kind in ("greater_than_equal", "less_than_equal", "greater_than", "less_than"):
        return RANGES.get(field, "Enter a number in the allowed range.")
    if kind.startswith("int_"):
        return "Enter a whole number."
    if kind.startswith("date_"):
        return "Enter a valid date."
    if kind.startswith("datetime_") or kind == "timezone_aware":
        return "Enter a valid date and time."
    if kind.startswith("bool_"):
        return "Choose yes or no."
    if kind in ("literal_error", "enum"):
        return "Choose one of the options."
    if kind.startswith("string_"):
        return "Enter text."
    if kind == "invalid":
        return error["msg"]
    return "Enter a valid value."


def validation_fields(errors: list[dict]) -> tuple[str, dict[str, str]]:
    fields: dict[str, str] = {}
    message = CHECK_FIELDS
    for error in errors:
        loc = [part for part in error["loc"] if part not in ("body", "path", "query")]
        if error["type"] == "json_invalid":
            message = "The request couldn't be read. Send it as JSON."
            continue
        if not loc or error["type"] in ("model_attributes_type", "dict_type", "model_type"):
            message = "The request couldn't be read. Send it as a JSON object."
            continue
        # A literal or union error can report a nested location: keep the field's name only.
        key = str(loc[0])
        fields.setdefault(key, _plain({**error, "loc": [key]}))
    return message, fields


UNEXPECTED = "Something went wrong on our side. Try again, and if it keeps happening, restart Accountable."


def _log_unexpected(exc: BaseException) -> None:
    frame = traceback.extract_tb(exc.__traceback__)[-1] if exc.__traceback__ else None
    place = f"{frame.filename}:{frame.lineno} in {frame.name}" if frame else "unknown place"
    # Only the type and place: never the message or the traceback, which can hold customer data.
    log.error("Unexpected %s at %s", type(exc).__name__, place)


class UnexpectedErrors:
    """Turns an unexpected error into the general 500 reply, and stops it there.

    An `Exception` handler isn't enough: Starlette re-raises the error after the handler replies, and
    the server then logs the whole traceback, error message included, which can hold customer data.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def send_tracking(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, send_tracking)
        except Exception as exc:  # noqa: BLE001
            _log_unexpected(exc)
            if not started:
                await JSONResponse(body(UNEXPECTED), status_code=500)(scope, receive, send)


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_request: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(body(exc.message, exc.fields), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        message, fields = validation_fields(list(exc.errors()))
        return JSONResponse(body(message, fields), status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        messages = {
            404: "Not found.",
            405: "That request isn't allowed here.",
        }
        message = messages.get(exc.status_code, "The request couldn't be completed.")
        return JSONResponse(body(message), status_code=exc.status_code)

    # main.py adds SecurityMiddleware after this, so it wraps this one and the 500 still gets its headers
    app.add_middleware(UnexpectedErrors)
