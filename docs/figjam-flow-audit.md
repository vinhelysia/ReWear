# FigJam flow audit

Source: "ReWear — Product Map & Flows" (FigJam), read from the board canvas on 2026-12-09. Labels are Vietnamese on the board; statuses are as written there. The far-left page sitemap (frontend navigation) was not audited; this covers the backend flows only.

## What the board defines

| Board section | Content |
|---|---|
| DONOR | Landing → quyên góp → login/register → form (ảnh, size, tình trạng) → valid? → `PENDING` → org review → `REJECTED` (reason) or `APPROVED` (vào kho) → follow matching → donation history |
| RECEIVER | Landing → login/register → form (loại, size, số lượng) → `OPEN` → suitable approved stock? (else wait for new stock) → proposal + notification → accept? → schedule/pickup point → confirm handover → enough? (`PARTIALLY FULFILLED` loops back, `FULFILLED` ends) |
| ORGANIZATION | Login → dashboard → physical check → pass? (reject + reason / approve into stock) → Matching Center → suitable? → approve + hold stock → receiver confirms? (no → release stock) → schedule + handover → success? (yes → update stock, need, impact; no → reschedule or cancel) |
| System flow | Donation `PENDING VERIFICATION` → `VERIFIED INVENTORY` / `REJECTED`; need → `OPEN NEED REQUEST`; both feed `RULE-BASED MATCHING` → org approves → hold stock + notify → receiver agrees? → `Distribution` scheduled → handover → `Transaction` updates stock and need → lifecycle events / impact analytics → need met? (`FULFILLED` or back to matching) |
| Architecture | Auth · RBAC · validation → modules: Donation·Verification (+ image storage), Inventory, Need Request, Rule-based Matching, Distribution, Impact·Lifecycle, Notification → ORM transactions → PostgreSQL |

## Before this change

The pilot implemented a different, single-organisation pickup: anonymous parents (session UUID) reserve from a pre-defined uniform catalogue; one staff login records stock intake and hands over by pickup code.

| Board element | Pilot status |
|---|---|
| Donor account, donation submission, `PENDING`/`REJECTED`/`APPROVED`, reject reason | missing |
| Receiver account, need request, `OPEN`/`PARTIALLY FULFILLED`/`FULFILLED` | missing |
| RBAC (donor / receiver / organization) | only anonymous session + `is_staff` |
| Rule-based matching, org approval of a match | missing |
| Hold stock → receiver accept/decline → release stock | partial: a reservation holds stock and can be released, but there is no proposal, no accept step |
| Distribution scheduling, reschedule, cancel | missing |
| Handover updating stock and need | partial: staff `collect` on a pickup code; no need to update |
| Notifications | missing |
| Lifecycle events / impact analytics | missing |
| Row lock on the last item, retry protection | present for reservations and intakes |
| Image storage | missing |

## After this change

Everything above is implemented except image storage. The pickup pilot (catalogue, tickets, desk) is unchanged and still passes its tests; the new flows are an additive layer (new tables only, migration `0004`).

Decisions and assumptions (the board does not settle these):

- Organization = Django `is_staff`. Accounts are created by the existing `prepare_staff` command or the admin, never by self-registration. Donor and receiver are chosen at registration through `Profile.role`.
- Matching rule: same category and same normalised size, oldest verified donation against oldest open need, quantity = min(free stock, unmet need). Proposals reserve quantity immediately so two proposals can never oversell a donation. A declined or released pair is not proposed again.
- Matching runs when the organization presses "Chạy ghép đôi" and automatically after a donation is approved or a need is created.
- `Transaction` on the board is represented by the handed-over `Distribution` plus a `LifecycleEvent`; there is no separate ledger table.
- Image storage: not implemented. Render's free web disk is ephemeral, so uploads would vanish on redeploy. Needs an object store (decision and credentials from the team).
- No login throttling yet.

## Interview closet (hackathon track 1)

Source: `rewear-hackathon.txt` ("Tủ đồ cho buổi phỏng vấn đầu tiên"). Built as a second additive layer (migration `0005`, new tables only) next to the FigJam flows and the uniform pickup.

| Pitch element | Where |
|---|---|
| Need board by size, "Còn thiếu N áo", live | `/tu-ao/` polls `/tu-ao/bang.json` every 5 s; counts only, no names |
| Student registers kind, size and the shifts they can attend | `/tu-ao/can/`; private ticket link `/tu-ao/phieu/<uuid>/` (no account) |
| Longest-waiting student gets the shirt, held to the end of the shift, personal code | `pilot/closet.py` `allocate()`; hold ends with the shift (`sweep()`, lazy, no scheduler) |
| Volunteer counts the bag by size | `/ban-tu-ao/` receive-bag form, runs once per bag |
| QR on the bag, donor sees "Đã tiếp nhận 3, đã trao 1" | `/tu-ao/tui/<uuid>/` (QR via `segno`), counts only |
| Donor alert when a size is short | per-bag watch; alert shows on the bag page. No email/SMS/push is sent |
| "Nhận áo / Đổi cỡ" | pickup by single-use code at the desk; swap from the ticket or the desk keeps the waiting time and frees the shirt for the next person |
| Every handover stores quantity, time, who confirmed | `ClosetRequest.collected_at/handled_by`, `ClosetItem.status` |
| "1 trong 5 bạn đã nhận được áo đúng cỡ", optional follow-up | board `fit` line; follow-up is voluntary and shown only as an aggregate |
| Names and schedules kept private | public pages and JSON never include them; desk (staff) only |

Demo tooling: `python manage.py seed_closet_demo` (5 students waiting for M, one uncounted bag of 3 M + 5 L) and `reset_closet_demo --yes`. Both touch only rows flagged `demo`; seeding is refused on Render unless `ALLOW_DEMO_DATA=1`.

Limits worth stating on stage: allocation runs per request and per desk action (no background job), so an expired hold is released the next time anyone opens the board, a ticket or the desk; donor alerts are in-page only; the pitch's "need a real club's data first" step is not something code can do.
