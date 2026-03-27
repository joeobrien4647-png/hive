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
    expect(result).toContain('x'.repeat(100));
  });
});
