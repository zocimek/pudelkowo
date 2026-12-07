import { useId, useRef } from 'react'
import { Button } from './Button'

export type ConfirmationProps = {
  title: string
  description: string
  action: string
  cancel: string
  onConfirm: () => void
}

export function Confirmation({
  title,
  description,
  action,
  cancel,
  onConfirm,
}: ConfirmationProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <Button
        label={action}
        variant="secondary"
        onClick={() => dialog.current!.showModal()}
      />
      <dialog
        ref={dialog}
        data-confirmation=""
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        <div data-account-actions="">
          <Button
            label={cancel}
            variant="secondary"
            onClick={() => dialog.current!.close()}
          />
          <Button
            label={action}
            onClick={() => {
              dialog.current!.close()
              onConfirm()
            }}
          />
        </div>
      </dialog>
    </>
  )
}
