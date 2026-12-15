import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { check, Notice, secret } from "./contracts";
let child: ReturnType<typeof execFile> | undefined;
export function shutdown() {
  child?.kill();
}
export function helper(
  op: "key" | "probe" | "listen" | "speak",
  arg = "",
  input: string | Uint8Array = "",
) {
  check(!child, "Local helper busy");
  return new Promise<Buffer>((resolve, reject) => {
    child = execFile(
      "/usr/bin/python3",
      ["-I", join(__dirname, "../src/local.py"), op, arg],
      {
        env: {
          PATH: "/usr/bin:/bin",
          LANG: "C.UTF-8",
          DISPLAY: process.env.DISPLAY,
          XAUTHORITY: process.env.XAUTHORITY,
          HOME: process.env.HOME,
          OPENBLAS_NUM_THREADS: "1",
          OMP_NUM_THREADS: "1",
        },
        timeout: op === "key" ? 120000 : 60000,
        maxBuffer: 12000000,
        encoding: "buffer",
      },
      (error, data) => {
        child = undefined;
        if (error)
          reject(
            new Notice("Local helper failed. Check installed dependencies."),
          );
        else resolve(data);
      },
    );
    child.stdin?.on("error", () => {}).end(input);
  });
}
export async function probe() {
  try {
    return JSON.parse(String(await helper("probe"))) as {
      voices: string[];
      vosk: boolean;
      tkinter: boolean;
    };
  } catch {
    return { voices: [] as string[], vosk: false, tkinter: false };
  }
}
export interface SpeechRecognitionAdapter {
  recognize(audio: Uint8Array, language: string): Promise<string>;
}
export interface SpeechSynthesisAdapter {
  synthesize(text: string, language: string): Promise<Uint8Array>;
}
export class LocalVoice
  implements SpeechRecognitionAdapter, SpeechSynthesisAdapter
{
  constructor(
    private deps: Awaited<ReturnType<typeof probe>>,
    private root: string,
  ) {}
  status(language: string) {
    const lang = language === "Somali" ? "so" : "en";
    const model = join(this.root, "vosk-" + lang);
    return {
      ...this.deps,
      lang,
      model,
      synthesis: this.deps.voices.includes(lang),
      recognition: this.deps.vosk && existsSync(join(model, "am", "final.mdl")),
    };
  }
  async synthesize(text: string, language: string) {
    const d = this.status(language);
    check(
      d.synthesis && !secret.test(text),
      "Voice unavailable or sensitive text",
    );
    const wav = await helper("speak", d.lang, text);
    check(wav.toString("ascii", 0, 4) === "RIFF", "No audio");
    return new Uint8Array(wav);
  }
  async recognize(audio: Uint8Array, language: string) {
    const d = this.status(language);
    check(d.recognition, "Vosk or model missing");
    const text = String(await helper("listen", d.model, audio)).trim();
    check(
      text && !secret.test(text) && text.length <= 4000,
      "No usable transcript",
    );
    return text;
  }
}
