import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  APPLICATION_STATUSES, EVENT_TYPES, MESSAGE_STATUSES, announcementSchema, eventSchema, fieldErrors, sessionSchema,
  type Application, type ContactMessage, type NetworkMember, type Page,
} from "@diic/shared";
import { useState, type FormEvent } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router";
import type { z } from "zod";
import { Notice, SelectField, TextArea, TextField } from "../components/fields";
import { RequestError, api } from "../lib/api";
import { dateTime } from "../lib/dates";
import { usePage } from "../lib/usePage";
import { Pager } from "../pages/Events";
import "./admin.css";

type Row = { id: string; created_at: string } & Record<string, unknown>;
const message = (e: unknown) => (e instanceof RequestError ? e.message : "Something went wrong. Please try again.");

export default function Admin() {
  usePage("Admin");
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ email: string }>("/auth/me"), staleTime: Infinity });
  if (me.isPending) return <p className="admin-wait">Loading…</p>;
  if (me.isError) return me.error instanceof RequestError && me.error.status === 401 ? <Login /> : <p className="admin-wait">{message(me.error)}</p>;
  return <Panel email={me.data.email} />;
}

function Login() {
  const client = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = useMutation({
    mutationFn: () => api<{ email: string }>("/auth/login", { method: "POST", body: { email, password } }),
    onSuccess: (me) => client.setQueryData(["me"], me),
  });
  const fields = login.error instanceof RequestError ? login.error.fields : {};
  return (
    <main className="admin-login">
      <form className="panel" onSubmit={(e) => { e.preventDefault(); login.mutate(); }}>
        <img src="/emblem.webp" alt="" width="72" height="72" />
        <h1>Sign in to DIIC admin</h1>
        <TextField label="Email" name="email" type="email" autoComplete="username" value={email} onChange={setEmail} error={fields.email} />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={setPassword} error={fields.password} />
        {login.isError && <Notice kind="bad" title="Could not sign in">{message(login.error)}</Notice>}
        <button className="button solid" disabled={login.isPending}>{login.isPending ? "Signing in…" : "Sign in"}</button>
        <Link to="/">Back to the site</Link>
      </form>
    </main>
  );
}

function Panel({ email }: { email: string }) {
  const client = useQueryClient();
  const counts = useQuery({ queryKey: ["admin", "summary"], queryFn: () => api<Record<string, number>>("/admin/summary") }).data;
  const signOut = async () => { await api("/auth/logout", { method: "POST" }).catch(() => {}); client.clear(); location.assign("/admin"); };
  const tabs: [string, string, number?][] = [
    ["applications", "Applications", counts?.applications], ["messages", "Messages", counts?.messages], ["network", "Network", counts?.network],
    ["announcements", "Announcements"], ["events", "Events"], ["sessions", "Sessions"],
  ];
  return (
    <div className="admin">
      <header>
        <Link to="/" className="brand"><img src="/emblem.webp" alt="" width="48" height="48" /><span>DIIC admin</span></Link>
        <nav aria-label="Admin"><ul>{tabs.map(([to, label, n]) => <li key={to}><NavLink to={`/admin/${to}`}>{label}{!!n && <b>{n}<span className="sr"> new</span></b>}</NavLink></li>)}</ul></nav>
        <div className="admin-user"><span>{email}</span><button className="button plain small" onClick={() => void signOut()}>Sign out</button></div>
      </header>
      <main>
        <Routes>
          <Route index element={<Navigate to="applications" replace />} />
          <Route path="applications" element={<Inbox<Application> path="applications" title="Applications" statuses={APPLICATION_STATUSES} head={(a) => [a.startup_name, `${a.full_name}, ${a.stage}, ${a.industry}`]} details={applicationDetails} />} />
          <Route path="messages" element={<Inbox<ContactMessage> path="messages" title="Messages" statuses={MESSAGE_STATUSES} head={(m) => [m.subject || "No subject", m.name]} details={(m) => [["Email", mail(m.email)], ["Message", m.message]]} />} />
          <Route path="network" element={<Inbox<NetworkMember> path="network" title="Network" statuses={MESSAGE_STATUSES} head={(m) => [m.full_name, [m.role, m.organization].filter(Boolean).join(", ")]} details={(m) => [["Email", mail(m.email)], ["Phone", m.phone], ["Organization", m.organization], ["About", m.message]]} />} />
          <Route path="announcements" element={<Editor path="announcements" one="announcement" title="Announcements" schema={announcementSchema} fields={[{ name: "title", label: "Title" }, { name: "content", label: "Text (optional)", kind: "area" }]} summary={(r) => dateTime(r.created_at)} />} />
          <Route path="events" element={<Editor path="events" one="event" title="Events" schema={eventSchema} summary={(r) => `${r.type}, ${dateTime(String(r.starts_at))}`} fields={[
            { name: "title", label: "Title" }, { name: "type", label: "Type", kind: "select", options: EVENT_TYPES },
            { name: "starts_at", label: "Starts (India time)", kind: "datetime" }, { name: "ends_at", label: "Ends (India time)", kind: "datetime" },
            { name: "location", label: "Location" }, { name: "seats", label: "Seats (optional)" }, { name: "description", label: "Description", kind: "area" }]} />} />
          <Route path="sessions" element={<Editor path="sessions" one="session" title="Capacity building sessions" schema={sessionSchema} summary={(r) => String(r.date)} fields={[
            { name: "title", label: "Title" }, { name: "date", label: "Dates, as shown on the site" }, { name: "format", label: "Format" },
            { name: "seats", label: "Seats (optional)" }, { name: "position", label: "Order in the list", kind: "number" }]} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}

const mail = (v: string) => <a href={`mailto:${v}`}>{v}</a>;
const web = (v: string) => v && <a href={v} target="_blank" rel="noopener noreferrer nofollow">{v}</a>;
const applicationDetails = (a: Application): [string, React.ReactNode][] => [
  ["Email", mail(a.email)], ["Phone", <a href={`tel:${a.phone.replace(/\s/g, "")}`}>{a.phone}</a>], ["LinkedIn", web(a.linkedin)], ["Website", web(a.website)],
  ["Pitch deck", a.pitch_deck && <a href={`/api/admin/applications/${a.id}/deck`}>{a.pitch_deck.name} ({(a.pitch_deck.size / 1048576).toFixed(1)} MB)</a>],
  ["Team size", a.team_size], ["Problem", a.problem], ["Solution", a.solution], ["Unique value", a.usp], ["Target market", a.market],
  ["Users", a.users], ["Monthly revenue", a.revenue], ["Funding raised", a.funding], ["Why DIIC", a.reason],
];

function Inbox<T extends { id: string; created_at: string; status: string }>({ path, title, statuses, head, details }: {
  path: string; title: string; statuses: readonly string[]; head: (r: T) => [string, string]; details: (r: T) => [string, React.ReactNode][];
}) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["admin", path, status, page], queryFn: () => api<Page<T>>(`/admin/${path}?page=${page}&status=${encodeURIComponent(status)}`) });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin"] });
  const change = useMutation({ mutationFn: (v: { id: string; status: string }) => api(`/admin/${path}/${v.id}`, { method: "PUT", body: { status: v.status } }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api(`/admin/${path}/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const failed = change.error ?? remove.error;

  return (
    <>
      <div className="admin-title">
        <h1>{title}</h1>
        <label>Show <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">all</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      {failed && <Notice kind="bad" title="Change not saved">{message(failed)}</Notice>}
      {q.isError ? <p>{message(q.error)}</p> : q.isPending ? <p>Loading…</p> : !q.data.items.length ? <p className="admin-empty">Nothing here yet.</p> : (
        <ul className="records">
          {q.data.items.map((r) => {
            const [a, b] = head(r);
            return (
              <li key={r.id}>
                <details>
                  <summary><strong>{a}</strong><span>{b}</span><time dateTime={r.created_at}>{dateTime(r.created_at)}</time><em data-status={r.status}>{r.status}</em></summary>
                  <dl>{details(r).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  <div className="record-actions">
                    <label>Status <select value={r.status} disabled={change.isPending} onChange={(e) => change.mutate({ id: r.id, status: e.target.value })}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
                    <button className="danger" onClick={() => { if (confirm(`Delete "${a}"? This cannot be undone.`)) remove.mutate(r.id); }}>Delete</button>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={q.data?.pages ?? 1} onPage={setPage} />
    </>
  );
}

interface Field { name: string; label: string; kind?: "text" | "area" | "select" | "datetime" | "number"; options?: readonly string[] }

/* Event times are entered and shown in India time wherever the admin happens to be. */
const toLocal = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);
const fromLocal = (v: string) => (v ? `${v}:00+05:30` : "");

function Editor({ path, one, title, schema, fields, summary }: {
  path: string; one: string; title: string; schema: z.ZodType; fields: Field[]; summary: (r: Row) => string;
}) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const q = useQuery({ queryKey: ["admin", path, page], queryFn: () => api<Page<Row>>(`/admin/${path}?page=${page}`) });
  const refresh = () => client.invalidateQueries();
  const remove = useMutation({ mutationFn: (id: string) => api(`/admin/${path}/${id}`, { method: "DELETE" }), onSuccess: refresh });

  if (editing) return <EditForm key={editing === "new" ? "new" : editing.id} {...{ path, one, schema, fields }} row={editing === "new" ? null : editing} onDone={() => { setEditing(null); void refresh(); }} onCancel={() => setEditing(null)} />;
  return (
    <>
      <div className="admin-title"><h1>{title}</h1><button className="button solid small" onClick={() => setEditing("new")}>Add {one}</button></div>
      {remove.isError && <Notice kind="bad" title="Not deleted">{message(remove.error)}</Notice>}
      {q.isError ? <p>{message(q.error)}</p> : q.isPending ? <p>Loading…</p> : !q.data.items.length ? <p className="admin-empty">None yet. Add the first {one} and it appears on the site.</p> : (
        <ul className="records">
          {q.data.items.map((r) => (
            <li key={r.id} className="record-row">
              <div><strong>{String(r.title)}</strong><span>{summary(r)}</span></div>
              <em data-status={r.published ? "accepted" : "handled"}>{r.published ? "published" : "hidden"}</em>
              <button className="button plain small" onClick={() => setEditing(r)}>Edit</button>
              <button className="danger" onClick={() => { if (confirm(`Delete "${String(r.title)}"? This cannot be undone.`)) remove.mutate(r.id); }}>Delete</button>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={q.data?.pages ?? 1} onPage={setPage} />
    </>
  );
}

function EditForm({ path, one, schema, fields, row, onDone, onCancel }: {
  path: string; one: string; schema: z.ZodType; fields: Field[]; row: Row | null; onDone: () => void; onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => {
    const v = row?.[f.name];
    return [f.name, v == null ? (f.kind === "number" ? "0" : "") : f.kind === "datetime" ? toLocal(String(v)) : String(v)];
  })));
  const [published, setPublished] = useState(row ? Boolean(row.published) : true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (body: unknown) => api(`/admin/${path}${row ? `/${row.id}` : ""}`, { method: row ? "PUT" : "POST", body }),
    onSuccess: onDone,
    onError: (e) => e instanceof RequestError && setErrors(e.fields),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = { ...Object.fromEntries(fields.map((f) => [f.name, f.kind === "datetime" ? fromLocal(values[f.name]!) : values[f.name]])), published };
    const r = schema.safeParse(body);
    if (!r.success) return setErrors(fieldErrors(r.error));
    save.mutate(body);
  };
  return (
    <form className="panel admin-form" onSubmit={submit} noValidate>
      <h1>{row ? `Edit ${one}` : `Add ${one}`}</h1>
      {fields.map((f) => {
        const p = { label: f.label, name: f.name, value: values[f.name]!, error: errors[f.name], onChange: (v: string) => { setValues((o) => ({ ...o, [f.name]: v })); setErrors((o) => ({ ...o, [f.name]: "" })); } };
        if (f.kind === "area") return <TextArea key={f.name} {...p} rows={6} />;
        if (f.kind === "select") return <SelectField key={f.name} {...p} options={f.options!} placeholder="Choose…" />;
        return <TextField key={f.name} {...p} type={f.kind === "datetime" ? "datetime-local" : f.kind === "number" ? "number" : "text"} />;
      })}
      <label className="agree"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /><span>Show on the site</span></label>
      {save.isError && <Notice kind="bad" title="Not saved">{message(save.error)}</Notice>}
      <div className="actions"><button className="button solid" disabled={save.isPending}>{save.isPending ? "Saving…" : `Save ${one}`}</button><button type="button" className="button plain" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
