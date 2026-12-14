import * as React from "react";

export type HeroProps = React.HTMLAttributes<HTMLDivElement>;

/** Split hero: the first child is the text column, an optional second child is the media (photo, poster). Stacks under 900px; one child fills the width. Left aligned, never animated (the media is the LCP). */
export function Hero({ className, children, ...rest }: HeroProps) {
  return <div {...rest} className={["ot-hero", className].filter(Boolean).join(" ")}>{children}</div>;
}
