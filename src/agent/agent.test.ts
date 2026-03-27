import { describe, it, expect } from 'vitest';
import { defineAgent } from './define';
import { validateAgent } from './schema';

describe('defineAgent', () => {
  it('creates agent with minimal config', () => {
    const agent = defineAgent({ name: 'test', model: 'sonnet', prompt: 'You are a test agent.' });
    expect(agent.name).toBe('test');
    expect(agent.reasoning).toBe('single');
    expect(agent.autonomy).toBe('supervised');
  });

  it('preserves all provided fields', () => {
    const agent = defineAgent({
      name: 'full', model: 'opus', prompt: 'Full agent.',
      description: 'A fully configured agent', reasoning: 'multi-step',
      autonomy: 'full', budget: { dailyLimit: 0.50 },
      permissions: { read: ['vault'], write: ['tasks'] },
      tools: ['search'], tags: ['research'],
    });
    expect(agent.reasoning).toBe('multi-step');
    expect(agent.budget?.dailyLimit).toBe(0.50);
  });
});

describe('validateAgent', () => {
  it('passes valid minimal agent', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet', prompt: 'Hello' });
    expect(result.success).toBe(true);
  });

  it('fails when name is missing', () => {
    const result = validateAgent({ model: 'sonnet', prompt: 'Hello' } as any);
    expect(result.success).toBe(false);
  });

  it('fails when prompt is missing', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet' } as any);
    expect(result.success).toBe(false);
  });

  it('validates reasoning enum', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet', prompt: 'Hi', reasoning: 'triple-step' } as any);
    expect(result.success).toBe(false);
  });

  it('passes full agent config', () => {
    const result = validateAgent({
      name: 'full', model: 'opus', prompt: 'Test',
      description: 'desc', reasoning: 'multi-step', autonomy: 'full',
      budget: { dailyLimit: 0.50 }, permissions: { read: ['vault'], write: [] },
      tools: ['search'], tags: ['test'], schedule: { type: 'cron', expression: '0 8 * * *' },
    });
    expect(result.success).toBe(true);
  });
});
