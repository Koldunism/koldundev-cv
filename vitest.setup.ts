/**
 * Unit and integration tests never reach a real paid or production service: no credentials in the
 * environment and no outbound HTTP except to this machine. The Anthropic SDK can also find
 * credentials on disk (`ant auth login`), so blocking the network is the guard that counts.
 * Integration tests talk to the local PostgreSQL through `openTestDb` (pg sockets, not fetch),
 * which refuses any host other than localhost.
 */
const SECRETS = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_PROFILE",
  "DATABASE_URL",
  "DIRECT_URL",
  "RATE_LIMIT_SECRET",
] as const;
for (const name of SECRETS) delete process.env[name];

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const realFetch = globalThis.fetch;

globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : input.toString());
  if (!LOCAL_HOSTS.has(url.hostname)) {
    return Promise.reject(new Error(`Network access is blocked in tests: ${url.hostname}`));
  }
  return realFetch(input, init);
};
