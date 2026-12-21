"""Rebuild a private Debian candidate and verify the actual data tar stream."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile

name = "ai-personal-assistant"
pkg = json.loads(Path("package.json").read_text())
runtime = Path("node_modules/electron/dist")
version = pkg["version"] + "-1"
if (runtime / "version").read_text().strip() != pkg["dependencies"]["electron"]:
    raise ValueError("Electron version mismatch")
with (runtime / "electron").open("rb") as binary:
    header = binary.read(20)
if header[:5] != b"\x7fELF\x02" or header[18:] != b"\x3e\x00":
    raise ValueError("Expected ELF64")
release = Path("release")
release.mkdir(exist_ok=True)
out = release / f"{name}_{version}_amd64.deb"
meta = json.loads(Path("dist/build-meta.json").read_text())
deps = set()
for bundle in meta:
    for src in bundle["inputs"]:
        parts = Path(src).parts
        if "node_modules" in parts:
            i = len(parts) - parts[::-1].index("node_modules")
            deps.add(Path(*parts[:i + (2 if parts[i].startswith("@") else 1)]))
notices = ["Private application. Third-party notices follow. Electron and Chromium notices are in /opt/" + name + "."]
for directory in sorted(deps):
    info = json.loads((directory / "package.json").read_text())
    licenses = sorted(f for f in directory.iterdir() if f.name.lower().startswith(("license", "copying", "notice")))
    if not licenses or info["license"] not in ("MIT", "ISC"):
        raise ValueError("Review license " + str(directory))
    notices.append(f"{info['name']} {info['version']} ({info['license']})")
    notices.extend(f.read_text() for f in licenses)

def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

with tempfile.TemporaryDirectory(prefix="atlas-package-") as tmp:
    root = Path(tmp) / "root"
    opt = root / "opt" / name
    app = opt / "resources/app"
    doc = root / "usr/share/doc" / name
    for d in (root / "DEBIAN", root / "usr/bin", root / "usr/share/applications",
              opt / "locales", app / "dist", app / "src", doc):
        d.mkdir(parents=True, exist_ok=True)
    def copy(src, dest):
        if src.is_symlink() or not src.is_file():
            raise ValueError(src)
        shutil.copyfile(src, dest)
    for f in ("electron", "chrome_crashpad_handler", "icudtl.dat", "resources.pak",
              "chrome_100_percent.pak", "chrome_200_percent.pak", "libffmpeg.so",
              "libvk_swiftshader.so", "libvulkan.so.1", "snapshot_blob.bin",
              "v8_context_snapshot.bin", "vk_swiftshader_icd.json", "LICENSE",
              "LICENSES.chromium.html", "version"):
        copy(runtime / f, opt / f)
    for src in (runtime / "locales").glob("*.pak"):
        copy(src, opt / "locales" / src.name)
    for f in ["dist/index.html", *(k for bundle in meta for k in bundle["outputs"]),
              "src/extract.py", "src/local.py"]:
        if Path(f).parent not in (Path("dist"), Path("src")):
            raise ValueError(f)
        copy(Path(f), app / f)
    (app / "package.json").write_text(json.dumps({k: pkg[k] for k in ("name","version","main","private")}))
    (doc / "copyright").write_text("\n\n".join(notices))
    launcher = root / "usr/bin" / name
    launcher.write_text("""#!/bin/sh
unset ELECTRON_RUN_AS_NODE NODE_OPTIONS ELECTRON_DISABLE_SECURITY_WARNINGS
exec /opt/ai-personal-assistant/electron
""")
    desktop = root / "usr/share/applications" / (name + ".desktop")
    desktop.write_text("""[Desktop Entry]
Type=Application
Name=Atlas AI Personal Assistant
Exec=/usr/bin/ai-personal-assistant
Terminal=false
Categories=Office;
Comment=Local conversations, research and productivity
""")
    subprocess.run(["desktop-file-validate", desktop], check=True)
    control = root / "DEBIAN/control"
    control.write_text(f"""Package: {name}
Version: {version}
Architecture: amd64
Section: utils
Priority: optional
Maintainer: Atlas Private Builds <build@localhost.invalid>
Depends: python3 (>= 3.11), libpoppler-glib8, libc6 (>= 2.34), libstdc++6, libgcc-s1, libatomic1, libglib2.0-0t64 | libglib2.0-0, libnspr4, libnss3, libatk1.0-0t64 | libatk1.0-0, libatk-bridge2.0-0t64 | libatk-bridge2.0-0, libcups2t64 | libcups2, libdbus-1-3, libcairo2, libgtk-3-0t64 | libgtk-3-0, libpango-1.0-0, libx11-6, libxcomposite1, libxdamage1, libxext6, libxfixes3, libxrandr2, libgbm1, libexpat1, libxcb1, libxkbcommon0, libudev1, libasound2t64 | libasound2, libatspi2.0-0t64 | libatspi2.0-0, ca-certificates
Recommends: python3-tk, libespeak-ng1, libsecret-1-0, xdg-utils
Description: Atlas local-first personal assistant
 Private desktop application with strict free provider controls.
""")
    executables = {opt / "electron", opt / "chrome_crashpad_handler", launcher}
    files = {}
    epoch = 1704067200
    for path in [root, *root.rglob("*")]:
        path.chmod(0o755 if path.is_dir() or path in executables else 0o644)
        os.utime(path, (epoch, epoch))
        if path.is_file() and path != control:
            files["./" + str(path.relative_to(root))] = sha(path)
    temp = Path(tmp) / "candidate.deb"
    subprocess.run(["dpkg-deb","--root-owner-group","--threads-max=1","-Zzstd","-z5","--build",root,temp],
                   env={**os.environ,"SOURCE_DATE_EPOCH":str(epoch),"LC_ALL":"C"},check=True)
    with subprocess.Popen(["dpkg-deb","--fsys-tarfile",temp],stdout=subprocess.PIPE) as proc:
        with tarfile.open(fileobj=proc.stdout, mode="r|") as archive:
            for entry in archive:
                if entry.uid or entry.gid or entry.mode & 0o7022 or not (entry.isdir() or entry.isfile()):
                    raise ValueError("Invalid archive permissions or type")
                if entry.isfile():
                    if entry.mode != (0o755 if root / entry.name in executables else 0o644):
                        raise ValueError(entry.name)
                    if files.pop(entry.name) != hashlib.file_digest(archive.extractfile(entry),"sha256").hexdigest():
                        raise ValueError("Payload digest mismatch")
        proc.stdout.read()
        if proc.wait() or files:
            raise ValueError("Incomplete package")
    shutil.copyfile(temp,out)
    checksum = sha(out) + "  " + out.name + "\n"
    Path(str(out)+".sha256").write_text(checksum)
    print(len(deps),"bundled JavaScript dependencies reviewed")
    print(checksum)
