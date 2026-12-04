import type { RefObject } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  isPlanApprovalSubject,
  readApprovalUrl,
  URL_APPROVAL_OPEN_OPTION_ID
} from '../../../../../shared/agent-session/requests/prompts/agent-session-approval-subject'
import type { ChatApproval } from '../../../../../shared/native-chat/input/native-chat-interactive-prompt'
import { NativeChatApprovalOption } from './NativeChatApprovalOption'
import { openUrlRequestPage } from './NativeChatUrlRequest'
import {
  NativeChatApprovalDeclineField,
  type NativeChatApprovalDeclineWords
} from './NativeChatApprovalDeclineField'

/** An approval card's answers, and the reply field whose words go with its decline. */
export function NativeChatApprovalActions({
  approval,
  optionLabel,
  url,
  quiet,
  pinned,
  wrapOptions,
  describedBy,
  disabled,
  isSubmitting,
  submittingOption,
  onChoose,
  onOpenTerminal,
  quietDetail,
  declineWords,
  declineFieldRef
}: {
  approval: ChatApproval
  optionLabel: (option: ChatApproval['options'][number]) => string
  url: string | null
  quiet: boolean
  /** The chat's own slot: the dock fit keeps the answers in view. */
  pinned: boolean
  wrapOptions: boolean
  describedBy: string | undefined
  /** A newer Orca's subject: only the card's cancel answers. */
  disabled: boolean
  isSubmitting: boolean
  submittingOption?: string
  onChoose: (option: string) => void
  onOpenTerminal?: () => void
  quietDetail: { shows: boolean; open: boolean; setOpen: (open: boolean) => void }
  declineWords?: NativeChatApprovalDeclineWords
  declineFieldRef: RefObject<HTMLTextAreaElement | null>
}): React.JSX.Element {
  const t = useTranslate()
  const plan = isPlanApprovalSubject(approval.subject)
  // With words typed, the decline sends them and becomes the default answer.
  const withWords = declineWords !== undefined && declineWords.value.trim() !== ''
  const agent = { agent: declineWords?.agentLabel }
  return (
    <>
      <div
        data-native-chat-approval-actions="true"
        data-native-chat-dock-pinned={pinned ? '' : undefined}
        className={cn(
          'flex shrink-0 flex-wrap',
          quiet ? 'gap-1.5 pl-5' : 'gap-2',
          wrapOptions && '[&>button]:h-auto [&>button]:min-h-6 [&>button]:py-1'
        )}
      >
        {approval.options.map((opt, i) => {
          const opensUrl = url !== null && opt.send === URL_APPROVAL_OPEN_OPTION_ID
          const sendsWords = withWords && opt.send === declineWords?.optionId
          return (
            <NativeChatApprovalOption
              key={`${opt.label}-${i}`}
              label={
                !sendsWords
                  ? optionLabel(opt)
                  : declineWords?.stops
                    ? t('components.native-chat.approval.stopAndSend', 'Stop and send')
                    : plan
                      ? t(
                          'components.native-chat.approval.sendAndKeepPlanning',
                          'Send and keep planning'
                        )
                      : t('components.native-chat.approval.denyAndSend', 'Deny and send')
              }
              primary={withWords ? sendsWords : i === 0 && !approval.neutralOptions}
              describedBy={describedBy}
              urlRequest={url !== null}
              quiet={quiet}
              disabled={disabled || isSubmitting || (opensUrl && readApprovalUrl(url) === null)}
              sending={isSubmitting && opt.send === submittingOption}
              onClick={() => {
                if (sendsWords) {
                  declineWords?.onSend()
                  return
                }
                if (opensUrl) {
                  openUrlRequestPage(url)
                }
                onChoose(opt.send)
              }}
            />
          )
        })}
        {approval.options.length === 0 && onOpenTerminal ? (
          <button
            type="button"
            onClick={onOpenTerminal}
            className={cn(
              'rounded-md bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              quiet ? 'h-6 px-2.5 text-xs font-medium' : 'px-4 py-1.5 text-sm font-semibold'
            )}
          >
            {t('components.native-chat.question.openTerminal', 'Answer in terminal')}
          </button>
        ) : null}
        {quietDetail.shows ? (
          <button
            type="button"
            aria-expanded={quietDetail.open}
            onClick={() => quietDetail.setOpen(!quietDetail.open)}
            className="inline-flex h-6 items-center gap-0.5 rounded-md px-1.5 text-xs font-medium text-chat-foreground-faint transition-colors hover:bg-chat-foreground/5 hover:text-chat-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('components.native-chat.notices.details', 'Details')}
            <ChevronDown className={cn('size-3.5', quietDetail.open && 'rotate-180')} aria-hidden />
          </button>
        ) : null}
      </div>
      {declineWords && !disabled ? (
        <NativeChatApprovalDeclineField
          words={declineWords}
          inputRef={declineFieldRef}
          quiet={quiet}
          disabled={isSubmitting}
          placeholder={
            plan
              ? t(
                  'components.native-chat.approval.declineWordsPlan',
                  'Or tell {{agent}} what to change',
                  agent
                )
              : t(
                  'components.native-chat.approval.declineWords',
                  'Or tell {{agent}} what to do instead',
                  agent
                )
          }
        />
      ) : null}
    </>
  )
}
