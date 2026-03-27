import type { EngineConfig, HiveEngine, AgentDefinition, RunOptions, RunResult, HiveEventType, HiveEvent } from '../types';
import { createRouter } from './router';
import { createExecutor } from './executor';
import { createMemoryStorage } from '../storage/memory';
import { createEventEmitter } from '../events/emitter';
import { noopLogger } from '../logger';

export function createEngine(config: EngineConfig): HiveEngine {
  const router = createRouter(config.providers);
  const storage = config.storage ?? createMemoryStorage();
  const emitter = createEventEmitter();
  const logger = config.logger ?? noopLogger;
  const plugins = config.plugins ?? [];
  const executor = createExecutor({ router, storage, emitter, plugins, logger });

  return {
    run(agent: AgentDefinition, options?: RunOptions): Promise<RunResult> {
      return executor.run(agent, options ?? {});
    },
    on(event: HiveEventType, listener: (e: HiveEvent) => void): () => void {
      return emitter.on(event, listener);
    },
    getProvider(model: string) {
      return router.getProvider(model);
    },
  };
}
