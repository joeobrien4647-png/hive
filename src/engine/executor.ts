import type {
  AgentDefinition, RunOptions, RunResult, RunStep,
  Plugin, PluginContext, StorageAdapter, Logger,
} from '../types';
import type { Router } from './router';
import type { EventEmitter } from '../events/emitter';
import { parseAgentOutput } from './parser';
import { withRetry } from './retry';

interface ExecutorDeps {
  router: Router;
  storage: StorageAdapter;
  emitter: EventEmitter;
  plugins: Plugin[];
  logger: Logger;
}

export interface Executor {
  run(agent: AgentDefinition, options: RunOptions): Promise<RunResult>;
}

let idCounter = 0;
function generateId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${random}-${++idCounter}`;
}

export function createExecutor(deps: ExecutorDeps): Executor {
  const { router, storage, emitter, plugins, logger } = deps;

  async function executeSingleStep(
    agent: AgentDefinition, runId: string, input: string,
  ) {
    const prompt = agent.prompt.replace('{{input}}', input).replace('{{context}}', input);
    return withRetry(
      () => router.route({ model: agent.model, prompt }),
      { maxRetries: 2, baseDelayMs: 200 },
    );
  }

  async function executeMultiStep(
    agent: AgentDefinition, runId: string, input: string,
  ) {
    const steps: RunStep[] = [];
    let totalTokens = 0;
    let totalCost = 0;
    let totalDuration = 0;
    let modelUsed = '';

    // Step 1: Analyse
    const analysePrompt = `You are ${agent.name}. Analyse what information you need to produce a high-quality response.\n\n## Input\n${input}\n\n## Your task\n${agent.prompt.replace('{{input}}', '').replace('{{context}}', '')}\n\nList what aspects need deeper investigation and what your approach will be.`;
    const step1 = await withRetry(() => router.route({ model: agent.model, prompt: analysePrompt }), { maxRetries: 2, baseDelayMs: 200 });
    totalTokens += step1.tokensUsed; totalCost += step1.costUsd; totalDuration += step1.durationMs; modelUsed = step1.modelUsed;
    steps.push({ stepNumber: 1, type: 'analyse', content: step1.response, tokensUsed: step1.tokensUsed, costUsd: step1.costUsd, durationMs: step1.durationMs });
    storage.saveStep({ id: generateId(), runId, stepNumber: 1, type: 'analyse', content: step1.response, tokensUsed: step1.tokensUsed, costUsd: step1.costUsd, createdAt: new Date().toISOString() });
    emitter.emit({ type: 'run:step', agentName: agent.name, runId, data: { step: 'analyse', tokensUsed: step1.tokensUsed }, timestamp: new Date().toISOString() });

    // Step 2: Reason
    const reasonPrompt = `You are ${agent.name}. You previously analysed a task.\n\n## Your analysis\n${step1.response}\n\n## Original input\n${input}\n\nSynthesise your analysis into a clear reasoning chain. What are the key insights? What should the final output focus on?`;
    const step2 = await withRetry(() => router.route({ model: agent.model, prompt: reasonPrompt }), { maxRetries: 2, baseDelayMs: 200 });
    totalTokens += step2.tokensUsed; totalCost += step2.costUsd; totalDuration += step2.durationMs;
    steps.push({ stepNumber: 2, type: 'reason', content: step2.response, tokensUsed: step2.tokensUsed, costUsd: step2.costUsd, durationMs: step2.durationMs });
    storage.saveStep({ id: generateId(), runId, stepNumber: 2, type: 'reason', content: step2.response, tokensUsed: step2.tokensUsed, costUsd: step2.costUsd, createdAt: new Date().toISOString() });
    emitter.emit({ type: 'run:step', agentName: agent.name, runId, data: { step: 'reason', tokensUsed: step2.tokensUsed }, timestamp: new Date().toISOString() });

    // Step 3: Produce
    const producePrompt = agent.prompt
      .replace('{{input}}', `${input}\n\n## Analysis\n${step1.response}\n\n## Reasoning\n${step2.response}`)
      .replace('{{context}}', `${input}\n\n## Analysis\n${step1.response}\n\n## Reasoning\n${step2.response}`);
    const step3 = await withRetry(() => router.route({ model: agent.model, prompt: producePrompt }), { maxRetries: 2, baseDelayMs: 200 });
    totalTokens += step3.tokensUsed; totalCost += step3.costUsd; totalDuration += step3.durationMs;
    steps.push({ stepNumber: 3, type: 'produce', content: step3.response, tokensUsed: step3.tokensUsed, costUsd: step3.costUsd, durationMs: step3.durationMs });
    storage.saveStep({ id: generateId(), runId, stepNumber: 3, type: 'produce', content: step3.response, tokensUsed: step3.tokensUsed, costUsd: step3.costUsd, createdAt: new Date().toISOString() });
    emitter.emit({ type: 'run:step', agentName: agent.name, runId, data: { step: 'produce', tokensUsed: step3.tokensUsed }, timestamp: new Date().toISOString() });

    return { response: step3.response, tokensUsed: totalTokens, costUsd: totalCost, durationMs: totalDuration, modelUsed, steps };
  }

  return {
    async run(agent, options = {}) {
      const runId = generateId();
      const now = new Date().toISOString();
      const trigger = options.trigger ?? 'manual';

      storage.saveRun({ id: runId, agentName: agent.name, status: 'running', trigger, model: agent.model, startedAt: now });

      // Run beforeRun plugins
      const pluginCtx: PluginContext = { agent, runId, storage, emit: (e) => emitter.emit(e) };
      for (const plugin of plugins) {
        if (plugin.beforeRun) {
          const result = plugin.beforeRun(pluginCtx);
          if (result && 'abort' in result && result.abort) {
            storage.updateRun(runId, { status: 'failed', errorMsg: result.reason, completedAt: new Date().toISOString() });
            throw new Error(result.reason);
          }
        }
      }

      emitter.emit({ type: 'run:start', agentName: agent.name, runId, data: { trigger }, timestamp: now });

      try {
        const input = options.input ?? 'No input provided.';
        let result: RunResult;

        if (agent.reasoning === 'multi-step') {
          const execResult = await executeMultiStep(agent, runId, input);
          const parsed = parseAgentOutput(execResult.response);
          result = { runId, agentName: agent.name, output: parsed, tokensUsed: execResult.tokensUsed, costUsd: execResult.costUsd, durationMs: execResult.durationMs, modelUsed: execResult.modelUsed, steps: execResult.steps };
        } else {
          const execResult = await executeSingleStep(agent, runId, input);
          const parsed = parseAgentOutput(execResult.response);
          result = { runId, agentName: agent.name, output: parsed, tokensUsed: execResult.tokensUsed, costUsd: execResult.costUsd, durationMs: execResult.durationMs, modelUsed: execResult.modelUsed, steps: [] };
        }

        storage.updateRun(runId, { status: 'completed', completedAt: new Date().toISOString(), tokensUsed: result.tokensUsed, costUsd: result.costUsd });
        storage.saveOutput({ id: generateId(), runId, agentName: agent.name, summary: result.output.summary, body: result.output.body, confidence: result.output.confidence, actions: result.output.actions.length > 0 ? JSON.stringify(result.output.actions) : undefined, createdAt: new Date().toISOString() });

        for (const plugin of plugins) {
          if (plugin.afterRun) {
            try { plugin.afterRun(pluginCtx, result); } catch { /* plugin errors don't fail the run */ }
          }
        }

        emitter.emit({ type: 'run:complete', agentName: agent.name, runId, data: { tokensUsed: result.tokensUsed, costUsd: result.costUsd }, timestamp: new Date().toISOString() });
        return result;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        storage.updateRun(runId, { status: 'failed', completedAt: new Date().toISOString(), errorMsg });
        emitter.emit({ type: 'run:error', agentName: agent.name, runId, data: { error: errorMsg }, timestamp: new Date().toISOString() });
        throw error;
      }
    },
  };
}
