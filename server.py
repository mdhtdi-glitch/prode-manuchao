import json
import mimetypes
import os
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse


ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("PRODE_DB", ROOT / "prode_manuchao.sqlite3"))
PORT = int(os.environ.get("PORT", "8000"))
HOST = os.environ.get("HOST", "127.0.0.1")


def connect():
  conn = sqlite3.connect(DB_PATH)
  conn.execute(
    "CREATE TABLE IF NOT EXISTS app_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
  )
  return conn


def read_state():
  with connect() as conn:
    row = conn.execute(
      "SELECT value FROM app_state WHERE key = ?", ("main",)
    ).fetchone()
  return json.loads(row[0]) if row else None


def write_state(data):
  payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
  with connect() as conn:
    conn.execute(
      """
      INSERT INTO app_state (key, value)
      VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
      """,
      ("main", payload),
    )


class Handler(BaseHTTPRequestHandler):
  def do_GET(self):
    parsed = urlparse(self.path)
    if parsed.path == "/api/state":
      state = read_state()
      self.send_json(state, status=200 if state is not None else 404)
      return
    self.serve_static(parsed.path)

  def do_PUT(self):
    parsed = urlparse(self.path)
    if parsed.path != "/api/state":
      self.send_error(404)
      return

    length = int(self.headers.get("Content-Length", "0"))
    try:
      data = json.loads(self.rfile.read(length).decode("utf-8"))
      if not isinstance(data, dict):
        raise ValueError("El estado debe ser un objeto JSON.")
      for key in ("players", "matches", "predictions"):
        if not isinstance(data.get(key), list):
          raise ValueError(f"Falta la lista {key}.")
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as exc:
      self.send_json({"error": str(exc)}, status=400)
      return

    write_state(data)
    self.send_json({"ok": True})

  def serve_static(self, request_path):
    clean_path = unquote(request_path).lstrip("/") or "index.html"
    target = (ROOT / clean_path).resolve()
    if ROOT not in target.parents and target != ROOT:
      self.send_error(403)
      return
    if target.is_dir():
      target = target / "index.html"
    if not target.exists() or target.name.endswith(".sqlite3"):
      self.send_error(404)
      return

    content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
    body = target.read_bytes()
    self.send_response(200)
    self.send_header("Content-Type", f"{content_type}; charset=utf-8")
    self.send_header("Content-Length", str(len(body)))
    self.end_headers()
    self.wfile.write(body)

  def send_json(self, data, status=200):
    body = json.dumps(data, ensure_ascii=False).encode("utf-8")
    self.send_response(status)
    self.send_header("Content-Type", "application/json; charset=utf-8")
    self.send_header("Content-Length", str(len(body)))
    self.end_headers()
    self.wfile.write(body)

  def log_message(self, format, *args):
    print(f"{self.address_string()} - {format % args}")


if __name__ == "__main__":
  with ThreadingHTTPServer((HOST, PORT), Handler) as server:
    print(f"Prode Manuchao corriendo en http://{HOST}:{PORT}")
    server.serve_forever()
