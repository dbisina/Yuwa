# Session state: Yuwa website and CRM (saved 2026-11-29)

## Intent
Booking site and studio CRM for Yuwa Hair World (Adelaide): pink, story-led, photo-rich. The CRM runs the website and the mobile app.

## Layout
See the code map in `README.md`. Editable content: `content/model.ts` (defaults) + `content/schema.ts` (editor and checks),
saved in SQLite (`data/yuwa.db`), served by `lib/content.ts` and `/api/content`. CRM: `app/admin`, `components/crm`,
`lib/crm.ts`. Public pages: `app/(site)`. App in `../Yuwa-app`.

## State
- 2026-11-29: CRM built (staff sign-in, per-stylist diary, bookings, clients, payments incl. full online payment,
  photo library, page editor, messages). Uncommitted.
- Checks that day: type check, production build, 36 tests (`npm test`), browser pass on public booking and main CRM screens.
- Not verified: real Stripe, real email, a deployed host, uploading through the browser file dialog, a real phone.

## Rules
- Invent no business facts: address, phone, founder story, testimonials stay placeholders until supplied.
- Photos are Unsplash references and are labelled as such.
- Never test against `data/`: use `YUWA_DATA_DIR` pointing somewhere temporary. Never delete `data/` without checking.
- A new editable field needs both `content/model.ts` and `content/schema.ts`; then `npm run sync` in the app.

## Next
1. Stripe account and keys, `SITE_URL`, `ADMIN_TOKEN` (owner adds them; never in chat or git).
2. Choose a host with a persistent disk; set up backups of the data folder.
3. In the CRM: real hours, business details, own photos; legal name and ABN, review, then untick draft.
4. Email (`RESEND_API_KEY`), request limits on booking, password reset by email.

## 2026-11-29 later
Staff phone app added in `../Yuwa-studio`; server gained app sign-in and card payment links (42 tests pass).
`next.config.mjs` allows this computer's network addresses in development so phones can use test payment pages.
The user created their owner account in the real `data/` folder.
