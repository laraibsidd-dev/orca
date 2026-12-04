import type { RefObject } from 'react'
import { Pencil } from 'lucide-react'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { cn } from '@/lib/class-names'

/** Words typed on an approval card, sent with its decline to the agent that asked. */
export type NativeChatApprovalDeclineWords = {
  /** The decline option the words go with. */
  optionId: string
  /** That option stops the turn, and the words start the next one. */
  stops?: boolean
  value: string
  onChange: (value: string) => void
  onSend: () => void
  agentLabel: string
  /** The most the answer's channel carries. */
  maxLength?: number
}

/** A key that types a character into a field, not a shortcut or a button's Space. */
export function typesIntoField(event: React.KeyboardEvent): boolean {
  return (
    event.key.length === 1 &&
    event.key !== ' ' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.nativeEvent.isComposing
  )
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
        maxLength={words.maxLength}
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
