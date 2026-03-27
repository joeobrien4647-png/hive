import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createOllamaProvider } from './ollama';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('OllamaProvider', () => {
  beforeEach(() => { mockFetch.mockReset(); });

  it('has correct name and default models', () => {
    const provider = createOllamaProvider();
    expect(provider.name).toBe('ollama');
    expect(provider.models).toContain('local');
    expect(provider.models).toContain('local-large');
  });

  it('generates response via Ollama API', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        response: 'Hello world', done: true,
        eval_count: 10, prompt_eval_count: 20, total_duration: 500_000_000,
      }),
    });
    const provider = createOllamaProvider();
    const result = await provider.generate({ model: 'local', prompt: 'Hi' });
    expect(result.response).toBe('Hello world');
    expect(result.tokensUsed).toBe(30);
    expect(result.costUsd).toBe(0);
  });

  it('uses custom model mapping', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ response: 'ok', done: true, eval_count: 5, prompt_eval_count: 5, total_duration: 100_000_000 }),
    });
    const provider = createOllamaProvider({ models: { 'local': 'mistral:7b' } });
    await provider.generate({ model: 'local', prompt: 'test' });
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe('mistral:7b');
  });

  it('throws on API error', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500, text: () => Promise.resolve('Internal error') });
    const provider = createOllamaProvider();
    await expect(provider.generate({ model: 'local', prompt: 'test' })).rejects.toThrow('Ollama error (500)');
  });

  it('checks availability', async () => {
    mockFetch.mockResolvedValue({ ok: true });
    const provider = createOllamaProvider();
    expect(await provider.isAvailable!()).toBe(true);
  });

  it('returns false when Ollama is down', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));
    const provider = createOllamaProvider();
    expect(await provider.isAvailable!()).toBe(false);
  });
});
