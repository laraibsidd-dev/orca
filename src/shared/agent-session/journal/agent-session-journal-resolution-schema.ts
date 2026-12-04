import * as z from 'zod'

/** A prompt's answer as the journal records it; open like the rest of the row schemas. */
export const AgentJournalResolutionSchema = z.object({
  state: z.string().min(1),
  selectedOptionId: z.string().nullable(),
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        optionIds: z.array(z.string()),
        other: z.string().optional()
      })
    )
    .optional(),
  feedback: z.string().optional(),
  resolvedBy: z.string().nullable(),
  resolvedByDevice: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('current') }),
      z.object({ kind: z.literal('named'), name: z.string() })
    ])
    .optional(),
  resolvedAt: z.number().nullable()
})
