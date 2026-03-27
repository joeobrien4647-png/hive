import { describe, it, expect } from 'vitest';
import { parseAgentOutput } from './parser';

describe('parseAgentOutput', () => {
  it('parses valid YAML output', () => {
    const raw = `confidence: high\nsummary: "Analysis complete"\nbody: "Detailed findings here."\nactions: []\nescalate: false\nescalateReason: ""`;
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
    const raw = `confidence: high\nsummary: "Created task"\nbody: "Done"\nactions:\n  - type: create_task\n    target: anchor\nescalate: false\nescalateReason: ""`;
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
