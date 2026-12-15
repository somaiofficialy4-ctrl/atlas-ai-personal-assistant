import type { Board } from "./work";
import type { Command } from "./contracts";
import type { Store } from "./store";
import type { LocalVoice } from "./localVoice";
export type State = ReturnType<Store["snapshot"]> & {
  productivity: { open: number; late: number };
  secure: boolean;
  voice: ReturnType<LocalVoice["status"]>;
  rss: number;
  free: number;
  size: number;
};
export type Value =
  Board | State | number | string | string[] | Uint8Array | void;
export type Reply = { ok: true; value: Value } | { ok: false; error: string };
export interface Bridge {
  call: (cmd: Command) => Promise<Reply>;
  subscribe: (fn: (s: string) => void) => () => void;
}
declare global {
  interface Window {
    assistant: Bridge;
  }
}
