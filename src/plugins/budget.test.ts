import { describe, it, expect, vi } from 'vitest';
import { createBudgetPlugin, checkBudget, recordSpend } from './budget';
import { createMemoryStorage } from '../storage/memory';

describe('checkBudget', () => {
  it('allows when no budget record exists', () => {
    const storage = createMemoryStorage();
    const result = checkBudget(storage, 'test-agent');
    expect(result.allowed).toBe(true);
    expect(result.remainingUsd).toBe(Infinity);
  });

  it('allows when budget has remaining funds', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0.5, periodStart: today });
    const result = checkBudget(storage, 'test');
    expect(result.allowed).toBe(true);
    expect(result.remainingUsd).toBeCloseTo(0.5);
  });

  it('denies when budget exhausted', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 1.0, periodStart: today });
    const result = checkBudget(storage, 'test');
    expect(result.allowed).toBe(false);
  });
});

describe('recordSpend', () => {
  it('creates budget record if none exists', () => {
    const storage = createMemoryStorage();
    recordSpend(storage, 'test', 0.05);
    const today = new Date().toISOString().split('T')[0];
    expect(storage.getBudget('test', today)?.spentUsd).toBe(0.05);
  });

  it('increments existing budget', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0.3, periodStart: today });
    recordSpend(storage, 'test', 0.2);
    expect(storage.getBudget('test', today)?.spentUsd).toBeCloseTo(0.5);
  });
});

describe('BudgetPlugin', () => {
  it('aborts run when budget exceeded', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 0.10, spentUsd: 0.10, periodStart: today });
    const plugin = createBudgetPlugin();
    const result = plugin.beforeRun!({
      agent: { name: 'test', model: 'sonnet', prompt: '' },
      runId: 'run-1', storage, emit: vi.fn(),
    });
    expect(result).toEqual({ abort: true, reason: expect.stringContaining('Budget exceeded') });
  });
});
