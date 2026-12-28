import { NETWORK_ROLES, networkSchema } from "@diic/shared";
import { useEffect } from "react";
import { Link } from "react-router";
import { Notice, SelectField, TextArea, TextField, Trap } from "../components/fields";
import { PageHero, Section, Stats } from "../components/ui";
import { join as c } from "../content/join";
import { api, wakeServer } from "../lib/api";
import { useForm } from "../lib/useForm";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

const initial = { full_name: "", email: "", phone: "", organization: "", role: "", message: "", company_fax: "" };

export default function Join() {
  usePage(c.tag, c.intro);
  useEffect(wakeServer, []);
  const form = useForm(initial, networkSchema, (body) => api("/network", { method: "POST", body }));
  const role = c.roles.items.find((r) => r.title === form.values.role);

  if (form.status === "sent") {
    return (
      <PageHero title="You're on the List!" shape="network" intro={`Thank you, ${form.values.full_name}. We've received your expression of interest.`}>
        <p>Our team will review your profile and reach out within <strong>3–5 business days</strong> to onboard you into our network.</p>
        <div className="actions"><Link to="/" className="button solid">Back to Home</Link><button className="button plain" onClick={form.reset}>Register Again</button></div>
      </PageHero>
    );
  }

  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="network" />
      <Stats items={c.stats} />
      <Section tag={c.roles.tag} title={c.roles.title} intro={c.roles.intro} aside={<StageSlot shape={role?.shape ?? "star"} className="aside-slot" />}>
        <div className="roles" role="group" aria-label={c.roles.title}>
          {c.roles.items.map((r) => {
            const on = r.title === form.values.role;
            return (
              <button key={r.title} type="button" aria-pressed={on} onClick={() => form.set("role", r.title)}>
                <strong>{r.title}</strong>
                <span>{r.text}</span>
                {on && <ul>{r.perks.map((p) => <li key={p}>{p}</li>)}</ul>}
              </button>
            );
          })}
        </div>
      </Section>
      <Section tone="mist" title={c.form.title} intro={c.form.intro}>
        <form ref={form.ref} onSubmit={form.submit} noValidate className="panel">
          <div className="pair">
            <TextField label="Full Name" required placeholder="Your full name" autoComplete="name" {...form.field("full_name")} />
            <TextField label="Email Address" required type="email" inputMode="email" placeholder="you@example.com" autoComplete="email" {...form.field("email")} />
            <TextField label="Phone Number" type="tel" inputMode="tel" placeholder="+91 98765 43210" autoComplete="tel" {...form.field("phone")} />
            <TextField label="Organization / Company" placeholder="Where do you work?" autoComplete="organization" {...form.field("organization")} />
          </div>
          <SelectField label="I Want to Join As" required options={NETWORK_ROLES} placeholder="Select your role…" {...form.field("role")} />
          <TextArea label="Tell Us About Yourself" placeholder="Brief background, expertise, or why you want to join the DIIC network…" {...form.field("message")} />
          <Trap value={form.values.company_fax} onChange={(v) => form.set("company_fax", v)} />
          {form.status === "failed" && <Notice kind="bad" title="Submission Failed">{form.failure}</Notice>}
          <button className="button solid" disabled={form.status === "sending"}>{form.status === "sending" ? "Submitting your registration…" : "Join the Network"}</button>
        </form>
      </Section>
    </>
  );
}
