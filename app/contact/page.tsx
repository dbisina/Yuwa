import ContactForm from "@/components/ContactForm";
import BookLink from "@/components/BookLink";
import { site } from "@/content/site";
import { meta } from "@/lib/seo";

export const metadata = meta("Contact", "Contact Yuwa Hair World in Adelaide, or book an appointment online.", "/contact");

export default function Contact() {
  const socials = Object.entries(site.social).filter(([, v]) => v) as [string, string][];
  return (
    <div className="mx-auto max-w-[1500px] px-5 pt-36 md:px-10">
      <p className="label text-rose">Contact</p>
      <h1 className="display mt-4 text-[clamp(3.4rem,11vw,10rem)]">Say <em>hello</em></h1>
      <div className="mt-16 grid gap-16 md:grid-cols-12">
        <div className="space-y-10 md:col-span-5">
          <div><p className="label text-rose">Studio</p><p className="mt-2">{site.address ? `${site.address.street}, ${site.address.suburb} ${site.address.postcode}` : site.addressNote}</p></div>
          <div><p className="label text-rose">Phone &amp; email</p>
            <p className="mt-2">{site.phone ? <a href={`tel:${site.phone}`}>{site.phone}</a> : "Phone to be confirmed."}</p>
            <p>{site.email ? <a href={`mailto:${site.email}`}>{site.email}</a> : "Email to be confirmed. Use the form."}</p></div>
          <div><p className="label text-rose">Opening hours</p>
            {site.hours ? <ul className="mt-2">{site.hours.map((h) => <li key={h.day}>{h.day}: {h.time}</li>)}</ul> : <p className="mt-2">Available times are shown live on the booking calendar.</p>}</div>
          {socials.length > 0 && <div><p className="label text-rose">Social</p>{socials.map(([k, v]) => <a key={k} href={v} rel="noopener" className="link-u mr-5 capitalize">{k}</a>)}</div>}
          <div className="space-y-3"><p className="text-muted">Unsure where to start? The 15-minute consultation is complimentary.</p><BookLink id={59433565} variant="ghost">Free consultation</BookLink> <BookLink>Book appointment</BookLink></div>
        </div>
        <div className="md:col-span-6 md:col-start-7"><ContactForm /></div>
      </div>
      <section className="mt-24" aria-label="Map">
        {site.mapQuery ? (
          <iframe title="Map to Yuwa Hair World" className="h-[420px] w-full border-0" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&output=embed`} />
        ) : (
          <div className="tone-blush flex h-64 items-center justify-center px-6 text-center"><p className="label">Map appears here once the studio address is confirmed in content/site.ts</p></div>
        )}
      </section>
    </div>
  );
}
