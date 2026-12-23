const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("settings", {
  get: () => ipcRenderer.invoke("settings:get"),
  save: (value) => ipcRenderer.invoke("settings:save", value),
  test: (corner) => ipcRenderer.send("settings:test", corner),
  checkUpdate: () => ipcRenderer.invoke("settings:update"),
  install: () => ipcRenderer.invoke("settings:install"),
  close: () => ipcRenderer.send("settings:close"),
});
