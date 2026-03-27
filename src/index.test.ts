import { describe, it, expect } from 'vitest';
import {
  defineAgent, createEngine, loadAgents, createMemoryStorage,
  createBudgetPlugin, checkPermissions, parseAgentOutput, VERSION,
} from './index';

describe('public API', () => {
  it('exports defineAgent', () => { expect(typeof defineAgent).toBe('function'); });
  it('exports createEngine', () => { expect(typeof createEngine).toBe('function'); });
  it('exports loadAgents', () => { expect(typeof loadAgents).toBe('function'); });
  it('exports createMemoryStorage', () => { expect(typeof createMemoryStorage).toBe('function'); });
  it('exports createBudgetPlugin', () => { expect(typeof createBudgetPlugin).toBe('function'); });
  it('exports checkPermissions', () => { expect(typeof checkPermissions).toBe('function'); });
  it('exports parseAgentOutput', () => { expect(typeof parseAgentOutput).toBe('function'); });
  it('exports VERSION', () => { expect(VERSION).toBe('0.1.0'); });
});
