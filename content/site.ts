// Single source of truth for business facts. Edit here; nothing below is invented.
// `null` = not yet verified -> the UI hides it or shows a clear placeholder.
export type Site = {
  name: string; short: string; url: string; city: string; region: string; country: string;
  address: null | { street: string; suburb: string; postcode: string }; addressNote: string;
  phone: string | null; email: string | null; hours: null | { day: string; time: string }[];
  social: { instagram: string | null; facebook: string | null; tiktok: string | null }; mapQuery: string | null;
};
export const site: Site = {
  name: "Yuwa Hair World",
  short: "Yuwa",
  url: "https://yuwahairworld.com.au", // TODO confirm production domain
  city: "Adelaide",
  region: "SA",
  country: "AU",
  // Needs owner confirmation before it is published as the address (two different suburbs appear in old listings).
  address: null,
  addressNote: "Studio address to be confirmed. Your exact location is shared when you book.",
  phone: null,
  email: "yuwahairworld@gmail.com",
  hours: null,
  social: { instagram: null, facebook: null, tiktok: null },
  mapQuery: null,
};

/** Our own booking flow. Passing a service id preselects it and skips straight to date & time. */
export const bookUrl = (serviceId?: number) => (serviceId ? `/book?service=${serviceId}` : "/book");
