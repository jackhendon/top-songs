import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true after that.
 *
 * Use it to read browser-only state, such as localStorage or the query string,
 * without calling setState inside an effect. On a client-side navigation it is
 * true from the first render.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
