import { useLayoutEffect, useRef, type RefObject } from 'react'
import { replacesComposerMidDraft } from './native-chat-prompt-card-draft-handoff'
import { Pencil } from 'lucide-react'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { cn } from '@/lib/class-names'
import { APPROVAL_DECLINE_WORDS_MAX_LENGTH } from '../../../../../shared/agent-session/requests/prompts/agent-session-approval-decline'

/** Words typed on an approval card, sent with its decline to the agent that asked. */
export type NativeChatApprovalDeclineWords = {
  /** The decline option the words go with. */
  optionId: string
  value: string
  onChange: (value: string) => void
  onSend: () => void
  agentLabel: string
}

/** Typing on the card starts the reply: a character key moves focus into the field, which takes
 *  that key. Not on a card that replaced a draft being typed, whose next keys and Enter were meant
 *  for the message; there the field is clicked into. */
export function useDeclineFieldTyping(
  cardRef: RefObject<HTMLElement | null>,
  fieldRef: RefObject<HTMLTextAreaElement | null>
): (event: React.KeyboardEvent) => boolean {
  const arrivedMidDraft = useRef(false)
  useLayoutEffect(() => {
    arrivedMidDraft.current = cardRef.current !== null && replacesComposerMidDraft(cardRef.current)
  }, [cardRef])
  return (event) => {
    const typed =
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.nativeEvent.isComposing &&
      !(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement)
    if (!typed || arrivedMidDraft.current || !fieldRef.current) {
      return false
    }
    fieldRef.current.focus()
    return true
  }
}

export function NativeChatApprovalDeclineField({
  words,
  placeholder,
  quiet,
  disabled,
  inputRef
}: {
  words: NativeChatApprovalDeclineWords
  placeholder: string
  quiet: boolean
  disabled: boolean
  inputRef: RefObject<HTMLTextAreaElement | null>
}): React.JSX.Element {
  return (
    <div
      data-native-chat-approval-decline-field="true"
      data-native-chat-dock-pinned=""
      className={cn(
        'flex shrink-0 items-start gap-2 bg-foreground/5 outline-offset-2 outline-foreground/45 has-[textarea:focus-visible]:outline-[1.5px] has-[textarea:focus-visible]:outline-solid',
        quiet ? 'ml-5 rounded-md px-2.5 py-1' : 'rounded-[10px] px-3 py-2'
      )}
    >
      <Pencil aria-hidden className="mt-[0.3lh] size-3.5 shrink-0 text-muted-foreground" />
      <ImeTextarea
        ref={inputRef}
        dir="auto"
        rows={1}
        aria-label={placeholder}
        disabled={disabled}
        value={words.value}
        maxLength={APPROVAL_DECLINE_WORDS_MAX_LENGTH}
        onChange={(event) => words.onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            if (!event.repeat && words.value.trim()) {
              words.onSend()
            }
            return
          }
          // Esc leaves typed words for the card; on an empty field it reaches the card's cancel.
          if (event.key === 'Escape' && words.value.trim()) {
            event.preventDefault()
            event.stopPropagation()
            event.currentTarget.closest<HTMLElement>('[data-native-chat-approval-card]')?.focus()
          }
        }}
        placeholder={placeholder}
        className="scrollbar-sleek max-h-[6lh] min-h-[1lh] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent text-sm text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground disabled:cursor-default disabled:opacity-50"
      />
    </div>
  )
}
