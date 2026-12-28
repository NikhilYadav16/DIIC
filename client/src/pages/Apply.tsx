import { INDUSTRIES, MAX_DECK_BYTES, STAGES, applicationSteps, fieldErrors } from "@diic/shared";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Notice, SelectField, TextArea, TextField, Trap } from "../components/fields";
import { RequestError, upload, wakeServer } from "../lib/api";
import { focusFirstError, newId } from "../lib/useForm";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

const intro = "Complete the 5-step application below. We review every application and respond within 7 business days.";
const steps = ["Founder Info", "Startup Info", "Product", "Traction", "Submit"];
const blank = {
  full_name: "", email: "", phone: "", linkedin: "",
  startup_name: "", stage: "", industry: "", website: "", team_size: "",
  problem: "", solution: "", usp: "", market: "",
  users: "", revenue: "", funding: "",
  reason: "", agreed: "", company_fax: "",
};
type Values = typeof blank;
const requiredFields: (keyof Values)[] = [
  "full_name", "email", "phone", "startup_name", "stage", "industry", "team_size",
  "problem", "solution", "usp", "market", "users", "reason", "agreed",
];

/* Kept for this tab only, so a phone that reloads the page does not lose half an application. */
const KEY = "diic-application";
const load = (): { values: Values; step: number; id: string } => {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "");
    return { values: { ...blank, ...s.values }, step: Math.min(5, Math.max(1, Number(s.step) || 1)), id: s.id || newId() };
  } catch {
    return { values: blank, step: 1, id: newId() };
  }
};
const store = (v: unknown) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* private mode */ } };

export default function Apply() {
  usePage("Apply for Incubation", intro);
  const [saved] = useState(load);
  const [values, setValues] = useState(saved.values);
  const [step, setStep] = useState(saved.step);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deck, setDeck] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState("");
  const id = useRef(saved.id);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(wakeServer, []);
  useEffect(() => { if (status !== "sent") store({ values, step, id: id.current }); }, [values, step, status]);

  // the rocket is assembled as the application fills in
  const done = useMemo(() => requiredFields.filter((k) => values[k].trim()).length / requiredFields.length, [values]);

  const set = (k: keyof Values, v: string) => {
    setValues((o) => ({ ...o, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  };
  const f = (name: keyof Values) => ({ name, value: values[name], error: errors[name], onChange: (v: string) => set(name, v) });

  const go = (to: number) => {
    setErrors({});
    setFailure("");
    setStep(to);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      form.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };

  const check = (n: number) => {
    const data = n === 5 ? { ...values, agreed: values.agreed === "true" } : values;
    const r = applicationSteps[n - 1]!.safeParse(data);
    return r.success ? null : fieldErrors(r.error);
  };

  const next = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    const wrong = check(step);
    if (wrong) { setErrors(wrong); focusFirstError(form.current); return; }
    if (step < 5) return go(step + 1);
    for (let n = 1; n < 5; n++) if (check(n)) return go(n);

    setStatus("sending");
    setProgress(0);
    setFailure("");
    const body = new FormData();
    for (const [k, v] of Object.entries(values)) body.append(k, v);
    body.append("submission_id", id.current);
    if (deck) body.append("pitch_deck", deck); // last, so the server has read every field first
    try {
      await upload("/applications", body, setProgress);
      store(null);
      setStatus("sent");
      scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const known = err instanceof RequestError ? err : null;
      setErrors(known?.fields ?? {});
      setFailure(known?.message ?? "Something went wrong. Please try again.");
      setStatus("idle");
    }
  };

  const reset = () => { setValues(blank); setDeck(null); setErrors({}); id.current = newId(); setStep(1); setStatus("idle"); };

  const pickDeck = (file: File | undefined) => {
    if (!file) return;
    const wrong = file.type !== "application/pdf" ? "Please upload a PDF file only." : file.size > MAX_DECK_BYTES ? "File size must be under 20MB." : "";
    setErrors((e) => ({ ...e, pitch_deck: wrong }));
    setDeck(wrong ? null : file);
  };

  if (status === "sent") {
    return (
      <section className="hero page-hero mist">
        <div className="wrap hero-grid">
          <StageSlot shape="rocket" className="hero-slot" eager />
          <div className="hero-copy">
            <h1>Application Submitted!</h1>
            <p className="lead">Thank you, <strong>{values.full_name}</strong>. Your application has been received.</p>
            <p>Our team will review it and reach out within <strong>5–7 business days</strong>. Keep an eye on your inbox.</p>
            <div className="actions"><Link to="/" className="button solid">Back to Home</Link><button className="button plain" onClick={reset}>Submit Another Application</button></div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="apply mist">
      <div className="wrap apply-grid">
        <div className="apply-side">
          <h1>Apply for Incubation</h1>
          <p className="lead">{intro}</p>
          <StageSlot shape="rocket" build={0.04 + done * 0.96} className="apply-slot" />
        </div>
        <form ref={form} onSubmit={next} noValidate className="panel" aria-busy={status === "sending"}>
          <ol className="stepper">
            {steps.map((s, i) => (
              <li key={s} data-state={i + 1 < step ? "done" : i + 1 === step ? "now" : "next"} aria-current={i + 1 === step ? "step" : undefined}>
                {i + 1 < step ? <button type="button" onClick={() => go(i + 1)}><span>{i + 1}</span><b>{s}</b></button> : <div><span>{i + 1}</span><b>{s}</b></div>}
              </li>
            ))}
          </ol>

          {step === 1 && <>
            <header><h2 ref={heading} tabIndex={-1}>Founder Information</h2><p className="muted">Tell us about yourself.</p></header>
            <div className="pair">
              <TextField label="Full Name" required placeholder="Rahul Sharma" autoComplete="name" {...f("full_name")} />
              <TextField label="Email Address" required type="email" inputMode="email" placeholder="you@startup.com" autoComplete="email" {...f("email")} />
              <TextField label="Phone Number" required type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" hint="Include country code, e.g. +91 98765 43210" {...f("phone")} />
              <TextField label="LinkedIn Profile" type="url" inputMode="url" placeholder="https://linkedin.com/in/yourprofile" hint="Optional – helps us learn more about you" {...f("linkedin")} />
            </div>
          </>}

          {step === 2 && <>
            <header><h2 ref={heading} tabIndex={-1}>Startup Information</h2><p className="muted">Give us an overview of what you're building.</p></header>
            <div className="pair">
              <TextField label="Startup Name" required placeholder="e.g. AgroMind Technologies" autoComplete="organization" {...f("startup_name")} />
              <SelectField label="Stage" required options={STAGES} placeholder="Select stage..." {...f("stage")} />
              <SelectField label="Industry" required options={INDUSTRIES} placeholder="Select industry..." {...f("industry")} />
              <TextField label="Team Size" required placeholder="e.g. 3" hint="Including co-founders" {...f("team_size")} />
              <TextField label="Website" type="url" inputMode="url" placeholder="https://yourstartup.com" hint="Optional" {...f("website")} />
            </div>
          </>}

          {step === 3 && <>
            <header><h2 ref={heading} tabIndex={-1}>Product & Problem</h2><p className="muted">Define the problem you're solving and how.</p></header>
            <TextArea label="Problem Statement" required rows={3} hint="What specific problem does your startup address? (2–4 sentences)" placeholder="Describe the core problem in clear, concrete terms..." {...f("problem")} />
            <TextArea label="Your Solution" required rows={3} hint="How does your product/service solve the problem?" placeholder="Describe your solution and how it works..." {...f("solution")} />
            <TextArea label="Unique Value Proposition" required rows={3} hint="Why is your solution better than existing alternatives?" placeholder="What makes you different? Why will customers choose you?" {...f("usp")} />
            <TextArea label="Target Market" required rows={3} hint="Who are your primary customers? How large is the market opportunity?" placeholder="Describe your customer segment and market size..." {...f("market")} />
          </>}

          {step === 4 && <>
            <header><h2 ref={heading} tabIndex={-1}>Traction & Metrics</h2><p className="muted">Share your current progress. Early-stage is fine — be honest.</p></header>
            <p className="tip"><strong>Don't worry</strong> if your numbers are early — we evaluate potential and team quality, not just current metrics. Put <em>"None yet"</em> where applicable.</p>
            <div className="pair">
              <TextField label="Users / Customers" required hint="Active users, paying customers, pilots, etc." placeholder='e.g. "250 beta users" or "None yet"' {...f("users")} />
              <TextField label="Monthly Revenue" hint="In INR or USD. Put ₹0 if pre-revenue." placeholder='e.g. "₹1.2L MRR" or "Pre-revenue"' {...f("revenue")} />
            </div>
            <TextField label="Funding Raised (if any)" hint="Grants, angel, VC, or friends & family. Put 'None' if bootstrapped." placeholder='e.g. "Raised ₹15L angel round" or "Bootstrapped"' {...f("funding")} />
          </>}

          {step === 5 && <>
            <header><h2 ref={heading} tabIndex={-1}>Final Details</h2><p className="muted">Last step — tell us why DIIC is right for you.</p></header>
            <TextArea label="Why do you want to join DIIC?" required hint="What specific support are you looking for? Mentorship, funding, network, space?" placeholder="Tell us what you hope to gain from the DIIC incubation program and how you plan to use the support..." {...f("reason")} />
            <div className="field">
              <p className="label" id="deck-label">Pitch Deck</p>
              <p className="hint">PDF only, max 20MB (optional but recommended)</p>
              <label className="drop" data-filled={!!deck}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pickDeck(e.dataTransfer.files[0]); }}>
                <input type="file" accept="application/pdf" aria-labelledby="deck-label" aria-invalid={!!errors.pitch_deck} onChange={(e) => { pickDeck(e.target.files?.[0]); e.target.value = ""; }} />
                {deck
                  ? <><strong>{deck.name}</strong><span>{(deck.size / 1024 / 1024).toFixed(2)} MB — click to replace</span></>
                  : <><strong>Click to upload or drag & drop</strong><span>PDF files only</span></>}
              </label>
              {errors.pitch_deck && <p className="error">{errors.pitch_deck}</p>}
            </div>
            <div className="field">
              <label className="agree">
                <input type="checkbox" checked={values.agreed === "true"} aria-invalid={!!errors.agreed} onChange={(e) => set("agreed", e.target.checked ? "true" : "")} />
                <span>I confirm that all information provided is accurate and I agree to the <a href="/terms" target="_blank">Terms & Conditions</a> and <a href="/privacy" target="_blank">Privacy Policy</a> of DIIC.</span>
              </label>
              {errors.agreed && <p className="error">{errors.agreed}</p>}
            </div>
          </>}

          <Trap value={values.company_fax} onChange={(v) => set("company_fax", v)} />
          {failure && <Notice kind="bad" title="Submission Failed">{failure}</Notice>}
          {status === "sending" && deck && <progress value={progress} max={1} aria-label="Upload progress" />}

          <div className="form-nav">
            {step > 1 ? <button type="button" className="button plain" onClick={() => go(step - 1)} disabled={status === "sending"}>Back</button> : <Link to="/" className="button plain">Home</Link>}
            <p className="muted">Step {step} of 5</p>
            <button className="button solid" disabled={status === "sending"}>
              {step < 5 ? "Continue" : status === "sending" ? "Submitting your application…" : "Submit Application"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
