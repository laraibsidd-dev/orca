import { useCallback } from 'react'
import { useHostUpdateToast } from '../../../../host-update-notice/HostUpdateNotice'
import type { AgentSessionPromptResult } from '../../../../../../src/shared/agent-session/agent-session-wire'
import type { AgentJournalQuestionItem } from '../../../../../../src/shared/agent-session/journal/agent-session-journal-types'
import {
  AGENT_SESSION_RESPONSE_OPTION_ID_MAX_LENGTH,
  decodeAgentSessionQuestionAnswers,
  isValidAgentSessionQuestionAnswers,
  legacyAgentSessionSelectedOptionId,
  type AgentSessionQuestionAnswer
} from '../../../../../../src/shared/agent-session/requests/prompts/agent-session-question-answer'
import type { StructuredAgentSessionState } from '../../../../../../src/shared/agent-session/view/live-read/structured-agent-session-reducer'
import {
  actionableStructuredApproval,
  actionableStructuredQuestion
} from './mobile-structured-actionable-prompt'
import {
  structuredApprovalResponseTarget,
  structuredQuestionResponseTarget
} from './mobile-structured-agent-prompts'
import type {
  StructuredAgentSessionMutate,
  StructuredAgentSessionMutationResult
} from '../../agent-session/mobile-structured-agent-session-rpc'
import type { MobileChatQuestion } from './mobile-native-chat-question'
import { approvalDeclineWithWords } from '../../../../../../src/shared/agent-session/requests/prompts/agent-session-approval-decline'
import type {
  MobileNativeChatSendIntent,
  MobileNativeChatSendOutcome
} from '../../composer/delivery/mobile-native-chat-send'
import type { MobileComposerWriter } from '../../composer/drafts/mobile-native-chat-draft-store'
import { structuredApprovalOptionId } from './mobile-structured-agent-prompts'

export function useMobileStructuredPromptResponses(args: {
  approvalItemId?: string
  questionItemId?: string
  stateRef: { readonly current: StructuredAgentSessionState }
  mutate: StructuredAgentSessionMutate
  // Older hosts require answers packed into optionId.
  questionAnswersSupported: boolean | null
  onSendError: (message: string) => void
  /** Where words that can't go with a decline go: sent as the next message, or back to the draft.
   *  Without it the card offers no reply field. */
  composer?: {
    send: (
      text: string,
      images?: undefined,
      deadline?: undefined,
      attachments?: undefined,
      skills?: undefined,
      intent?: MobileNativeChatSendIntent
    ) => Promise<MobileNativeChatSendOutcome>
    append: MobileComposerWriter | undefined
  }
}): {
  /** `words`: typed on the card, sent with its decline. */
  respondPermission: (optionId: string, words?: string) => Promise<boolean>
  respondQuestion: (answer: string, rendered?: MobileChatQuestion['prompt']) => Promise<boolean>
  /** Where a card's unsent words go when it closes: this chat's composer, captured now so a
   *  later switch to another chat can't take them. */
  declineWordsDestination: () => (words: string) => void
} {
  const {
    approvalItemId,
    questionItemId,
    mutate,
    onSendError,
    questionAnswersSupported,
    stateRef,
    composer
  } = args

  // Only a newer Orca on this chat's computer takes an answer this long.
  const hostUpdateLine = useHostUpdateToast().message
  const respondOption = useCallback(
    async (
      optionId: string,
      feedback?: string,
      approval = actionableStructuredApproval(stateRef.current, approvalItemId)
    ): Promise<boolean> => {
      const target = structuredApprovalResponseTarget(optionId, approval)
      if (!target) {
        return false
      }
      const result = await mutate<AgentSessionPromptResult>(
        'agentSession.respondToApproval',
        'agentSession.respondTo:approval',
        feedback === undefined ? target : { ...target, feedback }
      )
      if (result.status === 'unknown') {
        onSendError('Response unconfirmed — check chat before retrying')
        return false
      }
      return result.status === 'accepted'
    },
    [approvalItemId, mutate, onSendError, stateRef]
  )

  const sendAnswers = useCallback(
    (
      target: { itemId: string; expectedRevision: number },
      body: Pick<AgentJournalQuestionItem, 'questions' | 'freeTextInput'>,
      answers: AgentSessionQuestionAnswer[]
    ): Promise<StructuredAgentSessionMutationResult<AgentSessionPromptResult> | null> => {
      const send = (fields: Record<string, unknown>) =>
        mutate<AgentSessionPromptResult>(
          'agentSession.respondToQuestion',
          'agentSession.respondTo:question',
          { ...target, ...fields }
        )
      if (questionAnswersSupported === true) {
        return send({ answers })
      }
      const optionId = legacyAgentSessionSelectedOptionId(body, answers)
      if (optionId === null) {
        return Promise.resolve(null)
      }
      if (optionId.length > AGENT_SESSION_RESPONSE_OPTION_ID_MAX_LENGTH) {
        // Unknown support cannot justify packing an oversized answer; only structured answers can land.
        if (questionAnswersSupported === null) {
          return send({ answers })
        }
        onSendError(hostUpdateLine)
        return Promise.resolve(null)
      }
      return send({ optionId })
    },
    [hostUpdateLine, mutate, onSendError, questionAnswersSupported]
  )

  const respondQuestion = useCallback(
    async (answer: string, rendered?: MobileChatQuestion['prompt']): Promise<boolean> => {
      const prompt = actionableStructuredQuestion(stateRef.current, questionItemId)
      if (prompt?.body.questions) {
        // Claude reuses question ids across prompts, so answers must match the prompt they were picked on.
        const answers = decodeAgentSessionQuestionAnswers(answer)
        if (
          !answers ||
          rendered?.itemId !== prompt.itemId ||
          rendered.expectedRevision !== prompt.revision ||
          !isValidAgentSessionQuestionAnswers(prompt.body.questions, answers)
        ) {
          return false
        }
        const result = await sendAnswers(
          { itemId: prompt.itemId, expectedRevision: prompt.revision },
          prompt.body,
          answers
        )
        if (!result) {
          return false
        }
        if (result.status === 'unknown') {
          onSendError('Answer unconfirmed — check chat before retrying')
          return false
        }
        return result.status === 'accepted'
      }
      const target = structuredQuestionResponseTarget(answer, prompt)
      if (!target) {
        return false
      }
      const result = await sendAnswers(
        { itemId: target.itemId, expectedRevision: target.expectedRevision },
        prompt?.itemId === target.itemId ? prompt.body : {},
        [target.answer]
      )
      if (!result) {
        return false
      }
      if (result.status === 'unknown') {
        onSendError('Answer unconfirmed — check chat before retrying')
        return false
      }
      return result.status === 'accepted'
    },
    [onSendError, questionItemId, sendAnswers, stateRef]
  )

  // Words go with the decline where the agent takes them; otherwise the decline goes first and the
  // words follow as the next message.
  const respondPermission = useCallback(
    async (send: string, words?: string): Promise<boolean> => {
      if (words === undefined) {
        return respondOption(send)
      }
      const approval = actionableStructuredApproval(stateRef.current, approvalItemId)
      const decline = approval ? approvalDeclineWithWords(approval.body, words) : null
      if (!decline || structuredApprovalOptionId(send) !== decline.optionId) {
        return false
      }
      const handBack = composer?.append?.captureOrigin?.() ?? composer?.append
      const declined = await respondOption(
        send,
        'feedback' in decline ? decline.feedback : undefined,
        approval
      )
      // Not sent: the words return to this chat's composer rather than vanish with the card.
      if (
        declined &&
        'followUp' in decline &&
        (await composer?.send(decline.followUp, undefined, undefined, undefined, undefined, {
          message: true
        })) === 'rejected'
      ) {
        handBack?.(decline.followUp)
      }
      return declined
    },
    [approvalItemId, composer, respondOption, stateRef]
  )
  const append = composer?.append
  const declineWordsDestination = useCallback(() => {
    const handBack = append?.captureOrigin?.() ?? append
    return (words: string) => void handBack?.(words)
  }, [append])
  return { respondPermission, respondQuestion, declineWordsDestination }
}
