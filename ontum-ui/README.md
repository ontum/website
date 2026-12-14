# @ontum/ui

Ontum brand tokens, self-hosted IBM Plex, and a small set of React components. The CSS is the contract: every component is a stateless function that maps props to `ot-` classes on semantic HTML (no hooks, no `'use client'`, no CSS-in-JS). Works in React 18 and 19, server components and static rendering. Non-React apps use the same stylesheet and write the same markup by hand (shown under each component).

## Install and use

```sh
pnpm add @ontum/ui@link:./ontum-ui   # not published; link or `pnpm pack`
```

```tsx
import "@ontum/ui/styles.css";            // tokens + fonts + components (fonts are bundled, no network)
import { Button, Heading, Mark } from "@ontum/ui";
```

`@ontum/ui/tokens.css` alone gives non-React apps the palette and semantic tokens. Per-component imports: `@ontum/ui/Button`.

Every component spreads `...rest` onto its root element and merges `className` (exception: `Field`, where `className` goes on the wrapper and native attributes go on the control).

## Theming

`:root` is light. Set `data-theme="dark"` on any element (usually `<html>`) to switch it and its descendants; `data-theme="light"` inside a dark parent restores light. The same proposed dark tokens also apply automatically under `prefers-color-scheme: dark` unless the root carries `data-theme="light"`. The dark palette is **proposed** (derived from the brand, not designer-approved); it only changes the semantic layer in `tokens.css`.

Section `tone="indigo"` and `Footer` are always an indigo band and re-map the semantic tokens locally, so any component reads correctly inside them.

## Tokens

Components use only the semantic layer. The raw `--ontum-*` palette is copied verbatim from `docs/Ontum Brand Showcase.html` (a test compares them).

| Token | Use |
|---|---|
| `--ontum-bg`, `--ontum-surface`, `--ontum-surface-sunk` | page, cards, wells |
| `--ontum-text`, `--ontum-text-2`, `--ontum-text-3` | body, secondary, tertiary text (`text-3` is AA-safe `#656a88`; raw `--ontum-ink-3 #8a8fa6` is for borders and icons only) |
| `--ontum-border`, `--ontum-border-soft`, `--ontum-border-strong` | dividers; control edges (>= 3:1) |
| `--ontum-accent`, `-hover`, `-soft`, `--ontum-on-accent` | interactive colour |
| `--ontum-heading` | titles |
| `--ontum-logo` | logo wordmark (`#110056` light, white dark) |
| `--ontum-mark`, `--ontum-mark-hover`, `--ontum-on-mark` | the yellow highlighter |
| `--ontum-{ok,warn,error,info,paused}-{bg,fg}` | status pairs |
| `--ontum-error-text` | error text on a surface |
| `--ontum-focus` | focus ring colour |
| `--ontum-radius-*`, `--ontum-shadow-card`, `--ontum-shadow-hero`, `--ontum-motion` | scales |
| `--ontum-font-sans`, `--ontum-font-mono` | IBM Plex |

Preview every component in both themes: `pnpm build`, then open `dist/preview.html` (serve `dist/` over http).

## Button

Button, or link styled as a button. Renders `<a>` when `href` is set (a disabled link gets `aria-disabled` and leaves the tab order).

| Prop | Type | Default |
|---|---|---|
| `variant` | `primary \| secondary \| ghost \| mark` | `primary` |
| `size` | `sm \| md \| lg` | `md` |
| `href` | `string` | none |

```tsx
<Button variant="mark" size="lg">Talk to us</Button>
```
```html
<button type="button" class="ot-btn ot-btn--mark ot-btn--lg">Talk to us</button>
```

## Badge

Status pill with a dot.

| Prop | Type | Default |
|---|---|---|
| `tone` | `neutral \| live \| warn \| error \| paused` | `neutral` |
| `dot` | `boolean` | `true` |

```tsx
<Badge tone="live">Live</Badge>
```
```html
<span class="ot-badge ot-badge--live"><span class="ot-badge__dot"></span>Live</span>
```

## Stat

Metric tile (`<dl>`): label, value, optional delta.

| Prop | Type | Default |
|---|---|---|
| `label`, `value` | `ReactNode` | required |
| `delta` | `ReactNode` | none |
| `tone` | `neutral \| good \| warn` | `neutral` |

```tsx
<Stat label="Hotspot host" value="1 phone" delta="0 internet needed" tone="good" />
```
```html
<dl class="ot-stat ot-stat--good"><dt class="ot-stat__label">Hotspot host</dt><dd class="ot-stat__value">1 phone</dd><dd class="ot-stat__delta">0 internet needed</dd></dl>
```

## Card

Surface with the brand shadow. With `href` the whole card is an `<a>` with a visible focus ring.

| Prop | Type | Default |
|---|---|---|
| `as` | `div \| article \| section` | `div` |
| `padding` | `sm \| md \| lg` | `md` |
| `href` | `string` | none |

```tsx
<Card as="article" padding="lg">Jinja, Uganda</Card>
```
```html
<article class="ot-card ot-card--lg">Jinja, Uganda</article>
```

## Section

Full-width page band with a centred container. `indigo` is the dark brand band.

| Prop | Type | Default |
|---|---|---|
| `tone` | `paper \| white \| indigo` | `paper` |
| `width` | `narrow \| default \| wide` | `default` |

```tsx
<Section tone="indigo" width="wide">...</Section>
```
```html
<section class="ot-section ot-section--indigo"><div class="ot-section__inner ot-section__inner--wide">...</div></section>
```

## Heading

Eyebrow, title and lede in a plain `<div>` (not `<header>`, so it never becomes a banner landmark). `id` and other rest props go on that wrapper `<div>`, not on the `<h*>`. `level` sets the outline (`h1`-`h4`); `size` sets how it looks. They are independent: a visually small `h1` is fine.

| Prop | Type | Default |
|---|---|---|
| `level` | `1 \| 2 \| 3 \| 4` | `2` |
| `size` | `hero \| display \| xl \| lg \| md` | `lg` |
| `eyebrow`, `lede` | `ReactNode` | none |

```tsx
<Heading level={1} size="display" eyebrow="Kul by Ontum" lede="A box that turns any classroom into a connected classroom.">
  Learning infrastructure that needs <Mark>no infrastructure</Mark>
</Heading>
```
```html
<div class="ot-heading ot-heading--display"><p class="ot-heading__eyebrow">Kul by Ontum</p><h1 class="ot-heading__title">Learning infrastructure that needs <mark class="ot-mark">no infrastructure</mark></h1><p class="ot-heading__lede">A box that turns any classroom into a connected classroom.</p></div>
```

## Hero

Split hero container. First child is the text column (usually a `Heading size="hero"`, the actions and a Stat); an optional second child is the media. Two columns from 900px (7fr / 5fr), stacked below, one child fills the width. Left aligned; never animate it (the media is the LCP).

```tsx
<Hero><div>{/* Heading, actions */}</div><img src="/a.jpg" alt="" /></Hero>
```
```html
<div class="ot-hero"><div>...</div><img src="/a.jpg" alt=""></div>
```

## Bento

A 4-column grid (one column under 900px) of `BentoTile`s. Spans must fill every cell. Tiles use the secondary palette with their own text colour, so they read the same in light and dark; the whole tile is one link when `href` is set.

```tsx
<Bento><BentoTile span="2x2" tone="sky" href="/kul" title="Kul"><p>One line.</p></BentoTile></Bento>
```

| Prop | Values |
|---|---|
| `span` | `1x1` (default), `2x1`, `1x2`, `2x2`, `3x1`, `4x1`, `3x2` |
| `tone` | `sky` (default), `indigo`, `mint`, `sand`, `lav`, `paper` |
| `title` | tile headline (an `h3`) |
| `href` | makes the whole tile a link |
| `media` | image, poster or canvas shown above the text |

## MediaFrame

Aspect-ratio box for a poster, video or canvas, so nothing shifts while media loads. Children (`picture`, `img`, `video`, `canvas`) fill the box and stack in source order; the optional caption sits under it. Use `ratioNarrow` when phones get a different crop.

```tsx
<MediaFrame ratio="16x9" ratioNarrow="4x5" caption="Kul box and its devices (render)"><picture>...</picture><video>...</video></MediaFrame>
```

| Prop | Values |
|---|---|
| `ratio` | `16x9` (default), `4x5`, `4x3`, `9x16` |
| `ratioNarrow` | same values; applies under 900px |
| `caption` | visible caption |
| `captionId` | id on the caption, for `aria-describedby` |

## Mark

The yellow highlighter, a real `<mark>`. No props.

```tsx
<Mark>no infrastructure</Mark>
```
```html
<mark class="ot-mark">no infrastructure</mark>
```

## Field

Labelled text input or textarea. `id` is required: it links the `<label>`, hint and error. An `error` sets `aria-invalid="true"` and is referenced from `aria-describedby`. Native attributes (`name`, `type`, `required`, `autoComplete`, `rows`, ...) and handlers go on the control and are typed for it (`multiline` selects the input or textarea typings). A caller `aria-describedby` is merged with the hint/error ids; `aria-invalid` is set when `error` is set, otherwise your value is kept.

| Prop | Type | Default |
|---|---|---|
| `id` | `string` | required |
| `label` | `ReactNode` | required |
| `hint`, `error` | `ReactNode` | none |
| `multiline` | `boolean` | `false` (input) |

```tsx
<Field id="email" label="Work email" type="email" hint="We reply within two working days." error="Enter a valid email." />
```
```html
<div class="ot-field"><label class="ot-field__label" for="email">Work email</label>
<input class="ot-field__control" id="email" type="email" aria-invalid="true" aria-describedby="email-hint email-error">
<p class="ot-field__hint" id="email-hint">We reply within two working days.</p>
<p class="ot-field__error" id="email-error">Enter a valid email.</p></div>
```

## Callout

Inline note (`<aside role="note">`).

| Prop | Type | Default |
|---|---|---|
| `tone` | `info \| ok \| warn \| error` | `info` |
| `title` | `ReactNode` | none |

```tsx
<Callout title="1 phone / 0 internet">One phone hosts the hotspot.</Callout>
```
```html
<aside role="note" class="ot-callout ot-callout--info"><p class="ot-callout__title">1 phone / 0 internet</p><div class="ot-callout__body">One phone hosts the hotspot.</div></aside>
```

## Quote

Testimonial: `<figure>`, `<blockquote>`, `<figcaption>`. The quote is children.

| Prop | Type | Default |
|---|---|---|
| `name` | `ReactNode` | required |
| `role`, `org` | `ReactNode` | none |

```tsx
<Quote name="Basilica Joy" org="St. Patrick Primary School, Jinja">It has made our work easy.</Quote>
```
```html
<figure class="ot-quote"><blockquote class="ot-quote__text">It has made our work easy.</blockquote><figcaption class="ot-quote__by"><strong class="ot-quote__name">Basilica Joy</strong><span class="ot-quote__who">St. Patrick Primary School, Jinja</span></figcaption></figure>
```

## Header

Site header with the logo, a `<nav aria-label>` and an optional CTA. Below 720px the links sit in a native `<details>` menu (no JS; Enter and Space toggle it); from 720px they show inline. The inline layout is only applied where `::details-content` is supported (`@supports`; Chrome 131+, Safari 18.4+, Firefox 143+). Elsewhere the Menu toggle stays visible and the dropdown is used at every width, so the links stay reachable.

| Prop | Type | Default |
|---|---|---|
| `links` | `{ href, label }[]` | required |
| `current` | `string` (href) | none; matching link gets `aria-current="page"` |
| `cta` | `ReactNode` | none |
| `brandHref` | `string` | `/` |
| `navLabel` | `string` | `Main` |

```tsx
<Header links={[{ href: "/kul", label: "Kul" }]} current="/kul" cta={<Button href="/contact" variant="mark" size="sm">Talk to us</Button>} />
```
```html
<header class="ot-header"><div class="ot-header__bar">
<a class="ot-logo" href="/"><svg class="ot-logo__img" viewBox="0 0 913 309" role="img" aria-label="Ontum">...</svg></a>
<nav class="ot-header__nav" aria-label="Main"><details class="ot-header__menu"><summary class="ot-header__summary">Menu</summary>
<ul class="ot-header__list"><li><a class="ot-header__link" href="/kul" aria-current="page">Kul</a></li></ul></details></nav>
<div class="ot-header__cta"><a class="ot-btn ot-btn--mark ot-btn--sm" href="/contact">Talk to us</a></div></div></header>
```

The logo is the `Logo` component inside an `.ot-logo` link.

## Footer

Indigo-band footer: logo, link columns (each titled with an `<h2>`), legal line.

| Prop | Type | Default |
|---|---|---|
| `columns` | `{ title, links: { href, label }[] }[]` | required |
| `legal` | `ReactNode` | none |
| `brandHref` | `string` | `/` |

```tsx
<Footer columns={[{ title: "Company", links: [{ href: "/about", label: "About Ontum" }] }]} legal="© Ontum Education Private Limited." />
```
```html
<footer class="ot-footer"><div class="ot-footer__inner"><a class="ot-logo" href="/">...</a>
<div class="ot-footer__cols"><div class="ot-footer__col"><h2 class="ot-footer__title">Company</h2><ul class="ot-footer__list"><li><a class="ot-footer__link" href="/about">About Ontum</a></li></ul></div></div>
<p class="ot-footer__legal">© Ontum Education Private Limited.</p></div></footer>
```

## Logo

The Ontum logo: scribble circle plus "ontum" wordmark, one inline `<svg>` with no network request (the circle is an embedded 96px WebP). The wordmark is `currentColor`: inside `.ot-logo` it takes `--ontum-logo` (brand navy `#110056`, white in dark), and on the footer's indigo band it inherits white. Size it with CSS `height`; the default is 32px.

| Prop | Type | Default |
|---|---|---|
| `title` | `string` | `"Ontum"` (accessible name; `""` makes it decorative) |
| ...rest | SVG attributes | |

```tsx
<Logo style={{ height: 40 }} />
<a className="ot-logo" href="/"><Logo /></a>
```

Use it as given: don't recolour the circle, stretch it, or set the wordmark in another colour than navy or white.

## Table (CSS only)

No component: put `ot-table` on a `<table>`.

```html
<table class="ot-table"><thead><tr><th>Box</th><th>Status</th></tr></thead><tbody><tr><td>Jinja 1</td><td>Synced</td></tr></tbody></table>
```

## FAQ (CSS only)

No component: a list of native `<details>`, no JS.

```html
<div class="ot-faq"><details class="ot-faq__item"><summary class="ot-faq__q">Does it need internet?</summary><p class="ot-faq__a">No.</p></details></div>
```

## Breadcrumb (CSS only)

No component. The current page is the last `<li>`, with `aria-current="page"` and no link.

```html
<nav class="ot-breadcrumb" aria-label="Breadcrumb"><ol class="ot-breadcrumb__list"><li><a class="ot-breadcrumb__link" href="/">Home</a></li><li aria-current="page">Kul</li></ol></nav>
```

## Develop

```sh
pnpm build   # tsc (strict) + copy css/fonts + dist/preview.html
pnpm test    # builds, then node:test contract tests
pnpm gate    # headless browser gate against dist/ (network blocked)
```
