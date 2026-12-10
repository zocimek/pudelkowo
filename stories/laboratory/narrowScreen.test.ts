import { describe, expect, it, vi } from 'vitest'

import {
  isBelowMd,
  prefersReducedMotion,
  stepRevealDelta,
} from './narrowScreen'

const answering = (matches: boolean) => {
  const queries: string[] = []
  const matcher = (query: string) => {
    queries.push(query)
    return { matches }
  }
  return { matcher, queries }
}

describe('media queries', () => {
  it('report the md breakpoint and reduced motion from the matcher', () => {
    const yes = answering(true)
    expect(isBelowMd(yes.matcher)).toBe(true)
    expect(prefersReducedMotion(yes.matcher)).toBe(true)
    expect(yes.queries).toEqual([
      '(width <= 47rem)',
      '(prefers-reduced-motion: reduce)',
    ])
    const no = answering(false)
    expect(isBelowMd(no.matcher)).toBe(false)
    expect(prefersReducedMotion(no.matcher)).toBe(false)
  })

  it('treat a missing matcher as a wide screen with motion allowed', () => {
    expect(isBelowMd(undefined)).toBe(false)
    expect(prefersReducedMotion(undefined)).toBe(false)
  })

  it('read the window when it offers matchMedia', () => {
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({ matches: query.includes('reduce') }),
    })
    try {
      expect(isBelowMd()).toBe(false)
      expect(prefersReducedMotion()).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('fall back without a window', () => {
    expect(typeof window).toBe('undefined')
    expect(isBelowMd()).toBe(false)
    expect(prefersReducedMotion()).toBe(false)
  })
})

describe('stepRevealDelta', () => {
  const margin = { start: 8, end: 8 }

  it('leaves a fully visible region alone', () => {
    expect(stepRevealDelta({ top: 0, bottom: 568 }, 568, margin)).toBe(0)
    expect(stepRevealDelta({ top: 290, bottom: 534 }, 568, margin)).toBe(0)
  })

  it('lifts a next line below the fold to the end margin', () => {
    expect(stepRevealDelta({ top: 291, bottom: 577 }, 568, margin)).toBe(17)
  })

  it('lowers a heading above the viewport to the start margin', () => {
    expect(stepRevealDelta({ top: -10, bottom: 240 }, 568, margin)).toBe(-18)
  })

  it('shrinks the margins to the room a near fit leaves', () => {
    // 269 px region in a 271 px viewport: 1 px on each side.
    expect(stepRevealDelta({ top: 8, bottom: 277 }, 271, margin)).toBe(7)
    expect(stepRevealDelta({ top: -6, bottom: 263 }, 271, margin)).toBe(-7)
  })

  it('keeps the heading when the region is taller than the viewport', () => {
    expect(stepRevealDelta({ top: 100, bottom: 700 }, 568, margin)).toBe(100)
    expect(stepRevealDelta({ top: -50, bottom: 600 }, 568, margin)).toBe(-50)
  })
})
