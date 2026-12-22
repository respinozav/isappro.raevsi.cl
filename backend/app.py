#!/usr/bin/env python3
"""
ISAPPRO Contact Forms Backend (Python 3.11+ Standard Library + SQLite)
Ejecución independiente:
    python3 backend/app.py
Por defecto escucha en 127.0.0.1:8001 (configurable mediante PY_HOST y PY_PORT).
"""

from __future__ import annotations

import json
import os
import platform
import re
import secrets
import sqlite3
import threading
import time
from collections import defaultdict, deque
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "isappro_contacts.db"


def _load_dotenv_if_present() -> None:
    """Carga variables de entorno desde .env si aún no existen en el proceso."""
    for env_path in (BASE_DIR.parent / ".env", BASE_DIR / ".env"):
        if not env_path.is_file():
            continue
        for raw_line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
                val = val[1:-1]
            if key and key not in os.environ:
                os.environ[key] = val


_load_dotenv_if_present()

DB_HOST = os.environ.get("DATABASE_HOST", "").strip()
DB_PORT = int(os.environ.get("DATABASE_PORT", "5432") or "5432")
DB_NAME = os.environ.get("DATABASE_NAME", "postgres").strip() or "postgres"
DB_SCHEMA = os.environ.get("DATABASE_SCHEMA", "bdisappro").strip().strip("\"'") or "bdisappro"
DB_USER = os.environ.get("DATABASE_USER", "").strip()
DB_PASSWORD = os.environ.get("DATABASE_PASSWORD", "")
USE_POSTGRES = bool(DB_HOST)

if USE_POSTGRES:
    import psycopg
    from psycopg.rows import dict_row

    if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", DB_SCHEMA):
        raise ValueError(f"Nombre de esquema PostgreSQL inválido: {DB_SCHEMA!r}")

SQL_PH = "%s" if USE_POSTGRES else "?"

MAX_BODY_BYTES = 32 * 1024  # 32 KB
RATE_LIMIT_WINDOW_SEC = 60
RATE_LIMIT_MAX_POSTS = 30

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^[0-9+\-\s().]{7,30}$")
CLIENT_CODE_RE = re.compile(r"^[A-Za-z0-9\-_]{0,40}$")
REFERENCE_RE = re.compile(r"^ISA-(COM|SUP)-[A-F0-9]{6}$")

COMMERCIAL_SERVICES = {
    "Auditoría y Cumplimiento",
    "Certificación y Aprobaciones",
    "Consultoría Operativa",
    "Integración Tecnológica",
    "Alianza Estratégica",
}

TEAM_SIZES = {"1–10", "11–50", "51–250", "250+"}

SUPPORT_CATEGORIES = {
    "Soporte técnico",
    "Validación / Trámite",
    "Facturación",
    "Consulta general",
}

SUPPORT_PRIORITIES = {
    "normal": "Menos de 24 h hábiles",
    "alta": "Menos de 4 h hábiles",
    "critica": "Menos de 1 h",
}

CONTACT_PREFERENCES = {"email", "telefono"}

_db_lock = threading.Lock()
_rate_lock = threading.Lock()
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@contextmanager
def get_db_conn(dict_rows: bool = False, with_search_path: bool = True) -> Iterator[Any]:
    """Abre una conexión a PostgreSQL o SQLite con commit/rollback automático."""
    if USE_POSTGRES:
        sslmode = "prefer" if DB_HOST in ("localhost", "127.0.0.1", "::1") else "require"
        kwargs: dict[str, Any] = {
            "host": DB_HOST,
            "port": DB_PORT,
            "dbname": DB_NAME,
            "user": DB_USER,
            "password": DB_PASSWORD,
            "sslmode": sslmode,
            "connect_timeout": 10,
        }
        if with_search_path:
            kwargs["options"] = f'-c search_path="{DB_SCHEMA}"'
        if dict_rows:
            kwargs["row_factory"] = dict_row
        conn = psycopg.connect(**kwargs)
    else:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(DB_PATH)
        if dict_rows:
            conn.row_factory = sqlite3.Row

    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    if USE_POSTGRES:
        with get_db_conn(with_search_path=False) as conn:
            conn.execute(f'CREATE SCHEMA IF NOT EXISTS "{DB_SCHEMA}"')
            conn.execute(f'SET search_path TO "{DB_SCHEMA}"')
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS contact_submissions (
                    id BIGSERIAL PRIMARY KEY,
                    reference TEXT NOT NULL UNIQUE,
                    form_type TEXT NOT NULL CHECK (form_type IN ('commercial', 'support')),
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL,
                    phone TEXT,
                    company TEXT,
                    service TEXT,
                    team_size TEXT,
                    client_code TEXT,
                    category TEXT,
                    priority TEXT,
                    sla_estimate TEXT,
                    contact_preference TEXT,
                    subject TEXT NOT NULL,
                    message TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON contact_submissions (created_at DESC)"
            )
        return

    with get_db_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                reference TEXT NOT NULL UNIQUE,
                form_type TEXT NOT NULL CHECK (form_type IN ('commercial', 'support')),
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT,
                company TEXT,
                service TEXT,
                team_size TEXT,
                client_code TEXT,
                category TEXT,
                priority TEXT,
                sla_estimate TEXT,
                contact_preference TEXT,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON contact_submissions (created_at DESC)"
        )


def clean_text(value: Any, max_len: int) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:max_len]


def is_rate_limited(client_ip: str) -> bool:
    now = time.monotonic()
    with _rate_lock:
        bucket = _rate_buckets[client_ip]
        while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SEC:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_MAX_POSTS:
            return True
        bucket.append(now)
        return False


def generate_reference(prefix: str) -> str:
    return f"ISA-{prefix}-{secrets.token_hex(3).upper()}"


def validate_commercial_payload(payload: dict[str, Any]) -> tuple[dict[str, Any] | None, dict[str, str]]:
    errors: dict[str, str] = {}

    # Honeypot anti-spam
    if clean_text(payload.get("website"), 100):
        errors["form"] = "Solicitud rechazada."
        return None, errors

    full_name = clean_text(payload.get("full_name"), 120)
    email = clean_text(payload.get("email"), 160).lower()
    phone = clean_text(payload.get("phone"), 30)
    company = clean_text(payload.get("company"), 140)
    service = clean_text(payload.get("service"), 80)
    team_size = clean_text(payload.get("team_size"), 20)
    message = clean_text(payload.get("message"), 2000)
    privacy_accepted = payload.get("privacy_accepted") is True

    if len(full_name) < 2:
        errors["full_name"] = "Ingresa tu nombre completo (mínimo 2 caracteres)."
    if not EMAIL_RE.match(email):
        errors["email"] = "Ingresa un correo corporativo válido."
    if not PHONE_RE.match(phone):
        errors["phone"] = "Ingresa un número de teléfono válido."
    if len(company) < 2:
        errors["company"] = "Indica el nombre de tu empresa u organización."
    if service not in COMMERCIAL_SERVICES:
        errors["service"] = "Selecciona un servicio válido de ISAPPRO."
    if team_size not in TEAM_SIZES:
        errors["team_size"] = "Selecciona el tamaño de tu equipo."
    if len(message) < 10:
        errors["message"] = "Describe brevemente tu proyecto o necesidad (mínimo 10 caracteres)."
    if not privacy_accepted:
        errors["privacy_accepted"] = "Debes aceptar el aviso de privacidad para continuar."

    if errors:
        return None, errors

    return (
        {
            "reference": generate_reference("COM"),
            "form_type": "commercial",
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "company": company,
            "service": service,
            "team_size": team_size,
            "client_code": None,
            "category": None,
            "priority": None,
            "sla_estimate": "Menos de 4 h hábiles",
            "contact_preference": "email",
            "subject": f"Cotización: {service} — {company}",
            "message": message,
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
        {},
    )


def validate_support_payload(payload: dict[str, Any]) -> tuple[dict[str, Any] | None, dict[str, str]]:
    errors: dict[str, str] = {}

    if clean_text(payload.get("website"), 100):
        errors["form"] = "Solicitud rechazada."
        return None, errors

    full_name = clean_text(payload.get("full_name"), 120)
    email = clean_text(payload.get("email"), 160).lower()
    client_code = clean_text(payload.get("client_code"), 40).upper()
    category = clean_text(payload.get("category"), 60)
    priority = clean_text(payload.get("priority"), 20).lower()
    subject = clean_text(payload.get("subject"), 160)
    description = clean_text(payload.get("description"), 2500)
    contact_preference = clean_text(payload.get("contact_preference"), 20).lower()
    phone = clean_text(payload.get("phone"), 30)

    if len(full_name) < 2:
        errors["full_name"] = "Ingresa tu nombre y apellido."
    if not EMAIL_RE.match(email):
        errors["email"] = "Ingresa un correo electrónico válido."
    if client_code and not CLIENT_CODE_RE.match(client_code):
        errors["client_code"] = "El código solo acepta letras, números y guiones."
    if category not in SUPPORT_CATEGORIES:
        errors["category"] = "Selecciona un tipo de solicitud válido."
    if priority not in SUPPORT_PRIORITIES:
        errors["priority"] = "Selecciona un nivel de prioridad válido."
    if len(subject) < 4:
        errors["subject"] = "Escribe un asunto claro (mínimo 4 caracteres)."
    if len(description) < 15:
        errors["description"] = "Detalla tu consulta o incidencia (mínimo 15 caracteres)."
    if contact_preference not in CONTACT_PREFERENCES:
        errors["contact_preference"] = "Selecciona un canal de respuesta válido."
    if contact_preference == "telefono" and not PHONE_RE.match(phone):
        errors["phone"] = "Para devolución por llamada, ingresa un teléfono válido."
    elif phone and not PHONE_RE.match(phone):
        errors["phone"] = "Formato de teléfono inválido."

    if errors:
        return None, errors

    return (
        {
            "reference": generate_reference("SUP"),
            "form_type": "support",
            "full_name": full_name,
            "email": email,
            "phone": phone or None,
            "company": None,
            "service": None,
            "team_size": None,
            "client_code": client_code or None,
            "category": category,
            "priority": priority,
            "sla_estimate": SUPPORT_PRIORITIES[priority],
            "contact_preference": contact_preference,
            "subject": subject,
            "message": description,
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
        {},
    )


def insert_submission(record: dict[str, Any]) -> dict[str, Any]:
    placeholders = ", ".join([SQL_PH] * 16)
    with _db_lock:
        with get_db_conn() as conn:
            conn.execute(
                f"""
                INSERT INTO contact_submissions (
                    reference, form_type, full_name, email, phone, company,
                    service, team_size, client_code, category, priority,
                    sla_estimate, contact_preference, subject, message, created_at
                ) VALUES ({placeholders})
                """,
                (
                    record["reference"],
                    record["form_type"],
                    record["full_name"],
                    record["email"],
                    record["phone"],
                    record["company"],
                    record["service"],
                    record["team_size"],
                    record["client_code"],
                    record["category"],
                    record["priority"],
                    record["sla_estimate"],
                    record["contact_preference"],
                    record["subject"],
                    record["message"],
                    record["created_at"],
                ),
            )
    return record


def list_submissions(form_type: str | None = None) -> dict[str, Any]:
    with _db_lock:
        with get_db_conn(dict_rows=True) as conn:
            counts_rows = conn.execute(
                "SELECT form_type, COUNT(*) AS cnt FROM contact_submissions GROUP BY form_type"
            ).fetchall()
            counts = {"commercial": 0, "support": 0}
            for row in counts_rows:
                counts[row["form_type"]] = int(row["cnt"])

            if form_type in ("commercial", "support"):
                rows = conn.execute(
                    f"""
                    SELECT reference, form_type, full_name, email, phone, company,
                           service, team_size, client_code, category, priority,
                           sla_estimate, contact_preference, subject, message, created_at
                    FROM contact_submissions
                    WHERE form_type = {SQL_PH}
                    ORDER BY created_at DESC
                    LIMIT 50
                    """,
                    (form_type,),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT reference, form_type, full_name, email, phone, company,
                           service, team_size, client_code, category, priority,
                           sla_estimate, contact_preference, subject, message, created_at
                    FROM contact_submissions
                    ORDER BY created_at DESC
                    LIMIT 50
                    """
                ).fetchall()

    items = [dict(row) for row in rows]
    return {
        "items": items,
        "counts": {
            "total": counts["commercial"] + counts["support"],
            "commercial": counts["commercial"],
            "support": counts["support"],
        },
    }


def delete_submission(reference: str) -> bool:
    with _db_lock:
        with get_db_conn() as conn:
            cursor = conn.execute(
                f"DELETE FROM contact_submissions WHERE reference = {SQL_PH}",
                (reference,),
            )
            return cursor.rowcount > 0


class ISAPPROHandler(BaseHTTPRequestHandler):
    server_version = "ISAPPRO-Python/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Compact server logging
        print(f"[python-api] {self.address_string()} - {format % args}", flush=True)

    def _send_json(self, status: int, data: dict[str, Any]) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> tuple[dict[str, Any] | None, str | None, int]:
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None, "Encabezado Content-Length inválido.", HTTPStatus.BAD_REQUEST

        if content_length <= 0:
            return None, "El cuerpo de la solicitud está vacío.", HTTPStatus.BAD_REQUEST
        if content_length > MAX_BODY_BYTES:
            return None, "El tamaño de la solicitud excede el límite permitido.", HTTPStatus.REQUEST_ENTITY_TOO_LARGE

        raw = self.rfile.read(content_length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, "JSON mal formado.", HTTPStatus.BAD_REQUEST

        if not isinstance(parsed, dict):
            return None, "Se esperaba un objeto JSON.", HTTPStatus.BAD_REQUEST
        return parsed, None, HTTPStatus.OK

    def _client_ip(self) -> str:
        forwarded = self.headers.get("X-Forwarded-For", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return self.client_address[0]

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            self._send_json(
                HTTPStatus.OK,
                {
                    "status": "ok",
                    "service": "ISAPPRO Contact Backend",
                    "runtime": f"Python {platform.python_version()}",
                    "database": "PostgreSQL" if USE_POSTGRES else "SQLite3",
                    **({"schema": DB_SCHEMA} if USE_POSTGRES else {}),
                },
            )
            return

        if path == "/api/submissions":
            query = parse_qs(parsed.query)
            req_type = query.get("type", ["all"])[0]
            if req_type not in ("all", "commercial", "support"):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": "Parámetro 'type' inválido. Usa all, commercial o support."},
                )
                return
            data = list_submissions(None if req_type == "all" else req_type)
            self._send_json(HTTPStatus.OK, data)
            return

        if path == "/api/backend-source":
            stdlib_file = BASE_DIR / "app.py"
            fastapi_file = BASE_DIR / "fastapi_version.py"
            self._send_json(
                HTTPStatus.OK,
                {
                    "stdlib": stdlib_file.read_text(encoding="utf-8") if stdlib_file.exists() else "",
                    "fastapi": fastapi_file.read_text(encoding="utf-8") if fastapi_file.exists() else "",
                },
            )
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint no encontrado."})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path not in ("/api/contact/commercial", "/api/contact/support"):
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint no encontrado."})
            return

        if is_rate_limited(self._client_ip()):
            self._send_json(
                HTTPStatus.TOO_MANY_REQUESTS,
                {"error": "Demasiadas solicitudes. Intenta nuevamente en un minuto."},
            )
            return

        payload, err, status = self._read_json_body()
        if err or payload is None:
            self._send_json(status, {"error": err or "Solicitud inválida."})
            return

        if path == "/api/contact/commercial":
            record, field_errors = validate_commercial_payload(payload)
        else:
            record, field_errors = validate_support_payload(payload)

        if field_errors or record is None:
            self._send_json(
                HTTPStatus.UNPROCESSABLE_ENTITY,
                {
                    "error": "Revisa los campos marcados antes de enviar.",
                    "field_errors": field_errors,
                },
            )
            return

        saved = insert_submission(record)
        self._send_json(
            HTTPStatus.CREATED,
            {
                "ok": True,
                "message": "Solicitud registrada correctamente por el backend de Python.",
                "submission": saved,
            },
        )

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        prefix = "/api/submissions/"
        if not parsed.path.startswith(prefix):
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint no encontrado."})
            return

        reference = parsed.path[len(prefix) :].strip()
        if not REFERENCE_RE.match(reference):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Referencia de envío inválida."})
            return

        deleted = delete_submission(reference)
        if not deleted:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "No se encontró el registro."})
            return

        self._send_json(HTTPStatus.OK, {"ok": True, "deleted_reference": reference})


def run() -> None:
    init_db()
    host = os.environ.get("PY_HOST", "127.0.0.1")
    port = int(os.environ.get("PY_PORT", "8001"))
    server = ThreadingHTTPServer((host, port), ISAPPROHandler)
    print(f"[python-api] ISAPPRO Python backend listening on http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    run()
