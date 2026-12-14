import * as React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "live" | "warn" | "error" | "paused";
  /** Show the leading status dot. Default true. */
  dot?: boolean;
}

/** Status pill with a leading dot. */
export function Badge({ tone = "neutral", dot = true, className, children, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={["ot-badge", `ot-badge--${tone}`, className].filter(Boolean).join(" ")}>
      {dot && <span className="ot-badge__dot" />}
      {children}
    </span>
  );
}
