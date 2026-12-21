import { portable } from "./backup";
import { capture } from "./capture";
import { extract } from "./research";

import { Google, authorize } from "./google";

import { open, writeFile } from "node:fs/promises";
import { Work } from "./work";

import {
  app,
  Notification,
  shell,
  BrowserWindow,
  dialog,
  ipcMain,
  safeStorage,
  session,
} from "electron";
import { join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { constants, mkdtempSync, statSync, statfsSync, rmSync } from "node:fs";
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
let work: Work | undefined;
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
let shuttingDown = false;
let pendingApproval: AbortController | undefined;
app.on("before-quit", (event) => {
  shuttingDown = true;
  pendingApproval?.abort();
  shutdown();
  work?.active?.abort();
  if (!service?.active && !work?.active) return;

  event.preventDefault();
  if (waitingToQuit) return;

  waitingToQuit = true;
  service?.active?.abort();

  const timer = setInterval(() => {
    if (!service?.active && !work?.active) {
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
async function selectedFile(path: string, limit: number, signal: AbortSignal) {
  signal.throwIfAborted();
  const handle = await open(
    path,
    constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW,
  );
  try {
    const stat = await handle.stat();
    check(
      stat.isFile() && stat.size > 0 && stat.size <= limit,
      "Choose a regular file within the size limit",
    );
    const bytes = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < bytes.length) {
      signal.throwIfAborted();
      const { bytesRead } = await handle.read(
        bytes,
        offset,
        bytes.length - offset,
        offset,
      );
      check(bytesRead, "File changed during read");
      offset += bytesRead;
    }
    signal.throwIfAborted();
    return bytes;
  } finally {
    await handle.close();
  }
}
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
  const workspace = (work = new Work(store, async (message, detail, signal) => {
    if (smoke) return false;
    detail = detail.replace(
      /\p{Cf}/gu,
      (x) => "\\u{" + x.codePointAt(0)?.toString(16) + "}",
    );
    return (
      (
        await dialog.showMessageBox(win, {
          message,
          detail,
          signal,
          buttons: ["Cancel", "Approve"],
          cancelId: 0,
          defaultId: 0,
        })
      ).response === 1
    );
  }));
  const google = (workspace.google = new Google(store, vault));
  workspace.connect = async (permissions, signal) => {
    check(vault.available(), "Keyring unavailable");
    const file = (
      await dialog.showOpenDialog(win, {
        title: "Google Desktop OAuth JSON",
        properties: ["openFile"],
        filters: [{ name: "Client JSON", extensions: ["json"] }],
      })
    ).filePaths[0];
    check(
      file && extname(file).toLowerCase() === ".json",
      "Choose desktop client JSON",
    );
    signal.throwIfAborted();
    await google.connect(
      JSON.parse(String(await selectedFile(file, 16384, signal))).installed,
      permissions,
      signal,
      (client, scope, sig) =>
        authorize(client, scope, sig, (u) => shell.openExternal(u)),
    );
  };
  workspace.service = core;
  workspace.portable = async (mode, allow, signal) => {
    check(!smoke, "Unavailable");
    const filters = [{ name: "Atlas backup", extensions: ["atlas"] }];
    const path =
      mode === "backup"
        ? (
            await dialog.showSaveDialog(win, {
              filters,
              defaultPath: "backup.atlas",
            })
          ).filePath
        : (
            await dialog.showOpenDialog(win, {
              filters,
              properties: ["openFile"],
            })
          ).filePaths[0];
    check(path, "Cancelled");
    return portable(store, path, mode, allow, signal);
  };
  workspace.files = async (input, signal) => {
    check(!smoke, "Unavailable");
    if (input !== null) {
      const { filePath } = await dialog.showSaveDialog(win, {
        defaultPath: "document.md",
      });
      signal.throwIfAborted();
      check(
        filePath && /\.(txt|md)$/i.test(filePath),
        "Choose a new TXT or MD file",
      );
      await writeFile(filePath, input, { flag: "wx", mode: 0o600 });
      return "Exported";
    }
    const extensions = ["txt", "md", "pdf", "docx", "xlsx", "pptx"];
    const file = (
      await dialog.showOpenDialog(win, {
        properties: ["openFile"],
        filters: [{ name: "Document", extensions }],
      })
    ).filePaths[0];
    check(file, "Select a file up to 5 MiB");
    const kind = extname(file).slice(1).toLowerCase();
    check(extensions.includes(kind), "Unsupported document");
    return extract(kind, await selectedFile(file, 5242880, signal), signal);
  };
  if (!smoke)
    workspace.capture = (allow, signal, region) =>
      capture(win, allow, signal, region);
  const notify = (body: string) => {
    if (Notification.isSupported())
      new Notification({ title: "Atlas reminder", body }).show();
  };
  const tick = () => {
    if (
      shuttingDown ||
      win.isDestroyed() ||
      wc.isDestroyed() ||
      workspace.active ||
      authorizing ||
      core.active
    ) return;
    try {
      if (Notification.isSupported())
        for (const t of workspace.reminders(Date.now(), false)) {
          notify("Task #" + t.id + " needs attention");
          workspace.markReminder(t.id);
        }
      if (
        !workspace.active &&
        !authorizing &&
        !core.active &&
        store.rows(
          "SELECT 1 FROM schedules WHERE paused=0 AND next<=? LIMIT 1",
          Date.now(),
        ).length
      )
        void workspace
          .execute({ kind: "tick", now: Date.now() })
          .then(() => notify("Scheduled result available"))
          .catch(() => notify("Scheduled check did not finish. See history."));
    } catch {
      console.error("Local reminder unavailable");
    }
  };
  wc.on("render-process-gone", () => {
    shutdown();
    pendingApproval?.abort();
    workspace.active?.abort();
    core.active?.abort();
    grant = 0;
  });
  win.on("close", () => {
    pendingApproval?.abort();
    grant = 0;
    workspace.active?.abort();
    core.active?.abort();
  });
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
      check(!shuttingDown, "Shutting down");
      if (a.op === "stop" || (a.op === "work" && a.action.kind === "halt")) {
        shutdown();
        pendingApproval?.abort();
        grant = 0;
      }
      check(
        !workspace.active ||
          a.op === "work" ||
          a.op === "stop" ||
          a.op === "read",
        "Stop active work first",
      );
      check(
        !authorizing ||
          a.op === "read" ||
          a.op === "stop" ||
          (a.op === "work" && a.action.kind === "halt"),
        "A confirmation is open",
      );
      if (["delete", "forget", "eraseKey"].includes(a.op)) {
        authorizing = true;
        const ctl = (pendingApproval = new AbortController());
        try {
          check(!smoke, "Denied");
          const detail =
            "id" in a
              ? "Record #" + a.id
              : store.config.provider + " " + store.config.url;
          const answer = await dialog.showMessageBox(win, {
            message: "Confirm permanent removal · " + a.op,
            detail,
            signal: ctl.signal,
            buttons: ["Cancel", "Delete"],
            cancelId: 0,
            defaultId: 0,
          });
          ctl.signal.throwIfAborted();
          check(answer.response === 1, "Cancelled");
        } finally {
          pendingApproval = undefined;
          authorizing = false;
        }
      }
      if (a.op === "send" && !smoke) {
        const c = store.config;
        policy(c);
        authorizing = true;
        const approval = (pendingApproval = new AbortController());
        try {
          const answer = await dialog.showMessageBox(win, {
            signal: approval.signal,
            type: "question",
            buttons: ["Cancel", "Send"],
            cancelId: 0,
            defaultId: 0,
            message:
              "Send to " + c.provider + " / " + c.model + " " + c.url + "?",
            detail:
              "Chat #" +
              a.id +
              " · " +
              JSON.stringify(a.text) +
              "\nIncludes your prompt, recent chat, language and instructions" +
              (store.prefs.personalize
                ? ", profile and matching memories"
                : "") +
              ". Confirm this route is still free with billing and paid fallback disabled." +
              (a.retry ? " This replaces the latest answer." : ""),
          });
          approval.signal.throwIfAborted();
          check(!shuttingDown, "Shutting down");
          check(answer.response === 1, "Send cancelled");
        } finally {
          pendingApproval = undefined;
          authorizing = false;
        }
      }
      switch (a.op) {
        case "work":
          check(
            !core.active || ["list", "halt"].includes(a.action.kind),
            "Wait for provider",
          );
          return { ok: true, value: await workspace.execute(a.action) };
        case "read":
          return {
            ok: true,
            value: {
              ...store.snapshot(a.query),
              productivity: workspace.counts(),
              secure: vault.available(),
              voice: voice.status(store.prefs.language),
              rss: process.memoryUsage().rss,
              free: statfsSync(root).bavail * statfsSync(root).bsize,
              size: statSync(file).size,
            },
          };
        case "microphone": {
          authorizing = true;
          const approval = (pendingApproval = new AbortController());
          try {
            check(!smoke, "No microphone in smoke");
            const answer = await dialog.showMessageBox(win, {
              signal: approval.signal,
              message:
                "Allow one audio recording for up to 60 seconds? Audio stays local.",
              buttons: ["Cancel", "Allow"],
              cancelId: 0,
              defaultId: 0,
            });
            approval.signal.throwIfAborted();
            check(!shuttingDown, "Shutting down");
            check(answer.response === 1, "Permission denied");
            grant = Date.now() + 10000;
          } finally {
            pendingApproval = undefined;
            authorizing = false;
          }
          break;
        }
        case "key": {
          authorizing = true;
          const approval = (pendingApproval = new AbortController());
          try {
            check(
              vault.available() && !core.active,
              "Secure storage unavailable or busy",
            );
            const c = store.config;
            const key = String(await helper("key", c.provider + " " + c.url));
            approval.signal.throwIfAborted();
            check(!shuttingDown, "Shutting down");
            check(
              JSON.stringify(c) === JSON.stringify(store.config) &&
                !core.active,
              "Configuration changed",
            );
            if (key) core.key(key);
          } finally {
            pendingApproval = undefined;
            authorizing = false;
          }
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
  if (!smoke) {
    const timer = setInterval(tick, 30000);
    app.once("before-quit", () => clearInterval(timer));
    tick();
  }
  if (smoke) {
    const { runSmoke } = await import("../tests/desktop");
    try {
      await runSmoke(wc);
      store.run("UPDATE usage SET started=0");
      const pending = core.execute({
        op: "analysis",
        text: "Shutdown fixture",
      });
      check(core.active, "Smoke request missing");
      app.quit();
      await pending.then(
        () => {
          throw new Error();
        },
        (e) => {
          check(
            e instanceof Notice && e.message === "Stopped",
            "Shutdown failed",
          );
        },
      );
      check(
        store.rows("SELECT 1 FROM usage WHERE status='Stopped'").length,
        "Shutdown state missing",
      );
      console.log("Desktop smoke passed");
    } catch {
      console.error("Desktop smoke failed");
      app.exit(1);
    }
  }
}
