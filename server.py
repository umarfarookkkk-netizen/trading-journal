"""Trade Journal. Run with Python 3.10+ on a personal computer.

Serve the same interface as the Pages demo, using SQLite for storage here.
"""
import json
import re
import sqlite3
import sys
import webbrowser
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from wsgiref.simple_server import make_server

BASE = Path(__file__).resolve().parent
DB = BASE / "journal.sqlite3"
FIELDS = ("id", "closed", "symbol", "side", "qty", "entry", "exit", "point",
          "fees", "risk", "strategy", "plan", "mood", "notes", "image")
JOURNALS = ("sample", "USD", "INR")
FILES = {"index.html", "app.js", "analytics.js", "sample.js", "charts.js",
         "storage.js", "style.css"}
MIME = {".js": "text/javascript", ".css": "text/css", ".html": "text/html"}
HOST = "127.0.0.1"
PORT = 8765


class Conflict(Exception):
    """Another tab has already saved a newer revision."""


def initialize():
    with sqlite3.connect(DB) as db:
        db.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))


def validate(t):
    """Reject invalid inputs before starting a write transaction."""
    if not isinstance(t, dict) or set(t) != set(FIELDS):
        raise ValueError("Unexpected fields")
    for key in ("id", "closed", "symbol", "side", "strategy", "plan", "mood", "notes", "image"):
        if not isinstance(t[key], str):
            raise ValueError("Expected text")
    if not re.fullmatch(r"[\w-]{1,90}", t["id"]):
        raise ValueError("Invalid trade id")
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9./_-]{0,19}", t["symbol"]):
        raise ValueError("Invalid symbol")
    dt = datetime.strptime(t["closed"], "%Y-%m-%dT%H:%M")
    if not 1900 <= dt.year <= 2100 or dt.isoformat(timespec="minutes") != t["closed"]:
        raise ValueError("Invalid closing time")
    if t["side"] not in ("Long","Short") or t["plan"] not in ("Followed","Broken","Unrated"):
        raise ValueError("Invalid direction or plan")
    if t["mood"] not in ("Unrated","Calm","Focused","Rushed","Frustrated","Anxious","Confident"):
        raise ValueError("Invalid mindset")
    if not t["strategy"].strip() or len(t["strategy"]) > 40 or len(t["notes"]) > 2000:
        raise ValueError("Invalid strategy or notes")
    if t["image"] and (len(t["image"]) > 6000000 or not t["image"].startswith("data:image/jpeg;base64,")):
        raise ValueError("Invalid image")
    if type(t["qty"]) is not int or not 1 <= t["qty"] <= 100000:
        raise ValueError("Invalid quantity")
    for name in ("point", "fees", "risk", "entry", "exit"):
        v = t[name]
        if name == "risk" and v is None:
            continue
        if type(v) not in (int, float) or not -1e8 <= v <= 1e8:
            raise ValueError("Invalid number")
        digits = 2 if name in ("risk","fees") else 6
        if round(v, digits) != v:
            raise ValueError("Too many decimals")
    if not 0 < t["point"] <= 1e6 or t["fees"] < 0 or (t["risk"] is not None and t["risk"] <= 0):
        raise ValueError("Invalid value per point, cost or risk")
    delta = Decimal(str(t["exit"])) - Decimal(str(t["entry"]))
    sign = 1 if t["side"] == "Long" else -1
    net = delta * t["qty"] * sign * Decimal(str(t["point"])) - Decimal(str(t["fees"]))
    if abs(net) >= Decimal("10000000000.005"):
        raise ValueError("Amount exceeds the limit")


def read_journal(key):
    with sqlite3.connect(DB) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        version = db.execute("SELECT revision FROM journals WHERE name=?", (key,)).fetchone()[0]
        result = db.execute(f"SELECT {','.join(FIELDS)} FROM trades WHERE journal=? ORDER BY closed, id", (key,))
        return {"revision": version, "rows": [dict(row) for row in result]}


def save_changes(key, changes):
    if not isinstance(changes, dict) or set(changes) != {"writes", "deletes", "revision"}:
        raise ValueError("Invalid change list")
    writes, deletes, version = changes["writes"], changes["deletes"], changes["revision"]
    if not isinstance(writes,list) or not isinstance(deletes,list) or type(version) is not int:
        raise ValueError("Invalid data types")
    if any(not isinstance(v, str) for v in deletes) or not 0 <= version <= 2**53:
        raise ValueError("Invalid version or id")
    for row in writes:
        validate(row)

    # Only the fixed column names come from Python. Each user value is bound to a ?.
    columns = ",".join(FIELDS)
    placeholders = ",".join("?" for _ in FIELDS)
    updates = ",".join(f"{field}=excluded.{field}" for field in FIELDS if field != "id")
    upsert = (f"INSERT INTO trades(journal,{columns}) VALUES(?,{placeholders}) "
              f"ON CONFLICT(journal,id) DO UPDATE SET {updates}")
    with sqlite3.connect(DB) as db:
        db.execute("PRAGMA foreign_keys=ON")
        update = db.execute("UPDATE journals SET revision=revision+1 WHERE name=? AND revision=?", (key, version))
        if update.rowcount != 1:
            raise Conflict()
        db.executemany("DELETE FROM trades WHERE journal=? AND id=?", [(key, tid) for tid in deletes])
        db.executemany(upsert, [(key, *(row[field] for field in FIELDS)) for row in writes])
    return {"revision": version+1}


def application(env, start_response):
    """Handle a request from the local browser."""
    def respond(status, value, mime="application/json"):
        data = value if isinstance(value,bytes) else json.dumps(value).encode()
        headers = [("Content-Type",mime+"; charset=utf-8"),("Cache-Control","no-store"),
                   ("Content-Length",str(len(data))),("X-Content-Type-Options","nosniff"),
                   ("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")]
        start_response(status, headers)
        return [data]

    host = f"{HOST}:{PORT}"
    if env.get("HTTP_HOST") != host or env.get("HTTP_ORIGIN", "http://"+host) != "http://"+host:
        return respond("403 Forbidden", {"error":"Local requests only"})
    path, method = env["PATH_INFO"], env["REQUEST_METHOD"]
    if path == "/":
        path = "/index.html"
    if method == "GET" and path[1:] in FILES:
        # The online demo uses docs/storage.js. Locally, only this adapter changes.
        if path == "/storage.js":
            file = BASE / "sqlite-storage.js"
        else:
            file = BASE / "docs" / path[1:]
        return respond("200 OK", file.read_bytes(), MIME[file.suffix])
    key = path.rsplit("/", 1)[-1]
    if key not in JOURNALS or path != "/api/journals/"+key:
        return respond("404 Not Found", {"error":"Unknown resource"})
    try:
        if method == "GET":
            return respond("200 OK", read_journal(key))
        if method != "POST" or env.get("CONTENT_TYPE") != "application/json":
            return respond("400 Bad Request", {"error":"Use a JSON POST"})
        size = int(env.get("CONTENT_LENGTH") or 0)
        if not 1 <= size <= 8000000:
            return respond("413 Payload Too Large", {"error":"Invalid request size"})
        changes = json.loads(env["wsgi.input"].read(size))
        return respond("200 OK", save_changes(key, changes))
    except Conflict:
        return respond("409 Conflict", {"error":"Another tab changed these trades. Reload."})
    except (ValueError, TypeError, sqlite3.IntegrityError):
        return respond("400 Bad Request", {"error":"Invalid trade fields"})
    except sqlite3.Error:
        return respond("500 Internal Server Error", {"error":"Database unavailable"})


if __name__ == "__main__":
    initialize()
    with make_server(HOST, PORT, application) as server:
        url = f"http://{HOST}:{PORT}/"
        print(f"Trade Journal is running at {url}\nKeep this window open. Press Ctrl+C to stop.")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Journal stopped.")

