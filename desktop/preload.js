// Runs in the game page before it loads. Exposes a small, read-only description of the desktop app.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('TLP_DESKTOP', Object.freeze({
  app: true,
  platform: process.platform
}));
