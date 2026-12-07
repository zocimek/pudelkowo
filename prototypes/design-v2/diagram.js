// Isometric counting diagram. The top of each tray carries a two-by-two group.
function trayDiagram(collected = 0) {
  if (design === 'atlas' || design === 'studio')
    return alternativeTrayDiagram(design, collected, t)
  function tray(x, y, number) {
    const counters =
      number <= collected
        ? ''
        : [
            [0, -13],
            [22, -2],
            [-22, -2],
            [0, 9],
          ]
            .map(
              ([cx, cy]) =>
                `<g transform="translate(${cx} ${cy})"><path d="M-9 0v5a9 4.5 0 0 0 18 0V0" fill="var(--art-edge)"/><ellipse rx="9" ry="4.5" fill="var(--art-piece)" stroke="var(--art-edge)"/></g>`,
            )
            .join('')
    return `<g transform="translate(${x} ${y})"><path d="M-58 0 0-29 58 0 0 29Z" fill="var(--art-top)" stroke="var(--art-edge)"/><path d="M-58 0 0 29v12L-58 12Z" fill="var(--art-floor)" stroke="var(--art-edge)"/><path d="M58 0 0 29v12l58-29Z" fill="var(--art-side)" stroke="var(--art-edge)"/><path d="M-47 0 0-23 47 0 0 23Z" fill="none" stroke="var(--art-grid)"/>${counters}</g>`
  }
  return `<figure class="art"><svg viewBox="0 0 352 176" role="img" aria-label="${t.diagramLabel} · B = ${collected * 4}"><defs><pattern id="grid" width="32" height="16" patternUnits="userSpaceOnUse"><path d="M-16 0 16 16 48 0M-16 16 16 0 48 16" stroke="var(--art-grid)" fill="none" opacity=".35" stroke-width=".7"/></pattern></defs><rect width="352" height="176" fill="url(#grid)"/><g stroke-linejoin="round">${tray(93, 92, 1)}${tray(173, 52, 2)}${tray(247, 92, 3)}</g></svg><figcaption>${t.platesCaption}${collected ? ' · B = ' + collected * 4 : ''}</figcaption></figure>`
}
