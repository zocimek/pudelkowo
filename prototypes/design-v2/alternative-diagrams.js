// The same three trays of four counters, viewed as a measured illustration
// in Atlas and as three inputs to one collection box in Studio.
function alternativeTrayDiagram(design, collected, copy) {
  function counters(x, y, tray, radius) {
    if (tray < collected) return ''
    return [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]
      .map(
        ([column, row]) =>
          `<circle cx="${x + column * radius * 1.35}" cy="${y + row * radius * 1.35}" r="${radius}" fill="var(--art-piece)" stroke="var(--art-edge)" stroke-width="1.25"/>`,
      )
      .join('')
  }

  function measuredTrays() {
    const trays = [67, 176, 285]
      .map(
        (x, i) => `<g>
      <rect x="${x - 39}" y="42" width="78" height="70" rx="8" fill="var(--art-top)" stroke="var(--art-edge)" stroke-width="1.5"/>
      <rect x="${x - 34}" y="47" width="68" height="60" rx="5" fill="none" stroke="var(--art-grid)"/>
      ${counters(x, 77, i, 7)}
    </g>`,
      )
      .join('')
    return `<g fill="none" stroke="var(--art-edge)" stroke-width="1">
      <path d="M28 31h78m-78-4v8m78-8v8M28 126v9m0-4h296m0-5v9"/>
      <path d="M15 42v70m-4-70h8m-8 70h8"/>
    </g>${trays}
    <text x="176" y="152" text-anchor="middle" fill="var(--art-edge)" font-family="var(--mono)" font-size="12">3 × 4</text>`
  }

  function collectionDiagram() {
    const trays = [69, 176, 283]
      .map(
        (x, i) => `<g>
      <rect x="${x - 32}" y="24" width="64" height="57" rx="10" fill="var(--art-top)" stroke="var(--art-edge)" stroke-width="2"/>
      ${counters(x, 52, i, 6.8)}
    </g>`,
      )
      .join('')
    return `<g fill="none" stroke="var(--art-edge)" stroke-width="2" stroke-linecap="round">
      <path d="M69 81v15q0 5 5 5h97q5 0 5 5v9M283 81v15q0 5-5 5h-97q-5 0-5 5v9M176 81v34m-4-5 4 5 4-5"/>
    </g>${trays}
    <rect x="144" y="121" width="64" height="31" rx="6" fill="var(--art-top)" stroke="var(--art-edge)" stroke-width="2"/>
    <text x="176" y="142" text-anchor="middle" fill="var(--art-edge)" font-family="var(--mono)" font-size="15" font-weight="700">${collected ? 'B=' + collected * 4 : 'B'}</text>`
  }

  return `<figure class="art"><svg viewBox="0 0 352 176" role="img" aria-label="${copy.diagramLabel} · B = ${collected * 4}">${design === 'atlas' ? measuredTrays() : collectionDiagram()}</svg><figcaption>${copy.platesCaption}</figcaption></figure>`
}
