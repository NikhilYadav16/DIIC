import { useQuery } from "@tanstack/react-query";
import type { Announcement, Page } from "@diic/shared";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { PhotoTile } from "../components/Tilt";
import { Actions } from "../components/ui";
import { quickLinks, slides } from "../content/home";
import { api } from "../lib/api";
import { shortDate } from "../lib/dates";
import { usePage } from "../lib/usePage";
import { StageSlot } from "../stage/Stage";
import { prefersReducedMotion } from "../stage/quality";

function Hero() {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const slide = slides[current]!;

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => { if (!document.hidden && scrollY < innerHeight * 0.6) setCurrent((c) => (c + 1) % slides.length); }, 7000);
    return () => clearInterval(t);
  }, [playing, current]);

  return (
    <section className="hero home-hero mist" aria-label="Introduction">
      <div className="wrap hero-grid">
        <StageSlot shape={slide.shape} className="hero-slot" eager />
        <div className="hero-copy">
          {/* every slide is laid out in the same cell, so the page never jumps between them */}
          <div className="slides" aria-live={playing ? "off" : "polite"}>
            {slides.map((s, i) => {
              const Title = i === 0 ? "h1" : "h2";
              return (
                <div key={s.tag} className="slide" data-on={i === current} inert={i !== current}>
                  <p className="tag">{s.tag}</p>
                  <Title className="display">{s.title}</Title>
                  <p className="lead">{s.text}</p>
                  <Actions items={s.actions} />
                </div>
              );
            })}
          </div>
          <div className="slide-nav" role="group" aria-label="Choose an introduction">
            {slides.map((s, i) => (
              <button key={s.tag} aria-pressed={i === current} onClick={() => { setCurrent(i); setPlaying(false); }}>{s.tag}</button>
            ))}
            <button className="slide-pause" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause rotation" : "Resume rotation"}>
              {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function News() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["announcements", "latest"],
    queryFn: () => api<Page<Announcement>>("/announcements?limit=4"),
  });
  return (
    <div className="news-panel">
      <header><h3>News & Announcement</h3><Link to="/news">View all</Link></header>
      {isPending ? <p className="muted">Loading announcements…</p>
        : isError ? <p className="muted">Failed to load announcements</p>
        : data.items.length === 0 ? <p className="muted">No announcements yet</p>
        : (
          <ul>
            {data.items.map((a) => (
              <li key={a.id}><Link to={`/news#${a.id}`}>{a.title}</Link><time dateTime={a.created_at}>{shortDate(a.created_at)}</time></li>
            ))}
          </ul>
        )}
    </div>
  );
}

function QuickLinks() {
  const [shape, setShape] = useState(quickLinks[3]!.shape);
  return (
    <section className="section mist">
      <div className="wrap quick">
        <h2 className="sr">More from DIIC</h2>
        <ul>
          {quickLinks.map((q) => (
            <li key={q.to} data-on={shape === q.shape}>
              <Link to={q.to} onPointerEnter={() => setShape(q.shape)} onFocus={() => setShape(q.shape)}>{q.label}</Link>
            </li>
          ))}
        </ul>
        <StageSlot shape={shape} className="quick-slot" />
      </div>
    </section>
  );
}

export default function Home() {
  usePage();
  return (
    <>
      <Hero />
      <section className="section white">
        <div className="wrap mosaic">
          <h2 className="sr">What we do</h2>
          <PhotoTile to="/incubation" image="/incubation.webp" label="Incubation" className="tall" width={406} height={676} />
          <PhotoTile to="/events" image="/events.webp" label="Events" width={552} height={276} />
          <News />
          <PhotoTile to="/capacity-building" image="/capacity-building.webp" label="Capacity Building" width={1024} height={1024} />
          <PhotoTile to="/social-entrepreneurship" image="/social-entrepreneurship.webp" label="Social Entrepreneurship" width={548} height={148} />
        </div>
      </section>
      <QuickLinks />
    </>
  );
}
