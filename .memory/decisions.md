# Decisions (append only)

## 2026-11-25 Brand and design
Pink leads; butter is the only outside accent. Story headlines in Fraunces, shouted headings in League Gothic, body in Figtree. References: myrendezvous.ca, drinksanzo.com, shopfunner.com. Logo (Y braid) is a proposal pending owner confirmation.

## 2026-11-25 Fees (owner of the request chose these)
$30 AUD booking fee on paid services, off the price; free consultation exempt. Cancel 48h or more ahead: refunded. Later or no-show: kept as the cancellation fee. Card via Stripe. One online reschedule, 48h or more ahead.

## 2026-11-25 Added by the assistant, to confirm with Yuwa
Studio-initiated cancellation means full refund or a new time. No late-arrival rule. Planned app features list in `content/story.ts`.

## 2026-11-25 Architecture
One booking diary behind the website API; the app is a client of it. No accounts: a per-booking secret key grants changes.

## 2026-11-29 CRM (owner of the request chose these)
One server with a disk (SQLite and photo files). Owner plus stylist logins, each with own hours and days off. Clients may
pay the fee or the full price online. Pages: words and photos editable, layouts fixed (no page builder).

## 2026-11-29 Added by the assistant, to confirm with Yuwa
Late cancel or no-show on a full payment keeps only the fee and refunds the rest. Only owners refund, edit content and
see reports; recording in-person money is a per-stylist switch. Stylists can't cancel a booking holding a payment.
Replaces the earlier "chairs" and "blocked dates" settings with per-person hours and time off.

## 2026-11-29 Staff app (owner of the request chose these)
A separate native phone app (`Yuwa-studio`). Record and refund, plus card payment by QR code or link. In-app alerts only.
Assistant's rule, to confirm: money taken by link must be refunded before a booking is cancelled, and blocks online cancel.
