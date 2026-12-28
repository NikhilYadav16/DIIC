import { Checks, Closing, PageHero, Section, Stats } from "../components/ui";
import { incubation as c } from "../content/incubation";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

export default function Incubation() {
  usePage("Incubation", c.intro);
  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="emblem"
        actions={[{ label: "Apply Now", to: "/apply" }, { label: "Learn More", to: "/contact" }]} />
      <Stats items={c.stats} />
      <Section tag={c.about.tag} title={c.about.title}>
        <div className="prose">{c.about.paragraphs.map((p) => <p key={p}>{p}</p>)}</div>
        <dl className="pairs">{c.benefits.map((b) => <div key={b.title}><dt>{b.title}</dt><dd>{b.text}</dd></div>)}</dl>
      </Section>
      <section className="section mist">
        <div className="wrap">
          <header className="centred"><h2>{c.timelineTitle}</h2><p className="muted">{c.timelineIntro}</p></header>
          <ol className="timeline">
            {c.phases.map((p) => (
              <li key={p.step}>
                <StageSlot shape={p.shape} className="timeline-slot" />
                <div>
                  <p className="step" aria-hidden="true">{p.step}</p>
                  <h3>{p.title}</h3>
                  <p className="duration">{p.duration}</p>
                  <p>{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section white">
        <div className="wrap halves">
          <div><p className="tag">{c.eligibility.tag}</p><h2>{c.eligibility.title}</h2><Checks items={c.eligibility.items} /></div>
          <div><p className="tag">{c.sectors.tag}</p><h2>{c.sectors.title}</h2><ul className="sectors">{c.sectors.items.map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
      </section>
      <Closing title={c.cta.title} text={c.cta.text} actions={[{ label: c.cta.action, to: "/apply" }]} />
    </>
  );
}
