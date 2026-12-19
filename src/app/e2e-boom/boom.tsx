"use client";

import { useEffect, useState } from "react";

const KEY = "e2e-boom-thrown";

/**
 * Throws while rendering on the client, once per browser session, to exercise `error.tsx`; the
 * retry then renders normally, which proves that Reload really re-renders. The message is a canary.
 */
export function Boom() {
  const [boom, setBoom] = useState(false);
  const [recovered, setRecovered] = useState(false);
  useEffect(() => {
    if (window.sessionStorage.getItem(KEY) === null) {
      window.sessionStorage.setItem(KEY, "1");
      setBoom(true);
    } else {
      setRecovered(true);
    }
  }, []);
  if (boom) throw new Error("secret-internal-detail");
  return <p>{recovered ? "Recovered after retry." : "Rendering…"}</p>;
}
