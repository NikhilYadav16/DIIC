import type { ApiError } from "@diic/shared";

export class RequestError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) { super(message); }
}

const offline = "We could not reach the server. Check your connection and try again.";

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      ...(init.body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) }),
    });
  } catch {
    throw new RequestError(offline, 0);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const e = data as ApiError | null;
    throw new RequestError(e?.error ?? "The server is not responding. Please try again in a minute.", res.status, e?.fields);
  }
  return data as T;
}

/** Multipart upload with progress, which fetch cannot report. */
export function upload(path: string, form: FormData, onProgress: (fraction: number) => void): Promise<void> {
  const origin = import.meta.env.VITE_UPLOAD_ORIGIN ?? "";
  return new Promise((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${origin}/api${path}`);
    x.responseType = "json";
    x.timeout = 180_000;
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return ok();
      const e = x.response as ApiError | null;
      fail(new RequestError(e?.error ?? "The server is not responding. Please try again in a minute.", x.status, e?.fields));
    };
    x.onerror = x.ontimeout = () => fail(new RequestError(offline, 0));
    x.send(form);
  });
}

/** Free hosting tiers put idle servers to sleep. Wake ours while the visitor is still typing. */
export const wakeServer = () => void fetch("/api/health").catch(() => {});
