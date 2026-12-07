import { useCallback, useState } from 'react'

/** The shell can override the document's language and color scheme. */
export function useOverlayContainer() {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const triggerRef = useCallback((trigger: HTMLElement | null) => {
    if (trigger) {
      setContainer(
        trigger.closest<HTMLElement>('[data-learner-shell]') ??
          trigger.parentElement,
      )
    }
  }, [])
  return { triggerRef, container }
}

// Radix hides background branches from assistive technology. Make the same
// branches unfocusable while a modal is open, including overlapping layers.
const modalOwners = new WeakMap<Element, number>()

export function isolateModalContent(content: HTMLElement | null) {
  if (!content) return
  const background: Element[] = []
  const body = content.ownerDocument.body
  let branch: Element = content
  while (branch !== body && branch.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (sibling === branch || sibling.hasAttribute('data-radix-focus-guard'))
        continue
      const owners = modalOwners.get(sibling) ?? 0
      if (owners === 0 && sibling.hasAttribute('inert')) continue
      sibling.setAttribute('inert', '')
      modalOwners.set(sibling, owners + 1)
      background.push(sibling)
    }
    branch = branch.parentElement
  }
  return () => {
    for (const sibling of background) {
      const remaining = modalOwners.get(sibling)! - 1
      if (remaining > 0) modalOwners.set(sibling, remaining)
      else {
        sibling.removeAttribute('inert')
        modalOwners.delete(sibling)
      }
    }
  }
}
