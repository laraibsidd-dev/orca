import type { AgentJournalApprovalItem } from '../../journal/agent-session-journal-types'

/** Typed on an approval card; the host takes this many characters (64 KiB at 4 bytes each). */
export const APPROVAL_DECLINE_WORDS_MAX_LENGTH = 16 * 1024

/** A decline carrying the person's words: inside the reply where the agent takes them
 *  (`feedback`), otherwise as the message sent right after it (`followUp`). */
export type AgentSessionApprovalDecline =
  | { optionId: string; feedback: string }
  | { optionId: string; followUp: string }

/** The option words go with: the one refusing just this request. */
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
