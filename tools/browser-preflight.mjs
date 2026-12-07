// In the macOS Codex seatbelt, the test browsers abort during GUI registration.
export default function requireBrowserAccess() {
  if (
    process.platform === 'darwin' &&
    process.env.CODEX_SANDBOX === 'seatbelt'
  ) {
    throw new Error(
      'Browser launch blocked before starting an engine: macOS Codex seatbelt denies GUI registration. Run this command with native browser approval or use Linux CI.',
    )
  }
}

if (import.meta.main) requireBrowserAccess()
