import { Closing, PageHero, Rows, Section } from "../components/ui";
import { social as c } from "../content/social";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

export default function SocialEntrepreneurship() {
  usePage(c.tag, c.intro);
  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="globe"
        actions={[{ label: "Apply for the Track", to: "/apply" }, { label: "Get in Touch", to: "/contact" }]} />
      <Section tag={c.focus.tag} title={c.focus.title} intro={c.focus.intro}><Rows items={c.focus.items} /></Section>
      <Section tone="mist" tag={c.support.tag} title={c.support.title} aside={<StageSlot shape="sprout" className="aside-slot" />}><Rows items={c.support.items} /></Section>
      <section className="section white">
        <div className="wrap halves">
          <div><p className="tag">{c.partners.tag}</p><h2>{c.partners.title}</h2><p className="lead">{c.partners.text}</p></div>
          <dl className="counts">{c.partners.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
        </div>
      </section>
      <Closing title={c.cta.title} text={c.cta.text} actions={[{ label: "Apply for Incubation", to: "/apply" }, { label: "Join Our Network", to: "/join" }]} />
    </>
  );
}
