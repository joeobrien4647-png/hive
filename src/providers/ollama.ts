import type { ModelProvider, GenerateRequest, GenerateResponse } from '../types';

const DEFAULT_MODELS: Record<string, string> = {
  'local-small': 'gemma3:latest',
  'local': 'llama3.1:8b',
  'local-mid': 'qwen3:14b',
  'local-large': 'llama3.1:70b',
};

interface OllamaOptions {
  baseUrl?: string;
  models?: Record<string, string>;
}

export function createOllamaProvider(options: OllamaOptions = {}): ModelProvider {
  const baseUrl = options.baseUrl ?? 'http://localhost:11434';
  const modelMap = { ...DEFAULT_MODELS, ...options.models };

  return {
    name: 'ollama',
    models: Object.keys(modelMap),

    async generate(req: GenerateRequest): Promise<GenerateResponse> {
      const modelName = modelMap[req.model] ?? req.model;
      const start = Date.now();
      const res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName, prompt: req.prompt, system: req.system,
          stream: false, options: { temperature: req.temperature ?? 0.7 },
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Ollama error (${res.status}): ${text}`);
      }
      const data = await res.json();
      return {
        response: data.response,
        tokensUsed: (data.eval_count ?? 0) + (data.prompt_eval_count ?? 0),
        durationMs: Date.now() - start,
        costUsd: 0,
        modelUsed: modelName,
      };
    },

    async isAvailable(): Promise<boolean> {
      try {
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
        return res.ok;
      } catch { return false; }
    },
  };
}
