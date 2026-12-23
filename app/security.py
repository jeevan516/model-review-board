"""CSRF protection for the review forms and security headers on every response.

The CSRF token lives in the signed session cookie and is sent back as a hidden
form field; no extra dependency is needed for a handful of HTML forms.
"""

import hmac
import secrets

from flask import Flask, abort, current_app, request, session

CSRF_FIELD = "csrf_token"
_SESSION_KEY = "_csrf"
_UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

# Google Fonts is the only third-party origin; style-src needs 'unsafe-inline' for
# the confidence meter's width (a style attribute), scripts stay same-origin only.
CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
)
SECURITY_HEADERS = {
    "Content-Security-Policy": CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
}


def csrf_token() -> str:
    """Return this session's CSRF token, creating it on first use."""
    token = session.get(_SESSION_KEY)
    if not token:
        token = secrets.token_urlsafe(32)
        session[_SESSION_KEY] = token
    return token


def check_csrf() -> None:
    """Reject a state-changing request whose form token does not match the session."""
    if request.method not in _UNSAFE_METHODS or not current_app.config.get("CSRF_ENABLED", True):
        return
    expected = session.get(_SESSION_KEY, "")
    sent = request.form.get(CSRF_FIELD, "")
    if not expected or not hmac.compare_digest(sent, expected):
        abort(400, description="The form expired or came from another site. Reload the page and try again.")


def add_security_headers(response):
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    return response


def init_security(app: Flask) -> None:
    app.config.setdefault("CSRF_ENABLED", True)
    if app.config.get("SESSION_COOKIE_SAMESITE") is None:
        app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.before_request(check_csrf)
    app.after_request(add_security_headers)
    app.jinja_env.globals["csrf_token"] = csrf_token
