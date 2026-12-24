"use client";

import { useEffect, useState } from "react";
import { isStale } from "@/modules/build-insights/domain/metrics-age";

/**
 * "⚠ Last updated {date}" for metrics older than 30 days. The age is measured when the page is
 * visited: the page is static and every deploy brings new metrics, so at build time they are
 * always recent.
 */
export function StaleNotice({ generatedAt }: { generatedAt: string }) {
  const [stale, setStale] = useState(false);

  useEffect(() => setStale(isStale(generatedAt, new Date())), [generatedAt]);

  if (!stale) return null;
  return (
    <p className="font-mono text-ui text-status-warning">
      <span aria-hidden="true">⚠︎ </span>Last updated {generatedAt.slice(0, 10)}
    </p>
  );
}
