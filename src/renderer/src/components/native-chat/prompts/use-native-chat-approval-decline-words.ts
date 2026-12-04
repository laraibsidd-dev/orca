import { useEffect, useRef } from 'react'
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

type DeclineWords = { itemId: string; text: string } | null

/** The words typed on the chat's open approval, one request at a time, kept with the tab. A
 *  decline carries them to the agent where it takes them, otherwise the decline goes first and the
 *  words follow as the next message. Words left on a request that closed elsewhere, even while
 *  the view was released, move to the composer. */
export function useNativeChatApprovalDeclineWords(
  prompt: StructuredPromptItem | null,
  prompts: readonly StructuredPromptItem[],
  {
    respond,
    send,
    sessionId,
    agentLabel
  }: {
    respond: ReturnType<typeof useStructuredPromptResponseHold>['respond']
    send: NativeChatStructuredComposerTransport['send']
    sessionId: string
    agentLabel: string
  }
): NativeChatApprovalDeclineWords | undefined {
  const composerScopeKey = structuredAgentSessionDraftScopeKey(sessionId)
  const [words, setWords] = useNativeChatViewState<DeclineWords>('decline-words', null)
  const promptsRef = useRef(prompts)
  promptsRef.current = prompts
  const handBack = (text: string): void => {
    if (text.trim()) {
      appendNativeChatDraftCache(composerScopeKey, text)
    }
  }
  useEffect(() => {
    if (words && !prompts.some((item) => item.itemId === words.itemId)) {
      setWords(null)
      if (words.text.trim()) {
        appendNativeChatDraftCache(composerScopeKey, words.text)
      }
    }
  }, [words, prompts, setWords, composerScopeKey])
  const approval = prompt?.body.kind === 'approval' ? prompt : null
  const optionId = approval ? approvalDeclineOptionId(approval.body) : null
  if (!approval || optionId === null) {
    return undefined
  }
  const { itemId, body } = approval
  const value = words?.itemId === itemId ? words.text : ''
  return {
    optionId,
    value,
    onChange: (text) => {
      // Words still held for another request go to the composer rather than being replaced.
      if (words && words.itemId !== itemId) {
        handBack(words.text)
      }
      setWords(text ? { itemId, text } : null)
    },
    agentLabel,
    onSend: () => {
      const decline = approvalDeclineWithWords(body, value)
      if (!decline) {
        return
      }
      // Cleared first: the request can leave the list before its answer returns.
      setWords(null)
      const refused = (): void => {
        if (promptsRef.current.some((item) => item.itemId === itemId)) {
          setWords((current) => current ?? { itemId, text: value })
        } else {
          handBack(value)
        }
      }
      void respond(approval, {
        kind: 'option',
        optionId: decline.optionId,
        ...('feedback' in decline ? { feedback: decline.feedback } : {})
      }).then(async (result) => {
        if (result === null) {
          refused()
        } else if ('followUp' in decline && (await send(decline.followUp, [])) === false) {
          handBack(value)
        }
      }, refused)
    }
  }
}
