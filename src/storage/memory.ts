import type { StorageAdapter, StoredRun, StoredOutput, StoredStep, StoredBudget } from '../types';

export function createMemoryStorage(): StorageAdapter {
  const runs = new Map<string, StoredRun>();
  const outputsMap = new Map<string, StoredOutput>();
  const stepsMap = new Map<string, StoredStep[]>();
  const budgetsMap = new Map<string, StoredBudget>();

  function budgetKey(agentName: string, periodStart: string) {
    return `${agentName}::${periodStart}`;
  }

  return {
    saveRun(run) { runs.set(run.id, { ...run }); },
    updateRun(id, fields) {
      const existing = runs.get(id);
      if (existing) runs.set(id, { ...existing, ...fields });
    },
    getRun(id) { return runs.get(id); },
    getRecentRuns(agentName, limit) {
      return [...runs.values()]
        .filter(r => r.agentName === agentName)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, limit);
    },
    saveOutput(output) { outputsMap.set(output.id, { ...output }); },
    getOutput(id) { return outputsMap.get(id); },
    saveStep(step) {
      const existing = stepsMap.get(step.runId) ?? [];
      existing.push({ ...step });
      stepsMap.set(step.runId, existing);
    },
    getSteps(runId) { return stepsMap.get(runId) ?? []; },
    getBudget(agentName, periodStart) {
      return budgetsMap.get(budgetKey(agentName, periodStart));
    },
    saveBudget(budget) {
      budgetsMap.set(budgetKey(budget.agentName, budget.periodStart), { ...budget });
    },
    updateBudget(agentName, periodStart, fields) {
      const existing = budgetsMap.get(budgetKey(agentName, periodStart));
      if (existing) budgetsMap.set(budgetKey(agentName, periodStart), { ...existing, ...fields });
    },
  };
}
