import { z } from 'zod';

const textBlock = z.strictObject({ type: z.literal('text'), text: z.string() });

const toolUseBlock = z.strictObject({
  type: z.literal('tool_use'),
  id: z.string(),
  name: z.string(),
  input: z.unknown(),
});

export const RecordedFixture = z.strictObject({
  conversationId: z.string().min(1),
  model: z.string().min(1),
  steps: z
    .array(
      z.strictObject({
        response: z.strictObject({
          content: z.array(z.discriminatedUnion('type', [textBlock, toolUseBlock])),
          stopReason: z.enum(['tool_use', 'end_turn', 'max_tokens']),
          usage: z.strictObject({
            tokensIn: z.number().int().min(0),
            tokensOut: z.number().int().min(0),
          }),
        }),
      }),
    )
    .min(1),
});

export type RecordedFixture = z.infer<typeof RecordedFixture>;
