import type { AgentJournalApprovalItem } from '../../journal/agent-session-journal-types'

/** A decline carrying the person's words: inside the reply where the agent takes them
 *  (`feedback`), otherwise as the message sent right after it (`followUp`). */
export type AgentSessionApprovalDecline =
  | { optionId: string; feedback: string }
  | { optionId: string; followUp: string }

/** The decline option words can go with: the one refusing just this request. */
export function approvalDeclineOptionId(
  body: Pick<AgentJournalApprovalItem, 'options'>
): string | null {
  return body.options.find((option) => option.intent === 'reject_once')?.id ?? null
}

export function approvalDeclineWithWords(
  body: Pick<AgentJournalApprovalItem, 'options' | 'declineFeedback'>,
  words: string
): AgentSessionApprovalDecline | null {
  const optionId = approvalDeclineOptionId(body)
  const text = words.trim()
  if (optionId === null || !text) {
    return null
  }
  return body.declineFeedback ? { optionId, feedback: text } : { optionId, followUp: text }
}
