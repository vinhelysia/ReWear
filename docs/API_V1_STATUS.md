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

## Implemented (`pilot/api_flow.py`), a thin layer over `pilot/flows.py`
Every state change is a transaction with the legacy row locks and conditional updates. A repeated `Idempotency-Key` replays the stored answer (`ApiReceipt`). A transition that no longer applies answers 409.

| Endpoint | Who | Notes |
|---|---|---|
| GET /donations, /donations/:id | donor (own), organization (all) | Organization also sees a stable anonymous `donorRef`. |
| POST /donations | donor | `additional[]` makes one donation per line. `targetedNeedId` must match an open need or 409. |
| POST /verification/:id/approve, /reject | organization | Approve stores the inspection and applies its category, size and condition to the donation; approving runs matching. |
| GET /needs, /needs/:id | receiver (own), organization (all) | |
| POST /needs | receiver | `notes`, `requirements` and `area` are stored together in one text field. |
| POST /matching/generate | organization | |
| GET /matches | receiver (own, once held), organization (all) | |
| POST /matches/:id/approve, /reject | organization | |
| POST /matches/:id/confirm, /decline | receiver (own) | |
| GET /distributions | receiver (own), organization (all) | A confirmed match with no appointment appears as a PENDING row with id `pending-<matchId>`. |
| POST /distributions | organization | `matchId`, future `scheduledAt` with offset, `pickupLocation`, `instructions`. |
| POST /distributions/:id/reschedule, /complete, /cancel | organization | |

Migration `0008` only widens or adds: `category` to 80 characters (free text or a legacy code), notes, `title`, `group`, `inspection`, `Distribution.instructions`, `ApiReceipt`.
Categories compare case- and spacing-insensitively, and the five legacy labels and codes map to each other.

## Answered 422 on purpose (the models cannot hold these yet)
- Saving a donation as a draft: `POST /donations` without `submitNow`, `PATCH /donations/:id`, `/submit`, `/delete`.
- Uploading a photo.
- Verifying fewer items than declared.
- Editing, cancelling or prioritising a need: `PATCH /needs/:id`, `/needs/:id/cancel`.

## Accepted but not stored
- `requestedPriority` on a need.
- Match `score`, `expiresAt`, and per-record `history` are not returned.
- A donation's `groupId`: lines sent together are separate donations.

## Decisions still needed before those can change
- **Photos**: durable storage; Render's free disk is ephemeral.
- **Drafts**: a DRAFT donation status.
- **Priority and scoring**: a rule and fields for priority, `score` and `explanation`.
- **Partial verification**: whether the club may accept fewer items than declared.
- **Need cancel and edit**: a CANCELLED need status and what happens to its matches.
- **Match expiry**: how long a held match waits for the receiver.
- **History**: exposing `LifecycleEvent` per record.
- **Password reset links** need `SITE_URL` (or `RENDER_EXTERNAL_URL`) and the `EMAIL_*` settings.
