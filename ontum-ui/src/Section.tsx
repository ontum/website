import * as React from "react";

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  /** Background band. `indigo` is the dark brand band (hero, footer-like). */
  tone?: "paper" | "white" | "indigo";
  /** Max width of the inner container. */
  width?: "narrow" | "default" | "wide";
}

/** Full-width page band with a centred container. */
export function Section({ tone = "paper", width = "default", className, children, ...rest }: SectionProps) {
  return (
    <section {...rest} className={["ot-section", `ot-section--${tone}`, className].filter(Boolean).join(" ")}>
      <div className={`ot-section__inner ot-section__inner--${width}`}>{children}</div>
    </section>
  );
}
