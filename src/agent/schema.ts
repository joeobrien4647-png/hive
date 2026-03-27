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
  permissions: z.object({ read: z.array(z.string()), write: z.array(z.string()) }).optional(),
  tools: z.array(z.string()).optional(),
  schedule: z.object({ type: z.string(), expression: z.string() }).optional(),
  escalateTo: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notification: z.enum(['silent', 'summary', 'urgent']).optional(),
  dataSources: z.array(z.object({
    type: z.string(), path: z.string().optional(), config: z.record(z.unknown()).optional(),
  })).optional(),
});

export type ValidatedAgent = z.infer<typeof agentSchema>;

export function validateAgent(input: unknown): { success: true; data: ValidatedAgent } | { success: false; errors: z.ZodError } {
  const result = agentSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };
  return { success: false, errors: result.error };
}
