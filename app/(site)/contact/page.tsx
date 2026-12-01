import PageHead from "@/components/PageHead";
import ContactForm from "@/components/ContactForm";
import BookLink from "@/components/BookLink";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export async function generateMetadata() {
  const { contact } = await getContent();
  return meta(contact.seoTitle, contact.seoDescription, "/contact");
}

export default async function Contact() {
  const { site, contact: p, book } = await getContent();
  const socials = Object.entries(site.social).filter(([, v]) => v) as [string, string][];
  return (
    <>
    <PageHead kicker={p.kicker} title={<>{p.title.before} <em>{p.title.accent}</em></>}>{p.intro && <p>{p.intro}</p>}</PageHead>
    <div className="mx-auto max-w-[1500px] px-5 md:px-10">
      <div className="mt-16 grid gap-16 md:grid-cols-12">
        <div className="space-y-10 md:col-span-5">
          <div><p className="label text-rose">Studio</p><p className="mt-2">{site.address ? `${site.address.street}, ${site.address.suburb} ${site.address.postcode}` : site.addressNote}</p></div>
          <div><p className="label text-rose">Phone &amp; email</p>
            <p className="mt-2">{site.phone ? <a href={`tel:${site.phone}`}>{site.phone}</a> : "Phone to be confirmed."}</p>
            <p>{site.email ? <a href={`mailto:${site.email}`}>{site.email}</a> : "Email to be confirmed. Use the form."}</p></div>
          <div><p className="label text-rose">Opening hours</p>
            {site.hours ? <ul className="mt-2">{site.hours.map((h) => <li key={h.day}>{h.day}: {h.time}</li>)}</ul> : <p className="mt-2">Available times are shown live on the booking calendar.</p>}</div>
          {socials.length > 0 && <div><p className="label text-rose">Social</p>{socials.map(([k, v]) => <a key={k} href={v} rel="noopener" className="link-u mr-5 capitalize">{k}</a>)}</div>}
          <div className="space-y-3"><p className="text-muted">{p.consultText}</p><BookLink id={book.consultServiceId} variant="ghost">Free consultation</BookLink> <BookLink>Book appointment</BookLink></div>
        </div>
        <div className="md:col-span-6 md:col-start-7"><ContactForm /></div>
      </div>
      <section className="mt-24" aria-label="Map">
        {site.mapQuery ? (
          <iframe title={`Map to ${site.name}`} className="h-[420px] w-full border-0" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&output=embed`} />
        ) : (
          <div className="tone-blush flex h-64 items-center justify-center px-6 text-center"><p className="label">A map appears here once the studio address is confirmed</p></div>
        )}
      </section>
    </div>
    </>
  );
}
