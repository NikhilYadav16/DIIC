import { useRef, useState, type FormEvent } from "react";
import { fieldErrors } from "@diic/shared";
import type { z } from "zod";
import { RequestError } from "./api";

export const newId = () =>
  crypto.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (+c / 4)))).toString(16));

type Values = Record<string, string>;

/** Moves focus to the first field with an error, which on phones may be off screen. */
export function focusFirstError(form: HTMLElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

export function useForm<V extends Values>(initial: V, schema: z.ZodType, send: (values: V & { submission_id: string }) => Promise<unknown>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [failure, setFailure] = useState("");
  const id = useRef(newId());
  const ref = useRef<HTMLFormElement>(null);

  const set = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: "" } : e));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    const body = { ...values, submission_id: id.current };
    const check = schema.safeParse(body);
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      focusFirstError(ref.current);
      return;
    }
    setStatus("sending");
    try {
      await send(body);
      id.current = newId();
      setStatus("sent");
    } catch (err) {
      const known = err instanceof RequestError ? err : null;
      setErrors(known?.fields ?? {});
      setFailure(known?.message ?? "Something went wrong. Please try again.");
      setStatus("failed");
    }
  };

  const reset = () => { setValues(initial); setErrors({}); setStatus("idle"); };
  const field = (name: keyof V & string) => ({
    name, value: values[name] ?? "", error: errors[name], onChange: (v: string) => set(name, v),
  });
  return { ref, values, set, field, submit, status, failure, reset };
}
