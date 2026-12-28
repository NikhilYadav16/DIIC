import { contactSchema } from "@diic/shared";
import { useEffect } from "react";
import { Notice, TextArea, TextField, Trap } from "../components/fields";
import { PageHero } from "../components/ui";
import { site } from "../content/site";
import { api, wakeServer } from "../lib/api";
import { useForm } from "../lib/useForm";
import { usePage } from "../lib/usePage";

const intro = "We'd love to hear from you. Reach out with questions, collaborations, or just to say hello.";
const initial = { name: "", email: "", subject: "", message: "", company_fax: "" };

export default function Contact() {
  usePage("Contact Us", intro);
  useEffect(wakeServer, []);
  const form = useForm(initial, contactSchema, (body) => api("/contact", { method: "POST", body }));

  return (
    <>
      <PageHero tag="DIIC" title="Contact Us" intro={intro} shape="envelope" />
      <section className="section white">
        <div className="wrap contact">
          <div>
            <h2>Get in Touch</h2>
            <p className="muted">Reach out to us for inquiries about incubation, partnerships, events, or any other queries.</p>
            <dl className="details">
              <div><dt>Address</dt><dd><address>{site.address.map((l) => <span key={l}>{l}</span>)}</address></dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></div>
            </dl>
          </div>
          <div>
            <h2>Send Us a Message</h2>
            <p className="muted">Fill in the form below and we'll get back to you within 24–48 hours.</p>
            {form.status === "sent" ? (
              <>
                <Notice kind="good" title="Message sent!">Thank you for reaching out. Our team will contact you soon.</Notice>
                <button className="button plain" onClick={form.reset}>Send another message</button>
              </>
            ) : (
              <form ref={form.ref} onSubmit={form.submit} noValidate>
                <div className="pair">
                  <TextField label="Full Name" required placeholder="Rahul Sharma" autoComplete="name" {...form.field("name")} />
                  <TextField label="Email Address" required type="email" inputMode="email" placeholder="you@startup.com" autoComplete="email" {...form.field("email")} />
                </div>
                <TextField label="Subject" placeholder="How can we help?" {...form.field("subject")} />
                <TextArea label="Message" required rows={5} placeholder="Tell us about your query..." {...form.field("message")} />
                <Trap value={form.values.company_fax} onChange={(v) => form.set("company_fax", v)} />
                {form.status === "failed" && <Notice kind="bad" title="Submission failed">{form.failure} You can also email us at {site.email}.</Notice>}
                <button className="button solid" disabled={form.status === "sending"}>{form.status === "sending" ? "Submitting…" : "Send Message"}</button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
