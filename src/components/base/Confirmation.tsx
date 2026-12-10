import { useRef } from 'react'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { isolateModalContent, useOverlayContainer } from './useOverlayContainer'

export type ConfirmationProps = {
  title: string
  description: string
  action: string
  cancel: string
  onConfirm: () => void
  destructive?: boolean
  focusAfterConfirm?: () => HTMLElement | null
  /** Language-independent identity used to restore focus to the trigger. */
  focusKey?: string
}

export function Confirmation({
  title,
  description,
  action,
  cancel,
  onConfirm,
  destructive,
  focusAfterConfirm,
  focusKey,
}: ConfirmationProps) {
  const confirmed = useRef(false)
  const { triggerRef, container } = useOverlayContainer()
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger
        ref={triggerRef}
        data-focus-key={focusKey}
        data-control="button"
        data-variant="secondary"
      >
        {action}
      </AlertDialog.Trigger>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Overlay data-modal-overlay="" />
        <AlertDialog.Content
          ref={isolateModalContent}
          onCloseAutoFocus={(event) => {
            const destination = confirmed.current && focusAfterConfirm?.()
            confirmed.current = false
            if (destination && destination.isConnected) {
              event.preventDefault()
              destination.focus()
            }
          }}
          aria-modal="true"
          data-confirmation=""
        >
          <AlertDialog.Title>{title}</AlertDialog.Title>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          <div>
            <AlertDialog.Cancel data-control="button" data-variant="outline">
              {cancel}
            </AlertDialog.Cancel>
            <AlertDialog.Action
              data-control="button"
              data-variant={destructive ? 'destructive' : 'primary'}
              onClick={() => {
                confirmed.current = true
                onConfirm()
              }}
            >
              {action}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
