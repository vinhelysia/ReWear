# /api/v1 status

`apps/web` is served by Django at `/` (built into `apps/web/dist`, files via WhiteNoise in `pilot/wsgi.py`, route list in `pilot/spa.py`).
The old uniform catalogue moved from `/` to `/dong-phuc/`. All other legacy Vietnamese routes are unchanged.

## Implemented (`pilot/api.py`)
Session cookie + Django CSRF (`csrftoken` cookie, `X-CSRFToken` header). Login accepts the email or a legacy username.

| Endpoint | Notes |
|---|---|
| GET /auth/me | 401 for guests; sets the CSRF cookie. `role` is null until an activity is chosen; staff are ORGANIZATION. |
| POST /auth/register, /auth/login, /auth/logout | Register stores the email as the username. Per-IP throttle on login, register and reset. |
| POST /auth/activity, /auth/profile | DONOR or RECEIVER only; staff cannot pick. |
| POST /auth/forgot-password, /auth/reset-password | Same answer for known and unknown emails. Mail is sent only when `EMAIL_HOST` and `DEFAULT_FROM_EMAIL` are set. |
| GET /notifications, POST /notifications/read-all, /notifications/:id/read | Own rows only. No `href` yet. |
| GET /community-needs | Open needs folded by category and size; no receiver data. |
| GET /analytics/public, /analytics/donor | From completed matches. |

## Not implemented yet (the SPA calls these and gets 404)
`/donations`, `/needs`, `/matches`, `/distributions` (list, detail, create, edit), `/verification/:id/approve|reject`, `/matching/generate`, `/matches/:id/*`, `/distributions/*`, and `Idempotency-Key` receipts.

## Contract gaps that need a decision before those endpoints (models would change)
- **Drafts**: the SPA saves donations as DRAFT; `Donation.Status` has none.
- **Photos**: multipart photo upload needs durable storage. Render's free disk is ephemeral.
- **Inspection**: physical, group, condition, storage and notes at verification; no fields exist.
- **Priority**: receiver `requestedPriority`, organization `priority`, and the match `score` and `explanation`; no fields or scoring rule exist.
- **Multi-line donations**: `additional[]` and `groupId`; the model is one row per request.
- **Match expiry**: `expiresAt` for a held match; the model has none.
- **History**: per-record `history`; `LifecycleEvent` exists but is not exposed.
- **Receiver refs**: stable anonymous `receiverRef` for reports.
- **Categories**: the SPA sends free-text categories and sizes; Django uses five category codes and normalised sizes.
