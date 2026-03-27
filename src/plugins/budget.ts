import type { Plugin, PluginContext, StorageAdapter } from '../types';

interface BudgetCheckResult {
  allowed: boolean;
  reason?: string;
  remainingUsd: number;
  spentUsd: number;
  limitUsd: number;
}

export function checkBudget(storage: StorageAdapter, agentName: string): BudgetCheckResult {
  const today = new Date().toISOString().split('T')[0];
  const budget = storage.getBudget(agentName, today);
  if (!budget) return { allowed: true, remainingUsd: Infinity, spentUsd: 0, limitUsd: Infinity };
  const remaining = budget.limitUsd - budget.spentUsd;
  if (remaining <= 0) {
    return {
      allowed: false,
      reason: `Budget exceeded for ${agentName} ($${budget.spentUsd.toFixed(4)} / $${budget.limitUsd.toFixed(2)})`,
      remainingUsd: 0, spentUsd: budget.spentUsd, limitUsd: budget.limitUsd,
    };
  }
  return { allowed: true, remainingUsd: remaining, spentUsd: budget.spentUsd, limitUsd: budget.limitUsd };
}

export function recordSpend(storage: StorageAdapter, agentName: string, costUsd: number): void {
  const today = new Date().toISOString().split('T')[0];
  const existing = storage.getBudget(agentName, today);
  if (existing) {
    storage.updateBudget(agentName, today, { spentUsd: existing.spentUsd + costUsd });
  } else {
    storage.saveBudget({ agentName, periodType: 'daily', limitUsd: 999, spentUsd: costUsd, periodStart: today });
  }
}

export function createBudgetPlugin(): Plugin {
  return {
    name: 'budget',
    beforeRun(ctx: PluginContext) {
      const result = checkBudget(ctx.storage, ctx.agent.name);
      if (!result.allowed) {
        ctx.emit({
          type: 'budget:exceeded', agentName: ctx.agent.name, runId: ctx.runId,
          timestamp: new Date().toISOString(),
          data: { spentUsd: result.spentUsd, limitUsd: result.limitUsd },
        });
        return { abort: true, reason: `Budget exceeded for ${ctx.agent.name}: ${result.reason}` };
      }
    },
    afterRun(ctx, result) {
      if (result.costUsd > 0) recordSpend(ctx.storage, ctx.agent.name, result.costUsd);
    },
  };
}
