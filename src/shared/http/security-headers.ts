export type Header = { key: string; value: string };

/**
 * `https://<region>.i.posthog.com` (ingestion) and `https://<region>-assets.i.posthog.com`
 * (project config and SDK assets, also needed by `connect-src` since posthog-js 1.451).
 * Anything that is not an https PostHog Cloud host yields nothing: the CSP then allows no
 * external connection.
 */
export function posthogHostsFrom(host: string | undefined): string[] {
  if (!host) return [];
  let url: URL;
  try {
    url = new URL(host);
  } catch {
    return [];
  }
  const match = /^([a-z]+)\.i\.posthog\.com$/.exec(url.hostname);
  if (url.protocol !== "https:" || !match) return [];
  return [url.origin, `https://${match[1]}-assets.i.posthog.com`];
}

/**
 * Strict CSP compatible with a static site: no nonces (they force per-request rendering), no
 * inline scripts (Next's SRI hashes cover the bundles) and no eval outside development.
 * Inline is allowed for styles only: React emits `style` attributes.
 */
export function buildSecurityHeaders({
  posthogHost,
  isDev,
  allowInlineScripts = false,
}: {
  posthogHost: string | undefined;
  isDev: boolean;
  /** Only for the test-only dynamic route: its inline scripts cannot be hashed at build time. */
  allowInlineScripts?: boolean;
}): Header[] {
  const csp = [
    "default-src 'self'",
    `script-src 'self'${allowInlineScripts ? " 'unsafe-inline'" : ""}${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${["'self'", ...posthogHostsFrom(posthogHost)].join(" ")}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  ];
}
