import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Announcement, Page } from "@diic/shared";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { PageHero } from "../components/ui";
import { api } from "../lib/api";
import { shortDate } from "../lib/dates";
import { usePage } from "../lib/usePage";
import { Pager } from "./Events";

const intro = "Keep up with the latest events, workshops and announcements from DIIC.";

export default function News() {
  usePage("News & Announcements", intro);
  const [page, setPage] = useState(1);
  const { hash } = useLocation();
  const q = useQuery({
    queryKey: ["announcements", page],
    queryFn: () => api<Page<Announcement>>(`/announcements?page=${page}&limit=10`),
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (q.data && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [q.data, hash]);

  return (
    <>
      <PageHero title="News & Announcements" intro={intro} shape="megaphone" />
      <section className="section white">
        <div className="wrap narrow">
          {q.isError ? <div className="empty"><h2>Failed to load announcements</h2><p>{q.error.message}</p><button className="button plain" onClick={() => void q.refetch()}>Try again</button></div>
            : q.isPending ? <p className="empty muted">Loading announcements…</p>
            : q.data.items.length === 0 ? <p className="empty">No announcements yet</p>
            : (
              <ul className="articles">
                {q.data.items.map((a) => (
                  <li key={a.id} id={a.id}>
                    <time dateTime={a.created_at}>{shortDate(a.created_at)}</time>
                    <div><h2>{a.title}</h2>{a.content && <p>{a.content}</p>}</div>
                  </li>
                ))}
              </ul>
            )}
          <Pager page={page} pages={q.data?.pages ?? 1} onPage={(p) => { setPage(p); scrollTo({ top: 0 }); }} />
        </div>
      </section>
    </>
  );
}
