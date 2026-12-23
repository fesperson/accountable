"""Requests only from this computer and this app (spec section 8)."""

import json

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from . import config

ALLOWED_HOSTS = {"localhost", "127.0.0.1"}
CHANGES = {"POST", "PATCH", "PUT", "DELETE"}
SECURITY_HEADERS = [
    (b"x-frame-options", b"DENY"),
    (b"content-security-policy", b"frame-ancestors 'none'"),
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
]


def _hostname(host: str) -> str:
    host = host.strip().lower()
    if host.startswith("["):
        return host[1 : host.find("]")] if "]" in host else host
    return host.rsplit(":", 1)[0] if ":" in host else host


class SecurityMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = [(k, v) for k, v in message.get("headers", []) if k.lower() not in dict(SECURITY_HEADERS)]
                message = {**message, "headers": headers + SECURITY_HEADERS}
            await send(message)

        refusal = self._refusal(scope)
        if refusal:
            payload = json.dumps({"message": refusal, "fields": {}}).encode()
            await send_with_headers(
                {
                    "type": "http.response.start",
                    "status": 403,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"content-length", str(len(payload)).encode()),
                    ],
                }
            )
            await send_with_headers({"type": "http.response.body", "body": payload})
            return
        await self.app(scope, receive, send_with_headers)

    @staticmethod
    def _refusal(scope: Scope) -> str | None:
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        if _hostname(headers.get("host", "")) not in ALLOWED_HOSTS:
            return "Accountable only answers requests made on this computer."
        method = scope.get("method", "GET").upper()
        if method in CHANGES:
            if headers.get("origin") not in config.allowed_origins():
                return "Changes can only be made from Accountable itself."
            has_body = int(headers.get("content-length", "0") or 0) > 0 or "transfer-encoding" in headers
            content_type = headers.get("content-type", "").split(";")[0].strip().lower()
            if (method != "DELETE" or has_body) and content_type != "application/json":
                return "Changes must be sent as JSON."
        return None
