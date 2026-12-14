import * as React from "react";
import { Logo } from "./Logo.js";

export interface HeaderLink { href: string; label: React.ReactNode }

export interface HeaderProps extends React.HTMLAttributes<HTMLElement> {
  links: HeaderLink[];
  /** `href` of the current page; gets `aria-current="page"`. */
  current?: string;
  /** Right-hand call to action, e.g. a `<Button>`. */
  cta?: React.ReactNode;
  brandHref?: string;
  /** Accessible name of the `<nav>`. */
  navLabel?: string;
}

/** Site header: logo, nav and CTA. Below 720px the nav is a native `<details>` menu (no JS). */
export function Header({ links, current, cta, brandHref = "/", navLabel = "Main", className, ...rest }: HeaderProps) {
  return (
    <header {...rest} className={["ot-header", className].filter(Boolean).join(" ")}>
      <div className="ot-header__bar">
        <a className="ot-logo" href={brandHref}><Logo /></a>
        <nav className="ot-header__nav" aria-label={navLabel}>
          <details className="ot-header__menu">
            <summary className="ot-header__summary">Menu</summary>
            <ul className="ot-header__list">
              {links.map((l) => (
                <li key={l.href}>
                  <a className="ot-header__link" href={l.href} aria-current={l.href === current ? "page" : undefined}>{l.label}</a>
                </li>
              ))}
            </ul>
          </details>
        </nav>
        {cta && <div className="ot-header__cta">{cta}</div>}
      </div>
    </header>
  );
}
