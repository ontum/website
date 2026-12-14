import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const item = z.object({ title: z.string(), text: z.string(), href: z.string().optional(), image: z.string().optional(), icon: z.string().optional(), tone: z.enum(["sky", "indigo", "mint", "sand", "lav", "paper"]).optional() }); // image: photo tile, id in src/data/images.json; icon: Phosphor regular name; tone: tile colour, one per product on /products (src/components/Tiles.astro)

// Contract for every page's copy. Studio will later write files that match these schemas.
// One file per page; `path` is the URL. `ld` picks the page's structured-data type (src/data/schema.ts).
const pages = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/pages" }),
  schema: z.object({
    path: z.string().regex(/^\/[a-z-/]*$/),
    crumb: z.string().optional(), // short name for breadcrumbs; omitted on Home
    parent: z.array(z.object({ name: z.string(), path: z.string() })).default([]), // breadcrumb trail between Home and this page
    ld: z.enum(["home", "about", "kul", "onboardai", "kavach", "service", "page"]),
    list: z.enum(["deployments", "compare", "blog"]).optional(), // index pages: list that collection after the hero
    title: z.string().max(60),
    description: z.string().max(155),
    image: z.string().optional(), // hero photo: id in src/data/images.json
    imageBelow: z.boolean().default(false), // hero image under the hero, not beside it (src/components/PageHero.astro)
    heroConnect: z.boolean().default(false), // the Kul connectivity scene full width under the hero (src/components/Connect.astro)
    shortTitle: z.string().default("In short"), // h2 over the answer paragraph
    h1: z.string(),
    h1Mark: z.string().optional(),
    lede: z.string(),
    answer: z.string(), // answer-first paragraph, 40-60 words
    secondary: z.object({ label: z.string(), href: z.string() }).optional(),
    price: z.object({ label: z.string(), value: z.string(), note: z.string() }).optional(),
    media: z.array(z.enum(["tour", "connect", "map"])).default([]), // Kul tour video, the connectivity scene and the deployments map, after the cards (src/components/{Tour,Connect,DeployMap}.astro)
    cardsTitle: z.string().optional(),
    cards: z.array(item).default([]),
    stepsTitle: z.string().default("How it works"),
    steps: z.array(item).default([]),
    featuresTitle: z.string().default("What you get"),
    features: z.array(item).default([]),
    moreTitle: z.string().optional(), // h2 over the Markdown body
    cites: z.array(z.string()).default([]), // research-doc "path:line" or "path:a-b" behind every number or named claim (test/claims.mjs citeLint)
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
});

// Proof pages. `sources` cites the research doc lines (or vendor URLs) behind the copy; required so unsourced pages cannot build.
const stat = z.object({ label: z.string(), value: z.string() });
const deployments = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/deployments" }),
  schema: z.object({
    crumb: z.string(),
    title: z.string().max(60),
    description: z.string().max(155),
    h1: z.string(),
    h1Mark: z.string().optional(),
    lede: z.string(),
    answer: z.string(), // 40-60 words
    card: z.string(), // one line for the index
    photos: z.array(z.string()).default([]), // ids in src/data/images.json; the first is the hero, the rest form the gallery
    place: z.object({ name: z.string(), country: z.string(), lat: z.number().optional(), lng: z.number().optional() }),
    product: z.enum(["kul", "kosh"]).default("kul"), // marker colour on the map (src/components/DeployMap.astro)
    sites: z.array(z.object({ name: z.string(), lat: z.number(), lng: z.number() })).default([]), // more map dots for this entry, besides place
    partners: z.array(z.string()).default([]), // named as text; logos only with logoApproved
    period: z.string().optional(),
    updated: z.string(), // ISO date, dateModified
    stats: z.array(stat).default([]),
    // consent:false quotes are kept here for when consent lands and never render (src/data/proof.ts)
    quotes: z.array(z.object({ text: z.string(), name: z.string(), role: z.string().optional(), org: z.string().optional(), consent: z.boolean() })).default([]),
    logoApproved: z.boolean().default(false),
    // Pages that tell more than one story: each half shows only once confirmed:true AND confirmedBy/confirmedAt are recorded.
    halves: z.array(z.object({ key: z.string(), title: z.string(), text: z.string(), stats: z.array(stat).default([]), confirmed: z.boolean(), confirmedBy: z.string().optional(), confirmedAt: z.string().optional(), confirmedNote: z.string().optional() })).default([]),
    sources: z.array(z.string()).min(1),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(), // the author's headline, shown as the h1
    metaTitle: z.string().max(60).optional(), // <title> when the headline is too long for search results
    description: z.string().max(155),
    date: z.string(),
    updated: z.string().optional(),
    author: z.string(),
    oldUrl: z.string().optional(),
    cover: z.string().optional(), // id in src/data/images.json; source and consent live there
  }),
});

// Compare pages: every competitor fact carries the vendor URL it was read from; `accessed` is when.
const compare = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/compare" }),
  schema: z.object({
    title: z.string().max(60),
    description: z.string().max(155),
    crumb: z.string(),
    h1: z.string(),
    h1Mark: z.string().optional(),
    lede: z.string(),
    answer: z.string(), // 40-60 words
    card: z.string(),
    vendor: z.string(),
    accessed: z.string(),
    rows: z.array(z.object({ aspect: z.string(), kul: z.string(), other: z.string(), kulSrc: z.string(), otherSrc: z.string().url() })).min(1),
    kulWhen: z.array(z.string()),
    otherWhen: z.array(z.string()),
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
});

export const collections = { pages, deployments, blog, compare };
