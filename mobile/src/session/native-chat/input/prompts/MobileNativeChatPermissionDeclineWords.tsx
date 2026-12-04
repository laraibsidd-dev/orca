import { useEffect, useRef, useState } from 'react'
import { MessageBox } from '../../../../components/composer-input/MessageBox'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import { spacing } from '../../../../theme/mobile-theme'

/** A reply field on an approval card: its words go with the decline option `send`. */
export type MobileNativeChatPermissionDeclineWords = {
  send: string
  agentLabel: string
  /** `send` stops the turn, and the words start the next one. */
  stops?: boolean
  /** Words the card opens with: what it held when it last closed. */
  initial?: string
  /** Words left on a card that closed without sending them. */
  onLeft: (words: string) => void
  /** The most the answer's channel carries. */
  maxLength?: number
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
  const [words, setWords] = useState(declineWords?.initial ?? '')
  const left = useRef({ words, onLeft: declineWords?.onLeft })
  left.current = { words, onLeft: declineWords?.onLeft }
  // A card that closes (answered elsewhere, or the chat left) hands its unsent words on.
  useEffect(() => () => left.current.onLeft?.(left.current.words), [])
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
      if (!accepted) {
        setWords((current) => current || sent)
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
          maxLength={declineWords.maxLength}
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
