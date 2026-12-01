# Yuwa Hair World - website, booking system and CRM (DeusX)

Next.js 16 · TypeScript · Tailwind 4 · Framer Motion · Lenis · SQLite (built into Node). **Needs Node 24 or newer.**

```
npm run dev        # http://localhost:3000, CRM at /admin
npm run build
npm start
npm test           # booking, payment and CRM tests against a stand-in Stripe
npm run typecheck
```

## One system for website, app and studio
The website serves the public pages, the booking API the customer app (`../Yuwa-app`) uses, the CRM at `/admin`, and the
staff phone app (`../Yuwa-studio`).
Everything is stored in the **data folder** (`data/`, or `YUWA_DATA_DIR`): `yuwa.db` plus `uploads/`.
It is git-ignored. **Back it up**: it holds bookings, clients, payments, staff logins, edits and photos.

## First sign-in
1. Start the site and open `/admin`.
2. The setup key is in `data/setup-key.txt` (or is `ADMIN_TOKEN` if you set that; set it in production).
3. Create the owner account. Add stylists under **Team & hours**.

## What the CRM does
| Screen | Does |
|---|---|
| Today | Today's and coming appointments, takings, unmarked visits, failed refunds, launch checklist |
| Calendar | Seven days, or one day with a column per stylist |
| Bookings | Search; add phone and walk-in bookings; move, cancel, mark completed or no-show; notes |
| Clients | History, spend, notes and tags; erase personal details on request |
| Payments | Online and in-person money, refunds, totals by type and method, spreadsheet download |
| Team & hours | Accounts, each person's hours and services, days off and studio closures |
| Website & app | Every page's words and photos, services and prices, lookbook, journal, business details, booking rules and fees, terms |
| Photos | Upload (resized, location data removed), describe, delete |
| Messages | Contact form inbox |

**Roles.** Owners can do everything. Stylists see their own appointments and clients, their hours and days off. They can
record in-person payments only if the owner allows it, and can't refund, edit content or see reports.

Page layouts are fixed; words, photos and lists are editable. Changes show on the website at once and in the app the next
time it opens. `{fee}`, `{hours}` and `{reschedules}` in any text fill in from the booking rules.

## Booking and money rules
- A time is offered only when a stylist who does that service is working and free. Before any account exists, the studio
  counts as one chair on the default hours (**placeholders: Mon-Sat 9-5**).
- Clients pay the booking fee ($30 by default) or, if switched on, the full price.
- Cancel with enough notice (48 hours): everything paid online is refunded. Later or no-show: only the fee is kept.
- Each booking keeps the fee and rules it was made under, even if they change later.
- Studio bookings take no online payment; record what is paid in person on the booking.
- From the staff app a client can also pay by QR code or link (Stripe Checkout). A booking holding such a payment is
  cancelled only after it is refunded (or the owner keeps everything), and not online by the client.

## Payments (Stripe)
| Variable | Purpose |
|---|---|
| `STRIPE_SECRET_KEY` | Turns on real card payments. Start with a test key (`sk_test_...`). |
| `STRIPE_WEBHOOK_SECRET` | From a Stripe webhook to `/api/stripe/webhook` (`checkout.session.completed`, `checkout.session.expired`). |
| `SITE_URL` | The public address, used for payment return links, emails and sign-in protection. **Required in production.** |
| `ADMIN_TOKEN` | Setup key for the first owner account. |
| `YUWA_DATA_DIR` | Where the database and photos live. Point it at the host's persistent disk. |
| `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | Booking and enquiry emails. |

Put them in `.env.local` (git-ignored) or the host's settings. Without a Stripe key, local development uses a pretend
payment page (`/pay/test`); production refuses paid bookings.

## Hosting
One Node server with a persistent disk (Railway, Render, a VPS): `npm ci && npm run build && npm start`, with HTTPS in
front. Serverless hosts such as Vercel will **not** work as is, because the database and photos are files. Run one copy.

GitHub Actions verifies and publishes the booking container to
`ghcr.io/dbisina/yuwa-booking:<commit-sha>`. In Coolify, route HTTPS to port 3000,
set `SITE_URL` to the public HTTPS origin, and mount a persistent volume at
`/var/lib/yuwa` writable by UID 1000. Use a separate volume for each environment.
Probe `/api/content` before promoting an image. Keep the last healthy image
SHA so Coolify can redeploy it with the same volume.

### Rehearse the booking PostgreSQL import

Use an SQLite backup made with SQLite's backup API or `VACUUM INTO`, or a
consistent snapshot of the stopped service's data volume. Resolve any pending
`bookings.json` legacy import on the source before taking the final snapshot.

Run `npm run bookings:import-postgres -- /path/to/yuwa.db` to validate the
snapshot and count its rows. Set `YUWA_BOOKING_IMPORT_DATABASE_URL` in the
process environment and append `--apply` to import into a fresh PostgreSQL
database. The command creates the `yuwa_booking` schema, verifies row counts
and checksums within one transaction, and refuses to overwrite that schema.
This is a data copy. The booking app still reads SQLite.

Before a runtime cutover, quiesce booking writes, reconcile in-flight Stripe
checkouts, and retain the SQLite snapshot and uploads separately. Once the
PostgreSQL app accepts writes, reconcile those writes before switching back.

## Public API (used by the app)
`GET /api/content`, `GET /api/availability?service=ID`, `POST /api/bookings`, `GET|POST /api/manage/REF`
(header `x-booking-token`). Staff API: `/api/crm/...` (`lib/crm.ts`): cookie sign-in for the web, or header `x-yuwa-app: studio` with
`Authorization: Bearer <key>` for the phone app.

## Code map
| Path | Holds |
|---|---|
| `content/model.ts` | Every editable document and its starting value (the other `content/` files feed it) |
| `content/schema.ts` | The editor's fields and the server's checks |
| `lib/booking-core.ts`, `lib/bookings.ts`, `lib/payments.ts` | Availability, booking lifecycle, Stripe |
| `lib/db.ts`, `lib/store.ts`, `lib/staff.ts`, `lib/auth.ts`, `lib/media.ts` | Storage, team, sign-in, photos |
| `app/(site)`, `app/admin`, `components/crm` | Public pages, CRM screens |

## Not built yet
Server-sent reminders, automatic public-holiday 15% surcharge (shown as a note), request limits on public booking
(add at the host), a "forgot password" email (the owner resets passwords; if the only owner is locked out, a developer
must reset it in the database), automatic backups, emailing a lost manage link.

## Imagery
Photos in `public/ref/` and the linked Unsplash entries are **reference images, not Yuwa's work** (credited on `/work`).
Upload real photography in the CRM and choose it on each page; credits and "reference photo" notes disappear as they go.

## Still needed from the owner
Stripe account, studio address, phone, email, real opening hours, socials, domain, legal business name and ABN, a legal
review of the terms, founder story and photo, aftercare copy.
