# The Lost Protocol: desktop app

An Electron app that runs the game in its own window. The game is bundled into the app, so the
lessons, the editor and the shop work offline. Sign-in, scores, friends and chat need a connection.

## Build

Requires Node.js 20 or newer, on Windows.

```sh
npm install
npm start            # runs the app from the current website files
npm run dist         # builds release/The Lost Protocol Setup <version>.exe
```

`npm run prepare-app` copies the website (everything above this folder, except the database
and test folders) into `app/`. Both `start` and `dist` run it first, so the app always contains
the current game.

## How it is built

- `main.js` serves the bundled files from the private scheme `tlp://app/`, refuses paths outside
  the bundle, opens outside links in the normal browser, and allows only microphone, fullscreen
  and notification permissions.
- `preload.js` exposes `window.TLP_DESKTOP`, which the website reads to hide the browser-only
  install buttons. The service worker is not used in the app, because the bundle is already local.
- Only one copy of the app runs at a time.

## Known limits

- **Voice input** does not work in the desktop app yet. The app's browser engine has no speech
  service key, so speech recognition fails with a `network` error. The game says so and asks the
  player to type. A fix needs a speech-to-text service with its own key (a decision for the team).
- The app is built for Windows only so far. macOS and Linux targets can be added to `package.json`.
- The installer is not code-signed, so Windows SmartScreen may warn on first run.
