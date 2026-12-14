import * as React from "react";

export type BentoSpan = "1x1" | "2x1" | "1x2" | "2x2" | "3x1" | "4x1" | "3x2";
export type BentoTone = "sky" | "indigo" | "mint" | "sand" | "lav" | "paper";

export type BentoProps = React.HTMLAttributes<HTMLDivElement>;
/** Bento grid: 4 columns from 900px, one on phones. The tiles' spans must fill every cell (no orphan). */
export function Bento({ className, children, ...rest }: BentoProps) {
  return <div {...rest} className={["ot-bento", className].filter(Boolean).join(" ")}>{children}</div>;
}

export interface BentoTileProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Optional only for a media-only tile. */
  title?: React.ReactNode;
  /** Makes the whole tile one link (the title is the link; a ::after covers the tile). */
  href?: string;
  span?: BentoSpan;
  /** Palette fill with its own text colour; "paper" is the neutral media tile. */
  tone?: BentoTone;
  /** Image, poster or canvas area above the text (children of the tile go below it). */
  media?: React.ReactNode;
}
/** One tile. Radius is the 2xl media lock; focus ring shows on the whole tile. */
export function BentoTile({ title, href, span = "1x1", tone = "sky", media, className, children, ...rest }: BentoTileProps) {
  const cls = ["ot-tile", `ot-tile--${span}`, `ot-tile--${tone}`, media != null && "ot-tile--media", href && "ot-tile--link", className].filter(Boolean).join(" ");
  const head = title != null && <h3>{href ? <a href={href}>{title}</a> : title}</h3>;
  return (
    <div {...rest} className={cls}>
      {media != null && <div className="ot-tile__media">{media}</div>}
      {media != null ? (head || children ? <div className="ot-tile__body">{head}{children}</div> : null) : <>{head}{children}</>}
    </div>
  );
}
