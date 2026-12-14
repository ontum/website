import * as React from "react";

export interface MarkProps extends React.HTMLAttributes<HTMLElement> {}

/** The yellow highlighter, a real `<mark>`. */
export function Mark({ className, children, ...rest }: MarkProps) {
  return <mark {...rest} className={["ot-mark", className].filter(Boolean).join(" ")}>{children}</mark>;
}
