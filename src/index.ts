export const VERSION = '0.1.0';

// Core
export { createEngine } from './engine/engine';
export { defineAgent } from './agent/define';
export { loadAgents } from './agent/loader';
export { validateAgent, agentSchema } from './agent/schema';

// Storage
export { createMemoryStorage } from './storage/memory';

// Plugins
export { createBudgetPlugin, checkBudget, recordSpend } from './plugins/budget';
export { checkPermissions } from './plugins/permissions';

// Utilities
export { parseAgentOutput } from './engine/parser';
export { withRetry } from './engine/retry';
export { estimateTokens, windowContext } from './engine/context';
export { createEventEmitter } from './events/emitter';

// Types
export type {
  AgentDefinition, RunOptions, RunResult, RunStep, AgentOutput, AgentAction,
  GenerateRequest, GenerateResponse, ModelProvider,
  StorageAdapter, StoredRun, StoredOutput, StoredStep, StoredBudget,
  Plugin, PluginContext, HiveEvent, HiveEventType, EngineConfig, HiveEngine, Logger, DataSource,
} from './types';
