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
    if (!result.success) throw new Error(`Invalid agent definition in ${file}: ${result.errors.message}`);
    return { reasoning: 'single' as const, autonomy: 'supervised' as const, notification: 'silent' as const, ...result.data };
  });
}
