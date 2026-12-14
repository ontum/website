import * as React from "react";

export interface CalloutProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  tone?: "info" | "ok" | "warn" | "error";
  title?: React.ReactNode;
}

/** Inline note or banner. */
export function Callout({ tone = "info", title, className, children, ...rest }: CalloutProps) {
  return (
    <aside role="note" {...rest} className={["ot-callout", `ot-callout--${tone}`, className].filter(Boolean).join(" ")}>
      {title && <p className="ot-callout__title">{title}</p>}
      <div className="ot-callout__body">{children}</div>
    </aside>
  );
}
