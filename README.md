# Model Review Board

A small Flask app where an ML team reviews model predictions before another department uses them. Reviews are stored in one relational table: SQLite locally, PostgreSQL on Render.

## Run Locally (no cloud account needed)

```powershell
uv venv
.\.venv\Scripts\Activate.ps1
uv pip install -r requirements-dev.txt

copy .env.example .env          # optional, the defaults work without it
flask --app app init-db         # creates instance/reviews.db
flask --app app seed-db         # optional: adds 3 sample reviews
flask --app app run --debug
```

Open http://127.0.0.1:5000.

Plain `python -m venv .venv` and `pip install -r requirements-dev.txt` work too.

## Tests

```powershell
pytest
```

The tests cover the dashboard, validation, editing, deletion, the health check, CSRF protection and the security headers, using an in-memory SQLite database.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Dashboard with all reviews and status totals |
| GET, POST | `/reviews/new` | Create a review |
| GET | `/reviews/<id>` | Read one review |
| GET, POST | `/reviews/<id>/edit` | Change the decision, notes or other fields |
| GET | `/reviews/<id>/delete` | Delete confirmation page (does not delete) |
| POST | `/reviews/<id>/delete` | Delete the review |
| GET | `/health` | `200` if the database answers, `503` if not |

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `sqlite:///reviews.db` (in `instance/`) | Render sets this from the managed database. `postgres://` and `postgresql://` URLs are rewritten to use the psycopg 3 driver. |
| `SECRET_KEY` | development-only value | Signs flash messages. Render generates a random value. |

`.env`, `instance/` and `*.db` files are git-ignored.

## Security

- Every form POST (create, edit, delete) carries a CSRF token kept in the signed session cookie
  (`app/security.py`); a request without the right token gets `400` and changes nothing. The session cookie is
  `SameSite=Lax`.
- Every response sends a Content-Security-Policy (scripts from this site only, fonts from Google Fonts),
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin`.
- Form input is validated in `app/validation.py` (required fields, lengths, confidence 0-1, known decisions);
  queries go through SQLAlchemy with bound parameters.
- `SECRET_KEY` must be a long random value outside local development (Render generates one).

## Adding an integration

- **A model or pipeline that submits predictions**: add a JSON route next to the HTML ones in `app/routes.py`
  that reuses `validate_review()` and returns the created review; protect it with a token from the environment
  (not the CSRF form token) and exempt only that route from `check_csrf`.
- **Notifying another department when a review is decided**: call a small notifier from `edit_review()` after
  the commit; read its URL or key from the environment and list the name in `.env.example`.
- **Another database**: anything SQLAlchemy supports works through `DATABASE_URL`; `database_url()` in
  `app/__init__.py` is the one place that rewrites URL schemes.

## Deploy to Render

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads [render.yaml](render.yaml) and creates the web service and the PostgreSQL database, wiring `DATABASE_URL` between them.
3. When the deploy finishes, open the service URL and `/health`.
4. Record the evidence in [reports/deployment-notes.md](reports/deployment-notes.md).

Free Render services spin down when idle, and free databases expire after 30 days. Delete both from the Render dashboard when you no longer need them.
