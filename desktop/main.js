/*
 * The Lost Protocol desktop app (Electron main process).
 *
 * The site is bundled into ./app at build time (scripts/prepare-app.js) and served from the
 * private scheme tlp://app/, so every page works offline except the parts that talk to the
 * database (sign-in, scores, friends, chat). Pages see window.TLP_DESKTOP from preload.js.
 */
const { app, BrowserWindow, protocol, net, session, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const APP_DIR = path.join(__dirname, 'app');
const HOME = 'tlp://app/index.html';

// Must run before the app is ready: lets tlp:// behave like a normal secure web origin.
protocol.registerSchemesAsPrivileged([{
  scheme: 'tlp',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

// Only one copy of the game runs at a time; a second launch focuses the first window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

function safePath(urlString) {
  const url = new URL(urlString);
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(APP_DIR, rel));
  // Refuse anything that climbs out of the bundled folder.
  if (file !== APP_DIR && !file.startsWith(APP_DIR + path.sep)) return null;
  return file;
}

function isInsideApp(urlString) {
  try { return new URL(urlString).protocol === 'tlp:'; } catch (e) { return false; }
}

function openExternal(urlString) {
  try {
    const u = new URL(urlString);
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') shell.openExternal(u.toString());
  } catch (e) { /* ignore malformed links */ }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 560,
    title: 'The Lost Protocol',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#0b0d1a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  win.once('ready-to-show', () => win.show());

  // Links that leave the game open in the person's normal browser, never inside the game window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInsideApp(url)) return { action: 'allow' };
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isInsideApp(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  win.loadURL(HOME);
}

function buildMenu() {
  const template = [
    {
      label: 'Game',
      submenu: [
        { label: 'Home', accelerator: 'CmdOrCtrl+Shift+H', click: () => win && win.loadURL(HOME) },
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => win && win.reload() },
        { type: 'separator' },
        { role: 'quit', label: 'Quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools', visible: !app.isPackaged }
      ]
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Open the website', click: () => openExternal('https://the-lost-protocol.vercel.app') },
        { label: 'About', click: () => dialog.showMessageBox(win, { message: 'The Lost Protocol ' + app.getVersion(), buttons: ['OK'] }) }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  // Serve the bundled site. Anything outside the bundle is refused.
  protocol.handle('tlp', (request) => {
    const file = safePath(request.url);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });

  // Speech and microphone input are the only device permissions the game needs.
  const allowed = new Set(['media', 'fullscreen', 'notifications']);
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
    callback(allowed.has(permission) && isInsideApp(wc.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission) => allowed.has(permission));

  buildMenu();
  createWindow();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('second-instance', () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

