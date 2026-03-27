import { describe, it, expect, vi } from 'vitest';
import { createRouter } from './router';
import type { ModelProvider } from '../types';

function mockProvider(name: string, models: string[]): ModelProvider {
  return {
    name, models,
    generate: vi.fn().mockResolvedValue({
      response: `from ${name}`, tokensUsed: 10, durationMs: 100, costUsd: 0.01, modelUsed: `${name}-model`,
    }),
  };
}

describe('Router', () => {
  it('routes to correct provider by model name', async () => {
    const claude = mockProvider('claude', ['haiku', 'sonnet', 'opus']);
    const ollama = mockProvider('ollama', ['local', 'local-large']);
    const router = createRouter([claude, ollama]);
    const result = await router.route({ model: 'sonnet', prompt: 'test' });
    expect(result.response).toBe('from claude');
    expect(claude.generate).toHaveBeenCalled();
  });

  it('routes local models to ollama', async () => {
    const claude = mockProvider('claude', ['haiku', 'sonnet', 'opus']);
    const ollama = mockProvider('ollama', ['local', 'local-large']);
    const router = createRouter([claude, ollama]);
    const result = await router.route({ model: 'local', prompt: 'test' });
    expect(result.response).toBe('from ollama');
  });

  it('throws for unknown model', async () => {
    const router = createRouter([mockProvider('claude', ['sonnet'])]);
    await expect(router.route({ model: 'gpt-4', prompt: 'test' })).rejects.toThrow('No provider found for model: gpt-4');
  });

  it('lists all available models', () => {
    const router = createRouter([mockProvider('claude', ['haiku', 'sonnet']), mockProvider('ollama', ['local'])]);
    expect(router.availableModels()).toEqual(['haiku', 'sonnet', 'local']);
  });

  it('getProvider returns matching provider', () => {
    const claude = mockProvider('claude', ['sonnet']);
    const router = createRouter([claude]);
    expect(router.getProvider('sonnet')).toBe(claude);
  });
});
