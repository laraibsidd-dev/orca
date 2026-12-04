import {
  approvalDeclineOptionId,
  approvalDeclineWithWords
} from '../../../../../shared/agent-session/requests/prompts/agent-session-approval-decline'
import type { StructuredPromptItem } from '../../../../../shared/agent-session/view/structured-agent-session-message-projection'
import { useNativeChatViewState } from '../pane/ownership/native-chat-view-memory'
import { appendNativeChatDraftCache } from '../drafts/native-chat-draft-views'
import type { NativeChatApprovalDeclineWords } from './NativeChatApprovalDeclineField'
import type { useStructuredPromptResponseHold } from './use-structured-prompt-response-hold'
import type { NativeChatStructuredComposerTransport } from '../composer/submit/native-chat-structured-composer-transport'
import { structuredAgentSessionDraftScopeKey } from '../drafts/native-chat-draft-scope'

/** Where the open approval's words go: the chat's agent, its session and its send. */
export type NativeChatApprovalDeclineReply = {
  send: NativeChatStructuredComposerTransport['send']
  sessionId: string
  agentLabel: string
}

/** The words typed on the chat's open approval, kept with the tab for one request at a time. A
 *  decline carries them to the agent where it takes them, otherwise the decline goes first and
 *  the words follow as the next message. */
export function useNativeChatApprovalDeclineWords(
  prompt: StructuredPromptItem | null,
  respond: ReturnType<typeof useStructuredPromptResponseHold>['respond'],
  reply: NativeChatApprovalDeclineReply | undefined
): NativeChatApprovalDeclineWords | undefined {
  const [words, setWords] = useNativeChatViewState<{ itemId: string; text: string } | null>(
    'decline-words',
    null
  )
  const approval = prompt?.body.kind === 'approval' ? prompt : null
  const optionId = approval && reply ? approvalDeclineOptionId(approval.body) : null
  if (!approval || !reply || optionId === null) {
    return undefined
  }
  const { itemId, body } = approval
  const value = words?.itemId === itemId ? words.text : ''
  return {
    optionId,
    value,
    onChange: (text) => setWords(text ? { itemId, text } : null),
    agentLabel: reply.agentLabel,
    onSend: () => {
      const decline = approvalDeclineWithWords(body, value)
      if (!decline) {
        return
      }
      // Cleared first: the request can leave the list before its answer returns.
      setWords(null)
      // Refused (answered elsewhere meanwhile): the words return to the card while it's open.
      const refused = (): void => setWords((current) => current ?? { itemId, text: value })
      void respond(approval, {
        kind: 'option',
        optionId: decline.optionId,
        ...('feedback' in decline ? { feedback: decline.feedback } : {})
      }).then(async (result) => {
        if (result === null) {
          refused()
        } else if ('followUp' in decline && (await reply.send(decline.followUp, [])) === false) {
          // Declined but not sent: the words wait in the chat's composer.
          appendNativeChatDraftCache(structuredAgentSessionDraftScopeKey(reply.sessionId), value)
        }
      }, refused)
    }
  }
}
