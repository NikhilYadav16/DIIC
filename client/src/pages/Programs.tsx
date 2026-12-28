import { Link } from "react-router";
import { Checks, Chips, Closing, PageHero, Rows, Section } from "../components/ui";
import { programs as c } from "../content/programs";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

export default function Programs() {
  usePage("Programs", c.intro);
  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="steps"
        actions={[{ label: "Apply Now", to: "/apply" }, { label: "Get in Touch", to: "/contact" }]} />
      <section className="section white">
        <div className="wrap">
          <header className="centred"><p className="tag">{c.offer.tag}</p><h2>{c.offer.title}</h2><p className="muted">{c.offer.intro}</p></header>
          <div className="features">
            {c.list.map((p) => (
              <article key={p.title}>
                <StageSlot shape={p.shape} className="feature-slot" />
                <div>
                  <p className="tag">{p.badge}</p>
                  <h3>{p.title}</h3>
                  <p className="duration">{p.duration}</p>
                  <p>{p.text}</p>
                  <Chips items={p.features} />
                  <p className="who"><strong>Best for:</strong> {p.who}</p>
                  <Link to={p.to} className="button plain">{p.action}<span className="sr"> about the {p.title}</span></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Section tone="mist" tag={c.why.tag} title={c.why.title} intro={c.why.intro}><Rows items={c.why.items} /></Section>
      <section className="section white">
        <div className="wrap halves">
          <div><p className="tag">{c.eligibility.tag}</p><h2>{c.eligibility.title}</h2><Checks items={c.eligibility.items} /></div>
          <div>
            <p className="tag">{c.process.tag}</p><h2>{c.process.title}</h2>
            <ol className="process">
              {c.process.items.map((s) => <li key={s.step}><span aria-hidden="true">{s.step}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></li>)}
            </ol>
          </div>
        </div>
      </section>
      <Closing title={c.cta.title} text={c.cta.text} actions={[{ label: "Apply Now", to: "/apply" }, { label: "Contact Us", to: "/contact" }]} />
    </>
  );
}
