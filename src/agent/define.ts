import type { AgentDefinition } from '../types';

export function defineAgent(config: AgentDefinition): AgentDefinition {
  return { reasoning: 'single', autonomy: 'supervised', notification: 'silent', ...config };
}
