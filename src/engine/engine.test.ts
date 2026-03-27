import { describe, it, expect, vi } from 'vitest';
import { createEngine } from './engine';
import type { ModelProvider } from '../types';

function mockProvider(): ModelProvider {
  return {
    name: 'mock', models: ['test-model'],
    generate: vi.fn().mockResolvedValue({
      response: 'confidence: high\nsummary: "done"\nbody: "result"\nactions: []\nescalate: false\nescalateReason: ""',
      tokensUsed: 50, durationMs: 100, costUsd: 0.005, modelUsed: 'test-model',
    }),
  };
}

describe('createEngine', () => {
  it('creates engine and runs an agent', async () => {
    const engine = createEngine({ providers: [mockProvider()] });
    const result = await engine.run(
      { name: 'test', model: 'test-model', prompt: 'Say hello. {{input}}' },
      { input: 'world' },
    );
    expect(result.agentName).toBe('test');
    expect(result.output.summary).toBe('done');
  });

  it('supports event subscription', async () => {
    const engine = createEngine({ providers: [mockProvider()] });
    const events: string[] = [];
    engine.on('run:complete', () => events.push('complete'));
    await engine.run({ name: 'test', model: 'test-model', prompt: 'test' });
    expect(events).toContain('complete');
  });

  it('returns provider for model', () => {
    const provider = mockProvider();
    const engine = createEngine({ providers: [provider] });
    expect(engine.getProvider('test-model')).toBe(provider);
  });

  it('returns undefined for unknown model', () => {
    const engine = createEngine({ providers: [mockProvider()] });
    expect(engine.getProvider('gpt-4')).toBeUndefined();
  });

  it('runs with budget plugin', async () => {
    const { createBudgetPlugin } = await import('../plugins/budget');
    const engine = createEngine({ providers: [mockProvider()], plugins: [createBudgetPlugin()] });
    const result = await engine.run({ name: 'test', model: 'test-model', prompt: 'test' });
    expect(result.costUsd).toBe(0.005);
  });
});
