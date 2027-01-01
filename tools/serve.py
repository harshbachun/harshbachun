"""Local preview server for site/ with caching off, so edits show on reload,
plus the text editor at /edit/ (page: tools/text_editor.html).

Usage: python tools/serve.py [port]   (default 8781)

The editor changes site/content/*.json and rebuilds the pages, on this computer
only: it never commits or pushes. Each save first keeps the old files in
private/text-history/ (never pushed), which "Undo last save" restores.
"""
import datetime as dt
import functools
import hashlib
import http.server
import json
import pathlib
import re
import subprocess
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "site" / "content"
HISTORY = ROOT / "private" / "text-history"
EDITOR = ROOT / "tools" / "text_editor.html"
NAMES = ("profile", "projects", "labels")
lock = threading.Lock()


class Refused(Exception):
    """A save that can't go ahead; the message is shown in the editor."""


def current():
    return {name: (CONTENT / f"{name}.json").read_bytes() for name in NAMES}


def version(files):
    return hashlib.sha256(b"\0".join(files[name] for name in NAMES)).hexdigest()


def put(files):
    for name, data in files.items():
        path = CONTENT / f"{name}.json"
        if path.read_bytes() == data:
            continue
        new = path.with_suffix(".json.new")
        new.write_bytes(data)
        new.replace(path)


def rebuild():
    """Build the site. Returns what went wrong, or an empty string."""
    done = subprocess.run([sys.executable, str(ROOT / "tools" / "build_site.py")], capture_output=True)
    if done.returncode == 0:
        return ""
    text = done.stderr.decode("utf-8", "replace").strip()
    if "Traceback" in text:
        text = text.splitlines()[-1]
    text = text.replace("Build stopped. Fix these first:", "Not applied. Fix this first:")
    return text or "The build stopped without saying why."


def put_and_build(files, old):
    put(files)
    problem = rebuild()
    if problem:
        put(old)
        rebuild()
        raise Refused(problem)


def tidy(value):
    """Trim texts, and keep to the site's plain hyphens."""
    if isinstance(value, str):
        return re.sub("[\u2013\u2014]", "-", value).strip()
    if isinstance(value, list):
        return [tidy(v) for v in value]
    if isinstance(value, dict):
        return {k: tidy(v) for k, v in value.items()}
    return value


def last_save():
    """The newest save that can be undone: only if nothing changed the files since."""
    saves = sorted(HISTORY.glob("*/after.txt"))
    if saves and saves[-1].read_text() == version(current()):
        return saves[-1].parent
    return None


def state():
    files = current()
    return {
        "version": version(files),
        "canUndo": last_save() is not None,
        "content": {name: json.loads(files[name]) for name in NAMES},
    }


def save(sent):
    old = current()
    if sent.get("version") != version(old):
        raise Refused("The texts were changed somewhere else since you opened this panel. Copy anything you want to keep, then reload it.")
    before = {name: json.loads(old[name]) for name in NAMES}
    after = tidy(sent["content"])
    same_shape = all(isinstance(after.get(n), dict) and after[n].keys() == before[n].keys() for n in NAMES) and (
        [p.get("slug") for p in after["projects"]["projects"]] == [p["slug"] for p in before["projects"]["projects"]])
    if not same_shape:
        raise Refused("That save doesn't match the site's content files, so nothing was changed.")
    files = {n: (json.dumps(after[n], ensure_ascii=False, indent=2) + "\n").encode() if after[n] != before[n] else old[n] for n in NAMES}
    if files == old:
        return
    put_and_build(files, old)
    folder = HISTORY / dt.datetime.now().strftime("%Y-%m-%d-%H%M%S-%f")
    folder.mkdir(parents=True)
    for name in NAMES:
        (folder / f"{name}.json").write_bytes(old[name])
    (folder / "after.txt").write_text(version(files))


def undo():
    folder = last_save()
    if not folder:
        raise Refused("There's no save to undo.")
    now = current()
    put_and_build({name: (folder / f"{name}.json").read_bytes() for name in NAMES}, now)
    for name in NAMES:  # keep the undone texts too, in case they're wanted back
        (folder / f"{name}.undone.json").write_bytes(now[name])
    (folder / "after.txt").rename(folder / "undone.txt")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def translate_path(self, path):
        # The 404 page links to the site's address on GitHub, /harshbachun/.
        return super().translate_path(re.sub(r"^/harshbachun(?=/)", "", path))

    def reply(self, code, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", f"{kind}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def local(self):
        """Only this computer's own address, so another website can't reach the editor."""
        return re.fullmatch(r"(localhost|127\.0\.0\.1)(:\d+)?", self.headers.get("Host", "")) is not None

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/edit", "/edit/", "/edit/content") and not self.local():
            self.reply(403, {"error": "Local only"})
        elif path == "/edit":
            self.send_response(302)
            self.send_header("Location", "/edit/")
            self.end_headers()
        elif path == "/edit/":
            self.reply(200, EDITOR.read_bytes(), "text/html")
        elif path == "/edit/content":
            with lock:
                self.reply(200, state())
        else:
            super().do_GET()

    def do_POST(self):
        # Browsers don't let other websites send this header here.
        if not self.local() or self.headers.get("X-Text-Editor") != "1":
            return self.reply(403, {"error": "Local only"})
        data = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        with lock:
            try:
                if self.path == "/edit/save":
                    save(json.loads(data))
                elif self.path == "/edit/undo":
                    undo()
                else:
                    return self.reply(404, {"error": "Not found"})
                self.reply(200, state())
            except Refused as problem:
                self.reply(409, {"error": str(problem)})
            except Exception as problem:
                self.reply(500, {"error": f"Nothing was saved: {problem!r}"})


class Server(http.server.ThreadingHTTPServer):
    # Python lets only 5 connections wait and refuses the rest, which made
    # scripts go missing when a page asked for everything at once.
    request_queue_size = 128


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8781
    handler = functools.partial(Handler, directory=str(ROOT / "site"))
    Server(("127.0.0.1", port), handler).serve_forever()
