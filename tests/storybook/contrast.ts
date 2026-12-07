function luminance(bytes: number[]) {
  return bytes.reduce(
    (sum, c, i) =>
      sum +
      [0.2126, 0.7152, 0.0722][i]! *
        (c / 255 <= 0.04045
          ? c / 255 / 12.92
          : ((c / 255 + 0.055) / 1.055) ** 2.4),
    0,
  )
}

export function contrast(first: number[], second: number[]) {
  const a = luminance(first),
    b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
