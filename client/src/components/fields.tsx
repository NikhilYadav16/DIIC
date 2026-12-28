import { useId, type HTMLInputTypeAttribute, type ReactNode } from "react";

interface Base {
  label: string; name: string; value: string; error?: string; hint?: string; required?: boolean;
  onChange: (value: string) => void;
}
type Input = Base & {
  type?: HTMLInputTypeAttribute; placeholder?: string; autoComplete?: string;
  inputMode?: "text" | "email" | "tel" | "url" | "numeric";
};

function Wrap({ id, label, required, hint, error, children }: {
  id: string; label: string; required?: boolean; hint?: string; error?: string; children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="required"> (required)</span>}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
const described = (id: string, hint?: string, error?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export function TextField({ label, name, value, error, hint, required, onChange, ...rest }: Input) {
  const id = useId();
  return (
    <Wrap {...{ id, label, required, hint, error }}>
      <input id={id} name={name} value={value} required={required} aria-invalid={!!error} aria-describedby={described(id, hint, error)}
        onChange={(e) => onChange(e.target.value)} {...rest} />
    </Wrap>
  );
}

export function TextArea({ label, name, value, error, hint, required, onChange, rows = 4, placeholder }: Base & { rows?: number; placeholder?: string }) {
  const id = useId();
  return (
    <Wrap {...{ id, label, required, hint, error }}>
      <textarea id={id} name={name} rows={rows} value={value} required={required} placeholder={placeholder} aria-invalid={!!error}
        aria-describedby={described(id, hint, error)} onChange={(e) => onChange(e.target.value)} />
    </Wrap>
  );
}

export function SelectField({ label, name, value, error, hint, required, onChange, options, placeholder }: Base & { options: readonly string[]; placeholder: string }) {
  const id = useId();
  return (
    <Wrap {...{ id, label, required, hint, error }}>
      <select id={id} name={name} value={value} required={required} aria-invalid={!!error} aria-describedby={described(id, hint, error)}
        onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Wrap>
  );
}

/** Invisible to people, tempting to bots. */
export function Trap({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="trap" aria-hidden="true">
      <input name="company_fax" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Notice({ kind, title, children }: { kind: "good" | "bad"; title: string; children: ReactNode }) {
  return <div className={`notice ${kind}`} role={kind === "bad" ? "alert" : "status"}><strong>{title}</strong><p>{children}</p></div>;
}
