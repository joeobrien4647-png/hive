import type { ModelProvider, GenerateRequest, GenerateResponse } from '../types';

const DEFAULT_MODEL_MAP: Record<string, string> = {
  haiku: 'claude-haiku-4-5-20251001',
  sonnet: 'claude-sonnet-4-6',
  opus: 'claude-opus-4-6',
};

const COST_PER_1M_TOKENS: Record<string, number> = {
  haiku: 1.0, sonnet: 15.0, opus: 75.0,
};

interface ClaudeOptions {
  apiKey: string;
  models?: Record<string, string>;
  costs?: Record<string, number>;
}

export function createClaudeProvider(options: ClaudeOptions): ModelProvider {
  const modelMap = { ...DEFAULT_MODEL_MAP, ...options.models };
  const costs = { ...COST_PER_1M_TOKENS, ...options.costs };
  let client: any = null;

  async function getClient() {
    if (!client) {
      const mod = await import('@anthropic-ai/sdk');
      const Anthropic = mod.default ?? mod;
      client = new Anthropic({ apiKey: options.apiKey });
    }
    return client;
  }

  return {
    name: 'claude',
    models: Object.keys(modelMap),

    async generate(req: GenerateRequest): Promise<GenerateResponse> {
      const modelId = modelMap[req.model];
      if (!modelId) throw new Error(`Unknown Claude model: ${req.model}`);
      const anthropic = await getClient();
      const start = Date.now();
      const message = await anthropic.messages.create({
        model: modelId, max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.7,
        system: req.system ?? undefined,
        messages: [{ role: 'user', content: req.prompt }],
      });
      const responseText = message.content
        .filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('\n');
      const totalTokens = message.usage.input_tokens + message.usage.output_tokens;
      return {
        response: responseText,
        tokensUsed: totalTokens,
        durationMs: Date.now() - start,
        costUsd: (totalTokens / 1_000_000) * (costs[req.model] ?? 15.0),
        modelUsed: modelId,
      };
    },

    async stream(req: GenerateRequest & { onToken: (token: string) => void }): Promise<GenerateResponse> {
      const modelId = modelMap[req.model];
      if (!modelId) throw new Error(`Unknown Claude model: ${req.model}`);
      const anthropic = await getClient();
      const start = Date.now();
      const stream = anthropic.messages.stream({
        model: modelId, max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.7,
        system: req.system ?? undefined,
        messages: [{ role: 'user', content: req.prompt }],
      });
      let responseText = '';
      stream.on('text', (text: string) => { responseText += text; req.onToken(text); });
      const finalMessage = await stream.finalMessage();
      const totalTokens = finalMessage.usage.input_tokens + finalMessage.usage.output_tokens;
      return {
        response: responseText,
        tokensUsed: totalTokens,
        durationMs: Date.now() - start,
        costUsd: (totalTokens / 1_000_000) * (costs[req.model] ?? 15.0),
        modelUsed: modelId,
      };
    },
  };
}
