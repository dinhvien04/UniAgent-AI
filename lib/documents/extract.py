"""Local-only extraction helper; input bytes on stdin, bounded JSON on stdout.
Never use this as an untrusted multi-tenant server or as a PDF sandbox.
"""
import io
import json
import re
import resource
import stat
import subprocess
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET

MAX_FILE = 10 * 1024 * 1024
MAX_XML = 4 * 1024 * 1024
MAX_TOTAL = 32 * 1024 * 1024
MAX_TEXT = 200_000
MAX_BLOCKS = 4000
MAX_PAGES = 100
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class Rejected(Exception):
    pass


def require(condition, code):
    if not condition:
        raise Rejected(code)


def limits():
    # Inherited by Poppler subprocesses. Hard wall timeout is also enforced.
    for kind, limit in [(resource.RLIMIT_AS, 512 * 1024 * 1024),
                        (resource.RLIMIT_CPU, 12),
                        (resource.RLIMIT_FSIZE, 4 * 1024 * 1024),
                        (resource.RLIMIT_CORE, 0)]:
        _, hard = resource.getrlimit(kind)
        bound = limit if hard == resource.RLIM_INFINITY else min(limit, hard)
        resource.setrlimit(kind, (bound, bound))


def xml(raw):
    require(len(raw) <= MAX_XML, "DOCUMENT_LIMIT")
    # UTF-8 only; block DTD/entities before parsing, including encoded variants.
    source = raw.decode("utf-8-sig", errors="strict")
    require("\x00" not in source and not re.search(r"<!\s*(?:DOCTYPE|ENTITY)", source, re.I), "UNSAFE_DOCUMENT")
    return ET.fromstring(source)


def docx(data):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        members = archive.infolist()
        require(0 < len(members) <= 256, "DOCUMENT_LIMIT")
        names = set()
        total = 0
        for member in members:
            name = member.filename
            folded = name.casefold()
            require(name and not name.startswith("/") and "\\" not in name
                    and ":" not in name and not any(s in ("..", ".") for s in name.split("/"))
                    and folded not in names and not stat.S_ISLNK(member.external_attr >> 16)
                    and not member.flag_bits & 1, "UNSAFE_DOCUMENT")
            names.add(folded)
            total += member.file_size
            require(total <= MAX_TOTAL and member.file_size <= MAX_TOTAL
                    and (member.file_size <= 1_000_000 or member.file_size <= max(1, member.compress_size) * 200),
                    "DOCUMENT_LIMIT")
            require(not re.search(r"(?:^|/)(?:vbaproject\.bin|embeddings|activex)(?:/|$)", folded),
                    "UNSAFE_DOCUMENT")
        require("[content_types].xml" in names and "word/document.xml" in names, "INVALID_DOCUMENT")
        def read(name):
            info = archive.getinfo(name)
            require(info.file_size <= MAX_XML, "DOCUMENT_LIMIT")
            with archive.open(info) as entry:
                raw = entry.read(MAX_XML + 1)
            require(len(raw) <= MAX_XML and len(raw) == info.file_size, "DOCUMENT_LIMIT")
            return raw
        types = xml(read("[Content_Types].xml"))
        require(any(e.get("PartName") == "/word/document.xml"
                    and e.get("ContentType") == "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"
                    for e in types), "UNSAFE_DOCUMENT")
        root = xml(read("word/document.xml"))
        body = root.find(W + "body")
        require(root.tag == W + "document" and body is not None, "INVALID_DOCUMENT")
        blocks = []
        # Only main-body paragraphs; do not open relationships, links or objects.
        # Skip deleted/embedded text, nested textboxes and field instructions.
        def paragraph_text(p):
            parts = []
            def walk(node, depth=0):
                require(depth <= 64, "DOCUMENT_LIMIT")
                if node.tag in {W + s for s in ("del", "drawing", "object", "pict", "txbxContent", "instrText", "fldSimple")}:
                    return
                if node.tag == W + "t":
                    parts.append(node.text or "")
                elif node.tag == W + "tab":
                    parts.append("\t")
                elif node.tag in (W + "br", W + "cr"):
                    parts.append("\n")
                elif node.tag != W + "p" or depth == 0:
                    for child in node:
                        walk(child, depth + 1)
            walk(p)
            return "".join(parts)
        def paragraphs(node, depth=0):
            require(depth <= 64, "DOCUMENT_LIMIT")
            if node.tag == W + "p":
                yield node
            elif node.tag in {W + s for s in ("body", "tbl", "tr", "tc", "sdt", "sdtContent", "ins")}:
                for child in node:
                    yield from paragraphs(child, depth + 1)
        for index, paragraph in enumerate(paragraphs(body), 1):
            require(index <= MAX_BLOCKS, "DOCUMENT_LIMIT")
            value = paragraph_text(paragraph).strip()
            if value:
                blocks.append({"location": {"paragraph": index}, "text": value})
        return blocks


def poppler(binary, args, data):
    # Use stdin and an anonymous, private temporary file for bounded output.
    # No shell, URLs, caller-selected filenames, inherited secrets or stderr.
    with tempfile.TemporaryFile() as output:
        try:
            result = subprocess.run([binary, *args], input=data, stdout=output,
                                    stderr=subprocess.DEVNULL, timeout=6, check=False)
        except FileNotFoundError:
            raise Rejected("EXTRACTOR_UNAVAILABLE") from None
        except subprocess.TimeoutExpired:
            raise Rejected("DOCUMENT_TIMEOUT") from None
        require(result.returncode == 0, "INVALID_DOCUMENT")
        output.seek(0)
        raw = output.read(MAX_XML + 1)
        require(len(raw) <= MAX_XML, "DOCUMENT_LIMIT")
        return raw.decode("utf-8", errors="strict")


def pdf(data):
    info = poppler("pdfinfo", ["-"], data)
    encrypted = re.findall(r"^Encrypted:[ \t]+(\S+)", info, re.M)
    pages = re.findall(r"^Pages:[ \t]+(\d+)[ \t]*$", info, re.M)
    require(encrypted == ["no"] and len(pages) == 1, "UNSAFE_DOCUMENT")
    count = int(pages[0])
    require(0 < count <= MAX_PAGES, "DOCUMENT_LIMIT")
    content = poppler("pdftotext", ["-enc", "UTF-8", "-f", "1", "-l", str(count), "-", "-"], data)
    chunks = content.split("\f")
    require(len(chunks) == count + 1 and not chunks[-1].strip(), "INVALID_DOCUMENT")
    return [{"location": {"page": i}, "text": value.strip()}
            for i, value in enumerate(chunks[:-1], 1) if value.strip()]


def main():
    try:
        limits()
        data = sys.stdin.buffer.read(MAX_FILE + 1)
        require(0 < len(data) <= MAX_FILE, "DOCUMENT_LIMIT")
        kind = sys.argv[1] if len(sys.argv) == 2 else ""
        require(kind in ("pdf", "docx"), "INVALID_DOCUMENT")
        require(data.startswith(b"%PDF-" if kind == "pdf" else b"PK\x03\x04"), "INVALID_DOCUMENT")
        blocks = pdf(data) if kind == "pdf" else docx(data)
        require(blocks, "NO_EXTRACTABLE_TEXT")
        require(sum(len(b["text"]) for b in blocks) <= MAX_TEXT, "DOCUMENT_LIMIT")
        print(json.dumps({"blocks": blocks}, ensure_ascii=True))
    except Rejected as exc:
        print(json.dumps({"error": str(exc)}))
    except (Exception, MemoryError):
        print('{"error":"INVALID_DOCUMENT"}')


if __name__ == "__main__":
    main()
