import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./bridge";
const bridge: Bridge = {
  call: (cmd) => ipcRenderer.invoke("assistant", cmd),
  subscribe: (fn) => {
    const listener = (_: unknown, value: string) => fn(value);
    ipcRenderer.on("delta", listener);
    return () => {
      ipcRenderer.removeListener("delta", listener);
    };
  },
};
contextBridge.exposeInMainWorld("assistant", bridge);
