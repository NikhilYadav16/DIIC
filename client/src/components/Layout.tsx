import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { footerNav, mainNav, site } from "../content/site";
import { StageProvider } from "../stage/Stage";

const icons = {
  linkedin: { label: "LinkedIn", d: "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.8v1.6h.05c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.78 2.55 4.78 5.87V21h-4v-5.1c0-1.22-.02-2.78-1.75-2.78-1.76 0-2.03 1.32-2.03 2.69V21H9.5V9.75Z" },
  x: { label: "X", d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
  youtube: { label: "YouTube", d: "M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 2.02C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58ZM9.75 15.02V8.98L15.5 12l-5.75 3.02Z" },
};

function Social() {
  const links = (Object.keys(icons) as (keyof typeof icons)[]).filter((k) => site.social[k]);
  return (
    <div className="social">
      <span>Follow us on</span>
      {links.map((k) => (
        <a key={k} href={site.social[k]} target="_blank" rel="noopener noreferrer" aria-label={icons[k].label}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d={icons[k].d} /></svg>
        </a>
      ))}
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const wide = matchMedia("(min-width: 1080px)");
    const close = () => setOpen(false);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); toggle.current?.focus(); } };
    document.documentElement.classList.add("menu-open");
    addEventListener("keydown", key);
    wide.addEventListener("change", close);
    return () => {
      document.documentElement.classList.remove("menu-open");
      removeEventListener("keydown", key);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <header className="site-header" data-open={open}>
      <div className="wrap header-row">
        <Link to="/" className="brand" aria-label={`${site.name}, home`}>
          <img src="/emblem.webp" alt="" width="56" height="56" />
          <span>{site.name}</span>
        </Link>
        <nav id="menu" aria-label="Main">
          <ul>{mainNav.map((l) => <li key={l.to}><NavLink to={l.to} end={l.to === "/"}>{l.label}</NavLink></li>)}</ul>
          <Link to="/apply" className="button solid small">Apply for Incubation</Link>
          <Social />
        </nav>
        <button ref={toggle} className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          <span className="sr">{open ? "Close menu" : "Open menu"}</span>
        </button>
      </div>
    </header>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <StageProvider>
      <a href="#main" className="skip">Skip to content</a>
      <Header />
      <main id="main" ref={main} tabIndex={-1}><Outlet /></main>
      <footer className="site-footer">
        <div className="wrap">
          <nav aria-label="Footer"><ul>{footerNav.map((l) => <li key={l.to}><Link to={l.to}>{l.label}</Link></li>)}</ul></nav>
          <p>© {new Date().getFullYear()} Innovation and Incubation Centre. All rights reserved.</p>
        </div>
      </footer>
      <ScrollRestoration />
    </StageProvider>
  );
}
