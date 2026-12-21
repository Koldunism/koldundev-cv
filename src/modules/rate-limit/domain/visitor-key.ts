import { createHmac } from "node:crypto";
import { type Feature, LIMITS, utcDay, windowStart } from "./policy";

/**
 * `<feature>:<HMAC-SHA256(ip, secret ‖ YYYY-MM-DD)>:<window start, epoch seconds>`. The daily
 * salt means the same visitor cannot be linked across days, and the IP never appears in clear
 * text (ADR-006). A missing IP hashes as `unknown`, a bucket shared by all such requests.
 */
export function visitorKey(feature: Feature, ip: string | null, secret: string, now: Date): string {
  const hash = createHmac("sha256", `${secret}${utcDay(now)}`)
    .update(ip ?? "unknown")
    .digest("hex");
  const start = windowStart(now, LIMITS[feature].windowSec).getTime() / 1000;
  return `${feature}:${hash}:${start}`;
}
