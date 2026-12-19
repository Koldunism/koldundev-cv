"use client";

import { useEffect, useState } from "react";

/** Throws while rendering on the client, to exercise `error.tsx`. The message is a canary. */
export function Boom() {
  const [boom, setBoom] = useState(false);
  useEffect(() => setBoom(true), []);
  if (boom) throw new Error("secret-internal-detail at /src/secret.ts process.env.SECRET_KEY");
  return <p>Rendering…</p>;
}
