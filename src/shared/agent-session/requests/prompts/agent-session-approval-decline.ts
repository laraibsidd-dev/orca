import type { AgentJournalApprovalItem } from '../../journal/agent-session-journal-types'

/** A decline carrying the person's words: inside the reply where the agent takes them
 *  (`feedback`), otherwise as the message sent right after it (`followUp`). */
export type AgentSessionApprovalDecline =
  | { optionId: string; feedback: string }
  | { optionId: string; followUp: string }

/** The option words go with: the one refusing just this request, or, where the agent offers none
 *  (Codex asking only Allow or Stop), its Stop, after which the words start the next turn. */
export function approvalDeclineOption(
  body: Pick<AgentJournalApprovalItem, 'options'>
): { id: string; stops: boolean } | null {
  const reject = body.options.find((option) => option.intent === 'reject_once')
  if (reject) {
    return { id: reject.id, stops: false }
  }
  const stops = body.options.filter((option) => option.intent === undefined)
  // Only beside answers that all grant: an option without an intent may be an older row's anything.
  const grants = body.options.every(
    (option) => option.intent === undefined || option.intent.startsWith('allow')
  )
  return stops.length === 1 && grants && stops.length < body.options.length
    ? { id: stops[0]!.id, stops: true }
    : null
}

export function approvalDeclineWithWords(
  body: Pick<AgentJournalApprovalItem, 'options' | 'declineFeedback'>,
  words: string
): AgentSessionApprovalDecline | null {
  const option = approvalDeclineOption(body)
  const text = words.trim()
  if (option === null || !text) {
    return null
  }
  return body.declineFeedback && !option.stops
    ? { optionId: option.id, feedback: text }
    : { optionId: option.id, followUp: text }
}
