import pytest
from flask.testing import FlaskClient

from app import create_app, db
from app.models import Review
from app.security import CSRF_FIELD


class CsrfClient(FlaskClient):
    """Test client that sends the session's CSRF token with every form POST, like the real forms do."""

    def post(self, *args, **kwargs):
        with self.session_transaction() as sess:
            token = sess.setdefault("_csrf", "test-csrf-token")
        data = dict(kwargs.pop("data", None) or {})
        data.setdefault(CSRF_FIELD, token)
        return super().post(*args, data=data, **kwargs)


@pytest.fixture()
def app():
    app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test",
            "SQLALCHEMY_DATABASE_URI": "sqlite://",
        }
    )
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    app.test_client_class = CsrfClient
    return app.test_client()


@pytest.fixture()
def raw_client(app):
    """A client that sends no CSRF token, to check the protection itself."""
    return FlaskClient(app, app.response_class, use_cookies=True)


@pytest.fixture()
def review(app):
    review = Review(
        case_reference="CASE-100",
        prediction="fraud",
        confidence=0.8,
        input_summary="Large transfer to a new payee.",
    )
    db.session.add(review)
    db.session.commit()
    return review


VALID_FORM = {
    "case_reference": "CASE-200",
    "prediction": "not fraud",
    "confidence": "0.75",
    "input_summary": "Monthly rent payment.",
    "decision": "pending",
    "notes": "",
}
