/** Gaps are numbered in the original list, including the space after the last row. */
export function reorderAtGap<T extends { id: string }>(
  rows: T[],
  id: string,
  gap: number,
) {
  const from = rows.findIndex((row) => row.id === id)
  const to = from < gap ? gap - 1 : gap
  if (from < 0 || gap < 0 || gap > rows.length || from === to) return rows
  const next = rows.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export function insertionTarget(
  point: { x: number; y: number } | null,
  program: Element | null,
) {
  if (!point || !program) return null
  const bounds = program.getBoundingClientRect()
  if (
    point.x < bounds.left ||
    point.x > bounds.right ||
    point.y < bounds.top ||
    point.y > bounds.bottom
  )
    return null
  const rows = program.querySelectorAll('[data-drop-before]')
  for (const [index, row] of rows.entries()) {
    // The marker is outside the instruction, so its open space belongs
    // to the same gap without changing the instruction's midpoint.
    const rect = row.getBoundingClientRect()
    if (point.y < (rect.top + rect.bottom) / 2) return index
  }
  return rows.length
}
