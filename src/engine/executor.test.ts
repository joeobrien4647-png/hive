import { describe, it, expect, vi } from 'vitest';
import { createExecutor } from './executor';
import { createRouter } from './router';
import { createMemoryStorage } from '../storage/memory';
import { createEventEmitter } from '../events/emitter';
import { noopLogger } from '../logger';
import type { ModelProvider } from '../types';

function mockClaudeProvider(): ModelProvider {
  return {
    name: 'claude',
    models: ['sonnet'],
    generate: vi.fn().mockResolvedValue({
      response: 'confidence: high\nsummary: "Test passed"\nbody: "Everything looks good."\nactions: []\nescalate: false\nescalateReason: ""',
      tokensUsed: 100, durationMs: 500, costUsd: 0.015, modelUsed: 'claude-sonnet-4-6',
    }),
  };
}

describe('Executor (single-step)', () => {
  it('executes an agent and returns RunResult', async () => {
    const provider = mockClaudeProvider();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });
    const result = await executor.run(
      { name: 'test-agent', model: 'sonnet', prompt: 'You are a test. {{input}}', reasoning: 'single' },
      { input: 'Say hello', trigger: 'manual' },
    );
    expect(result.agentName).toBe('test-agent');
    expect(result.output.confidence).toBe('high');
    expect(result.output.summary).toBe('Test passed');
    expect(result.tokensUsed).toBe(100);
    expect(result.costUsd).toBe(0.015);
  });

  it('persists run to storage', async () => {
    const storage = createMemoryStorage();
    const executor = createExecutor({
      router: createRouter([mockClaudeProvider()]),
      storage,
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });
    const result = await executor.run(
      { name: 'test-agent', model: 'sonnet', prompt: 'test' },
      { trigger: 'manual' },
    );
    const storedRun = storage.getRun(result.runId);
    expect(storedRun?.status).toBe('completed');
    expect(storedRun?.tokensUsed).toBe(100);
  });

  it('emits run:start and run:complete events', async () => {
    const emitter = createEventEmitter();
    const events: string[] = [];
    emitter.on('run:start', () => events.push('start'));
    emitter.on('run:complete', () => events.push('complete'));
    const executor = createExecutor({
      router: createRouter([mockClaudeProvider()]),
      storage: createMemoryStorage(),
      emitter,
      plugins: [],
      logger: noopLogger,
    });
    await executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {});
    expect(events).toEqual(['start', 'complete']);
  });

  it('plugin can abort run', async () => {
    const executor = createExecutor({
      router: createRouter([mockClaudeProvider()]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [{ name: 'blocker', beforeRun: () => ({ abort: true, reason: 'Blocked by plugin' }) }],
      logger: noopLogger,
    });
    await expect(
      executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {}),
    ).rejects.toThrow('Blocked by plugin');
  });

  it('records failure in storage on error', async () => {
    const provider: ModelProvider = {
      name: 'claude', models: ['sonnet'],
      generate: vi.fn().mockRejectedValue(new Error('API down')),
    };
    const storage = createMemoryStorage();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage,
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });
    await expect(
      executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {}),
    ).rejects.toThrow('API down');
    const runs = storage.getRecentRuns('test', 1);
    expect(runs[0]?.status).toBe('failed');
  });

  it('replaces {{input}} placeholder in prompt', async () => {
    const provider = mockClaudeProvider();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });
    await executor.run(
      { name: 'test', model: 'sonnet', prompt: 'Analyze: {{input}}' },
      { input: 'the market' },
    );
    const call = (provider.generate as any).mock.calls[0][0];
    expect(call.prompt).toContain('the market');
    expect(call.prompt).not.toContain('{{input}}');
  });
});

describe('Executor (multi-step)', () => {
  it('produces 3 steps for multi-step agent', async () => {
    const provider = mockClaudeProvider();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });
    const result = await executor.run(
      { name: 'thinker', model: 'sonnet', prompt: 'Think about: {{input}}', reasoning: 'multi-step' },
      { input: 'AI safety' },
    );
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0].type).toBe('analyse');
    expect(result.steps[1].type).toBe('reason');
    expect(result.steps[2].type).toBe('produce');
    expect(result.tokensUsed).toBe(300); // 3 * 100
    expect(provider.generate).toHaveBeenCalledTimes(3);
  });

  it('emits run:step events', async () => {
    const emitter = createEventEmitter();
    const stepEvents: string[] = [];
    emitter.on('run:step', (e) => stepEvents.push((e.data as any)?.step));
    const executor = createExecutor({
      router: createRouter([mockClaudeProvider()]),
      storage: createMemoryStorage(),
      emitter,
      plugins: [],
      logger: noopLogger,
    });
    await executor.run(
      { name: 'thinker', model: 'sonnet', prompt: 'Think: {{input}}', reasoning: 'multi-step' },
      { input: 'test' },
    );
    expect(stepEvents).toEqual(['analyse', 'reason', 'produce']);
  });
});
