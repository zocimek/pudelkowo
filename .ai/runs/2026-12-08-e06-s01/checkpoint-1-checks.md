# Guest compatibility, step 1.1

Tested commit e9b7ea0cdd376b0ee1f443b466628336ea552f976d13c23a09e7d8d599458741. The unchanged application baseline at a1cf688 passed check, 18 root E2E and 253 Storybook browser cases. Application code and test setup on that baseline match main ad6eff9.

The changed checkout passed check (81 unit, 11 integration, all four measured metrics at 100%), production build, 18 root E2E, both 81-test theme suites and 257 Storybook browser cases. The conductor independently reran check and build. Chromium, Firefox and WebKit each passed both storage journeys. All six traces show the same loaded script returning 200 below the prefix and 404 at root. [QA evidence and optional manual replay](https://github.com/zocimek/pudelkowo/pull/57#issuecomment-7528301134).

Independent reviewer claude-opus-5-5 approved the five changed files. SHA-256 manifests matched the committed files after review. Accepted residual: SIGKILL may leave a disposable build copy in the OS temp directory. For steps 4–5 link contributor guidance to tests/storybook/guest-deployment.spec.ts; the tests were extracted after the approved specification. No material findings.
