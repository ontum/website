import * as React from "react";

export interface HeadingProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Document outline level (h1-h4). Independent of `size`. */
  level?: 1 | 2 | 3 | 4;
  /** Visual size. */
  size?: "hero" | "display" | "xl" | "lg" | "md";
  /** Small uppercase line above the title. */
  eyebrow?: React.ReactNode;
  /** Supporting sentence under the title. */
  lede?: React.ReactNode;
}

/** Eyebrow + title + lede block. The title is children. A plain `<div>`, not `<header>`, so it never becomes a banner landmark. `id` and other rest props land on the wrapper `<div>`. */
export function Heading({ level = 2, size = "lg", eyebrow, lede, className, children, ...rest }: HeadingProps) {
  return (
    <div {...rest} className={["ot-heading", `ot-heading--${size}`, className].filter(Boolean).join(" ")}>
      {eyebrow && <p className="ot-heading__eyebrow">{eyebrow}</p>}
      {React.createElement(`h${level}`, { className: "ot-heading__title" }, children)}
      {lede && <p className="ot-heading__lede">{lede}</p>}
    </div>
  );
}
