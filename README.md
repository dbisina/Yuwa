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
| `YUWA_DATA_DIR` | Persistent directory for photos, the setup key file and the SQLite database when PostgreSQL is disabled. |
| `YUWA_BOOKING_DATABASE_URL` | Private PostgreSQL connection URL. Without it, the booking service uses its local SQLite database. |
| `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | Booking and enquiry emails. |

Put them in `.env.local` (git-ignored) or the host's settings. Without a Stripe key, local development uses a pretend
payment page (`/pay/test`); production refuses paid bookings.

## Hosting
Run the Node server with HTTPS and a persistent disk for uploads. With SQLite, run one copy.

GitHub Actions verifies and publishes the booking container to
`ghcr.io/dbisina/yuwa-booking:<commit-sha>`. In Coolify, route HTTPS to port 3000,
set `SITE_URL` to the public HTTPS origin, and mount a persistent volume at
`/var/lib/yuwa` writable by UID 1000. Use a separate volume for each environment.
Probe `/api/content` before promoting an image. Keep the last healthy image
SHA so Coolify can redeploy it with the same volume.

### Prepare the booking PostgreSQL runtime

Give each environment its own database, user and private network destination. Keep the PostgreSQL port
unpublished. Set `YUWA_BOOKING_DATABASE_URL` only after preparing the schema and access. Use a runtime role
with schema usage and read/write access to the booking tables. Use a separate operator role for schema creation
and import. The application uses up to five PostgreSQL connections per process.

For a fresh installation, apply `migrations/postgres/001-booking.sql` and then `migrations/postgres/002-waitlist.sql`, each with `psql --single-transaction --set ON_ERROR_STOP=1`. For an existing installation, apply migration 002 before deploying the waitlist endpoints.
For an existing SQLite installation, use the importer below to create and verify the schema.

Use an SQLite backup made with SQLite's backup API or `VACUUM INTO`, or a
consistent snapshot of the stopped service's data volume. Resolve any pending
`bookings.json` legacy import on the source before taking the final snapshot.

Run `npm run bookings:import-postgres -- /path/to/yuwa.db` to validate the
snapshot and count its rows. Set `YUWA_BOOKING_IMPORT_DATABASE_URL` in the
process environment and append `--apply` to import into a fresh PostgreSQL
database. The command creates the `yuwa_booking` schema, verifies row counts
and checksums within one transaction, and refuses to overwrite that schema.
This copies and verifies the data. The runtime switches when the deployment sets `YUWA_BOOKING_DATABASE_URL`.

Before a runtime cutover, quiesce booking writes, reconcile in-flight Stripe
checkouts, and retain the SQLite snapshot and uploads separately. Once the
PostgreSQL app accepts writes, reconcile those writes before switching back.

Run `npm test` for SQLite, and rerun it with `YUWA_TEST_BOOKING_POSTGRES_URL` set to a disposable PostgreSQL
database initialized with the migration. The test suite writes synthetic bookings and mock payment records to that database.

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
