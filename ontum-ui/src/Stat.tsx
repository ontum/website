import * as React from "react";

export interface StatProps extends Omit<React.HTMLAttributes<HTMLDListElement>, "children"> {
  label: React.ReactNode;
  value: React.ReactNode;
  /** Small line under the value, coloured by `tone`. */
  delta?: React.ReactNode;
  tone?: "neutral" | "good" | "warn";
}

/** Metric tile: uppercase label, big number, optional delta. */
export function Stat({ label, value, delta, tone = "neutral", className, ...rest }: StatProps) {
  return (
    <dl {...rest} className={["ot-stat", `ot-stat--${tone}`, className].filter(Boolean).join(" ")}>
      <dt className="ot-stat__label">{label}</dt>
      <dd className="ot-stat__value">{value}</dd>
      {delta && <dd className="ot-stat__delta">{delta}</dd>}
    </dl>
  );
}
