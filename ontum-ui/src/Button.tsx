import * as React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. `mark` is the yellow highlighter button. */
  variant?: "primary" | "secondary" | "ghost" | "mark";
  size?: "sm" | "md" | "lg";
  /** When set, renders an `<a>` instead of a `<button>`. */
  href?: string;
}

/** Ontum button. Renders an `<a>` when `href` is given. */
export function Button({ variant = "primary", size = "md", href, className, children, ...rest }: ButtonProps) {
  const cls = ["ot-btn", `ot-btn--${variant}`, size !== "md" && `ot-btn--${size}`, className].filter(Boolean).join(" ");
  if (href !== undefined) {
    // <a> has no `disabled`: expose it as aria-disabled, drop it from the tab order and the href.
    const { disabled, ...anchor } = rest as React.AnchorHTMLAttributes<HTMLAnchorElement> & { disabled?: boolean };
    return disabled
      ? <a {...anchor} aria-disabled="true" tabIndex={-1} className={`${cls} is-disabled`}>{children}</a>
      : <a {...anchor} href={href} className={cls}>{children}</a>;
  }
  return <button type="button" {...rest} className={cls}>{children}</button>;
}
