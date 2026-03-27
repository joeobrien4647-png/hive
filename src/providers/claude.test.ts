import { describe, it, expect, vi } from 'vitest';

vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = {
        create: vi.fn().mockResolvedValue({
          content: [{ type: 'text', text: 'Hello from Claude' }],
          usage: { input_tokens: 10, output_tokens: 20 },
        }),
        stream: vi.fn().mockReturnValue({
          on: vi.fn().mockReturnThis(),
          finalMessage: vi.fn().mockResolvedValue({
            usage: { input_tokens: 10, output_tokens: 20 },
          }),
        }),
      };
    },
  };
});

import { createClaudeProvider } from './claude';

describe('ClaudeProvider', () => {
  it('has correct name and default models', () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    expect(provider.name).toBe('claude');
    expect(provider.models).toContain('haiku');
    expect(provider.models).toContain('sonnet');
    expect(provider.models).toContain('opus');
  });

  it('generates a response', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    const result = await provider.generate({ model: 'sonnet', prompt: 'Hello' });
    expect(result.response).toBe('Hello from Claude');
    expect(result.tokensUsed).toBe(30);
    expect(result.costUsd).toBeGreaterThan(0);
    expect(result.modelUsed).toContain('claude');
  });

  it('throws on unknown model tier', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    await expect(provider.generate({ model: 'unknown', prompt: 'test' })).rejects.toThrow('Unknown Claude model');
  });

  it('calculates cost correctly for haiku', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    const result = await provider.generate({ model: 'haiku', prompt: 'test' });
    expect(result.costUsd).toBeCloseTo(0.00003, 5);
  });
});
