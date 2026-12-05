# Design system contributor guide

## Start here

Use the repository's Node version and run these commands from the root:

```sh
npm ci
npm run storybook
```

Open [Focus and motion](http://localhost:6006/?path=/docs/foundations-focus-and-motion--docs). Change the input label or disabled state in Controls, then reset it. Open the Playground, select a language and theme, and clear the input to see the correction. Enter a whole number to recover. The [design index](../.ai/design/README.md) links the approved roles and interaction rules.

## Usage and accessibility

Run `npm run build-storybook` to create the static catalog in `storybook-static/`. To verify both themes and the app and catalog under nested deployment paths, install Chromium once and run the complete browser gate:

```sh
npx playwright install chromium
npm run test:storybook
```

The terminal lists each story's initial, invalid and recovered checkpoints. A missing scan, axe violation or incomplete finding fails the gate. The nested deployment check exercises attached MDX, Controls, reset and the ArgTypes table. The [implementation plan](../.ai/runs/2026-12-05-storybook-tooling.md) records dependency selection and negative probes.
