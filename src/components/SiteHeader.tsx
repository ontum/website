import { Header, Button } from "@ontum/ui";

// Astro can't pass JSX as a prop to a React component, so the CTA is built here.
export function SiteHeader({ links, current, cta, brandHref }: { brandHref: string; links: { href: string; label: string }[]; current: string; cta: { href: string; label: string } }) {
  return <Header brandHref={brandHref} links={links} current={current} cta={<Button variant="primary" size="sm" href={cta.href}>{cta.label}</Button>} />;
}
