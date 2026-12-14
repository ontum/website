// schema.org builders shared by pages. One Organization node, referenced by @id everywhere else.
import { site } from "./site";

const ctx = "https://schema.org";
export const orgId = `${site.url}/#org`;
// Minimal node so @id never dangles on pages that do not emit the full Organization.
const orgRef = { "@type": "Organization", "@id": orgId, name: site.name, url: site.url };

export const organization = () => ({
  "@context": ctx,
  "@type": "Organization",
  "@id": orgId,
  name: site.name,
  legalName: site.legalName,
  alternateName: site.alternateName,
  url: site.url,
  logo: `${site.url}/logo.png`,
  foundingDate: site.foundingDate,
  address: { "@type": "PostalAddress", ...site.addressParts },
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: site.email },
  sameAs: site.sameAs,
});

export const website = () => ({ "@context": ctx, "@type": "WebSite", name: site.name, url: site.url, publisher: orgRef });

export const people = () => site.team.map((t) => ({
  "@context": ctx, "@type": "Person", name: t.name, jobTitle: t.role, worksFor: orgRef,
}));

export const breadcrumbs = (crumbs: { name: string; path: string }[]) => ({
  "@context": ctx,
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: site.url + c.path })),
});

export const faqPage = (faqs: { q: string; a: string }[]) => ({
  "@context": ctx,
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const softwareApp = (o: { name: string; description: string; path: string; type?: string; category: string; os?: string }) => ({
  "@context": ctx,
  "@type": o.type ?? "SoftwareApplication",
  name: o.name, description: o.description, url: site.url + o.path,
  applicationCategory: o.category, operatingSystem: o.os ?? "Android",
  publisher: orgRef,
});

export const service = (o: { name: string; description: string; path: string }) => ({
  "@context": ctx, "@type": "Service", name: o.name, description: o.description, url: site.url + o.path, provider: orgRef,
});

// Deployment page: an Article about a Place, naming partner Organizations (as text; logos need logoApproved).
export const deployment = (o: { title: string; description: string; path: string; updated: string; place: { name: string; country: string; lat?: number; lng?: number }; partners: string[]; image?: string }) => ({
  "@context": ctx, "@type": "Article", headline: o.title, description: o.description, url: site.url + o.path, ...(o.image ? { image: o.image } : {}),
  dateModified: o.updated, author: orgRef, publisher: orgRef,
  about: {
    "@type": "Place", name: o.place.name,
    address: { "@type": "PostalAddress", addressCountry: o.place.country },
    ...(o.place.lat !== undefined && o.place.lng !== undefined ? { geo: { "@type": "GeoCoordinates", latitude: o.place.lat, longitude: o.place.lng } } : {}),
  },
  ...(o.partners.length ? { mentions: o.partners.map((name) => ({ "@type": "Organization", name })) } : {}),
});

export const blogPosting = (o: { title: string; description: string; path: string; date: string; updated?: string; author: string; image?: string }) => ({
  "@context": ctx, "@type": "BlogPosting", headline: o.title, description: o.description, url: site.url + o.path, ...(o.image ? { image: o.image } : {}),
  datePublished: o.date, dateModified: o.updated ?? o.date,
  author: { "@type": "Person", name: o.author }, publisher: orgRef,
});

export const webPage = (o: { name: string; description: string; path: string }) => ({
  "@context": ctx, "@type": "WebPage", name: o.name, description: o.description, url: site.url + o.path, publisher: orgRef,
});
