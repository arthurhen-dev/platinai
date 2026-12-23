const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("toast", {
  onShow: (listener) => ipcRenderer.on("toast:show", (_event, value) => listener(value)),
  onHide: (listener) => ipcRenderer.on("toast:hide", () => listener()),
});
