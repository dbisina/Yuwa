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
- API: `GET /api/availability?service=ID`, `POST /api/bookings` (re-checks the slot atomically, so double-booking is rejected with 409).
- Storage: `data/bookings.json` via `lib/store.ts`. Fine on a single Node server. On serverless hosting, swap that one file for a database.
- Owner view: `/admin` (noindex). Set `ADMIN_TOKEN`, enter it on the page to list and cancel bookings.
- Email: set `RESEND_API_KEY`, `CONTACT_TO` (owner) and optionally `CONTACT_FROM` to send a confirmation to the customer and a notification to the owner. Without them bookings are still saved and the customer sees their reference on screen.
- **Not built, by design:** online payment. Needs a decision (deposit? full? Stripe?). The UI says final price and payment are confirmed by Yuwa.
- Not built yet: customer self-service cancel/reschedule, reminders, public-holiday 15% surcharge calculation (shown as a note).

## Editing content
| File | What it controls |
|---|---|
| `content/site.ts` | Address, phone, email, socials, map |
| `content/services.ts` | Services, prices, durations, prep/aftercare |
| `content/booking.ts` | Opening hours and booking rules |
| `content/work.ts`, `content/images.ts` | Portfolio and image credits |
| `content/journal.ts` | Articles (`draft: false` to index) |

Service data was copied from the previous booking page on 2026-11-24; confirm prices before launch.

## Imagery
All photos in `public/ref/` are **Unsplash reference images, not Yuwa's work** (credited on the site). Replace with real photography: put files in `public/work/`, update `content/work.ts` / `content/images.ts`, remove the credits.

## Still needed from the owner
Studio address, phone, email, real opening hours, socials, domain, founder story/team, aftercare copy, genuine testimonials (section hidden until they exist), and bridal confirmation (no page until confirmed).
