import type { ModelProvider, GenerateRequest, GenerateResponse } from '../types';

export interface Router {
  route(req: GenerateRequest): Promise<GenerateResponse>;
  routeStream(req: GenerateRequest & { onToken: (token: string) => void }): Promise<GenerateResponse>;
  getProvider(model: string): ModelProvider | undefined;
  availableModels(): string[];
}

export function createRouter(providers: ModelProvider[]): Router {
  const modelToProvider = new Map<string, ModelProvider>();
  for (const provider of providers) {
    for (const model of provider.models) {
      modelToProvider.set(model, provider);
    }
  }

  return {
    async route(req) {
      const provider = modelToProvider.get(req.model);
      if (!provider) throw new Error(`No provider found for model: ${req.model}`);
      return provider.generate(req);
    },
    async routeStream(req) {
      const provider = modelToProvider.get(req.model);
      if (!provider) throw new Error(`No provider found for model: ${req.model}`);
      if (provider.stream) return provider.stream(req);
      return provider.generate(req);
    },
    getProvider(model) { return modelToProvider.get(model); },
    availableModels() { return [...modelToProvider.keys()]; },
  };
}
