const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("platifyApp", {
  settings: () => ipcRenderer.send("app:settings"),
  phone: () => ipcRenderer.invoke("app:phone"),
  setPhone: (action) => ipcRenderer.invoke("app:phone-set", action),
  retry: () => ipcRenderer.send("app:retry"),
  update: () => ipcRenderer.invoke("app:update"),
  install: () => ipcRenderer.invoke("app:install"),
  onUpdate: (callback) => {
    const listener = (_e, update) => callback(update);
    ipcRenderer.on("app:update", listener);
    return () => ipcRenderer.removeListener("app:update", listener);
  },
});
