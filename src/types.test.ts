import { describe, it, expect } from 'vitest';
import type {
  AgentDefinition, RunResult, AgentOutput, ModelProvider,
  GenerateRequest, GenerateResponse, StorageAdapter, Plugin, HiveEvent,
} from './types';

describe('types', () => {
  it('AgentDefinition accepts minimal config', () => {
    const agent: AgentDefinition = { name: 'test-agent', model: 'sonnet', prompt: 'You are a test agent.' };
    expect(agent.name).toBe('test-agent');
  });

  it('AgentDefinition accepts full config', () => {
    const agent: AgentDefinition = {
      name: 'full-agent', description: 'A fully configured agent', model: 'opus',
      localModel: 'llama3.1:70b', prompt: 'You are an agent. {{input}}',
      reasoning: 'multi-step', autonomy: 'supervised',
      budget: { dailyLimit: 0.50 }, permissions: { read: ['vault'], write: ['tasks'] },
      tools: ['search_vault'], schedule: { type: 'cron', expression: '0 8 * * *' },
      escalateTo: 'director', tags: ['research', 'growth'],
    };
    expect(agent.reasoning).toBe('multi-step');
  });

  it('RunResult has required fields', () => {
    const result: RunResult = {
      runId: '01ABC', agentName: 'test',
      output: { confidence: 'high', summary: 'done', body: 'details', actions: [], escalate: false, escalateReason: '' },
      tokensUsed: 100, costUsd: 0.01, durationMs: 500, modelUsed: 'claude-sonnet-4-6', steps: [],
    };
    expect(result.runId).toBe('01ABC');
  });

  it('GenerateResponse has required fields', () => {
    const resp: GenerateResponse = { response: 'Hello', tokensUsed: 50, durationMs: 200, costUsd: 0.001, modelUsed: 'claude-sonnet-4-6' };
    expect(resp.response).toBe('Hello');
  });
});
