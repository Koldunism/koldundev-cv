import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";
import { type Feature, LIMITS, utcDay, windowStart } from "./policy";

/**
 * What counts as one visitor: the address in IPv4, the /64 network in IPv6. A single IPv6
 * connection owns at least a /64 and can use a new address of it for every request.
 */
function networkOf(ip: string): string {
  const address = ip.split("%")[0] ?? ip;
  if (!isIPv6(address)) return ip;
  // The URL parser writes every IPv6 address in one form: lower case, no leading zeros, hex only.
  const canonical = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const [head = "", tail] = canonical.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];

  const [high, low] = groups.slice(6).map((group) => Number.parseInt(group, 16));
  if (groups.slice(0, 6).join(":") === "0:0:0:0:0:ffff" && high !== undefined && low !== undefined)
    return [high >> 8, high & 255, low >> 8, low & 255].join(".");
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/**
 * `<feature>:<HMAC-SHA256(network of ip, secret ‖ YYYY-MM-DD)>:<window start, epoch seconds>`. The daily
 * salt means the same visitor cannot be linked across days, and the IP never appears in clear
 * text (ADR-006). A missing IP hashes as `unknown`, a bucket shared by all such requests.
 */
export function visitorKey(feature: Feature, ip: string | null, secret: string, now: Date): string {
  const hash = createHmac("sha256", `${secret}${utcDay(now)}`)
    .update(ip ? networkOf(ip) : "unknown")
    .digest("hex");
  const start = windowStart(now, LIMITS[feature].windowSec).getTime() / 1000;
  return `${feature}:${hash}:${start}`;
}
