import { Closing, PageHero, Rows, Section, Stats } from "../components/ui";
import { partners as c } from "../content/partners";
import { usePage } from "../lib/usePage";

export default function Partners() {
  usePage("Partners", c.intro);
  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="gears" actions={[{ label: "Become a Partner", to: "/join" }]} />
      <Stats items={c.stats} />
      <Section title={c.network.title} intro={c.network.intro}>
        <Rows items={c.network.items} />
        <aside className="pending"><h3>{c.directory.title}</h3><p>{c.directory.text(new Date().getFullYear())}</p></aside>
      </Section>
      <Closing title={c.cta.title} text={c.cta.text} shape="network"
        actions={[{ label: "Partner with Us", to: "/join" }, { label: "Contact Our Team", to: "/contact" }]} />
    </>
  );
}
