import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  safeStorage,
  session,
} from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdtempSync, statSync, statfsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { command, Notice, check } from "./contracts";
import { policy } from "./providers";
import { Service } from "./service";
import { Store } from "./store";
import { helper, probe, LocalVoice, shutdown } from "./localVoice";
import type { Reply } from "./bridge";
process.umask(0o077);
app.enableSandbox();
const smoke = process.argv.includes("--assistant-smoke");
const root = smoke
  ? mkdtempSync(join(tmpdir(), "assistant-smoke-"))
  : app.getPath("userData");
if (smoke) {
  app.setPath("userData", root);
  app.setPath("sessionData", root);
}
const page = pathToFileURL(join(__dirname, "index.html")).href;
const file = join(root, "assistant.sqlite");
let service: Service | undefined;
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(start)
    .catch(() => {
      console.error("Secure startup failed");
      if (!smoke)
        dialog.showErrorBox(
          "Cannot start",
          "Check database compatibility, disk space and permissions.",
        );
      app.exit(1);
    });
let waitingToQuit = false;
app.on("before-quit", (event) => {
  shutdown();
  if (!service?.active) return;

  event.preventDefault();
  if (waitingToQuit) return;

  waitingToQuit = true;
  service.active.abort();

  const timer = setInterval(() => {
    if (!service?.active) {
      clearInterval(timer);
      waitingToQuit = false;
      app.quit();
    }
  }, 50);
});
app.on("will-quit", () => {
  service?.store.db.close();
});
app.on("quit", () => {
  if (smoke) rmSync(root, { recursive: true, force: true });
});
app.on("window-all-closed", () => app.quit());
async function start() {
  const store = new Store(file);
  const vault = {
    available: () =>
      !smoke &&
      safeStorage.isEncryptionAvailable() &&
      ["gnome_libsecret", "kwallet", "kwallet5", "kwallet6"].includes(
        safeStorage.getSelectedStorageBackend(),
      ),
    encryptString: (s: string) => safeStorage.encryptString(s),
    decryptString: (b: Buffer) => safeStorage.decryptString(b),
  };
  const core = (service = new Service(
    store,
    vault,
    smoke
      ? () => ({
          discover: async () => ["fixture"],
          stream: async (_, signal, emit) => {
            signal.throwIfAborted();
            emit("Synthetic reply streamed to the renderer");
            await new Promise((resolve) => setTimeout(resolve, 180));
            return 3;
          },
        })
      : undefined,
  ));
  const voice = new LocalVoice(await probe(), root);
  const win = new BrowserWindow({
    width: 1160,
    height: 800,
    minWidth: 660,
    minHeight: 540,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: false,
      webviewTag: false,
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e) => e.preventDefault());
  wc.on("will-attach-webview", (e) => e.preventDefault());
  const ses = session.defaultSession;
  ses.on("will-download", (e) => e.preventDefault());
  let grant = 0,
    authorizing = false;
  ses.setPermissionCheckHandler(
    (w, p) => w === wc && p === "media" && grant > Date.now(),
  );
  ses.setPermissionRequestHandler((w, p, cb, d) => {
    const ok =
      w === wc &&
      wc.getURL() === page &&
      p === "media" &&
      d.isMainFrame &&
      "mediaTypes" in d &&
      d.mediaTypes?.join() === "audio" &&
      grant > Date.now();
    grant = 0;
    cb(!!ok);
  });
  ipcMain.handle("assistant", async (e, input): Promise<Reply> => {
    try {
      check(
        e.sender === wc &&
          e.senderFrame === wc.mainFrame &&
          e.senderFrame.url === page,
        "Forbidden",
      );
      const parsed = command.safeParse(input);
      check(parsed.success, "Invalid input. Check length and required fields.");
      const a = parsed.data;
      check(!authorizing || a.op === "read", "A confirmation is open");
      if (a.op === "send" && !smoke) {
        const c = store.config;
        policy(c);
        authorizing = true;
        try {
          const answer = await dialog.showMessageBox(win, {
            type: "question",
            buttons: ["Cancel", "Send"],
            cancelId: 0,
            defaultId: 0,
            message:
              "Send to " + c.provider + " / " + c.model + " " + c.url + "?",
            detail:
              "Includes your prompt, recent chat, language and instructions" +
              (store.prefs.personalize
                ? ", profile and matching memories"
                : "") +
              ". Confirm this route is still free with billing and paid fallback disabled." +
              (a.retry ? " This replaces the latest answer." : ""),
          });
          check(answer.response === 1, "Send cancelled");
        } finally {
          authorizing = false;
        }
      }
      switch (a.op) {
        case "read":
          return {
            ok: true,
            value: {
              ...store.snapshot(a.query),
              secure: vault.available(),
              voice: voice.status(store.prefs.language),
              rss: process.memoryUsage().rss,
              free: statfsSync(root).bavail * statfsSync(root).bsize,
              size: statSync(file).size,
            },
          };
        case "microphone": {
          check(!smoke, "No microphone in smoke");
          const answer = await dialog.showMessageBox(win, {
            message:
              "Allow one audio recording for up to 60 seconds? Audio stays local.",
            buttons: ["Cancel", "Allow"],
            cancelId: 0,
            defaultId: 0,
          });
          check(answer.response === 1, "Permission denied");
          grant = Date.now() + 10000;
          break;
        }
        case "key": {
          check(
            vault.available() && !core.active,
            "Secure storage unavailable or busy",
          );
          const c = store.config;
          const key = String(await helper("key", c.provider + " " + c.url));
          check(
            JSON.stringify(c) === JSON.stringify(store.config) && !core.active,
            "Configuration changed",
          );
          if (key) core.key(key);
          break;
        }
        case "listen":
          return {
            ok: true,
            value: await voice.recognize(a.audio, store.prefs.language),
          };
        case "speak":
          return {
            ok: true,
            value: await voice.synthesize(a.text, store.prefs.language),
          };
        default:
          return {
            ok: true,
            value: await core.execute(a, (s) => {
              if (!wc.isDestroyed()) wc.send("delta", s);
            }),
          };
      }
      return { ok: true, value: undefined };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Notice
            ? err.message
            : "Operation failed safely. Check local dependencies and storage.",
      };
    }
  });
  await win.loadURL(page);
  if (smoke) {
    const { runSmoke } = await import("../tests/desktop");
    try {
      await runSmoke(wc);
      console.log("Desktop smoke passed");
      app.quit();
    } catch {
      console.error("Desktop smoke failed");
      app.exit(1);
    }
  }
}
