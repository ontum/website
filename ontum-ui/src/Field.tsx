import * as React from "react";

interface FieldBase {
  /** Required: it ties the label, hint and error to the control. */
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  /** Error text. Sets `aria-invalid` and is announced via `aria-describedby` (merged with any you pass). */
  error?: React.ReactNode;
  /** Class for the wrapper. Native attributes go on the control. */
  className?: string;
}
type Own = keyof FieldBase | "children" | "multiline";

/** `multiline` picks the control; native attributes and handlers are typed for it. */
export type FieldProps = FieldBase & (
  | ({ multiline?: false } & Omit<React.InputHTMLAttributes<HTMLInputElement>, Own>)
  | ({ multiline: true } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, Own>)
);

/** Labelled text input or textarea with hint and error. */
export function Field({ id, label, hint, error, multiline, className, ...rest }: FieldProps) {
  const own = rest as React.AriaAttributes;
  const describedBy = [own["aria-describedby"], hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const control = {
    ...rest, id, className: "ot-field__control",
    "aria-describedby": describedBy, "aria-invalid": error ? true : own["aria-invalid"],
  };
  return (
    <div className={["ot-field", className].filter(Boolean).join(" ")}>
      <label className="ot-field__label" htmlFor={id}>{label}</label>
      {multiline ? <textarea {...(control as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input {...(control as React.InputHTMLAttributes<HTMLInputElement>)} />}
      {hint && <p className="ot-field__hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="ot-field__error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
