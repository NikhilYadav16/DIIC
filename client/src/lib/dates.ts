const zone = "Asia/Kolkata";
const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: zone });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", timeZone: zone });
const month = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: zone });
const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: zone });
const full = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone });

export const shortDate = (iso: string) => short.format(new Date(iso));
export const dayOf = (iso: string) => day.format(new Date(iso));
export const monthOf = (iso: string) => month.format(new Date(iso));
export const dateTime = (iso: string) => full.format(new Date(iso));

export function timeRange(start: string, end: string) {
  const a = new Date(start), b = new Date(end);
  return short.format(a) === short.format(b)
    ? `${short.format(a)}, ${time.format(a)} to ${time.format(b)}`
    : `${short.format(a)} to ${short.format(b)}`;
}
