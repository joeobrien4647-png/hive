import { describe, it, expect, vi } from 'vitest';
import { createLogger, noopLogger } from './logger';

describe('createLogger', () => {
  it('creates logger with module name', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const log = createLogger('test-module');
    log.info('hello');
    expect(spy).toHaveBeenCalledOnce();
    const output = JSON.parse(spy.mock.calls[0][0] as string);
    expect(output.module).toBe('test-module');
    expect(output.msg).toBe('hello');
    expect(output.level).toBe('info');
    spy.mockRestore();
  });

  it('includes data when provided', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const log = createLogger('test');
    log.info('with data', { key: 'value' });
    const output = JSON.parse(spy.mock.calls[0][0] as string);
    expect(output.data).toEqual({ key: 'value' });
    spy.mockRestore();
  });

  it('writes errors to stderr', () => {
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const log = createLogger('test');
    log.error('bad thing');
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});

describe('noopLogger', () => {
  it('does nothing', () => {
    const spy = vi.spyOn(process.stdout, 'write');
    noopLogger.info('should not appear');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
