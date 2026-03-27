// ─── Agent Definition ───────────────────────────────────────────────
export interface AgentDefinition {
  name: string;
  description?: string;
  model: string;
  localModel?: string;
  prompt: string;
  reasoning?: 'single' | 'multi-step';
  autonomy?: 'full' | 'supervised' | 'manual';
  budget?: { dailyLimit: number };
  permissions?: { read: string[]; write: string[] };
  tools?: string[];
  schedule?: { type: string; expression: string };
  escalateTo?: string;
  tags?: string[];
  notification?: 'silent' | 'summary' | 'urgent';
  dataSources?: DataSource[];
}

export interface DataSource {
  type: string;
  path?: string;
  config?: Record<string, unknown>;
}

// ─── Execution ──────────────────────────────────────────────────────
export interface RunOptions {
  input?: string;
  trigger?: 'manual' | 'scheduled' | 'reactive' | 'watch';
  context?: Record<string, string>;
  parentRunId?: string;
}

export interface RunResult {
  runId: string;
  agentName: string;
  output: AgentOutput;
  tokensUsed: number;
  costUsd: number;
  durationMs: number;
  modelUsed: string;
  steps: RunStep[];
}

export interface RunStep {
  stepNumber: number;
  type: 'analyse' | 'tool_call' | 'tool_result' | 'reason' | 'produce';
  content: string;
  tokensUsed: number;
  costUsd: number;
  durationMs: number;
}

export interface AgentOutput {
  confidence: 'high' | 'medium' | 'low';
  summary: string;
  body: string;
  actions: AgentAction[];
  escalate: boolean;
  escalateReason: string;
}

export interface AgentAction {
  type: string;
  target: string;
  path?: string;
  content?: string;
  [key: string]: unknown;
}

// ─── Model Providers ────────────────────────────────────────────────
export interface GenerateRequest {
  model: string;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface GenerateResponse {
  response: string;
  tokensUsed: number;
  durationMs: number;
  costUsd: number;
  modelUsed: string;
}

export interface ModelProvider {
  name: string;
  models: string[];
  generate(req: GenerateRequest): Promise<GenerateResponse>;
  stream?(req: GenerateRequest & { onToken: (token: string) => void }): Promise<GenerateResponse>;
  isAvailable?(): Promise<boolean>;
}

// ─── Storage ────────────────────────────────────────────────────────
export interface StoredRun {
  id: string;
  agentName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  trigger: string;
  model: string;
  startedAt: string;
  completedAt?: string;
  tokensUsed?: number;
  costUsd?: number;
  errorMsg?: string;
  parentRunId?: string;
}

export interface StoredOutput {
  id: string;
  runId: string;
  agentName: string;
  summary: string;
  body: string;
  confidence: string;
  actions?: string;
  createdAt: string;
}

export interface StoredStep {
  id: string;
  runId: string;
  stepNumber: number;
  type: string;
  content: string;
  tokensUsed: number;
  costUsd: number;
  createdAt: string;
}

export interface StoredBudget {
  agentName: string;
  periodType: 'daily';
  limitUsd: number;
  spentUsd: number;
  periodStart: string;
}

export interface StorageAdapter {
  saveRun(run: StoredRun): void;
  updateRun(id: string, fields: Partial<StoredRun>): void;
  getRun(id: string): StoredRun | undefined;
  getRecentRuns(agentName: string, limit: number): StoredRun[];
  saveOutput(output: StoredOutput): void;
  getOutput(id: string): StoredOutput | undefined;
  saveStep(step: StoredStep): void;
  getSteps(runId: string): StoredStep[];
  getBudget(agentName: string, periodStart: string): StoredBudget | undefined;
  saveBudget(budget: StoredBudget): void;
  updateBudget(agentName: string, periodStart: string, fields: Partial<StoredBudget>): void;
}

// ─── Plugins ────────────────────────────────────────────────────────
export interface PluginContext {
  agent: AgentDefinition;
  runId: string;
  storage: StorageAdapter;
  emit: (event: HiveEvent) => void;
}

export interface Plugin {
  name: string;
  beforeRun?(ctx: PluginContext): void | { abort: true; reason: string };
  afterRun?(ctx: PluginContext, result: RunResult): void;
}

// ─── Events ─────────────────────────────────────────────────────────
export type HiveEventType = 'run:start' | 'run:complete' | 'run:error' | 'run:step' | 'budget:alert' | 'budget:exceeded';

export interface HiveEvent {
  type: HiveEventType;
  agentName?: string;
  runId?: string;
  data?: Record<string, unknown>;
  timestamp: string;
}

// ─── Engine Config ──────────────────────────────────────────────────
export interface EngineConfig {
  providers: ModelProvider[];
  plugins?: Plugin[];
  storage?: StorageAdapter;
  logger?: Logger;
}

export interface Logger {
  debug(msg: string, data?: unknown): void;
  info(msg: string, data?: unknown): void;
  warn(msg: string, data?: unknown): void;
  error(msg: string, data?: unknown): void;
}

// ─── Engine ─────────────────────────────────────────────────────────
export interface HiveEngine {
  run(agent: AgentDefinition, options?: RunOptions): Promise<RunResult>;
  on(event: HiveEventType, listener: (e: HiveEvent) => void): () => void;
  getProvider(model: string): ModelProvider | undefined;
}
