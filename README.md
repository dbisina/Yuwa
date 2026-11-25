# Yuwa Hair World - website (DeusX)

Next.js 16 · TypeScript · Tailwind 4 · Framer Motion · Lenis.

```
npm run dev     # http://localhost:3000
npm run build
```

## Our own booking system
- `/book` is the full flow: service, live availability calendar, details, confirmation. `/book?service=ID` preselects a service (every "Book" button uses this).
- Rules live in `content/booking.ts`: weekly hours, slot step, minimum notice, horizon, days off, number of chairs.
  **The hours there are placeholders (Mon-Sat 9-5). Set Yuwa's real hours and flip `hoursAreConfirmed`.**
- Fees live in `content/policy.ts`: $30 booking fee, refunded if cancelled 48 hours or more before, one online reschedule.
  Terms and privacy text: `content/legal.ts` (**draft**: add legal name, ABN, contacts; get a legal review; set `legalIsDraft = false`).
- API: `GET /api/availability?service=ID`, `POST /api/bookings`, `GET|POST /api/manage/REF` (header `x-booking-token`).
- Customers manage a booking at `/manage/REF?t=KEY` (shown after booking and emailed when email is on).
- Storage: `data/bookings.json` via `lib/store.ts`. Fine on a single Node server. On serverless hosting, swap that one file for a database.
- Owner view: `/admin` (noindex). Set `ADMIN_TOKEN`. Cancel with refund, cancel keeping the fee (no-show), retry a failed refund.
- Email: set `RESEND_API_KEY`, `CONTACT_TO` (owner) and optionally `CONTACT_FROM`.

### Payments (Stripe)
| Variable | Purpose |
|---|---|
| `STRIPE_SECRET_KEY` | Turns on real card payments. Start with a test key (`sk_test_...`). |
| `STRIPE_WEBHOOK_SECRET` | From a Stripe webhook to `/api/stripe/webhook` (`checkout.session.completed`, `checkout.session.expired`). |
| `SITE_URL` | The public address, used for payment return links and emails. **Required in production.** |

Put them in `.env.local` (git-ignored). Without a key, local development uses a pretend payment page (`/pay/test`);
production refuses paid bookings.

- Not built yet: reminders from the server, public-holiday 15% surcharge calculation (shown as a note), rate limiting
  (add it at the host before launch), emailing a lost manage link.

## Editing content
| File | What it controls |
|---|---|
| `content/site.ts` | Address, phone, email, socials, map |
| `content/services.ts` | Services, prices, durations, prep/aftercare |
| `content/booking.ts` | Opening hours and booking rules |
| `content/work.ts`, `content/images.ts` | Portfolio and image credits |
| `content/story.ts` | Story chapters and planned app features (confirm with owner) |
| `content/journal.ts` | Articles (`draft: false` to index) |

Service data was copied from the previous booking page on 2026-11-24; confirm prices before launch.

## Imagery
All photos (`public/ref/` plus the hotlinked `images.unsplash.com` entries in `content/images.ts`) are **Unsplash reference images, not Yuwa's work** (credited on `/work`). Replace with real photography: put files in `public/work/`, update `content/work.ts` / `content/images.ts`, remove the credits.

## Still needed from the owner
Studio address, phone, email, real opening hours, socials, domain, founder story/team, aftercare copy, genuine testimonials (section hidden until they exist), and bridal confirmation (no page until confirmed).
