# Hive Core MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Extract Cortex's orchestration engine into `@hive-agents/core` — a standalone, zero-framework npm package for AI agent orchestration.

**Architecture:** Provider-based model routing (Claude, Ollama, extensible), storage adapter pattern (in-memory default, optional SQLite), plugin system for budget/permissions, YAML or code-first agent definitions, single-step and multi-step execution with event-driven lifecycle.

**Tech Stack:** TypeScript (strict), Node.js 20+, Zod (validation), js-yaml (agent defs), vitest (testing). Zero framework dependencies.

**Source reference:** Extracted from `~/Github/cortex/src/lib/engine/` and `~/Github/cortex/src/lib/connectors/`.

---

## Phase 1: Foundation

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/index.ts` (placeholder)

**Step 1: Initialize package.json**

```json
{
  "name": "@hive-agents/core",
  "version": "0.1.0",
  "description": "AI agent orchestration engine — Kubernetes for AI agents",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./providers/claude": {
      "import": "./dist/providers/claude.js",
      "types": "./dist/providers/claude.d.ts"
    },
    "./providers/ollama": {
      "import": "./dist/providers/ollama.js",
      "types": "./dist/providers/ollama.d.ts"
    },
    "./storage/sqlite": {
      "import": "./dist/storage/sqlite.js",
      "types": "./dist/storage/sqlite.d.ts"
    }
  },
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "tsc --noEmit"
  },
  "keywords": ["ai", "agents", "orchestration", "llm", "claude", "ollama"],
  "license": "MIT",
  "dependencies": {
    "js-yaml": "^4.1.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/js-yaml": "^4.0.9",
    "@types/node": "^22.0.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  },
  "peerDependencies": {
    "@anthropic-ai/sdk": ">=0.30.0"
  },
  "peerDependenciesMeta": {
    "@anthropic-ai/sdk": { "optional": true }
  },
  "engines": {
    "node": ">=20.0.0"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

**Step 3: Create vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

**Step 4: Create placeholder entry**

```typescript
// src/index.ts
export const VERSION = '0.1.0';
```

**Step 5: Install dependencies and verify build**

Run: `npm install && npm run build`
Expected: Clean compilation, `dist/index.js` created

**Step 6: Run tests to verify setup**

Run: `npm test`
Expected: No tests found (0 passed), clean exit

**Step 7: Initialize git and commit**

```bash
git init
echo "node_modules/\ndist/\n.env\n*.db" > .gitignore
git add -A
git commit -m "chore: scaffold @hive-agents/core package"
```

---

### Task 2: Core Types

**Files:**
- Create: `src/types.ts`
- Test: `src/types.test.ts`

**Step 1: Write the test**

```typescript
// src/types.test.ts
import { describe, it, expect } from 'vitest';
import type {
  AgentDefinition,
  RunResult,
  AgentOutput,
  ModelProvider,
  GenerateRequest,
  GenerateResponse,
  StorageAdapter,
  Plugin,
  HiveEvent,
} from './types';

describe('types', () => {
  it('AgentDefinition accepts minimal config', () => {
    const agent: AgentDefinition = {
      name: 'test-agent',
      model: 'sonnet',
      prompt: 'You are a test agent.',
    };
    expect(agent.name).toBe('test-agent');
  });

  it('AgentDefinition accepts full config', () => {
    const agent: AgentDefinition = {
      name: 'full-agent',
      description: 'A fully configured agent',
      model: 'opus',
      localModel: 'llama3.1:70b',
      prompt: 'You are an agent. {{input}}',
      reasoning: 'multi-step',
      autonomy: 'supervised',
      budget: { dailyLimit: 0.50 },
      permissions: { read: ['vault'], write: ['tasks'] },
      tools: ['search_vault'],
      schedule: { type: 'cron', expression: '0 8 * * *' },
      escalateTo: 'director',
      tags: ['research', 'growth'],
    };
    expect(agent.reasoning).toBe('multi-step');
  });

  it('RunResult has required fields', () => {
    const result: RunResult = {
      runId: '01ABC',
      agentName: 'test',
      output: { confidence: 'high', summary: 'done', body: 'details', actions: [], escalate: false, escalateReason: '' },
      tokensUsed: 100,
      costUsd: 0.01,
      durationMs: 500,
      modelUsed: 'claude-sonnet-4-6',
      steps: [],
    };
    expect(result.runId).toBe('01ABC');
  });

  it('GenerateResponse has required fields', () => {
    const resp: GenerateResponse = {
      response: 'Hello',
      tokensUsed: 50,
      durationMs: 200,
      costUsd: 0.001,
      modelUsed: 'claude-sonnet-4-6',
    };
    expect(resp.response).toBe('Hello');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/types.test.ts`
Expected: FAIL — cannot find module './types'

**Step 3: Write the types**

```typescript
// src/types.ts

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

export type HiveEventType =
  | 'run:start'
  | 'run:complete'
  | 'run:error'
  | 'run:step'
  | 'budget:alert'
  | 'budget:exceeded';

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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/types.test.ts`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add src/types.ts src/types.test.ts
git commit -m "feat: define core type system (Agent, Run, Output, Provider, Storage, Plugin)"
```

---

### Task 3: Logger

**Files:**
- Create: `src/logger.ts`
- Test: `src/logger.test.ts`

**Context:** Extracted from `~/Github/cortex/src/lib/logger.ts`. Identical structured JSON logger but accepts an optional external Logger via engine config.

**Step 1: Write the test**

```typescript
// src/logger.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createLogger, noopLogger } from './logger';

describe('createLogger', () => {
  it('creates logger with module name', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const log = createLogger('test-module');
    log.info('hello');
    expect(spy).toHaveBeenCalledOnce();
    const output = JSON.parse(spy.mock.calls[0][0] as string);
    expect(output.module).toBe('test-module');
    expect(output.msg).toBe('hello');
    expect(output.level).toBe('info');
    spy.mockRestore();
  });

  it('includes data when provided', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const log = createLogger('test');
    log.info('with data', { key: 'value' });
    const output = JSON.parse(spy.mock.calls[0][0] as string);
    expect(output.data).toEqual({ key: 'value' });
    spy.mockRestore();
  });

  it('writes errors to stderr', () => {
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const log = createLogger('test');
    log.error('bad thing');
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});

describe('noopLogger', () => {
  it('does nothing', () => {
    const spy = vi.spyOn(process.stdout, 'write');
    noopLogger.info('should not appear');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/logger.test.ts`
Expected: FAIL — cannot find module './logger'

**Step 3: Write the implementation**

```typescript
// src/logger.ts
import type { Logger } from './types';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function getMinLevel(): number {
  const env = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  return LEVELS[env as LogLevel] ?? LEVELS.info;
}

function emit(level: LogLevel, module: string, msg: string, data?: unknown): void {
  if (LEVELS[level] < getMinLevel()) return;

  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    module,
    msg,
  };
  if (data !== undefined) entry.data = data;

  const line = JSON.stringify(entry) + '\n';
  if (level === 'error') process.stderr.write(line);
  else process.stdout.write(line);
}

export function createLogger(module: string): Logger {
  return {
    debug: (msg, data) => emit('debug', module, msg, data),
    info: (msg, data) => emit('info', module, msg, data),
    warn: (msg, data) => emit('warn', module, msg, data),
    error: (msg, data) => emit('error', module, msg, data),
  };
}

export const noopLogger: Logger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/logger.test.ts`
Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add src/logger.ts src/logger.test.ts
git commit -m "feat: add structured JSON logger with noop variant"
```

---

### Task 4: Event Emitter

**Files:**
- Create: `src/events/emitter.ts`
- Test: `src/events/emitter.test.ts`

**Context:** Clean rewrite of Cortex's `notifier.ts`. Pure pub/sub — no database persistence.

**Step 1: Write the test**

```typescript
// src/events/emitter.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createEventEmitter } from './emitter';

describe('EventEmitter', () => {
  it('emits events to listeners', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('run:complete', listener);

    const event = { type: 'run:complete' as const, timestamp: new Date().toISOString() };
    emitter.emit(event);

    expect(listener).toHaveBeenCalledWith(event);
  });

  it('unsubscribes when calling returned function', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    const unsub = emitter.on('run:start', listener);

    unsub();
    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });

    expect(listener).not.toHaveBeenCalled();
  });

  it('does not deliver events of wrong type', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('run:error', listener);

    emitter.emit({ type: 'run:complete', timestamp: new Date().toISOString() });

    expect(listener).not.toHaveBeenCalled();
  });

  it('wildcard listener receives all events', () => {
    const emitter = createEventEmitter();
    const listener = vi.fn();
    emitter.on('*', listener);

    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });
    emitter.emit({ type: 'run:complete', timestamp: new Date().toISOString() });

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('survives listener errors', () => {
    const emitter = createEventEmitter();
    const badListener = vi.fn(() => { throw new Error('boom'); });
    const goodListener = vi.fn();
    emitter.on('run:start', badListener);
    emitter.on('run:start', goodListener);

    emitter.emit({ type: 'run:start', timestamp: new Date().toISOString() });

    expect(goodListener).toHaveBeenCalledOnce();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/events/emitter.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/events/emitter.ts
import type { HiveEvent, HiveEventType } from '../types';

type EventListener = (event: HiveEvent) => void;

export interface EventEmitter {
  on(type: HiveEventType | '*', listener: EventListener): () => void;
  emit(event: HiveEvent): void;
}

export function createEventEmitter(): EventEmitter {
  const listeners = new Map<string, Set<EventListener>>();

  return {
    on(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
      return () => { listeners.get(type)?.delete(listener); };
    },

    emit(event) {
      const targets = [
        ...(listeners.get(event.type) ?? []),
        ...(listeners.get('*') ?? []),
      ];
      for (const listener of targets) {
        try { listener(event); } catch { /* don't let one broken listener kill others */ }
      }
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/events/emitter.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/events/
git commit -m "feat: add typed event emitter with wildcard support"
```

---

## Phase 2: Utilities (Extracted from Cortex)

### Task 5: Output Parser

**Files:**
- Create: `src/engine/parser.ts`
- Test: `src/engine/parser.test.ts`

**Context:** Near-direct extraction from `~/Github/cortex/src/lib/engine/parser.ts`. YAML-based structured output parsing with freeform fallback.

**Step 1: Write the test**

```typescript
// src/engine/parser.test.ts
import { describe, it, expect } from 'vitest';
import { parseAgentOutput } from './parser';

describe('parseAgentOutput', () => {
  it('parses valid YAML output', () => {
    const raw = `confidence: high
summary: "Analysis complete"
body: "Detailed findings here."
actions: []
escalate: false
escalateReason: ""`;

    const result = parseAgentOutput(raw);
    expect(result.confidence).toBe('high');
    expect(result.summary).toBe('Analysis complete');
    expect(result.body).toBe('Detailed findings here.');
    expect(result.actions).toEqual([]);
    expect(result.escalate).toBe(false);
  });

  it('strips markdown code fences', () => {
    const raw = '```yaml\nconfidence: low\nsummary: "test"\nbody: "body"\nactions: []\nescalate: false\nescalateReason: ""\n```';
    const result = parseAgentOutput(raw);
    expect(result.confidence).toBe('low');
    expect(result.summary).toBe('test');
  });

  it('falls back to freeform on invalid YAML', () => {
    const raw = 'This is just plain text response\nwith multiple lines.';
    const result = parseAgentOutput(raw);
    expect(result.confidence).toBe('medium');
    expect(result.body).toBe(raw);
    expect(result.summary).toBe('This is just plain text response');
  });

  it('falls back when YAML lacks confidence field', () => {
    const raw = 'key: value\nother: stuff';
    const result = parseAgentOutput(raw);
    expect(result.confidence).toBe('medium');
    expect(result.body).toBe(raw);
  });

  it('normalizes invalid confidence to medium', () => {
    const raw = 'confidence: very-high\nsummary: test\nbody: body';
    const result = parseAgentOutput(raw);
    expect(result.confidence).toBe('medium');
  });

  it('parses actions array', () => {
    const raw = `confidence: high
summary: "Created task"
body: "Done"
actions:
  - type: create_task
    target: anchor
escalate: false
escalateReason: ""`;
    const result = parseAgentOutput(raw);
    expect(result.actions).toHaveLength(1);
    expect(result.actions[0].type).toBe('create_task');
  });

  it('handles escalate_reason snake_case variant', () => {
    const raw = 'confidence: high\nsummary: help\nbody: stuck\nactions: []\nescalate: true\nescalate_reason: "need director"';
    const result = parseAgentOutput(raw);
    expect(result.escalate).toBe(true);
    expect(result.escalateReason).toBe('need director');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/parser.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/parser.ts
import yaml from 'js-yaml';
import type { AgentOutput } from '../types';

export function parseAgentOutput(raw: string): AgentOutput {
  let yamlStr = raw;

  const fenceMatch = raw.match(/```(?:yaml)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    yamlStr = fenceMatch[1];
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const result = yaml.load(yamlStr);
    if (result && typeof result === 'object') {
      parsed = result as Record<string, unknown>;
    }
  } catch {
    // YAML parse failed — treat entire response as freeform body
  }

  if (!parsed || !parsed.confidence) {
    return {
      confidence: 'medium',
      summary: raw.split('\n')[0].substring(0, 200).replace(/^#+\s*/, ''),
      body: raw,
      actions: [],
      escalate: false,
      escalateReason: '',
    };
  }

  const confidence = String(parsed.confidence).toLowerCase();
  const validConfidence = ['high', 'medium', 'low'].includes(confidence)
    ? (confidence as 'high' | 'medium' | 'low')
    : 'medium';

  return {
    confidence: validConfidence,
    summary: String(parsed.summary ?? ''),
    body: String(parsed.body ?? ''),
    actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    escalate: Boolean(parsed.escalate),
    escalateReason: String(parsed.escalateReason ?? parsed.escalate_reason ?? ''),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/parser.test.ts`
Expected: PASS (7 tests)

**Step 5: Commit**

```bash
git add src/engine/
git commit -m "feat: add YAML output parser with freeform fallback"
```

---

### Task 6: Retry Utility

**Files:**
- Create: `src/engine/retry.ts`
- Test: `src/engine/retry.test.ts`

**Context:** Direct extraction from `~/Github/cortex/src/lib/engine/retry.ts`. Exponential backoff with early exit on fatal errors.

**Step 1: Write the test**

```typescript
// src/engine/retry.test.ts
import { describe, it, expect, vi } from 'vitest';
import { withRetry } from './retry';

describe('withRetry', () => {
  it('returns on first success', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    const result = await withRetry(fn);
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('retries on transient failure then succeeds', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValue('ok');
    const result = await withRetry(fn, { maxRetries: 2, baseDelayMs: 1 });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws after max retries exhausted', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fails'));
    await expect(withRetry(fn, { maxRetries: 2, baseDelayMs: 1 })).rejects.toThrow('always fails');
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it('does not retry fatal errors (api key)', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Invalid API key'));
    await expect(withRetry(fn, { maxRetries: 3, baseDelayMs: 1 })).rejects.toThrow('Invalid API key');
    expect(fn).toHaveBeenCalledOnce();
  });

  it('does not retry not found errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Model not found'));
    await expect(withRetry(fn, { maxRetries: 3, baseDelayMs: 1 })).rejects.toThrow('not found');
    expect(fn).toHaveBeenCalledOnce();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/retry.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/retry.ts

interface RetryOptions {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

const DEFAULT_OPTIONS: RetryOptions = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 16000,
};

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {},
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === opts.maxRetries) break;

      const msg = lastError.message.toLowerCase();
      if (msg.includes('api key') || msg.includes('not found') || msg.includes('disabled')) {
        break;
      }

      const delay = Math.min(
        opts.baseDelayMs * Math.pow(2, attempt),
        opts.maxDelayMs,
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/retry.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/engine/retry.ts src/engine/retry.test.ts
git commit -m "feat: add exponential backoff retry with fatal error detection"
```

---

### Task 7: Permissions

**Files:**
- Create: `src/plugins/permissions.ts`
- Test: `src/plugins/permissions.test.ts`

**Context:** Extracted from `~/Github/cortex/src/lib/engine/permissions.ts`. Pure RBAC checker, adapted to work as a Hive plugin.

**Step 1: Write the test**

```typescript
// src/plugins/permissions.test.ts
import { describe, it, expect } from 'vitest';
import { checkPermissions } from './permissions';

describe('checkPermissions', () => {
  it('allows when no sources requested', () => {
    const result = checkPermissions({ read: [], write: [] }, [], 'read');
    expect(result.allowed).toBe(true);
    expect(result.denied).toEqual([]);
  });

  it('allows when agent has required read permissions', () => {
    const perms = { read: ['vault', 'anchor'], write: [] };
    const result = checkPermissions(perms, ['vault'], 'read');
    expect(result.allowed).toBe(true);
  });

  it('denies when agent lacks read permission', () => {
    const perms = { read: ['vault'], write: [] };
    const result = checkPermissions(perms, ['vault', 'consul'], 'read');
    expect(result.allowed).toBe(false);
    expect(result.denied).toEqual(['consul']);
  });

  it('checks write permissions separately', () => {
    const perms = { read: ['vault'], write: ['tasks'] };
    const result = checkPermissions(perms, ['tasks'], 'write');
    expect(result.allowed).toBe(true);
  });

  it('denies all when permissions are empty', () => {
    const result = checkPermissions({ read: [], write: [] }, ['vault'], 'read');
    expect(result.allowed).toBe(false);
    expect(result.denied).toEqual(['vault']);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/plugins/permissions.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/plugins/permissions.ts

interface PermissionSet {
  read: string[];
  write: string[];
}

export function checkPermissions(
  permissions: PermissionSet,
  requestedSources: string[],
  action: 'read' | 'write',
): { allowed: boolean; denied: string[] } {
  if (requestedSources.length === 0) {
    return { allowed: true, denied: [] };
  }

  const allowedSources = action === 'read' ? permissions.read : permissions.write;
  if (!allowedSources || allowedSources.length === 0) {
    return { allowed: false, denied: requestedSources };
  }

  const denied = requestedSources.filter(src => !allowedSources.includes(src));
  return { allowed: denied.length === 0, denied };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/plugins/permissions.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/plugins/
git commit -m "feat: add RBAC permission checker"
```

---

### Task 8: Context Window

**Files:**
- Create: `src/engine/context.ts`
- Test: `src/engine/context.test.ts`

**Context:** Adapted from `~/Github/cortex/src/lib/engine/context-window.ts`. Token budgeting removed from hardcoded model tiers — now accepts a numeric budget. Pluggable token estimator.

**Step 1: Write the test**

```typescript
// src/engine/context.test.ts
import { describe, it, expect } from 'vitest';
import { estimateTokens, windowContext, type ContextSection } from './context';

describe('estimateTokens', () => {
  it('estimates ~4 chars per token', () => {
    expect(estimateTokens('1234')).toBe(1);
    expect(estimateTokens('12345678')).toBe(2);
  });

  it('returns 0 for empty string', () => {
    expect(estimateTokens('')).toBe(0);
  });
});

describe('windowContext', () => {
  it('returns all sections when under budget', () => {
    const sections: ContextSection[] = [
      { label: 'a', content: 'short', priority: 'medium' },
      { label: 'b', content: 'also short', priority: 'high' },
    ];
    const result = windowContext(sections, 1000);
    expect(result).toContain('short');
    expect(result).toContain('also short');
  });

  it('truncates low-priority sections first', () => {
    const sections: ContextSection[] = [
      { label: 'important', content: 'keep this', priority: 'critical' },
      { label: 'filler', content: 'x'.repeat(4000), priority: 'low' },
    ];
    const result = windowContext(sections, 100);
    expect(result).toContain('keep this');
    expect(result).toContain('truncated');
  });

  it('never truncates critical sections', () => {
    const sections: ContextSection[] = [
      { label: 'critical', content: 'x'.repeat(2000), priority: 'critical' },
      { label: 'low', content: 'y'.repeat(2000), priority: 'low' },
    ];
    const result = windowContext(sections, 100);
    expect(result).toContain('x'.repeat(100)); // critical kept
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/context.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/context.ts

export type ContextPriority = 'critical' | 'high' | 'medium' | 'low';

export interface ContextSection {
  label: string;
  content: string;
  priority: ContextPriority;
}

const PRIORITY_ORDER: ContextPriority[] = ['low', 'medium', 'high', 'critical'];

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function windowContext(sections: ContextSection[], tokenBudget: number): string {
  let totalTokens = sections.reduce((sum, s) => sum + estimateTokens(s.content), 0);

  if (totalTokens <= tokenBudget) {
    return sections.map(s => s.content).join('\n\n');
  }

  const sorted = [...sections].sort(
    (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority),
  );

  for (const section of sorted) {
    if (totalTokens <= tokenBudget) break;
    if (section.priority === 'critical') continue;

    const sectionTokens = estimateTokens(section.content);
    const overBudget = totalTokens - tokenBudget;

    if (overBudget >= sectionTokens) {
      totalTokens -= sectionTokens;
      section.content = `[${section.label}: truncated to fit context window]`;
      totalTokens += estimateTokens(section.content);
    } else {
      const keepChars = (tokenBudget - (totalTokens - sectionTokens)) * 4;
      if (keepChars > 100) {
        const original = section.content;
        section.content = original.slice(0, keepChars) + `\n\n[...${section.label} truncated]`;
        totalTokens = totalTokens - sectionTokens + estimateTokens(section.content);
      } else {
        totalTokens -= sectionTokens;
        section.content = `[${section.label}: truncated to fit context window]`;
        totalTokens += estimateTokens(section.content);
      }
    }
  }

  return sections.map(s => s.content).join('\n\n');
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/context.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/engine/context.ts src/engine/context.test.ts
git commit -m "feat: add context window with priority-based truncation"
```

---

## Phase 3: Storage

### Task 9: Storage Adapter + In-Memory Implementation

**Files:**
- Create: `src/storage/memory.ts`
- Test: `src/storage/memory.test.ts`

**Step 1: Write the test**

```typescript
// src/storage/memory.test.ts
import { describe, it, expect } from 'vitest';
import { createMemoryStorage } from './memory';

describe('MemoryStorage', () => {
  it('saves and retrieves a run', () => {
    const storage = createMemoryStorage();
    const run = {
      id: 'run-1', agentName: 'test', status: 'running' as const,
      trigger: 'manual', model: 'sonnet', startedAt: new Date().toISOString(),
    };
    storage.saveRun(run);
    expect(storage.getRun('run-1')).toEqual(run);
  });

  it('updates a run', () => {
    const storage = createMemoryStorage();
    storage.saveRun({
      id: 'run-1', agentName: 'test', status: 'running',
      trigger: 'manual', model: 'sonnet', startedAt: new Date().toISOString(),
    });
    storage.updateRun('run-1', { status: 'completed', tokensUsed: 100 });
    expect(storage.getRun('run-1')?.status).toBe('completed');
    expect(storage.getRun('run-1')?.tokensUsed).toBe(100);
  });

  it('returns recent runs sorted newest first', () => {
    const storage = createMemoryStorage();
    storage.saveRun({ id: 'r1', agentName: 'a', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-01T00:00:00Z' });
    storage.saveRun({ id: 'r2', agentName: 'a', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-02T00:00:00Z' });
    storage.saveRun({ id: 'r3', agentName: 'b', status: 'completed', trigger: 'manual', model: 's', startedAt: '2026-01-03T00:00:00Z' });
    const recent = storage.getRecentRuns('a', 10);
    expect(recent).toHaveLength(2);
    expect(recent[0].id).toBe('r2'); // newest first
  });

  it('saves and retrieves outputs', () => {
    const storage = createMemoryStorage();
    storage.saveOutput({
      id: 'out-1', runId: 'run-1', agentName: 'test',
      summary: 'done', body: 'details', confidence: 'high',
      createdAt: new Date().toISOString(),
    });
    expect(storage.getOutput('out-1')?.summary).toBe('done');
  });

  it('saves and retrieves steps', () => {
    const storage = createMemoryStorage();
    storage.saveStep({
      id: 's1', runId: 'run-1', stepNumber: 1, type: 'analyse',
      content: 'thinking...', tokensUsed: 50, costUsd: 0.01,
      createdAt: new Date().toISOString(),
    });
    const steps = storage.getSteps('run-1');
    expect(steps).toHaveLength(1);
    expect(steps[0].type).toBe('analyse');
  });

  it('manages budgets', () => {
    const storage = createMemoryStorage();
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0, periodStart: '2026-03-27' });
    storage.updateBudget('test', '2026-03-27', { spentUsd: 0.5 });
    const budget = storage.getBudget('test', '2026-03-27');
    expect(budget?.spentUsd).toBe(0.5);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/storage/memory.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/storage/memory.ts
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/storage/memory.test.ts`
Expected: PASS (6 tests)

**Step 5: Commit**

```bash
git add src/storage/
git commit -m "feat: add in-memory storage adapter"
```

---

## Phase 4: Model Providers

### Task 10: Provider Interface + Ollama Provider

**Files:**
- Create: `src/providers/ollama.ts`
- Test: `src/providers/ollama.test.ts`

**Context:** Adapted from `~/Github/cortex/src/lib/connectors/ollama.ts`. Wrapped in `ModelProvider` interface.

**Step 1: Write the test**

```typescript
// src/providers/ollama.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createOllamaProvider } from './ollama';

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('OllamaProvider', () => {
  beforeEach(() => { mockFetch.mockReset(); });

  it('has correct name and default models', () => {
    const provider = createOllamaProvider();
    expect(provider.name).toBe('ollama');
    expect(provider.models).toContain('local');
    expect(provider.models).toContain('local-large');
  });

  it('generates response via Ollama API', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        response: 'Hello world',
        done: true,
        eval_count: 10,
        prompt_eval_count: 20,
        total_duration: 500_000_000,
      }),
    });

    const provider = createOllamaProvider();
    const result = await provider.generate({ model: 'local', prompt: 'Hi' });

    expect(result.response).toBe('Hello world');
    expect(result.tokensUsed).toBe(30);
    expect(result.costUsd).toBe(0);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it('uses custom model mapping', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ response: 'ok', done: true, eval_count: 5, prompt_eval_count: 5, total_duration: 100_000_000 }),
    });

    const provider = createOllamaProvider({
      models: { 'local': 'mistral:7b' },
    });
    await provider.generate({ model: 'local', prompt: 'test' });

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe('mistral:7b');
  });

  it('throws on API error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve('Internal error'),
    });

    const provider = createOllamaProvider();
    await expect(provider.generate({ model: 'local', prompt: 'test' }))
      .rejects.toThrow('Ollama error (500)');
  });

  it('checks availability', async () => {
    mockFetch.mockResolvedValue({ ok: true });
    const provider = createOllamaProvider();
    expect(await provider.isAvailable!()).toBe(true);
  });

  it('returns false when Ollama is down', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));
    const provider = createOllamaProvider();
    expect(await provider.isAvailable!()).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/providers/ollama.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/providers/ollama.ts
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
          model: modelName,
          prompt: req.prompt,
          system: req.system,
          stream: false,
          options: { temperature: req.temperature ?? 0.7 },
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Ollama error (${res.status}): ${text}`);
      }

      const data = await res.json();
      const durationMs = Date.now() - start;

      return {
        response: data.response,
        tokensUsed: (data.eval_count ?? 0) + (data.prompt_eval_count ?? 0),
        durationMs,
        costUsd: 0, // local models are free
        modelUsed: modelName,
      };
    },

    async isAvailable(): Promise<boolean> {
      try {
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
        return res.ok;
      } catch {
        return false;
      }
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/providers/ollama.test.ts`
Expected: PASS (6 tests)

**Step 5: Commit**

```bash
git add src/providers/ollama.ts src/providers/ollama.test.ts
git commit -m "feat: add Ollama model provider with configurable model mapping"
```

---

### Task 11: Claude Provider

**Files:**
- Create: `src/providers/claude.ts`
- Test: `src/providers/claude.test.ts`

**Context:** Adapted from `~/Github/cortex/src/lib/connectors/claude.ts`. Wrapped in `ModelProvider` interface. `@anthropic-ai/sdk` is an optional peer dependency.

**Step 1: Write the test**

```typescript
// src/providers/claude.test.ts
import { describe, it, expect, vi } from 'vitest';

// Mock the Anthropic SDK
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = {
        create: vi.fn().mockResolvedValue({
          content: [{ type: 'text', text: 'Hello from Claude' }],
          usage: { input_tokens: 10, output_tokens: 20 },
        }),
        stream: vi.fn().mockReturnValue({
          on: vi.fn().mockReturnThis(),
          finalMessage: vi.fn().mockResolvedValue({
            usage: { input_tokens: 10, output_tokens: 20 },
          }),
        }),
      };
    },
  };
});

import { createClaudeProvider } from './claude';

describe('ClaudeProvider', () => {
  it('has correct name and default models', () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    expect(provider.name).toBe('claude');
    expect(provider.models).toContain('haiku');
    expect(provider.models).toContain('sonnet');
    expect(provider.models).toContain('opus');
  });

  it('generates a response', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    const result = await provider.generate({ model: 'sonnet', prompt: 'Hello' });

    expect(result.response).toBe('Hello from Claude');
    expect(result.tokensUsed).toBe(30);
    expect(result.costUsd).toBeGreaterThan(0);
    expect(result.modelUsed).toContain('claude');
  });

  it('throws on unknown model tier', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    await expect(provider.generate({ model: 'unknown', prompt: 'test' }))
      .rejects.toThrow('Unknown Claude model');
  });

  it('calculates cost correctly for haiku', async () => {
    const provider = createClaudeProvider({ apiKey: 'test-key' });
    const result = await provider.generate({ model: 'haiku', prompt: 'test' });
    // 30 tokens * $1/1M = $0.00003
    expect(result.costUsd).toBeCloseTo(0.00003, 5);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/providers/claude.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/providers/claude.ts
import type { ModelProvider, GenerateRequest, GenerateResponse } from '../types';

const DEFAULT_MODEL_MAP: Record<string, string> = {
  haiku: 'claude-haiku-4-5-20251001',
  sonnet: 'claude-sonnet-4-6',
  opus: 'claude-opus-4-6',
};

const COST_PER_1M_TOKENS: Record<string, number> = {
  haiku: 1.0,
  sonnet: 15.0,
  opus: 75.0,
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

  function getClient() {
    if (!client) {
      // Dynamic import to keep @anthropic-ai/sdk optional
      const Anthropic = require('@anthropic-ai/sdk').default ?? require('@anthropic-ai/sdk');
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

      const anthropic = getClient();
      const start = Date.now();

      const message = await anthropic.messages.create({
        model: modelId,
        max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.7,
        system: req.system ?? undefined,
        messages: [{ role: 'user', content: req.prompt }],
      });

      const durationMs = Date.now() - start;
      const responseText = message.content
        .filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('\n');

      const inputTokens = message.usage.input_tokens;
      const outputTokens = message.usage.output_tokens;
      const totalTokens = inputTokens + outputTokens;
      const costPer1M = costs[req.model] ?? 15.0;
      const costUsd = (totalTokens / 1_000_000) * costPer1M;

      return {
        response: responseText,
        tokensUsed: totalTokens,
        durationMs,
        costUsd,
        modelUsed: modelId,
      };
    },

    async stream(req: GenerateRequest & { onToken: (token: string) => void }): Promise<GenerateResponse> {
      const modelId = modelMap[req.model];
      if (!modelId) throw new Error(`Unknown Claude model: ${req.model}`);

      const anthropic = getClient();
      const start = Date.now();

      const stream = anthropic.messages.stream({
        model: modelId,
        max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.7,
        system: req.system ?? undefined,
        messages: [{ role: 'user', content: req.prompt }],
      });

      let responseText = '';
      stream.on('text', (text: string) => {
        responseText += text;
        req.onToken(text);
      });

      const finalMessage = await stream.finalMessage();
      const durationMs = Date.now() - start;

      const inputTokens = finalMessage.usage.input_tokens;
      const outputTokens = finalMessage.usage.output_tokens;
      const totalTokens = inputTokens + outputTokens;
      const costPer1M = costs[req.model] ?? 15.0;
      const costUsd = (totalTokens / 1_000_000) * costPer1M;

      return {
        response: responseText,
        tokensUsed: totalTokens,
        durationMs,
        costUsd,
        modelUsed: modelId,
      };
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/providers/claude.test.ts`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add src/providers/claude.ts src/providers/claude.test.ts
git commit -m "feat: add Claude model provider with streaming support"
```

---

## Phase 5: Engine Core

### Task 12: Model Router

**Files:**
- Create: `src/engine/router.ts`
- Test: `src/engine/router.test.ts`

**Context:** Clean rewrite of `~/Github/cortex/src/lib/engine/router.ts`. Uses provider registry instead of if/else chains.

**Step 1: Write the test**

```typescript
// src/engine/router.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createRouter } from './router';
import type { ModelProvider } from '../types';

function mockProvider(name: string, models: string[]): ModelProvider {
  return {
    name,
    models,
    generate: vi.fn().mockResolvedValue({
      response: `from ${name}`, tokensUsed: 10, durationMs: 100, costUsd: 0.01, modelUsed: `${name}-model`,
    }),
  };
}

describe('Router', () => {
  it('routes to correct provider by model name', async () => {
    const claude = mockProvider('claude', ['haiku', 'sonnet', 'opus']);
    const ollama = mockProvider('ollama', ['local', 'local-large']);
    const router = createRouter([claude, ollama]);

    const result = await router.route({ model: 'sonnet', prompt: 'test' });
    expect(result.response).toBe('from claude');
    expect(claude.generate).toHaveBeenCalled();
  });

  it('routes local models to ollama', async () => {
    const claude = mockProvider('claude', ['haiku', 'sonnet', 'opus']);
    const ollama = mockProvider('ollama', ['local', 'local-large']);
    const router = createRouter([claude, ollama]);

    const result = await router.route({ model: 'local', prompt: 'test' });
    expect(result.response).toBe('from ollama');
  });

  it('throws for unknown model', async () => {
    const router = createRouter([mockProvider('claude', ['sonnet'])]);
    await expect(router.route({ model: 'gpt-4', prompt: 'test' }))
      .rejects.toThrow('No provider found for model: gpt-4');
  });

  it('lists all available models', () => {
    const claude = mockProvider('claude', ['haiku', 'sonnet']);
    const ollama = mockProvider('ollama', ['local']);
    const router = createRouter([claude, ollama]);
    expect(router.availableModels()).toEqual(['haiku', 'sonnet', 'local']);
  });

  it('getProvider returns matching provider', () => {
    const claude = mockProvider('claude', ['sonnet']);
    const router = createRouter([claude]);
    expect(router.getProvider('sonnet')).toBe(claude);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/router.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/router.ts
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
      // Fall back to non-streaming
      return provider.generate(req);
    },

    getProvider(model) {
      return modelToProvider.get(model);
    },

    availableModels() {
      return [...modelToProvider.keys()];
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/router.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/engine/router.ts src/engine/router.test.ts
git commit -m "feat: add provider-based model router"
```

---

### Task 13: Budget Plugin

**Files:**
- Create: `src/plugins/budget.ts`
- Test: `src/plugins/budget.test.ts`

**Context:** Adapted from `~/Github/cortex/src/lib/engine/gateway.ts`. Rewritten to use `StorageAdapter` instead of Drizzle.

**Step 1: Write the test**

```typescript
// src/plugins/budget.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createBudgetPlugin, checkBudget, recordSpend } from './budget';
import { createMemoryStorage } from '../storage/memory';

describe('checkBudget', () => {
  it('allows when no budget record exists', () => {
    const storage = createMemoryStorage();
    const result = checkBudget(storage, 'test-agent');
    expect(result.allowed).toBe(true);
    expect(result.remainingUsd).toBe(Infinity);
  });

  it('allows when budget has remaining funds', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0.5, periodStart: today });

    const result = checkBudget(storage, 'test');
    expect(result.allowed).toBe(true);
    expect(result.remainingUsd).toBeCloseTo(0.5);
  });

  it('denies when budget exhausted', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 1.0, periodStart: today });

    const result = checkBudget(storage, 'test');
    expect(result.allowed).toBe(false);
  });
});

describe('recordSpend', () => {
  it('creates budget record if none exists', () => {
    const storage = createMemoryStorage();
    recordSpend(storage, 'test', 0.05);
    const today = new Date().toISOString().split('T')[0];
    const budget = storage.getBudget('test', today);
    expect(budget?.spentUsd).toBe(0.05);
  });

  it('increments existing budget', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 1.0, spentUsd: 0.3, periodStart: today });
    recordSpend(storage, 'test', 0.2);
    expect(storage.getBudget('test', today)?.spentUsd).toBeCloseTo(0.5);
  });
});

describe('BudgetPlugin', () => {
  it('aborts run when budget exceeded', () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'test', periodType: 'daily', limitUsd: 0.10, spentUsd: 0.10, periodStart: today });

    const plugin = createBudgetPlugin();
    const result = plugin.beforeRun!({
      agent: { name: 'test', model: 'sonnet', prompt: '' },
      runId: 'run-1',
      storage,
      emit: vi.fn(),
    });
    expect(result).toEqual({ abort: true, reason: expect.stringContaining('Budget exceeded') });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/plugins/budget.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/plugins/budget.ts
import type { Plugin, PluginContext, StorageAdapter, HiveEvent } from '../types';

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

  if (!budget) {
    return { allowed: true, remainingUsd: Infinity, spentUsd: 0, limitUsd: Infinity };
  }

  const remaining = budget.limitUsd - budget.spentUsd;
  if (remaining <= 0) {
    return {
      allowed: false,
      reason: `Budget exceeded for ${agentName} ($${budget.spentUsd.toFixed(4)} / $${budget.limitUsd.toFixed(2)})`,
      remainingUsd: 0,
      spentUsd: budget.spentUsd,
      limitUsd: budget.limitUsd,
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
    storage.saveBudget({
      agentName,
      periodType: 'daily',
      limitUsd: 999,
      spentUsd: costUsd,
      periodStart: today,
    });
  }
}

export function createBudgetPlugin(): Plugin {
  return {
    name: 'budget',

    beforeRun(ctx: PluginContext) {
      const result = checkBudget(ctx.storage, ctx.agent.name);
      if (!result.allowed) {
        ctx.emit({
          type: 'budget:exceeded',
          agentName: ctx.agent.name,
          runId: ctx.runId,
          timestamp: new Date().toISOString(),
          data: { spentUsd: result.spentUsd, limitUsd: result.limitUsd },
        });
        return { abort: true, reason: `Budget exceeded for ${ctx.agent.name}: ${result.reason}` };
      }
    },

    afterRun(ctx, result) {
      if (result.costUsd > 0) {
        recordSpend(ctx.storage, ctx.agent.name, result.costUsd);
      }
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/plugins/budget.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/plugins/budget.ts src/plugins/budget.test.ts
git commit -m "feat: add budget enforcement plugin with storage-backed tracking"
```

---

### Task 14: Agent Definition + YAML Loader

**Files:**
- Create: `src/agent/define.ts`
- Create: `src/agent/loader.ts`
- Create: `src/agent/schema.ts`
- Test: `src/agent/agent.test.ts`

**Context:** `define.ts` provides code-first `defineAgent()`. `loader.ts` adapted from `~/Github/cortex/src/lib/engine/config-loader.ts` — loads YAML without DB sync. `schema.ts` provides Zod validation.

**Step 1: Write the test**

```typescript
// src/agent/agent.test.ts
import { describe, it, expect } from 'vitest';
import { defineAgent } from './define';
import { agentSchema, validateAgent } from './schema';

describe('defineAgent', () => {
  it('creates agent with minimal config', () => {
    const agent = defineAgent({
      name: 'test',
      model: 'sonnet',
      prompt: 'You are a test agent.',
    });
    expect(agent.name).toBe('test');
    expect(agent.model).toBe('sonnet');
    expect(agent.reasoning).toBe('single');
    expect(agent.autonomy).toBe('supervised');
  });

  it('preserves all provided fields', () => {
    const agent = defineAgent({
      name: 'full',
      model: 'opus',
      prompt: 'Full agent.',
      description: 'A fully configured agent',
      reasoning: 'multi-step',
      autonomy: 'full',
      budget: { dailyLimit: 0.50 },
      permissions: { read: ['vault'], write: ['tasks'] },
      tools: ['search'],
      tags: ['research'],
    });
    expect(agent.reasoning).toBe('multi-step');
    expect(agent.budget?.dailyLimit).toBe(0.50);
    expect(agent.tags).toEqual(['research']);
  });
});

describe('validateAgent', () => {
  it('passes valid minimal agent', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet', prompt: 'Hello' });
    expect(result.success).toBe(true);
  });

  it('fails when name is missing', () => {
    const result = validateAgent({ model: 'sonnet', prompt: 'Hello' } as any);
    expect(result.success).toBe(false);
  });

  it('fails when prompt is missing', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet' } as any);
    expect(result.success).toBe(false);
  });

  it('validates reasoning enum', () => {
    const result = validateAgent({ name: 'test', model: 'sonnet', prompt: 'Hi', reasoning: 'triple-step' } as any);
    expect(result.success).toBe(false);
  });

  it('passes full agent config', () => {
    const result = validateAgent({
      name: 'full', model: 'opus', prompt: 'Test',
      description: 'desc', reasoning: 'multi-step', autonomy: 'full',
      budget: { dailyLimit: 0.50 }, permissions: { read: ['vault'], write: [] },
      tools: ['search'], tags: ['test'], schedule: { type: 'cron', expression: '0 8 * * *' },
    });
    expect(result.success).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/agent/agent.test.ts`
Expected: FAIL

**Step 3: Write the schema**

```typescript
// src/agent/schema.ts
import { z } from 'zod';

export const agentSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  model: z.string().min(1),
  localModel: z.string().optional(),
  prompt: z.string().min(1),
  reasoning: z.enum(['single', 'multi-step']).optional(),
  autonomy: z.enum(['full', 'supervised', 'manual']).optional(),
  budget: z.object({ dailyLimit: z.number().nonnegative() }).optional(),
  permissions: z.object({
    read: z.array(z.string()),
    write: z.array(z.string()),
  }).optional(),
  tools: z.array(z.string()).optional(),
  schedule: z.object({
    type: z.string(),
    expression: z.string(),
  }).optional(),
  escalateTo: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notification: z.enum(['silent', 'summary', 'urgent']).optional(),
  dataSources: z.array(z.object({
    type: z.string(),
    path: z.string().optional(),
    config: z.record(z.unknown()).optional(),
  })).optional(),
});

export type ValidatedAgent = z.infer<typeof agentSchema>;

export function validateAgent(input: unknown): { success: true; data: ValidatedAgent } | { success: false; errors: z.ZodError } {
  const result = agentSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };
  return { success: false, errors: result.error };
}
```

**Step 4: Write defineAgent**

```typescript
// src/agent/define.ts
import type { AgentDefinition } from '../types';

export function defineAgent(config: AgentDefinition): AgentDefinition {
  return {
    reasoning: 'single',
    autonomy: 'supervised',
    notification: 'silent',
    ...config,
  };
}
```

**Step 5: Write the YAML loader**

```typescript
// src/agent/loader.ts
import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import type { AgentDefinition } from '../types';
import { validateAgent } from './schema';

export function loadAgents(directory: string): AgentDefinition[] {
  const absDir = path.resolve(directory);
  const files = fs.readdirSync(absDir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));

  return files.map(file => {
    const content = fs.readFileSync(path.join(absDir, file), 'utf-8');
    const raw = yaml.load(content);
    const result = validateAgent(raw);

    if (!result.success) {
      throw new Error(`Invalid agent definition in ${file}: ${result.errors.message}`);
    }

    return {
      reasoning: 'single' as const,
      autonomy: 'supervised' as const,
      notification: 'silent' as const,
      ...result.data,
    };
  });
}
```

**Step 6: Run test to verify it passes**

Run: `npx vitest run src/agent/agent.test.ts`
Expected: PASS (7 tests)

**Step 7: Commit**

```bash
git add src/agent/
git commit -m "feat: add agent definition, Zod validation, and YAML loader"
```

---

### Task 15: Executor — Single-Step

**Files:**
- Create: `src/engine/executor.ts`
- Test: `src/engine/executor.test.ts`

**Context:** Clean rewrite of `~/Github/cortex/src/lib/engine/executor.ts` single-step path. Uses Router, Storage, EventEmitter, and Plugins — no database imports.

**Step 1: Write the test**

```typescript
// src/engine/executor.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createExecutor } from './executor';
import { createRouter } from './router';
import { createMemoryStorage } from '../storage/memory';
import { createEventEmitter } from '../events/emitter';
import { noopLogger } from '../logger';
import type { ModelProvider } from '../types';

function mockClaudeProvider(): ModelProvider {
  return {
    name: 'claude',
    models: ['sonnet'],
    generate: vi.fn().mockResolvedValue({
      response: 'confidence: high\nsummary: "Test passed"\nbody: "Everything looks good."\nactions: []\nescalate: false\nescalateReason: ""',
      tokensUsed: 100,
      durationMs: 500,
      costUsd: 0.015,
      modelUsed: 'claude-sonnet-4-6',
    }),
  };
}

describe('Executor (single-step)', () => {
  it('executes an agent and returns RunResult', async () => {
    const provider = mockClaudeProvider();
    const router = createRouter([provider]);
    const storage = createMemoryStorage();
    const emitter = createEventEmitter();

    const executor = createExecutor({ router, storage, emitter, plugins: [], logger: noopLogger });
    const result = await executor.run(
      { name: 'test-agent', model: 'sonnet', prompt: 'You are a test. {{input}}', reasoning: 'single' },
      { input: 'Say hello', trigger: 'manual' },
    );

    expect(result.agentName).toBe('test-agent');
    expect(result.output.confidence).toBe('high');
    expect(result.output.summary).toBe('Test passed');
    expect(result.tokensUsed).toBe(100);
    expect(result.costUsd).toBe(0.015);
  });

  it('persists run to storage', async () => {
    const provider = mockClaudeProvider();
    const storage = createMemoryStorage();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage,
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });

    const result = await executor.run(
      { name: 'test-agent', model: 'sonnet', prompt: 'test' },
      { trigger: 'manual' },
    );

    const storedRun = storage.getRun(result.runId);
    expect(storedRun?.status).toBe('completed');
    expect(storedRun?.tokensUsed).toBe(100);
  });

  it('emits run:start and run:complete events', async () => {
    const provider = mockClaudeProvider();
    const emitter = createEventEmitter();
    const events: string[] = [];
    emitter.on('run:start', () => events.push('start'));
    emitter.on('run:complete', () => events.push('complete'));

    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter,
      plugins: [],
      logger: noopLogger,
    });

    await executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {});
    expect(events).toEqual(['start', 'complete']);
  });

  it('plugin can abort run', async () => {
    const provider = mockClaudeProvider();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [{
        name: 'blocker',
        beforeRun: () => ({ abort: true, reason: 'Blocked by plugin' }),
      }],
      logger: noopLogger,
    });

    await expect(
      executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {}),
    ).rejects.toThrow('Blocked by plugin');
  });

  it('records failure in storage on error', async () => {
    const provider: ModelProvider = {
      name: 'claude', models: ['sonnet'],
      generate: vi.fn().mockRejectedValue(new Error('API down')),
    };
    const storage = createMemoryStorage();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage,
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });

    await expect(
      executor.run({ name: 'test', model: 'sonnet', prompt: 'test' }, {}),
    ).rejects.toThrow('API down');

    const runs = storage.getRecentRuns('test', 1);
    expect(runs[0]?.status).toBe('failed');
  });

  it('replaces {{input}} placeholder in prompt', async () => {
    const provider = mockClaudeProvider();
    const executor = createExecutor({
      router: createRouter([provider]),
      storage: createMemoryStorage(),
      emitter: createEventEmitter(),
      plugins: [],
      logger: noopLogger,
    });

    await executor.run(
      { name: 'test', model: 'sonnet', prompt: 'Analyze: {{input}}' },
      { input: 'the market' },
    );

    const call = (provider.generate as any).mock.calls[0][0];
    expect(call.prompt).toContain('the market');
    expect(call.prompt).not.toContain('{{input}}');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/executor.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/executor.ts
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
    agent: AgentDefinition,
    runId: string,
    input: string,
  ): Promise<{ response: string; tokensUsed: number; costUsd: number; durationMs: number; modelUsed: string }> {
    const prompt = agent.prompt
      .replace('{{input}}', input)
      .replace('{{context}}', input);

    const result = await withRetry(
      () => router.route({ model: agent.model, prompt }),
      { maxRetries: 3, baseDelayMs: 1000 },
    );

    return result;
  }

  async function executeMultiStep(
    agent: AgentDefinition,
    runId: string,
    input: string,
  ): Promise<{ response: string; tokensUsed: number; costUsd: number; durationMs: number; modelUsed: string; steps: RunStep[] }> {
    const steps: RunStep[] = [];
    let totalTokens = 0;
    let totalCost = 0;
    let totalDuration = 0;
    let modelUsed = '';

    // Step 1: Analyse
    const analysePrompt = `You are ${agent.name}. Analyse what information you need to produce a high-quality response.

## Input
${input}

## Your task
${agent.prompt.replace('{{input}}', '').replace('{{context}}', '')}

List what aspects need deeper investigation and what your approach will be.`;

    const step1 = await withRetry(
      () => router.route({ model: agent.model, prompt: analysePrompt }),
      { maxRetries: 3, baseDelayMs: 1000 },
    );

    totalTokens += step1.tokensUsed;
    totalCost += step1.costUsd;
    totalDuration += step1.durationMs;
    modelUsed = step1.modelUsed;

    const analyseStep: RunStep = {
      stepNumber: 1, type: 'analyse', content: step1.response,
      tokensUsed: step1.tokensUsed, costUsd: step1.costUsd, durationMs: step1.durationMs,
    };
    steps.push(analyseStep);
    storage.saveStep({
      id: generateId(), runId, stepNumber: 1, type: 'analyse',
      content: step1.response, tokensUsed: step1.tokensUsed, costUsd: step1.costUsd,
      createdAt: new Date().toISOString(),
    });

    emitter.emit({
      type: 'run:step', agentName: agent.name, runId,
      data: { step: 'analyse', tokensUsed: step1.tokensUsed },
      timestamp: new Date().toISOString(),
    });

    // Step 2: Reason
    const reasonPrompt = `You are ${agent.name}. You previously analysed a task.

## Your analysis
${step1.response}

## Original input
${input}

Synthesise your analysis into a clear reasoning chain. What are the key insights? What should the final output focus on?`;

    const step2 = await withRetry(
      () => router.route({ model: agent.model, prompt: reasonPrompt }),
      { maxRetries: 3, baseDelayMs: 1000 },
    );

    totalTokens += step2.tokensUsed;
    totalCost += step2.costUsd;
    totalDuration += step2.durationMs;

    const reasonStep: RunStep = {
      stepNumber: 2, type: 'reason', content: step2.response,
      tokensUsed: step2.tokensUsed, costUsd: step2.costUsd, durationMs: step2.durationMs,
    };
    steps.push(reasonStep);
    storage.saveStep({
      id: generateId(), runId, stepNumber: 2, type: 'reason',
      content: step2.response, tokensUsed: step2.tokensUsed, costUsd: step2.costUsd,
      createdAt: new Date().toISOString(),
    });

    emitter.emit({
      type: 'run:step', agentName: agent.name, runId,
      data: { step: 'reason', tokensUsed: step2.tokensUsed },
      timestamp: new Date().toISOString(),
    });

    // Step 3: Produce — final output using original prompt + accumulated context
    const producePrompt = agent.prompt
      .replace('{{input}}', `${input}\n\n## Analysis\n${step1.response}\n\n## Reasoning\n${step2.response}`)
      .replace('{{context}}', `${input}\n\n## Analysis\n${step1.response}\n\n## Reasoning\n${step2.response}`);

    const step3 = await withRetry(
      () => router.route({ model: agent.model, prompt: producePrompt }),
      { maxRetries: 3, baseDelayMs: 1000 },
    );

    totalTokens += step3.tokensUsed;
    totalCost += step3.costUsd;
    totalDuration += step3.durationMs;

    const produceStep: RunStep = {
      stepNumber: 3, type: 'produce', content: step3.response,
      tokensUsed: step3.tokensUsed, costUsd: step3.costUsd, durationMs: step3.durationMs,
    };
    steps.push(produceStep);
    storage.saveStep({
      id: generateId(), runId, stepNumber: 3, type: 'produce',
      content: step3.response, tokensUsed: step3.tokensUsed, costUsd: step3.costUsd,
      createdAt: new Date().toISOString(),
    });

    emitter.emit({
      type: 'run:step', agentName: agent.name, runId,
      data: { step: 'produce', tokensUsed: step3.tokensUsed },
      timestamp: new Date().toISOString(),
    });

    return {
      response: step3.response,
      tokensUsed: totalTokens,
      costUsd: totalCost,
      durationMs: totalDuration,
      modelUsed,
      steps,
    };
  }

  return {
    async run(agent, options = {}) {
      const runId = generateId();
      const now = new Date().toISOString();
      const trigger = options.trigger ?? 'manual';

      // Save run as running
      storage.saveRun({
        id: runId, agentName: agent.name, status: 'running',
        trigger, model: agent.model, startedAt: now,
      });

      // Run beforeRun plugins
      const pluginCtx: PluginContext = {
        agent, runId, storage,
        emit: (e) => emitter.emit(e),
      };

      for (const plugin of plugins) {
        if (plugin.beforeRun) {
          const result = plugin.beforeRun(pluginCtx);
          if (result && 'abort' in result && result.abort) {
            storage.updateRun(runId, { status: 'failed', errorMsg: result.reason, completedAt: new Date().toISOString() });
            throw new Error(result.reason);
          }
        }
      }

      emitter.emit({
        type: 'run:start', agentName: agent.name, runId,
        data: { trigger },
        timestamp: now,
      });

      try {
        const input = options.input ?? 'No input provided.';
        let result: RunResult;

        if (agent.reasoning === 'multi-step') {
          const execResult = await executeMultiStep(agent, runId, input);
          const parsed = parseAgentOutput(execResult.response);
          result = {
            runId, agentName: agent.name, output: parsed,
            tokensUsed: execResult.tokensUsed, costUsd: execResult.costUsd,
            durationMs: execResult.durationMs, modelUsed: execResult.modelUsed,
            steps: execResult.steps,
          };
        } else {
          const execResult = await executeSingleStep(agent, runId, input);
          const parsed = parseAgentOutput(execResult.response);
          result = {
            runId, agentName: agent.name, output: parsed,
            tokensUsed: execResult.tokensUsed, costUsd: execResult.costUsd,
            durationMs: execResult.durationMs, modelUsed: execResult.modelUsed,
            steps: [],
          };
        }

        // Save completed run
        storage.updateRun(runId, {
          status: 'completed',
          completedAt: new Date().toISOString(),
          tokensUsed: result.tokensUsed,
          costUsd: result.costUsd,
        });

        // Save output
        storage.saveOutput({
          id: generateId(), runId, agentName: agent.name,
          summary: result.output.summary, body: result.output.body,
          confidence: result.output.confidence,
          actions: result.output.actions.length > 0 ? JSON.stringify(result.output.actions) : undefined,
          createdAt: new Date().toISOString(),
        });

        // Run afterRun plugins
        for (const plugin of plugins) {
          if (plugin.afterRun) {
            try { plugin.afterRun(pluginCtx, result); } catch { /* plugin errors don't fail the run */ }
          }
        }

        emitter.emit({
          type: 'run:complete', agentName: agent.name, runId,
          data: { tokensUsed: result.tokensUsed, costUsd: result.costUsd },
          timestamp: new Date().toISOString(),
        });

        return result;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);

        storage.updateRun(runId, {
          status: 'failed',
          completedAt: new Date().toISOString(),
          errorMsg,
        });

        emitter.emit({
          type: 'run:error', agentName: agent.name, runId,
          data: { error: errorMsg },
          timestamp: new Date().toISOString(),
        });

        throw error;
      }
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/executor.test.ts`
Expected: PASS (6 tests)

**Step 5: Commit**

```bash
git add src/engine/executor.ts src/engine/executor.test.ts
git commit -m "feat: add single-step and multi-step executor with plugin lifecycle"
```

---

### Task 16: Engine (createEngine)

**Files:**
- Create: `src/engine/engine.ts`
- Test: `src/engine/engine.test.ts`

**Context:** Top-level orchestrator that ties together Router, Storage, EventEmitter, Plugins, and Executor.

**Step 1: Write the test**

```typescript
// src/engine/engine.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createEngine } from './engine';
import type { ModelProvider } from '../types';

function mockProvider(): ModelProvider {
  return {
    name: 'mock',
    models: ['test-model'],
    generate: vi.fn().mockResolvedValue({
      response: 'confidence: high\nsummary: "done"\nbody: "result"\nactions: []\nescalate: false\nescalateReason: ""',
      tokensUsed: 50, durationMs: 100, costUsd: 0.005, modelUsed: 'test-model',
    }),
  };
}

describe('createEngine', () => {
  it('creates engine and runs an agent', async () => {
    const engine = createEngine({ providers: [mockProvider()] });
    const result = await engine.run(
      { name: 'test', model: 'test-model', prompt: 'Say hello. {{input}}' },
      { input: 'world' },
    );
    expect(result.agentName).toBe('test');
    expect(result.output.summary).toBe('done');
  });

  it('supports event subscription', async () => {
    const engine = createEngine({ providers: [mockProvider()] });
    const events: string[] = [];
    engine.on('run:complete', () => events.push('complete'));

    await engine.run({ name: 'test', model: 'test-model', prompt: 'test' });
    expect(events).toContain('complete');
  });

  it('returns provider for model', () => {
    const provider = mockProvider();
    const engine = createEngine({ providers: [provider] });
    expect(engine.getProvider('test-model')).toBe(provider);
  });

  it('returns undefined for unknown model', () => {
    const engine = createEngine({ providers: [mockProvider()] });
    expect(engine.getProvider('gpt-4')).toBeUndefined();
  });

  it('runs with budget plugin', async () => {
    const { createBudgetPlugin } = await import('../plugins/budget');
    const engine = createEngine({
      providers: [mockProvider()],
      plugins: [createBudgetPlugin()],
    });
    const result = await engine.run({ name: 'test', model: 'test-model', prompt: 'test' });
    expect(result.costUsd).toBe(0.005);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/engine.test.ts`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// src/engine/engine.ts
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/engine.test.ts`
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/engine/engine.ts src/engine/engine.test.ts
git commit -m "feat: add createEngine — top-level orchestrator"
```

---

## Phase 6: Public API & Package

### Task 17: Public API Exports

**Files:**
- Modify: `src/index.ts`
- Test: `src/index.test.ts`

**Step 1: Write the test**

```typescript
// src/index.test.ts
import { describe, it, expect } from 'vitest';
import {
  defineAgent,
  createEngine,
  loadAgents,
  createMemoryStorage,
  createBudgetPlugin,
  checkPermissions,
  parseAgentOutput,
  VERSION,
} from './index';

describe('public API', () => {
  it('exports defineAgent', () => {
    expect(typeof defineAgent).toBe('function');
  });

  it('exports createEngine', () => {
    expect(typeof createEngine).toBe('function');
  });

  it('exports loadAgents', () => {
    expect(typeof loadAgents).toBe('function');
  });

  it('exports createMemoryStorage', () => {
    expect(typeof createMemoryStorage).toBe('function');
  });

  it('exports createBudgetPlugin', () => {
    expect(typeof createBudgetPlugin).toBe('function');
  });

  it('exports checkPermissions', () => {
    expect(typeof checkPermissions).toBe('function');
  });

  it('exports parseAgentOutput', () => {
    expect(typeof parseAgentOutput).toBe('function');
  });

  it('exports VERSION', () => {
    expect(VERSION).toBe('0.1.0');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/index.test.ts`
Expected: FAIL

**Step 3: Write the public API**

```typescript
// src/index.ts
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
  AgentDefinition,
  RunOptions,
  RunResult,
  RunStep,
  AgentOutput,
  AgentAction,
  GenerateRequest,
  GenerateResponse,
  ModelProvider,
  StorageAdapter,
  StoredRun,
  StoredOutput,
  StoredStep,
  StoredBudget,
  Plugin,
  PluginContext,
  HiveEvent,
  HiveEventType,
  EngineConfig,
  HiveEngine,
  Logger,
  DataSource,
} from './types';
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/index.test.ts`
Expected: PASS (8 tests)

**Step 5: Verify full build and all tests**

Run: `npm run build && npm test`
Expected: Clean build, all tests pass (~50+ tests)

**Step 6: Commit**

```bash
git add src/index.ts src/index.test.ts
git commit -m "feat: expose public API — defineAgent, createEngine, loadAgents, plugins"
```

---

### Task 18: Integration Test

**Files:**
- Create: `src/integration.test.ts`

**Step 1: Write the integration test**

```typescript
// src/integration.test.ts
import { describe, it, expect, vi } from 'vitest';
import { defineAgent, createEngine, createMemoryStorage, createBudgetPlugin } from './index';
import type { ModelProvider } from './types';

function createMockProvider(): ModelProvider {
  return {
    name: 'mock',
    models: ['fast', 'smart'],
    generate: vi.fn().mockImplementation(async (req) => {
      const response = req.model === 'fast'
        ? 'confidence: high\nsummary: "Quick analysis"\nbody: "Fast result."\nactions: []\nescalate: false\nescalateReason: ""'
        : 'confidence: high\nsummary: "Deep analysis"\nbody: "Thorough result."\nactions:\n  - type: create_task\n    target: tasks\nescalate: false\nescalateReason: ""';
      return {
        response,
        tokensUsed: req.model === 'fast' ? 50 : 200,
        durationMs: req.model === 'fast' ? 100 : 500,
        costUsd: req.model === 'fast' ? 0.001 : 0.01,
        modelUsed: `mock-${req.model}`,
      };
    }),
  };
}

describe('Integration: full agent execution', () => {
  it('defines agent, creates engine, runs, gets result', async () => {
    const agent = defineAgent({
      name: 'researcher',
      model: 'smart',
      prompt: 'Analyse the following topic and provide insights.\n\n{{input}}',
    });

    const engine = createEngine({
      providers: [createMockProvider()],
    });

    const result = await engine.run(agent, { input: 'AI agent frameworks' });

    expect(result.agentName).toBe('researcher');
    expect(result.output.confidence).toBe('high');
    expect(result.output.summary).toBe('Deep analysis');
    expect(result.output.actions).toHaveLength(1);
    expect(result.output.actions[0].type).toBe('create_task');
    expect(result.tokensUsed).toBe(200);
    expect(result.modelUsed).toBe('mock-smart');
  });

  it('multi-step execution produces 3 steps', async () => {
    const agent = defineAgent({
      name: 'deep-thinker',
      model: 'fast',
      prompt: 'Think deeply about: {{input}}',
      reasoning: 'multi-step',
    });

    const engine = createEngine({
      providers: [createMockProvider()],
    });

    const result = await engine.run(agent, { input: 'consciousness' });
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0].type).toBe('analyse');
    expect(result.steps[1].type).toBe('reason');
    expect(result.steps[2].type).toBe('produce');
    expect(result.tokensUsed).toBe(150); // 3 * 50
  });

  it('budget plugin blocks over-budget agents', async () => {
    const storage = createMemoryStorage();
    const today = new Date().toISOString().split('T')[0];
    storage.saveBudget({ agentName: 'expensive', periodType: 'daily', limitUsd: 0.01, spentUsd: 0.01, periodStart: today });

    const engine = createEngine({
      providers: [createMockProvider()],
      plugins: [createBudgetPlugin()],
      storage,
    });

    const agent = defineAgent({ name: 'expensive', model: 'fast', prompt: 'test' });
    await expect(engine.run(agent)).rejects.toThrow('Budget exceeded');
  });

  it('event listeners receive lifecycle events', async () => {
    const engine = createEngine({ providers: [createMockProvider()] });
    const events: string[] = [];

    engine.on('run:start', () => events.push('start'));
    engine.on('run:complete', () => events.push('complete'));

    const agent = defineAgent({ name: 'evented', model: 'fast', prompt: 'test' });
    await engine.run(agent, { input: 'hello' });

    expect(events).toEqual(['start', 'complete']);
  });

  it('handles model failure gracefully', async () => {
    const failProvider: ModelProvider = {
      name: 'fail',
      models: ['broken'],
      generate: vi.fn().mockRejectedValue(new Error('API key invalid')),
    };

    const engine = createEngine({ providers: [failProvider] });
    const agent = defineAgent({ name: 'doomed', model: 'broken', prompt: 'test' });

    await expect(engine.run(agent)).rejects.toThrow('API key');
  });
});
```

**Step 2: Run the integration test**

Run: `npx vitest run src/integration.test.ts`
Expected: PASS (5 tests)

**Step 3: Run full test suite**

Run: `npm test`
Expected: All tests pass

**Step 4: Commit**

```bash
git add src/integration.test.ts
git commit -m "test: add integration tests for full agent execution lifecycle"
```

---

### Task 19: README and Package Prep

**Files:**
- Create: `README.md`
- Verify: `package.json` exports are correct

**Step 1: Write README.md**

Write a concise README with:
- One-paragraph description
- Installation: `npm install @hive-agents/core`
- Quick start example (defineAgent + createEngine + run, ~15 lines)
- YAML agent definition example
- Available providers section
- Plugin system section (budget, permissions)
- API reference table (key exports)
- License (MIT)

**Step 2: Verify build produces correct exports**

Run: `npm run build && ls dist/`
Expected: `index.js`, `index.d.ts`, `providers/`, `storage/`, `engine/`, `agent/`, `events/`, `plugins/`

**Step 3: Verify package is publishable**

Run: `npm pack --dry-run`
Expected: Lists all files that would be in the tarball, no node_modules or .env

**Step 4: Final commit**

```bash
git add README.md
git commit -m "docs: add README with quick start, API reference, and usage examples"
```

---

## Summary

| Phase | Tasks | Files Created | Tests |
|-------|-------|---------------|-------|
| 1. Foundation | 4 | 8 | ~13 |
| 2. Utilities | 4 | 8 | ~22 |
| 3. Storage | 1 | 2 | ~6 |
| 4. Providers | 2 | 4 | ~10 |
| 5. Engine Core | 5 | 10 | ~21 |
| 6. Public API | 3 | 3 | ~13 |
| **Total** | **19** | **~35** | **~85** |

**Estimated LOC:** ~1,500 source + ~1,000 test
**Required deps:** `js-yaml`, `zod`
**Optional peer deps:** `@anthropic-ai/sdk`
**Zero deps on:** Next.js, Drizzle, SQLite, Cortex
