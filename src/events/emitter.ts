// TODO: Replace inline types with imports from '../types' once available
// import type { HiveEvent, HiveEventType } from '../types';

/** Event types emitted during agent lifecycle */
export type HiveEventType =
  | 'run:start'
  | 'run:complete'
  | 'run:error'
  | 'tool:start'
  | 'tool:complete'
  | 'tool:error';

/** Base event shape for all Hive events */
export interface HiveEvent {
  type: HiveEventType;
  timestamp: string;
  [key: string]: unknown;
}

type EventListener = (event: HiveEvent) => void;

export interface EventEmitter {
  on(type: HiveEventType | '*', listener: EventListener): () => void;
  emit(event: HiveEvent): void;
}

export function createEventEmitter(): EventEmitter {
  const listeners = new Map<string, Set<EventListener>>();

  return {
    on(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
      return () => { listeners.get(type)?.delete(listener); };
    },

    emit(event) {
      const targets = [
        ...(listeners.get(event.type) ?? []),
        ...(listeners.get('*') ?? []),
      ];
      for (const listener of targets) {
        try { listener(event); } catch { /* don't let one broken listener kill others */ }
      }
    },
  };
}
