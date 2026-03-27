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
    // YAML parse failed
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
