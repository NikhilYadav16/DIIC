import { Closing, PageHero, Rows, Section } from "../components/ui";
import { about } from "../content/about";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

export default function About() {
  usePage(about.tag, about.intro);
  return (
    <>
      <PageHero tag={about.tag} title={about.title} intro={about.intro} shape="sprout" />
      <section className="section white">
        <div className="wrap story">
          <img src="/about.webp" alt="Founders walking and working in an open, plant-filled co-working space" width={1024} height={1024} loading="lazy" />
          <div className="prose">
            <h2>{about.story.title}</h2>
            {about.story.paragraphs.map((p) => <p key={p}>{p}</p>)}
          </div>
        </div>
      </section>
      <section className="section mist">
        <div className="wrap purpose">
          {([[about.vision, "eye"], [about.mission, "target"]] as const).map(([item, shape]) => (
            <article key={item.title}>
              <StageSlot shape={shape} className="purpose-slot" />
              <div><h2>{item.title}</h2><p className="lead">{item.text}</p></div>
            </article>
          ))}
        </div>
      </section>
      <Section title={about.offeringsTitle} intro={about.offeringsIntro}><Rows items={about.offerings} /></Section>
      <Closing title={about.cta.title} text={about.cta.text} actions={[{ label: about.cta.action, to: "/apply" }]} shape="rocket" />
    </>
  );
}
