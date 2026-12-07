// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import { isolateModalContent } from './useOverlayContainer'

it('restores nested modal backgrounds without enabling independently inert regions', () => {
  const page = document.createElement('main')
  page.innerHTML =
    '<button>Open</button><aside inert></aside><span data-radix-focus-guard></span><section>First dialog</section>'
  document.body.append(page)
  const [trigger, inactive, guard, first] = Array.from(
    page.children,
  ) as HTMLElement[]
  const closeFirst = isolateModalContent(first!)
  expect(trigger!.hasAttribute('inert')).toBe(true)
  expect(guard!.hasAttribute('inert')).toBe(false)
  const second = document.createElement('section')
  page.append(second)
  const closeSecond = isolateModalContent(second)
  expect(first!.hasAttribute('inert')).toBe(true)
  closeSecond!()
  expect(first!.hasAttribute('inert')).toBe(false)
  expect(trigger!.hasAttribute('inert')).toBe(true)
  closeFirst!()
  expect(trigger!.hasAttribute('inert')).toBe(false)
  expect(inactive!.hasAttribute('inert')).toBe(true)
  expect(isolateModalContent(null)).toBeUndefined()
  page.remove()
})
