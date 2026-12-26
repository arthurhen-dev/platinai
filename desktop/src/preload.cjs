const { contextBridge, ipcRenderer } = require("electron");

const listen = (channel, listener) => {
  const handler = (_event, value) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld("platify", {
  state: () => ipcRenderer.invoke("overlay:state"),
  onState: (listener) => listen("overlay:state", listener),
  onStep: (listener) => listen("overlay:step", () => listener()),
  onUnlock: (listener) => listen("overlay:unlock", listener),
  unlocks: (list) => ipcRenderer.send("overlay:unlocks", list),
  pin: () => ipcRenderer.send("overlay:pin"),
  /** O lugar e o tamanho escolhidos para a conquista fixada, ou null para desistir. */
  placed: (chosen) => ipcRenderer.send("overlay:placed", chosen),
  hide: () => ipcRenderer.send("overlay:hide"),
  settings: () => ipcRenderer.send("overlay:settings"),
  retry: () => ipcRenderer.send("overlay:retry"),
  login: () => ipcRenderer.send("overlay:login"),
});
