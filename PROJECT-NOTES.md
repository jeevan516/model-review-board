# Model Review Board: project notes

_Last updated: 27 Dec 2026_

## Project
**Model Review Board.** A small Flask web app where an ML team reviews model predictions
before another department uses them. Reviews are stored in one relational table:
SQLite locally, PostgreSQL in production.

- **Goal:** build a full CRUD web app, test it, and deploy it with a managed database
  (Render), then run it in Docker too.

## Approach
1. **App:** Flask + Flask-SQLAlchemy; dashboard with status totals, create / read / edit /
   delete reviews, search, filter tabs and status charts; `/health` checks the database.
2. **Config:** `DATABASE_URL` (default local SQLite) and `SECRET_KEY` from the environment;
   `postgres://` URLs rewritten for the psycopg 3 driver.
3. **Tests:** pytest with an in-memory SQLite database for dashboard, validation, editing,
   deletion and the health check.
4. **Deploy to Render:** `render.yaml` blueprint: free web service + free PostgreSQL, the
   connection string injected by Render (no secret in the repo).
5. **Docker:** `Dockerfile` + `docker-compose.yaml` (app + Postgres 17, same start command
   as Render), and a Portainer stack on http://localhost:5050.
6. **UI restyle (JD design system):** the templates and `style.css` now sit on the shared
   `jd.css` (copied to `app/static/`): navy/amber/teal tokens, light and dark themes, skip link,
   visible focus, status badges with icon + word, form help text, table that turns into cards on
   phones (no sideways scroll at 390 px). Calm motion: tiles lift on hover, the decision bar and
   confidence meters fill in, stat numbers count up (`app/static/app.js`); all of it is off under
   reduced motion. Routes, form fields and validation are unchanged.
7. **UI cleanup (Dec 2026):** removed what an end user does not need: the course-stage eyebrow
   ("APIs & cloud · review queue"), the tech-stack line (Flask / SQLite / PostgreSQL) and the
   "System health" footer link (`/health` itself is unchanged); the hero text is one short line.
   Added hover/focus lift on buttons, detail cards and decision choices, a spinner busy state on
   submit (no double posts), and fade-ins for flash messages, search results and empty states.

## Results
| Check | Result |
|---|---|
| Test suite | **36 / 36 pass** (re-run after the UI cleanup, 27 Dec 2026) |
| Render deployment | `/health` returned `{"database": "ok", "status": "ok"}` (HTTP 200) |
| Persistence | review `RENDER-TEST-001` survived a service restart (27 Oct 2026) |
| Free-plan limit | spins down after ~15 min idle; woke in just under 5 s |
| Docker / Portainer | `/health` and `/` return 200 with the Postgres container |

## Future engineering
- Reviewer login (single sign-on) so only the review team can read or change reviews.
- ~~CSRF protection on every POST form~~ done 23 Dec 2026 (`app/security.py`, plus CSP and security headers).
- Database migrations (Alembic) instead of `create_all()`.
- CI on every pull request; move off the free Render database before it expires (26 Nov 2026).
- Integrations (README "Adding an integration"): a token-protected JSON endpoint so a model pipeline (e.g. the
  MLflow/serving projects) can submit predictions for review, a webhook or Slack/Teams message when a review is
  decided, and an export of decided reviews as labelled data for retraining.
- `SESSION_COOKIE_SECURE=True` behind HTTPS on Render; pytest 9.0.3 (dev only) fixes CVE-2025-71176.

## Update log
- 27 Oct 2026: deployed to Render, persistence and log evidence recorded.
- 15 Nov 2026: Dockerfile, compose file and Portainer stack added; PR #1.
- 16 Nov 2026: presentation deck added: ~/Projects/pptx/decks/model-review-board.pptx (9 slides).
- 22 Nov 2026: UI restyled onto the JD design system (jd.css, light/dark, motion); 29 / 29 tests pass; branch `ui/jd-design-system`.
- 23 Nov 2026: UI given the JD v1.1 accent layer (aurora hero with a clearer description, APIs & cloud violet on cards); 29 / 29 tests pass; branch `ui/jd-design-system`.
- 22 Dec 2026: changes since the last notes update: Pin base images by digest, harden web container, bind port to localhost, tighter .dockerignore; Remove per-project slide deck — the deck now lives in ~/Projects/pptx/decks/ (path updated).
- 23 Dec 2026: cleanup — security checks, duplicate code, CSRF tokens on all POST forms, CSP and security headers, SameSite=Lax session cookie, Flask 3.1.3 and python-dotenv 1.2.2 (advisories fixed), 7 new security tests (36 / 36 pass), README security and integration sections.
- 27 Dec 2026: UI cleanup — removed course-stage eyebrow, tech-stack line and health footer link; added hover/focus lift, submit busy state and fade-ins (reduced-motion safe); 36 / 36 tests pass; branch `ui/cleanup-2026-12-27`.
