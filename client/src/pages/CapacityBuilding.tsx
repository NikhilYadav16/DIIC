import { useQuery } from "@tanstack/react-query";
import { DEFAULT_SESSIONS, type Session } from "@diic/shared";
import { Chips, Closing, PageHero, Rows, Section, Stats } from "../components/ui";
import { capacity as c } from "../content/capacity";
import { api } from "../lib/api";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";

export default function CapacityBuilding() {
  usePage(c.tag, c.intro);
  const { data } = useQuery({ queryKey: ["sessions"], queryFn: () => api<{ items: Session[] }>("/sessions") });
  // until the API answers, or if it cannot, show the sessions shipped with the site
  const sessions = data?.items ?? DEFAULT_SESSIONS;
  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="cap"
        actions={[{ label: "Register Now", to: "/join" }, { label: "Enquire", to: "/contact" }]} />
      <Stats items={c.stats} />
      <Section tag={c.tracks.tag} title={c.tracks.title} intro={c.tracks.intro}>
        <div className="tracks">
          {c.tracks.items.map((t) => (
            <article key={t.title}>
              <p className="tag">{t.badge}</p>
              <h3>{t.title}</h3>
              <p className="duration">{t.duration}</p>
              <p>{t.text}</p>
              <Chips label="What you'll learn" items={t.outcomes} />
            </article>
          ))}
        </div>
      </Section>
      {sessions.length > 0 && (
        <Section tone="mist" tag={c.sessions.tag} title={c.sessions.title} aside={<StageSlot shape="calendar" className="aside-slot" />}>
          <ul className="sessions">
            {sessions.map((s) => (
              <li key={s.title}><h3>{s.title}</h3><p>{s.date}</p><p>{s.format}</p>{s.seats && <p>{s.seats}</p>}</li>
            ))}
          </ul>
        </Section>
      )}
      <Section tag={c.why.tag} title={c.why.title}><Rows items={c.why.items} /></Section>
      <Closing title={c.cta.title} text={c.cta.text} actions={[{ label: "Join Our Network", to: "/join" }, { label: "Contact Us", to: "/contact" }]} />
    </>
  );
}
