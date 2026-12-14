// Org facts, nav and footer. Single source for every page.
export const site = {
  name: "Ontum",
  url: "https://www.ontum.co",
  email: "info@ontum.co",
  address: "16A Industrial Suburb, Tumkur Road, Yeshwantpur, Bangalore 560022",
  legalName: "Ontum Education Private Limited",
  alternateName: "Ontum Education",
  foundingDate: "2021-03-17", // incorporated 17 Mar 2021, Karnataka. No CIN on the site (not supplied for publication).
  addressParts: { streetAddress: "16A Industrial Suburb, Tumkur Road, Yeshwantpur", addressLocality: "Bangalore", addressRegion: "Karnataka", postalCode: "560022", addressCountry: "IN" },
  sameAs: [
    "https://www.instagram.com/ontumeducation",
    "https://www.facebook.com/people/Ontum-Education/100067976447054",
    "https://www.linkedin.com/company/ontum-education",
    "https://www.youtube.com/channel/UCEjVGfVGeSdbEVNFrr0-Jfw",
  ],
  // Exact wording, ONTUM-WEBSITE-PLAN section 6, decision 12. A test compares the built About page to these.
  vision: "Everyone belongs in the community of learning, whether or not the internet reaches them.",
  mission: "We build technology that brings the disconnected into the community of learning, and shows the people who fund it what changed.",
  nameLine: "Kul comes from the Sanskrit for 'to include'.",
  team: [
    // Bios and headshots: ELEVATE 2026 v2 deck, slides 7 and 8 (user, 2026-12-10).
    { name: "Arjun Agarwal", role: "CEO", photo: "team-arjun", bio: "Bachelor's and Master's from Stanford. Leads vision, strategy and partnerships with government, NGO and CSR partners. Previously led software teams in the US and India." },
    { name: "Stuti Agarwal", role: "COO", photo: "team-stuti", bio: "Bachelor's and Master's from Columbia University. Runs daily operations, project delivery and stakeholder coordination. Previously in waste management and environmental consulting at Drishti, Goa." },
    { name: "Nissim D'Silva", role: "CTO", photo: "team-nissim", bio: "Bachelor's from VTU, Karnataka. Leads technology and product for Ontum's platforms, including the content box, mobile apps and analytics. Previously at Slang Labs." },
  ],
  plausibleDomain: import.meta.env.PUBLIC_PLAUSIBLE_DOMAIN as string | undefined,
  plausibleSrc: "https://analytics.stage.ontum.co/js/script.js",
  noindex: import.meta.env.PUBLIC_NOINDEX === "1",
};

// Pages that exist. Nav and footer links to anything else are hidden, not 404.
// Add a path here in the phase that builds it.
const built = new Set(["/", "/kul", "/onboardai", "/kavach", "/kavach/financeshield", "/content-services", "/schools", "/ngos", "/about",
  "/deployments", "/deployments/jinja-uganda", "/deployments/kenya-fcdc", "/deployments/drishti-goa", "/deployments/kosh",
  "/compare", "/compare/kolibri", "/compare/rachel", "/compare/internet-in-a-box",
  "/blog", "/blog/when-the-internet-isnt-an-option", "/blog/why-an-edtech-startup-wants-better-classrooms", "/blog/principals-with-principles", "/blog/lost-in-instructions", "/contact", "/privacy", "/products"]);

const nav = [
  { href: "/products", label: "Products" },
  { href: "/schools", label: "Schools" },
  { href: "/ngos", label: "NGOs & funders" },
  { href: "/deployments", label: "Deployments" },
  { href: "/about", label: "About" },
];
export const headerLinks = nav.filter((l) => built.has(l.href));

export const brandHref = "/";

// Primary CTA is "Talk to us" -> /contact.
export const cta = { label: "Talk to us", href: built.has("/contact") ? "/contact" : `mailto:${site.email}` };

const footer = [
  { title: "Products", links: [{ href: "/products", label: "All products" }, { href: "/kul", label: "Kul" }, { href: "/onboardai", label: "OnBoardAI" }, { href: "/kavach", label: "Kavach" }, { href: "/kavach/financeshield", label: "FinanceShield" }, { href: "/content-services", label: "Content services" }] },
  { title: "Who it's for", links: [{ href: "/schools", label: "Schools" }, { href: "/ngos", label: "NGOs & funders" }, { href: "/ngos#knowledge-centres", label: "Knowledge centres" }] },
  { title: "Proof", links: [{ href: "/deployments", label: "Deployments" }, { href: "/compare", label: "Compare" }, { href: "/blog", label: "Blog" }] },
  { title: "Company", links: [{ href: "/about", label: "About" }, { href: cta.href, label: cta.href.startsWith("mailto:") ? site.email : "Contact" }, { href: "/privacy", label: "Privacy" }] },
];
export const footerColumns = footer
  .map((c) => ({ ...c, links: c.links.filter((l) => !l.href.startsWith("/") || built.has(l.href.split("#")[0])) }))
  .filter((c) => c.links.length);
