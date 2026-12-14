import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  /** Root element. Ignored when `href` is set (renders `<a>`). */
  as?: "div" | "article" | "section";
  padding?: "sm" | "md" | "lg";
  /** Makes the whole card a link. */
  href?: string;
}

/** Surface with the brand card shadow. */
export function Card({ as = "div", padding = "md", href, className, children, ...rest }: CardProps) {
  const cls = ["ot-card", padding !== "md" && `ot-card--${padding}`, href !== undefined && "ot-card--link", className].filter(Boolean).join(" ");
  return React.createElement(href !== undefined ? "a" : as, { ...rest, href, className: cls }, children);
}
