import { crop, type Region } from "./region";
import { desktopCapturer, screen, BrowserWindow } from "electron";
import type { Allow } from "./agents";
import { check } from "./contracts";
export async function capture(
  win: BrowserWindow,
  allow: Allow,
  signal: AbortSignal,
  region: Region = "Display",
) {
  const displays = screen.getAllDisplays();
  check(
    displays.length === 1 && process.env.XDG_SESSION_TYPE === "x11",
    "Capture requires one X11 display. Other configurations unsupported.",
  );
  const d = displays[0];
  await allow(
    "Capture display once and review " + region + " locally?",
    JSON.stringify({ display: d.id, bounds: d.bounds }) +
      " · hide private information first. Only brightness statistics can be sent for separate AI review.",
  );
  check(
    screen.getAllDisplays().length === 1 &&
      screen.getPrimaryDisplay().id === d.id,
    "Display changed",
  );
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: 960, height: 600 },
  });
  signal.throwIfAborted();
  check(
    sources.length === 1 &&
      (!sources[0].display_id || sources[0].display_id === String(d.id)) &&
      !sources[0].thumbnail.isEmpty(),
    "No matching display",
  );
  const original = sources[0].thumbnail;
  const image = original.crop(crop(original.getSize(), region));
  const pixels = image.toBitmap();
  let sum = 0,
    sum2 = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const y =
      (pixels[i] * 0.0722 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.2126) /
      255;
    sum += y;
    sum2 += y * y;
  }
  const n = pixels.length / 4,
    mean = sum / n;
  const result =
    "Mean brightness " +
    Math.round(mean * 100) +
    "% · RMS contrast " +
    Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(3) +
    " (" +
    region +
    ", no OCR)";
  const preview = new BrowserWindow({
    parent: win,
    modal: true,
    width: 980,
    height: 680,
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false,
    },
  });
  preview.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  preview.webContents.on("will-navigate", (e) => e.preventDefault());
  let cancelled = false;
  preview.webContents.on("before-input-event", (_, input) => {
    if (input.key === "Escape") {
      cancelled = true;
      preview.destroy();
    }
  });
  const close = () => {
    if (!preview.isDestroyed()) preview.destroy();
  };
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", close, { once: true });
    await preview.loadURL(
      "data:text/html;charset=utf-8," +
        encodeURIComponent(
          `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:"><title>Local screenshot · Escape cancels, close to continue</title><p>${result}</p><p>Escape cancels. Close to continue.</p><img src="${image.toDataURL()}">`,
        ),
    );
    if (!preview.isDestroyed())
      await new Promise<void>((resolve) =>
        preview.once("closed", () => resolve()),
      );
    signal.throwIfAborted();
    check(!cancelled, "Screen review cancelled");
    return result;
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}
