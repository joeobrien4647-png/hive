import { describe, it, expect } from 'vitest';
import { createMemoryStorage } from './memory';

describe('MemoryStorage', () => {
  it('saves and retrieves a run', () => {
    const storage = createMemoryStorage();
    const run = {
      id: 'run-1', agentName: 'test', status: 'running' as const,
      trigger: 'manual', model: 'sonnet', startedAt: new Date().toISOString(),
    };
    storage.saveRun(run);
    expect(storage.getRun('run-1')).toEqual(run);
  });

  it('updates a run', () => {
    const storage = createMemoryStorage();
    storage.saveRun({
      id: 'run-1', agentName: 'test', status: 'running',
      trigger: 'manual', model: 'sonnet', startedAt: new Date().toISOString(),
    });
    storage.updateRun('run-1', { status: 'completed', tokensUsed: 100 });
    expect(storage.getRun('run-1')?.status).toBe('completed');
    expect(storage.getRun('run-1')?.tokensUsed).toBe(100);
  });

  it('returns recent runs sorted newest first', () => {
    const storage = createMemoryStorage();
    storage.saveRun({ id: 'r1', agentName: 'a', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-01T00:00:00Z' });
    storage.saveRun({ id: 'r2', agentName: 'a', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-02T00:00:00Z' });
    storage.saveRun({ id: 'r3', agentName: 'b', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-03T00:00:00Z' });
    const recent = storage.getRecentRuns('a', 10);
    expect(recent).toHaveLength(2);
    expect(recent[0].id).toBe('r2');
  });

  it('saves and retrieves outputs', () => {
    const storage = createMemoryStorage();
    storage.saveOutput({
      id: 'out-1', runId: 'run-1', agentName: 'test',
      summary: 'done', body: 'details', confidence: 'high',
      createdAt: new Date().toISOString(),
    });
    expect(storage.getOutput('out-1')?.summary).toBe('done');
  });

  it('saves and retrieves steps', () => {
    const storage = createMemoryStorage();
    storage.saveStep({
      id: 's1', runId: 'run-1', stepNumber: 1, type: 'analyse',
      content: 'thinking...', tokensUsed: 50, costUsd: 0.01,
      createdAt: new Date().toISOString(),
    });
    const steps = storage.getSteps('run-1');
    expect(steps).toHaveLength(1);
    expect(steps[0].type).toBe('analyse');
  });

  it('manages budgets', () => {
    const storage = createMemoryStorage();
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0, periodStart: '2026-03-27' });
    storage.updateBudget('test', '2026-03-27', { spentUsd: 0.5 });
    const budget = storage.getBudget('test', '2026-03-27');
    expect(budget?.spentUsd).toBe(0.5);
  });
});
