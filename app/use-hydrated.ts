import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False during server rendering, true once this page's JavaScript is running. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
