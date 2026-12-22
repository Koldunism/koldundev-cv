export type GuardOptions = { maxBytes: number; allowedOrigin: string };
export type GuardResult = { ok: true; body: unknown } | { ok: false; response: Response };

function reject(status: number, code: string, headers?: Record<string, string>): GuardResult {
  // Fixed bodies only: nothing about the request or the server leaks into an error.
  return { ok: false, response: Response.json({ code }, { status, headers }) };
}

function isJson(contentType: string | null): boolean {
  return contentType?.split(";")[0]?.trim().toLowerCase() === "application/json";
}

/** Reads at most `maxBytes`, counting the bytes actually received (Content-Length can lie). */
async function readLimited(request: Request, maxBytes: number): Promise<string | null> {
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Gate for the JSON POST endpoints, in this order: method (405), same origin (403, an absent
 * `Origin` is rejected too), JSON content type (415), size (413), valid JSON (400).
 */
export async function assertSameOriginJsonPost(
  request: Request,
  { maxBytes, allowedOrigin }: GuardOptions,
): Promise<GuardResult> {
  if (request.method !== "POST") {
    return reject(405, "METHOD_NOT_ALLOWED", { Allow: "POST" });
  }
  if (request.headers.get("origin") !== allowedOrigin) return reject(403, "FORBIDDEN_ORIGIN");
  if (!isJson(request.headers.get("content-type"))) return reject(415, "UNSUPPORTED_MEDIA_TYPE");

  const text = await readLimited(request, maxBytes);
  if (text === null) return reject(413, "PAYLOAD_TOO_LARGE");
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return reject(400, "VALIDATION_ERROR");
  }
}

/**
 * Origin the endpoints accept: the preview URL on a Vercel preview, `SITE_URL` otherwise.
 * `null` (nothing configured, or not a URL) must make every request fail closed.
 */
export function allowedOriginFromEnv(env: Record<string, string | undefined>): string | null {
  const raw =
    env.VERCEL_ENV === "preview" && env.VERCEL_URL ? `https://${env.VERCEL_URL}` : env.SITE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** First address of `x-forwarded-for` (set by the platform); `null` when absent. */
export function clientIp(headers: Headers): string | null {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first ? first : null;
}
