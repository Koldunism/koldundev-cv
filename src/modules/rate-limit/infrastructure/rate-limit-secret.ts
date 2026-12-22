const MIN_SECRET_LENGTH = 32;

/** The HMAC key of visitor IPs (ADR-006), shared by every feature that consumes the limit. */
export function rateLimitSecret(env: Record<string, string | undefined>): string {
  const secret = env.RATE_LIMIT_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`RATE_LIMIT_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  return secret;
}
