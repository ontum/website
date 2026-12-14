// Type-only fixture: compiled by `tsc --noEmit -p test/tsconfig.json` in `pnpm test`. Never runs.
import * as React from "react";
import { Field } from "../dist/index.js";

export const ok = (
  <>
    <Field id="a" label="A" onChange={(e: React.ChangeEvent<HTMLInputElement>) => void e.target.value} type="email" />
    <Field id="b" label="B" multiline rows={3} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => void e.target.value} />
    <Field id="c" label="C" aria-describedby="x" error="e" />
  </>
);

// @ts-expect-error `rows` only exists on the textarea variant
export const bad1 = <Field id="d" label="D" multiline={false} rows={3} />;
// @ts-expect-error an input handler is not valid on the textarea variant
export const bad2 = <Field id="e" label="E" multiline onChange={(e: React.ChangeEvent<HTMLInputElement>) => void e} />;
