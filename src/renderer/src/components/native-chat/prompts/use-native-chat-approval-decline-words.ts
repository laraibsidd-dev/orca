import { useContext, useEffect, useRef } from 'react'
import {
  approvalDeclineOption,
  approvalDeclineWithWords
} from '../../../../../shared/agent-session/requests/prompts/agent-session-approval-decline'
import type { StructuredPromptItem } from '../../../../../shared/agent-session/view/structured-agent-session-message-projection'
import {
  NativeChatViewTabContext,
  readNativeChatViewMemory,
  useNativeChatViewState,
  writeNativeChatViewMemory
} from '../pane/ownership/native-chat-view-memory'
import { appendNativeChatDraftCache } from '../drafts/native-chat-draft-views'
import type { NativeChatApprovalDeclineWords } from './NativeChatApprovalDeclineField'
import type { useStructuredPromptResponseHold } from './use-structured-prompt-response-hold'
import type { NativeChatStructuredComposerTransport } from '../composer/submit/native-chat-structured-composer-transport'
import { structuredAgentSessionDraftScopeKey } from '../drafts/native-chat-draft-scope'

const wordsKey = (itemId: string): string => `decline-words:${itemId}`

/** The words typed on the chat's open approval. A decline carries them to the agent where it
 *  takes them, otherwise the decline goes first and the words follow as the next message. Words
 *  left on a request that closed elsewhere move to the composer. */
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
  const tab = useContext(NativeChatViewTabContext)
  const approval = prompt?.body.kind === 'approval' ? prompt : null
  const [value, setValue] = useNativeChatViewState(
    approval ? wordsKey(approval.itemId) : undefined,
    ''
  )
  const pendingIds = useRef<readonly string[]>([])
  const pendingRef = useRef<readonly string[]>([])
  pendingRef.current = prompts.map((item) => item.itemId)
  // Joined, so a new array of the same prompts changes nothing.
  const pendingKey = pendingRef.current.join('\n')
  useEffect(() => {
    const pendingNow = pendingKey ? pendingKey.split('\n') : []
    if (tab) {
      for (const itemId of pendingIds.current) {
        const words = readNativeChatViewMemory<string>(tab, wordsKey(itemId))
        if (!pendingNow.includes(itemId) && words?.trim()) {
          writeNativeChatViewMemory(tab, wordsKey(itemId), undefined)
          appendNativeChatDraftCache(composerScopeKey, words)
        }
      }
    }
    pendingIds.current = pendingNow
  }, [pendingKey, tab, composerScopeKey])
  if (approval?.body.kind !== 'approval') {
    return undefined
  }
  const option = approvalDeclineOption(approval.body)
  if (option === null) {
    return undefined
  }
  const { body } = approval
  return {
    optionId: option.id,
    stops: option.stops,
    value,
    onChange: setValue,
    agentLabel,
    onSend: () => {
      const decline = approvalDeclineWithWords(body, value)
      if (!decline) {
        return
      }
      const words = value
      // Cleared first: the request can leave the list before its answer returns.
      setValue('')
      const handBack = (): void => {
        if (pendingRef.current.includes(approval.itemId)) {
          setValue((current) => current || words)
        } else {
          appendNativeChatDraftCache(composerScopeKey, words)
        }
      }
      void respond(approval, {
        kind: 'option',
        optionId: decline.optionId,
        ...('feedback' in decline ? { feedback: decline.feedback } : {})
      }).then(async (result) => {
        if (result === null) {
          handBack()
          return
        }
        if ('followUp' in decline && (await send(decline.followUp, [])) === false) {
          appendNativeChatDraftCache(composerScopeKey, words)
        }
      }, handBack)
    }
  }
}
