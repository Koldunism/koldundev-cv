import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** `false` on the server and during hydration, `true` afterwards: no hydration mismatch. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
