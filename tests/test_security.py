import re

from app import db
from app.models import Review
from tests.conftest import VALID_FORM


def _count():
    return db.session.scalar(db.select(db.func.count()).select_from(Review))


def test_post_without_csrf_token_is_rejected(raw_client):
    response = raw_client.post("/reviews/new", data=VALID_FORM)
    assert response.status_code == 400
    assert _count() == 0


def test_post_with_wrong_csrf_token_is_rejected(raw_client):
    raw_client.get("/reviews/new")  # creates the session token
    response = raw_client.post("/reviews/new", data={**VALID_FORM, "csrf_token": "forged"})
    assert response.status_code == 400
    assert _count() == 0


def test_delete_without_csrf_token_keeps_review(raw_client, review):
    assert raw_client.post(f"/reviews/{review.id}/delete").status_code == 400
    assert db.session.get(Review, review.id) is not None


def test_token_from_the_form_page_is_accepted(raw_client):
    page = raw_client.get("/reviews/new").get_data(as_text=True)
    token = re.search(r'name="csrf_token" value="([^"]+)"', page).group(1)
    response = raw_client.post("/reviews/new", data={**VALID_FORM, "csrf_token": token})
    assert response.status_code == 302
    assert _count() == 1


def test_delete_page_carries_the_token(raw_client, review):
    page = raw_client.get(f"/reviews/{review.id}/delete").get_data(as_text=True)
    assert 'name="csrf_token"' in page


def test_security_headers_and_cookie_flags(client):
    response = client.get("/")
    csp = response.headers["Content-Security-Policy"]
    assert "frame-ancestors 'none'" in csp and "script-src 'self'" in csp
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert client.application.config["SESSION_COOKIE_SAMESITE"] == "Lax"


def test_health_needs_no_token(raw_client):
    assert raw_client.get("/health").status_code == 200
