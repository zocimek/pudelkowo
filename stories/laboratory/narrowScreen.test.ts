import { describe, expect, it, vi } from 'vitest'

import { isBelowMd, prefersReducedMotion, stepRevealEdge } from './narrowScreen'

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

describe('stepRevealEdge', () => {
  it('leaves a fully visible region alone', () => {
    expect(stepRevealEdge(0, 568, 568)).toBeNull()
    expect(stepRevealEdge(290, 534, 568)).toBeNull()
  })

  it('aligns the end when only the next line is below the fold', () => {
    expect(stepRevealEdge(291, 577, 568)).toBe('end')
  })

  it('aligns the start when the heading is above the viewport', () => {
    expect(stepRevealEdge(-10, 240, 568)).toBe('start')
  })

  it('keeps the heading when the region is taller than the viewport', () => {
    expect(stepRevealEdge(100, 700, 568)).toBe('start')
  })
})
