"""Bounded text extraction. No paths, URLs or commands from input."""
import sys, io, resource, re
resource.setrlimit(resource.RLIMIT_AS, (256 << 20, 256 << 20))
resource.setrlimit(resource.RLIMIT_CPU, (5, 5))
raw = sys.stdin.buffer.read(5 << 20)
kind = sys.argv[1]
if kind == "html":
    from html.parser import HTMLParser

    class Reader(HTMLParser):
        hidden = 0
        def handle_starttag(self, tag, attrs):
            if tag in ("script", "style", "template"):
                self.hidden += 1
        def handle_endtag(self, tag):
            if tag in ("script", "style", "template"):
                self.hidden = max(0, self.hidden - 1)
        def handle_data(self, data):
            if not self.hidden:
                print(data.strip())
    Reader().feed(raw.decode("utf8", "replace"))
elif kind in ("docx", "pptx", "xlsx"):
    from zipfile import ZipFile
    from xml.etree import ElementTree as ET
    patterns = {"docx": "word/document.xml", "pptx": "ppt/slides/slide[0-9]+.xml",
                "xlsx": "xl/(sharedStrings|worksheets/sheet[0-9]+).xml"}
    with ZipFile(io.BytesIO(raw)) as archive:
        files = [f for f in archive.infolist() if re.fullmatch(patterns[kind], f.filename)]
        if not files or len(files) > 100 or sum(f.file_size for f in files) > 8000000:
            raise ValueError()
        strings = []
        def order(f):
            match = re.search(r"([0-9]+)\.xml$", f.filename)
            return (f.filename != "xl/sharedStrings.xml",
                    int(match.group(1)) if match else 0,
                    f.filename)
        for f in sorted(files, key=order):
            data = archive.read(f)
            if b"<!DOCTYPE" in data or b"\0" in data:
                raise ValueError()
            root = ET.fromstring(data)
            if f.filename == "xl/sharedStrings.xml":
                strings = ["".join(n.itertext()) for n in root.findall(".//{*}si")]
            elif kind == "xlsx":
                for row in root.iterfind(".//{*}row"):
                    for cell in row.findall("{*}c"):
                        value = cell.findtext("{*}v")
                        if cell.get("t") == "s":
                            if value is None or not re.fullmatch(r"[0-9]+", value):
                                raise ValueError("Invalid shared string index")
                            index = int(value)
                            if index >= len(strings):
                                raise ValueError("Shared string index out of range")
                            value = strings[index]
                        print(value or "".join(cell.itertext()), end=" ")
                    print()
            else:
                for p in root.iterfind(".//{*}p"):
                    print("".join(p.itertext()))
elif kind == "pdf":
    import ctypes as c
    lib = c.CDLL("libpoppler-glib.so.8")
    ptr = c.c_void_p
    def bind(name, result, *args):
        fn = getattr(lib, name)
        fn.argtypes, fn.restype = args, result
        return fn
    create = bind("poppler_document_new_from_data", ptr, c.c_char_p, c.c_int, ptr, ptr)
    doc = create(raw, len(raw), None, None)
    if not doc:
        raise ValueError()
    page = bind("poppler_document_get_page", ptr, ptr, c.c_int)
    text = bind("poppler_page_get_text", c.c_char_p, ptr)
    count = bind("poppler_document_get_n_pages", c.c_int, ptr)(doc)
    if count > 100:
        raise ValueError()
    for i in range(count):
        p = page(doc, i)
        if p:
            print((text(p) or b"").decode())
elif kind in ("txt", "md"):
    print(raw.decode("utf-8-sig"))
else:
    raise ValueError("Unsupported document type")
