import { describe, it, expect, vi } from 'vitest';
import { createEventEmitter } from './emitter';

describe('EventEmitter', () => {
  it('emits events to listeners', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('run:complete', listener);
    const event = { type: 'run:complete' as const, timestamp: new Date().toISOString() };
    emitter.emit(event);
    expect(listener).toHaveBeenCalledWith(event);
  });

  it('unsubscribes when calling returned function', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    const unsub = emitter.on('run:start', listener);
    unsub();
    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });
    expect(listener).not.toHaveBeenCalled();
  });

  it('does not deliver events of wrong type', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('run:error', listener);
    emitter.emit({ type: 'run:complete', timestamp: new Date().toISOString() });
    expect(listener).not.toHaveBeenCalled();
  });

  it('wildcard listener receives all events', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('*', listener);
    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });
    emitter.emit({ type: 'run:complete', timestamp: new Date().toISOString() });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('survives listener errors', () => {
    const emitter = createEventEmitter();
    const badListener = vi.fn(() => { throw new Error('boom'); });
    const goodListener = vi.fn();
    emitter.on('run:start', badListener);
    emitter.on('run:start', goodListener);
    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });
    expect(goodListener).toHaveBeenCalledOnce();
  });
});
