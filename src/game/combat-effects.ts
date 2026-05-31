import type { SimEvent } from "@content/schemas";

export function recentEventsIndicateReset(recentEvents: readonly SimEvent[]): boolean {
  return recentEvents.length === 0 || recentEvents.every((event) => event.tick === 0);
}
