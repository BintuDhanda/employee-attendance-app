const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  employees: {
    list: (filters) => ipcRenderer.invoke('employees:list', filters),
    create: (payload) => ipcRenderer.invoke('employees:create', payload),
    update: (id, payload) => ipcRenderer.invoke('employees:update', id, payload),
    delete: (id) => ipcRenderer.invoke('employees:delete', id),
    departments: () => ipcRenderer.invoke('employees:departments'),
  },
  attendance: {
    forDate: (date, options) => ipcRenderer.invoke('attendance:forDate', date, options),
    markBulk: (date, entries) => ipcRenderer.invoke('attendance:markBulk', date, entries),
    list: (filters) => ipcRenderer.invoke('attendance:list', filters),
    update: (id, payload) => ipcRenderer.invoke('attendance:update', id, payload),
    delete: (id) => ipcRenderer.invoke('attendance:delete', id),
    summary: (filters) => ipcRenderer.invoke('attendance:summary', filters),
  },
  onNavigate: (callback) => {
    const handler = (_event, route) => callback(route);
    ipcRenderer.on('app:navigate', handler);
    return () => ipcRenderer.removeListener('app:navigate', handler);
  },
});
