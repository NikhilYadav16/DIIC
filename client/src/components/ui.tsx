import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Action } from "../content/home";
import { StageSlot } from "../stage/Stage";
import type { FormationName } from "../stage/formations";

export function ButtonLink({ to, children, kind = "solid" }: { to: string; children: ReactNode; kind?: "solid" | "plain" }) {
  return <Link to={to} className={`button ${kind}`}>{children}</Link>;
}

export function Actions({ items }: { items: Action[] }) {
  return (
    <div className="actions">
      {items.map((a, i) => <ButtonLink key={a.to + a.label} to={a.to} kind={i ? "plain" : "solid"}>{a.label}</ButtonLink>)}
    </div>
  );
}

export function PageHero({ tag, title, intro, actions, shape, build, children }: {
  tag?: string; title: string; intro: string; actions?: Action[]; shape: FormationName; build?: number; children?: ReactNode;
}) {
  return (
    <section className="hero page-hero mist">
      <div className="wrap hero-grid">
        <StageSlot shape={shape} build={build} className="hero-slot" eager />
        <div className="hero-copy">
          {tag && <p className="tag">{tag}</p>}
          <h1>{title}</h1>
          <p className="lead">{intro}</p>
          {actions && <Actions items={actions} />}
          {children}
        </div>
      </div>
    </section>
  );
}

/** Heading on the left, content on the right; stacked on phones. */
export function Section({ tag, title, intro, tone = "white", children, aside }: {
  tag?: string; title: string; intro?: string; tone?: "white" | "mist"; children: ReactNode; aside?: ReactNode;
}) {
  return (
    <section className={`section ${tone}`}>
      <div className="wrap rail">
        <header className="rail-head">
          {tag && <p className="tag">{tag}</p>}
          <h2>{title}</h2>
          {intro && <p className="muted">{intro}</p>}
          {aside}
        </header>
        <div className="rail-body">{children}</div>
      </div>
    </section>
  );
}

export function Stats({ items }: { items: { value: string; label: string }[] }) {
  return (
    <section className="stats">
      <dl className="wrap">
        {items.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
    </section>
  );
}

export function Rows({ items }: { items: { title: string; text: string }[] }) {
  return (
    <dl className="rows">
      {items.map((i) => <div key={i.title}><dt>{i.title}</dt><dd>{i.text}</dd></div>)}
    </dl>
  );
}

export function Checks({ items }: { items: string[] }) {
  return <ul className="checks">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
}

export function Chips({ items, label }: { items: string[]; label?: string }) {
  return (
    <div className="chips">
      {label && <p>{label}</p>}
      <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

export function Closing({ title, text, actions, shape }: { title: string; text: string; actions: Action[]; shape?: FormationName }) {
  return (
    <section className="closing">
      <div className={`wrap ${shape ? "closing-grid" : ""}`}>
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
          <Actions items={actions} />
        </div>
        {shape && <StageSlot shape={shape} className="closing-slot" />}
      </div>
    </section>
  );
}
