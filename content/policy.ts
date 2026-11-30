// Starting fees and change rules. The owner changes them in the CRM (Settings); the server enforces the saved values.
export const policy = {
  bookingFee: 30, // AUD, paid online to confirm; comes off the service price
  freeChangeHours: 48, // refund and online reschedule need at least this much notice
  onlineReschedules: 1,
  holdMinutes: 31, // how long an unpaid slot is held (the card checkout allows no less than 30)
  version: "2026-11-29", // starting terms version; the CRM sets a new one when the terms change
};
