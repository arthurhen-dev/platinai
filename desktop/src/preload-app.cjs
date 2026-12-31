const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("platifyApp", {
  mac: process.platform === "darwin",
  settings: () => ipcRenderer.send("app:settings"),
  place: () => ipcRenderer.send("app:place"),
  phone: () => ipcRenderer.invoke("app:phone"),
  setPhone: (action) => ipcRenderer.invoke("app:phone-set", action),
  retry: () => ipcRenderer.send("app:retry"),
  update: () => ipcRenderer.invoke("app:update"),
  install: () => ipcRenderer.invoke("app:install"),
  check: () => ipcRenderer.invoke("app:check"),
  program: () => ipcRenderer.invoke("app:program"),
  openAtLogin: (on) => ipcRenderer.invoke("app:open-at-login", on),
  toasts: (on) => ipcRenderer.invoke("app:toasts", on),
  discord: (on) => ipcRenderer.invoke("app:discord", on),
  windowState: () => ipcRenderer.invoke("app:window"),
  minimize: () => ipcRenderer.send("app:minimize"),
  maximize: () => ipcRenderer.send("app:maximize"),
  close: () => ipcRenderer.send("app:close"),
  fullscreen: () => ipcRenderer.send("app:fullscreen"),
  play: (appId) => ipcRenderer.invoke("app:play", appId),
  news: () => ipcRenderer.invoke("app:news"),
  newsSeen: () => ipcRenderer.send("app:news-seen"),
  onWindow: (callback) => {
    const listener = (_e, state) => callback(state);
    ipcRenderer.on("app:window", listener);
    return () => ipcRenderer.removeListener("app:window", listener);
  },
  onUpdate: (callback) => {
    const listener = (_e, update) => callback(update);
    ipcRenderer.on("app:update", listener);
    return () => ipcRenderer.removeListener("app:update", listener);
  },
});
