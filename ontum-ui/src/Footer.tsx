import * as React from "react";
import { Logo } from "./Logo.js";

export interface FooterColumn { title: React.ReactNode; links: { href: string; label: React.ReactNode }[] }

export interface FooterProps extends React.HTMLAttributes<HTMLElement> {
  columns: FooterColumn[];
  /** Legal line, e.g. copyright. */
  legal?: React.ReactNode;
  brandHref?: string;
}

/** Site footer on the indigo band: logo, link columns, legal line. */
export function Footer({ columns, legal, brandHref = "/", className, ...rest }: FooterProps) {
  return (
    <footer {...rest} className={["ot-footer", className].filter(Boolean).join(" ")}>
      <div className="ot-footer__inner">
        <a className="ot-logo" href={brandHref}><Logo /></a>
        <div className="ot-footer__cols">
          {columns.map((c, i) => (
            <div key={i} className="ot-footer__col">
              <h2 className="ot-footer__title">{c.title}</h2>
              <ul className="ot-footer__list">
                {c.links.map((l) => <li key={l.href}><a className="ot-footer__link" href={l.href}>{l.label}</a></li>)}
              </ul>
            </div>
          ))}
        </div>
        {legal && <p className="ot-footer__legal">{legal}</p>}
      </div>
    </footer>
  );
}
