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
