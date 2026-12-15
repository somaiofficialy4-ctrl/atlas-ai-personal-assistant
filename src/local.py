"""Isolated, fixed-operation desktop helpers. Only stdin carries user content."""
import sys

action = sys.argv[1]
if action == "key":
    import tkinter as tk
    from tkinter.simpledialog import askstring
    # Avoid Tk loading per-user Python startup files.
    class KeyWindow(tk.Tk):
        def readprofile(self, *args):
            pass

    root = KeyWindow()
    root.withdraw()
    value = askstring("Secure key entry", sys.argv[2], show="*", parent=root)
    if value:
        sys.stdout.write(value)
elif action == "listen":
    import json
    import vosk
    model = vosk.Model(sys.argv[2])
    recognizer = vosk.KaldiRecognizer(model, 16000)
    raw = sys.stdin.buffer.read(1920000)
    recognizer.AcceptWaveform(raw)
    sys.stdout.write(json.loads(recognizer.FinalResult())["text"])
else:
    import ctypes as c
    import importlib.util
    import io
    import wave
    import json
    voices = []
    try:
        engine = c.CDLL("libespeak-ng.so.1")
        rate = engine.espeak_Initialize(2, 0, None, 0)
        if rate > 0:
            voices = [lang for lang in ("so", "en")
                      if engine.espeak_SetVoiceByName(lang.encode()) == 0]
    except OSError:
        pass
    if action == "probe":
        print(json.dumps(dict(voices=voices, vosk=bool(importlib.util.find_spec("vosk")),
                              tkinter=bool(importlib.util.find_spec("tkinter")))))
    elif action == "speak" and sys.argv[2] in voices:
        engine.espeak_SetVoiceByName(sys.argv[2].encode())
        samples = bytearray()

        @c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
        def collect(data, count, events):
            if data and count:
                samples.extend(c.string_at(data, count * 2))
            return int(len(samples) > 10000000)

        engine.espeak_SetSynthCallback(collect)
        text = sys.stdin.buffer.read(6000) + b'\0'
        if engine.espeak_Synth(text, len(text), 0, 1, 0, 1, None, None) or not samples:
            sys.exit(1)
        output = io.BytesIO()
        with wave.open(output, "wb") as wav:
            wav.setparams((1, 2, rate, 0, "NONE", ""))
            wav.writeframes(samples)
        sys.stdout.buffer.write(output.getvalue())
