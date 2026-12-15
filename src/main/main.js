const path = require('path');
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const { createDatabase } = require('./db');

let mainWindow = null;
let db = null;

/**
 * Send a navigation event to the renderer window, creating/focusing it if needed.
 * @param {string} route
 */
function navigateTo(route) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow(route);
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  mainWindow.webContents.send('app:navigate', route);
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'Employee',
      submenu: [
        {
          label: 'Manage',
          accelerator: 'CmdOrCtrl+1',
          click: () => navigateTo('employee-manage'),
        },
        {
          label: 'Register',
          accelerator: 'CmdOrCtrl+2',
          click: () => navigateTo('employee-register'),
        },
      ],
    },
    {
      label: 'Attendance',
      submenu: [
        {
          label: 'Summary',
          accelerator: 'CmdOrCtrl+3',
          click: () => navigateTo('attendance-summary'),
        },
        {
          label: 'MarkAttendance',
          accelerator: 'CmdOrCtrl+4',
          click: () => navigateTo('attendance-mark'),
        },
        {
          label: 'View and Edit',
          accelerator: 'CmdOrCtrl+5',
          click: () => navigateTo('attendance-view-edit'),
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

/**
 * Register a safe IPC handler returning { ok, data } or { ok: false, error }.
 * @param {string} channel
 * @param {Function} handler
 */
function handleIpc(channel, handler) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      const data = await handler(...args);
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err?.message || 'Unexpected database error.' };
    }
  });
}

function registerIpcHandlers() {
  handleIpc('employees:list', (filters) => db.listEmployees(filters));
  handleIpc('employees:create', (payload) => db.createEmployee(payload));
  handleIpc('employees:update', (id, payload) => db.updateEmployee(id, payload));
  handleIpc('employees:delete', (id) => db.deleteEmployee(id));
  handleIpc('employees:departments', () => db.getDepartments());

  handleIpc('attendance:forDate', (date, options) => db.getAttendanceForDate(date, options));
  handleIpc('attendance:markBulk', (date, entries) => db.markAttendanceBulk(date, entries));
  handleIpc('attendance:list', (filters) => db.listAttendanceRecords(filters));
  handleIpc('attendance:update', (id, payload) => db.updateAttendanceRecord(id, payload));
  handleIpc('attendance:delete', (id) => db.deleteAttendanceRecord(id));
  handleIpc('attendance:summary', (filters) => db.getAttendanceSummary(filters));
}

function createWindow(initialRoute = 'attendance-summary') {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 960,
    minHeight: 620,
    title: 'Employee & Attendance Manager',
    backgroundColor: '#f4f6f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.webContents.once('did-finish-load', () => {
    if (initialRoute) {
      mainWindow.webContents.send('app:navigate', initialRoute);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  const dbPath = path.join(app.getPath('userData'), 'employee-attendance.db');
  db = createDatabase(dbPath);
  registerIpcHandlers();
  buildAppMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (db) {
    db.close();
    db = null;
  }
});
