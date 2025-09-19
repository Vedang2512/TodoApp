const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const DATA_FILE = path.join(app.getPath('userData'), 'tasks.json');
const THEME_FILE = path.join(app.getPath('userData'), 'theme.json');

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,           // horizontal layout
    height: 650,
    minWidth: 700,
    minHeight: 500,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    resizable: true,
    show: false
  });

  win.loadFile('index.html');

  win.once('ready-to-show', () => win.show());
  win.removeMenu();

  // Load tasks from file
  win.webContents.once('did-finish-load', () => {
    if (fs.existsSync(DATA_FILE)) {
      const tasks = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      win.webContents.send('load-tasks', tasks);
    }

    if (fs.existsSync(THEME_FILE)) {
      const theme = JSON.parse(fs.readFileSync(THEME_FILE, 'utf-8'));
      win.webContents.send('load-theme', theme);
    }
  });
}

// IPC handlers for saving tasks and theme
ipcMain.on('save-tasks', (event, tasks) => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
});

ipcMain.on('save-theme', (event, theme) => {
  fs.writeFileSync(THEME_FILE, JSON.stringify(theme, null, 2));
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
