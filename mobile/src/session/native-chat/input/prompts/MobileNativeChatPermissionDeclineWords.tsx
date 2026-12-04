import { useEffect, useRef, useState } from 'react'
import { MessageBox } from '../../../../components/composer-input/MessageBox'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { spacing } from '../../../../theme/mobile-theme'
import { APPROVAL_DECLINE_WORDS_MAX_LENGTH } from '../../../../../../src/shared/agent-session/requests/prompts/agent-session-approval-decline'

/** A reply field on an approval card: its words go with the decline option `send`. */
export type MobileNativeChatPermissionDeclineWords = {
  send: string
  agentLabel: string
  /** `send` stops the turn, and the words start the next one. */
  stops?: boolean
  /** Where unsent words go when the card closes: this chat's composer. */
  destination: () => (words: string) => void
}

/** The card's reply field and what it does to the decline: with words typed, the decline reads
 *  as sending them and sends them. */
export function useMobileNativeChatPermissionDeclineWords({
  declineWords,
  offered,
  plan,
  pending,
  run,
  onRespond
}: {
  declineWords: MobileNativeChatPermissionDeclineWords | undefined
  /** False for a request only the card's cancel answers. */
  offered: boolean
  plan: boolean
  pending: string | null
  run: (control: string, send: () => Promise<boolean>) => Promise<boolean>
  onRespond: (send: string, words?: string) => Promise<boolean>
}): {
  sends: (send: string) => boolean
  sendLabel: string
  send: (send: string) => void
  field: React.JSX.Element | null
} {
  const t = useMobileTranslation()
  const [words, setWords] = useState('')
  // Captured as the card opens, so words never land in a chat switched to since.
  const [handBack] = useState(() => {
    const destination = declineWords?.destination()
    return (text: string) => {
      if (text.trim()) {
        destination?.(text)
      }
    }
  })
  const left = useRef({ words, open: true })
  left.current.words = words
  // A card that closes (answered elsewhere, or the chat left) hands its unsent words on.
  useEffect(() => {
    const card = left.current
    card.open = true
    return () => {
      card.open = false
      handBack(card.words)
    }
  }, [handBack])
  const withWords = declineWords !== undefined && offered && words.trim() !== ''
  const sendLabel = declineWords?.stops
    ? t('chat.permission.stopAndSend', 'Stop and send')
    : plan
      ? t('chat.permission.sendAndKeepPlanning', 'Send and keep planning')
      : t('chat.permission.denyAndSend', 'Deny and send')
  const send = (option: string): void => {
    const sent = words
    setWords('')
    void run(option, async () => {
      const accepted = await onRespond(option, sent)
      if (!accepted && left.current.open) {
        setWords((current) => current || sent)
      } else if (!accepted) {
        handBack(sent)
      }
      return accepted
    })
  }
  const agent = { agent: declineWords?.agentLabel }
  return {
    sends: (option) => withWords && option === declineWords?.send,
    sendLabel,
    send,
    field:
      declineWords && offered ? (
        <MessageBox
          style={{ marginTop: spacing.sm }}
          value={words}
          onChangeText={setWords}
          maxLength={APPROVAL_DECLINE_WORDS_MAX_LENGTH}
          placeholder={
            plan
              ? t('chat.permission.declineWordsPlan', 'Or tell {{agent}} what to change', agent)
              : t('chat.permission.declineWords', 'Or tell {{agent}} what to do instead', agent)
          }
          multiline
          inline
          lines={{ min: 1, max: 4 }}
          canSend={withWords && pending === null}
          sending={pending === declineWords.send}
          onSend={() => send(declineWords.send)}
          sendAccessibilityLabel={sendLabel}
        />
      ) : null
  }
}
