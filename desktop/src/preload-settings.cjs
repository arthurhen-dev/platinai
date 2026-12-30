const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("settings", {
  mac: process.platform === "darwin",
  get: () => ipcRenderer.invoke("settings:get"),
  save: (value) => ipcRenderer.invoke("settings:save", value),
  /** Escolher o lugar da conquista fixada direto na tela. */
  place: (size) => ipcRenderer.send("settings:place", size),
  onCard: (listener) => ipcRenderer.on("settings:card", (_e, card) => listener(card)),
  test: (corner) => ipcRenderer.send("settings:test", corner),
  unsaved: (value) => ipcRenderer.send("settings:unsaved", value),
  /** Fecha sem perguntar: a pergunta já foi respondida. */
  close: () => ipcRenderer.send("settings:close"),
  onToasts: (listener) => ipcRenderer.on("settings:toasts", (_e, on) => listener(on)),
  onLeave: (listener) => ipcRenderer.on("settings:leave", () => listener()),
});
