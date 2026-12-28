import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { EVENT_TYPES, type DiicEvent, type Page } from "@diic/shared";
import { useState } from "react";
import { ButtonLink, Closing, PageHero } from "../components/ui";
import { events as c } from "../content/events";
import { api } from "../lib/api";
import { dayOf, monthOf, timeRange } from "../lib/dates";
import { usePage } from "../lib/usePage";

const categories = ["All", ...EVENT_TYPES];

export default function Events() {
  usePage("Events", c.intro);
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const [type, setType] = useState("All");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["events", when, type, page],
    queryFn: () => api<Page<DiicEvent>>(`/events?when=${when}&page=${page}${type === "All" ? "" : `&type=${encodeURIComponent(type)}`}`),
    placeholderData: keepPreviousData,
  });
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <>
      <PageHero tag={c.tag} title={c.title} intro={c.intro} shape="calendar" />
      <section className="stats highlights">
        <dl className="wrap">{c.highlights.map((h) => <div key={h.title}><dt>{h.title}</dt><dd>{h.text}</dd></div>)}</dl>
      </section>
      <section className="section white">
        <div className="wrap">
          <div className="events-head">
            <div><h2>{when === "past" ? "Past" : "Upcoming"} Events</h2><p className="muted" aria-live="polite">{total} event{total === 1 ? "" : "s"} found</p></div>
            <div className="switch" role="group" aria-label="When">
              {(["upcoming", "past"] as const).map((w) => (
                <button key={w} aria-pressed={when === w} onClick={() => { setWhen(w); setPage(1); }}>{w === "past" ? "Past" : "Upcoming"}</button>
              ))}
            </div>
          </div>
          <div className="filters" role="group" aria-label="Event type">
            {categories.map((t) => <button key={t} aria-pressed={type === t} onClick={() => { setType(t); setPage(1); }}>{t}</button>)}
          </div>
          {query.isError ? (
            <div className="empty"><h3>Events could not be loaded</h3><p>{query.error.message}</p><button className="button plain" onClick={() => void query.refetch()}>Try again</button></div>
          ) : query.isPending ? <p className="empty muted">Loading events…</p>
          : items.length === 0 ? (
            type === "All"
              ? <div className="empty"><h3>{c.empty.title}</h3><p>{c.empty.text}</p></div>
              : <p className="empty">No events found for this filter.</p>
          ) : (
            <ul className="event-list">
              {items.map((e) => (
                <li key={e.id}>
                  <p className="event-date"><span>{dayOf(e.starts_at)}</span>{monthOf(e.starts_at)}</p>
                  <div>
                    <p className="tag">{e.type}</p>
                    <h3>{e.title}</h3>
                    <p>{e.description}</p>
                    <p className="event-meta"><span>{timeRange(e.starts_at, e.ends_at)}</span><span>{e.location}</span>{e.seats && <span>{e.seats}</span>}</p>
                  </div>
                  {when === "upcoming" && <ButtonLink to="/join">Register</ButtonLink>}
                </li>
              ))}
            </ul>
          )}
          <Pager page={page} pages={query.data?.pages ?? 1} onPage={setPage} />
        </div>
      </section>
      <Closing title={c.cta.title} text={c.cta.text} actions={[{ label: "Join Our Network", to: "/join" }]} shape="megaphone" />
    </>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="button plain" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="button plain" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
