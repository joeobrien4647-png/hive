import { describe, it, expect, vi } from 'vitest';
import { defineAgent, createEngine, createMemoryStorage, createBudgetPlugin } from './index';
import type { ModelProvider } from './types';

function createMockProvider(): ModelProvider {
  return {
    name: 'mock', models: ['fast', 'smart'],
    generate: vi.fn().mockImplementation(async (req) => {
      const response = req.model === 'fast'
        ? 'confidence: high\nsummary: "Quick analysis"\nbody: "Fast result."\nactions: []\nescalate: false\nescalateReason: ""'
        : 'confidence: high\nsummary: "Deep analysis"\nbody: "Thorough result."\nactions:\n  - type: create_task\n    target: tasks\nescalate: false\nescalateReason: ""';
      return {
        response, tokensUsed: req.model === 'fast' ? 50 : 200,
        durationMs: req.model === 'fast' ? 100 : 500,
        costUsd: req.model === 'fast' ? 0.001 : 0.01,
        modelUsed: `mock-${req.model}`,
      };
    }),
  };
}

describe('Integration: full agent execution', () => {
  it('defines agent, creates engine, runs, gets result', async () => {
    const agent = defineAgent({ name: 'researcher', model: 'smart', prompt: 'Analyse the following topic.\n\n{{input}}' });
    const engine = createEngine({ providers: [createMockProvider()] });
    const result = await engine.run(agent, { input: 'AI agent frameworks' });
    expect(result.agentName).toBe('researcher');
    expect(result.output.confidence).toBe('high');
    expect(result.output.summary).toBe('Deep analysis');
    expect(result.output.actions).toHaveLength(1);
    expect(result.output.actions[0].type).toBe('create_task');
    expect(result.tokensUsed).toBe(200);
    expect(result.modelUsed).toBe('mock-smart');
  });

  it('multi-step execution produces 3 steps', async () => {
    const agent = defineAgent({ name: 'deep-thinker', model: 'fast', prompt: 'Think deeply about: {{input}}', reasoning: 'multi-step' });
    const engine = createEngine({ providers: [createMockProvider()] });
    const result = await engine.run(agent, { input: 'consciousness' });
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0].type).toBe('analyse');
    expect(result.steps[1].type).toBe('reason');
    expect(result.steps[2].type).toBe('produce');
    expect(result.tokensUsed).toBe(150);
  });

  it('budget plugin blocks over-budget agents', async () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'expensive', periodType: 'daily', limitUsd: 0.01, spentUsd: 0.01, periodStart: today });
    const engine = createEngine({ providers: [createMockProvider()], plugins: [createBudgetPlugin()], storage });
    const agent = defineAgent({ name: 'expensive', model: 'fast', prompt: 'test' });
    await expect(engine.run(agent)).rejects.toThrow('Budget exceeded');
  });

  it('event listeners receive lifecycle events', async () => {
    const engine = createEngine({ providers: [createMockProvider()] });
    const events: string[] = [];
    engine.on('run:start', () => events.push('start'));
    engine.on('run:complete', () => events.push('complete'));
    await engine.run(defineAgent({ name: 'evented', model: 'fast', prompt: 'test' }), { input: 'hello' });
    expect(events).toEqual(['start', 'complete']);
  });

  it('handles model failure gracefully', async () => {
    const failProvider: ModelProvider = {
      name: 'fail', models: ['broken'],
      generate: vi.fn().mockRejectedValue(new Error('API key invalid')),
    };
    const engine = createEngine({ providers: [failProvider] });
    await expect(engine.run(defineAgent({ name: 'doomed', model: 'broken', prompt: 'test' }))).rejects.toThrow('API key');
  });
});
