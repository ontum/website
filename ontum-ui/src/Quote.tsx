import * as React from "react";

export interface QuoteProps extends Omit<React.HTMLAttributes<HTMLElement>, "title" | "role"> {
  /** Who said it. */
  name: React.ReactNode;
  role?: React.ReactNode;
  org?: React.ReactNode;
}

/** Testimonial: figure, blockquote and attribution. The quote is children. */
export function Quote({ name, role, org, className, children, ...rest }: QuoteProps) {
  const who = [role, org].filter(Boolean);
  return (
    <figure {...rest} className={["ot-quote", className].filter(Boolean).join(" ")}>
      <blockquote className="ot-quote__text">{children}</blockquote>
      <figcaption className="ot-quote__by">
        <strong className="ot-quote__name">{name}</strong>
        {who.length > 0 && <span className="ot-quote__who">{who.map((w, i) => <React.Fragment key={i}>{i > 0 && ", "}{w}</React.Fragment>)}</span>}
      </figcaption>
    </figure>
  );
}
