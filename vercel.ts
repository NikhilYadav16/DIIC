/*
 * Vercel builds and serves the website. Requests to /api are passed on to the API on Render,
 * so the browser only ever talks to one address: no CORS, and the admin cookie works in
 * Safari on iPhone, which blocks cookies from other sites.
 *
 * Set API_ORIGIN in Vercel > Project > Settings > Environment Variables,
 * for example https://diic-api.onrender.com
 */
const api = (process.env.API_ORIGIN ?? "").trim().replace(/\/+$/, "");
if (!/^https:\/\/[^/]+$/.test(api)) {
  throw new Error("Set API_ORIGIN to your Render service address, e.g. https://your-service.onrender.com");
}
const uploads = process.env.VITE_UPLOAD_ORIGIN ? ` ${process.env.VITE_UPLOAD_ORIGIN}` : "";

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self'${uploads}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const cache = (source: string, value: string) => ({ source, headers: [{ key: "Cache-Control", value }] });

export const config = {
  framework: "vite",
  installCommand: "npm ci --include=dev",
  buildCommand: "npm run build -w client",
  outputDirectory: "client/dist",
  rewrites: [
    { source: "/api/:path*", destination: `${api}/api/:path*` },
    // every page is index.html; a missing asset stays a 404
    { source: "/((?!api/|assets/|formations/|posters/).*)", destination: "/index.html" },
  ],
  headers: [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
    cache("/assets/(.*)", "public, max-age=31536000, immutable"),
    cache("/(formations|posters)/(.*)", "public, max-age=86400, stale-while-revalidate=604800"),
  ],
};
