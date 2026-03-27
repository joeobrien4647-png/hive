# @hive-agents/core

AI agent orchestration engine. Define agents in YAML or code, route to any model (Claude, Ollama, Gemini), execute with logging and budget enforcement. Zero framework dependencies.

## Install

```bash
npm install @hive-agents/core
```

For Claude API support:

```bash
npm install @hive-agents/core @anthropic-ai/sdk
```

## Quick Start

```typescript
import { defineAgent, createEngine } from '@hive-agents/core';
import { createOllamaProvider } from '@hive-agents/core/providers/ollama';

const agent = defineAgent({
  name: 'researcher',
  model: 'local',
  prompt: 'Analyse the following topic and provide insights.\n\n{{input}}',
});

const engine = createEngine({
  providers: [createOllamaProvider()],
});

const result = await engine.run(agent, {
  input: 'AI agent orchestration frameworks in 2026',
});

console.log(result.output.summary);
console.log(`${result.tokensUsed} tokens, $${result.costUsd.toFixed(4)}`);
```

## YAML Agent Definitions

```yaml
name: researcher
description: Analyses topics and produces structured summaries
model: sonnet
prompt: |
  Analyse the following topic and provide insights.
  {{input}}
reasoning: multi-step
autonomy: supervised
budget:
  dailyLimit: 0.50
tags: [research]
```

```typescript
import { loadAgents, createEngine } from '@hive-agents/core';
import { createClaudeProvider } from '@hive-agents/core/providers/claude';

const agents = loadAgents('./agents/');
const engine = createEngine({
  providers: [createClaudeProvider({ apiKey: process.env.ANTHROPIC_API_KEY! })],
});

const result = await engine.run(agents[0], { input: 'quantum computing' });
```

## Multi-Step Reasoning

Agents with `reasoning: 'multi-step'` execute in three phases:

1. **Analyse** - Determine what information is needed
2. **Reason** - Synthesise analysis into insights
3. **Produce** - Generate final structured output

```typescript
const agent = defineAgent({
  name: 'deep-thinker',
  model: 'opus',
  prompt: 'Think deeply about: {{input}}',
  reasoning: 'multi-step',
});

const result = await engine.run(agent, { input: 'consciousness' });
console.log(result.steps); // [analyse, reason, produce]
```

## Providers

### Ollama (local models)

```typescript
import { createOllamaProvider } from '@hive-agents/core/providers/ollama';

createOllamaProvider({
  baseUrl: 'http://localhost:11434',  // default
  models: {
    'local-small': 'gemma3:latest',   // default mappings
    'local': 'llama3.1:8b',
    'local-mid': 'qwen3:14b',
    'local-large': 'llama3.1:70b',
  },
});
```

### Claude (cloud API)

```typescript
import { createClaudeProvider } from '@hive-agents/core/providers/claude';

createClaudeProvider({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  // Default model mappings: haiku, sonnet, opus
});
```

### Custom Provider

```typescript
import type { ModelProvider } from '@hive-agents/core';

const myProvider: ModelProvider = {
  name: 'my-llm',
  models: ['my-model'],
  async generate(req) {
    const response = await callMyAPI(req.prompt);
    return {
      response,
      tokensUsed: 100,
      durationMs: 500,
      costUsd: 0.01,
      modelUsed: 'my-model',
    };
  },
};
```

## Plugins

### Budget Enforcement

```typescript
import { createEngine, createBudgetPlugin, createMemoryStorage } from '@hive-agents/core';

const storage = createMemoryStorage();
const engine = createEngine({
  providers: [...],
  plugins: [createBudgetPlugin()],
  storage,
});
```

Agents with `budget: { dailyLimit: 0.50 }` are blocked when their daily spend exceeds the limit.

### Custom Plugin

```typescript
import type { Plugin } from '@hive-agents/core';

const myPlugin: Plugin = {
  name: 'logger',
  beforeRun(ctx) {
    console.log(`Starting ${ctx.agent.name}`);
    // Return { abort: true, reason: '...' } to block execution
  },
  afterRun(ctx, result) {
    console.log(`${ctx.agent.name}: ${result.tokensUsed} tokens`);
  },
};
```

## Events

```typescript
engine.on('run:start', (e) => console.log('Started', e.agentName));
engine.on('run:complete', (e) => console.log('Done', e.data));
engine.on('run:error', (e) => console.log('Failed', e.data));
engine.on('run:step', (e) => console.log('Step', e.data));
```

## API Reference

| Export | Description |
|--------|-------------|
| `defineAgent(config)` | Create an agent definition with defaults |
| `createEngine(config)` | Create the orchestration engine |
| `loadAgents(dir)` | Load YAML agent definitions from a directory |
| `validateAgent(input)` | Validate agent config with Zod |
| `createMemoryStorage()` | In-memory storage adapter (default) |
| `createBudgetPlugin()` | Daily budget enforcement plugin |
| `checkPermissions(perms, sources, action)` | RBAC permission checker |
| `parseAgentOutput(raw)` | Parse YAML agent output |
| `withRetry(fn, opts)` | Exponential backoff retry |
| `estimateTokens(text)` | Estimate token count (~4 chars/token) |
| `windowContext(sections, budget)` | Priority-based context truncation |
| `createEventEmitter()` | Typed event emitter |

## License

MIT
