#!/usr/bin/env python3
"""
ISAPPRO Contact Forms Backend (Python 3.11+ + PostgreSQL)
Formularios soportados:
    1. Agente Libre (/api/contact/agente-libre)
    2. Contacto Directo (/api/contact/contacto-directo)
Por defecto escucha en 127.0.0.1:8001 (configurable mediante PY_HOST y PY_PORT).
"""

from __future__ import annotations

import json
import os
import platform
import re
import secrets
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

import psycopg
from psycopg.rows import dict_row

BASE_DIR = Path(__file__).resolve().parent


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

if not DB_HOST or not DB_USER or not DB_PASSWORD:
    raise RuntimeError(
        "Falta configuración de PostgreSQL (DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD). "
        "En local configúralas en .env; en producción mediante Secrets/Variables."
    )

if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", DB_SCHEMA):
    raise ValueError(f"Nombre de esquema PostgreSQL inválido: {DB_SCHEMA!r}")

MAX_BODY_BYTES = 32 * 1024  # 32 KB
RATE_LIMIT_WINDOW_SEC = 60
RATE_LIMIT_MAX_POSTS = 30

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^[0-9+\-\s().]{7,30}$")
REFERENCE_RE = re.compile(r"^ISA-(AGL|DIR)-[A-F0-9]{6}$")
VALID_FORM_TYPES = ("agente_libre", "contacto_directo")

_db_lock = threading.Lock()
_rate_lock = threading.Lock()
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@contextmanager
def get_db_conn(dict_rows: bool = False, with_search_path: bool = True) -> Iterator[psycopg.Connection[Any]]:
    """Abre una conexión a PostgreSQL con commit/rollback automático."""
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

    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Crea el esquema y tabla contact_submissions, migrando columnas heredadas si existen."""
    with get_db_conn(with_search_path=False) as conn:
        conn.execute(f'CREATE SCHEMA IF NOT EXISTS "{DB_SCHEMA}"')
        conn.execute(f'SET search_path TO "{DB_SCHEMA}"')
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_submissions (
                id BIGSERIAL PRIMARY KEY,
                reference TEXT NOT NULL UNIQUE,
                form_type TEXT NOT NULL,
                agent_name TEXT,
                agent_phone TEXT,
                agent_email TEXT,
                client_name TEXT,
                client_rut TEXT,
                client_phone TEXT,
                client_email TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        # Migración idempotente si la tabla existía con columnas anteriores
        conn.execute(
            "ALTER TABLE contact_submissions DROP CONSTRAINT IF EXISTS contact_submissions_form_type_check"
        )
        for col in (
            "agent_name",
            "agent_phone",
            "agent_email",
            "client_name",
            "client_rut",
            "client_phone",
            "client_email",
        ):
            conn.execute(f"ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS {col} TEXT")

        for legacy_col in ("full_name", "email", "subject", "message"):
            conn.execute(
                f"""
                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM information_schema.columns
                        WHERE table_schema = '{DB_SCHEMA}'
                          AND table_name = 'contact_submissions'
                          AND column_name = '{legacy_col}'
                    ) THEN
                        ALTER TABLE contact_submissions ALTER COLUMN {legacy_col} DROP NOT NULL;
                    END IF;
                END $$;
                """
            )

        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON contact_submissions (created_at DESC)"
        )


def clean_text(value: Any, max_len: int) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:max_len]


def normalize_and_validate_rut(raw_rut: Any) -> str | None:
    """Valida dígito verificador chileno (módulo 11) y formatea como XX.XXX.XXX-Y."""
    if not isinstance(raw_rut, str):
        return None
    cleaned = re.sub(r"[^0-9kK]", "", raw_rut).upper()
    if len(cleaned) < 8 or len(cleaned) > 9:
        return None

    body, dv = cleaned[:-1], cleaned[-1]
    if not body.isdigit() or int(body) < 1_000_000:
        return None

    total = 0
    factor = 2
    for ch in reversed(body):
        total += int(ch) * factor
        factor = 2 if factor == 7 else factor + 1
    rem = 11 - (total % 11)
    expected = "0" if rem == 11 else ("K" if rem == 10 else str(rem))
    if dv != expected:
        return None

    formatted_body = f"{int(body):,}".replace(",", ".")
    return f"{formatted_body}-{dv}"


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


def _validate_client_fields(payload: dict[str, Any]) -> tuple[dict[str, str], dict[str, str]]:
    """Valida los 4 campos compartidos del cliente (Nombre, RUT, Teléfono, Correo)."""
    errors: dict[str, str] = {}
    client_name = clean_text(payload.get("client_name"), 120)
    client_rut_raw = clean_text(payload.get("client_rut"), 20)
    client_phone = clean_text(payload.get("client_phone"), 30)
    client_email = clean_text(payload.get("client_email"), 160).lower()

    if len(client_name) < 2:
        errors["client_name"] = "Ingresa el nombre completo del cliente (mínimo 2 caracteres)."

    formatted_rut = normalize_and_validate_rut(client_rut_raw)
    if formatted_rut is None:
        errors["client_rut"] = "Ingresa un RUT chileno válido (ej. 12.345.678-9)."

    if not PHONE_RE.match(client_phone):
        errors["client_phone"] = "Ingresa un teléfono válido del cliente."

    if not EMAIL_RE.match(client_email):
        errors["client_email"] = "Ingresa un correo válido del cliente."

    return (
        {
            "client_name": client_name,
            "client_rut": formatted_rut or client_rut_raw,
            "client_phone": client_phone,
            "client_email": client_email,
        },
        errors,
    )


def validate_submission_payload(
    form_type: str, payload: dict[str, Any]
) -> tuple[dict[str, Any] | None, dict[str, str]]:
    """Valida el payload para 'agente_libre' o 'contacto_directo'."""
    if clean_text(payload.get("website"), 100):
        return None, {"form": "Solicitud rechazada."}

    client_data, errors = _validate_client_fields(payload)

    agent_name: str | None = None
    agent_phone: str | None = None
    agent_email: str | None = None

    if form_type == "agente_libre":
        a_name = clean_text(payload.get("agent_name"), 120)
        a_phone = clean_text(payload.get("agent_phone"), 30)
        a_email = clean_text(payload.get("agent_email"), 160).lower()

        if len(a_name) < 2:
            errors["agent_name"] = "Ingresa el nombre del agente libre (mínimo 2 caracteres)."
        if not PHONE_RE.match(a_phone):
            errors["agent_phone"] = "Ingresa un teléfono válido del agente libre."
        if not EMAIL_RE.match(a_email):
            errors["agent_email"] = "Ingresa un correo válido del agente libre."

        agent_name = a_name
        agent_phone = a_phone
        agent_email = a_email

    if errors:
        return None, errors

    prefix = "AGL" if form_type == "agente_libre" else "DIR"
    return (
        {
            "reference": generate_reference(prefix),
            "form_type": form_type,
            "agent_name": agent_name,
            "agent_phone": agent_phone,
            "agent_email": agent_email,
            "client_name": client_data["client_name"],
            "client_rut": client_data["client_rut"],
            "client_phone": client_data["client_phone"],
            "client_email": client_data["client_email"],
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
        {},
    )


def insert_submission(record: dict[str, Any]) -> dict[str, Any]:
    with _db_lock:
        with get_db_conn() as conn:
            conn.execute(
                """
                INSERT INTO contact_submissions (
                    reference, form_type,
                    agent_name, agent_phone, agent_email,
                    client_name, client_rut, client_phone, client_email,
                    created_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    record["reference"],
                    record["form_type"],
                    record["agent_name"],
                    record["agent_phone"],
                    record["agent_email"],
                    record["client_name"],
                    record["client_rut"],
                    record["client_phone"],
                    record["client_email"],
                    record["created_at"],
                ),
            )
    return record


def list_submissions(form_type: str | None = None) -> dict[str, Any]:
    with _db_lock:
        with get_db_conn(dict_rows=True) as conn:
            counts_rows = conn.execute(
                """
                SELECT form_type, COUNT(*) AS cnt
                FROM contact_submissions
                WHERE form_type IN ('agente_libre', 'contacto_directo')
                GROUP BY form_type
                """
            ).fetchall()
            counts = {"agente_libre": 0, "contacto_directo": 0}
            for row in counts_rows:
                counts[row["form_type"]] = int(row["cnt"])

            if form_type in VALID_FORM_TYPES:
                rows = conn.execute(
                    """
                    SELECT reference, form_type,
                           agent_name, agent_phone, agent_email,
                           client_name, client_rut, client_phone, client_email,
                           created_at
                    FROM contact_submissions
                    WHERE form_type = %s
                    ORDER BY created_at DESC
                    LIMIT 50
                    """,
                    (form_type,),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT reference, form_type,
                           agent_name, agent_phone, agent_email,
                           client_name, client_rut, client_phone, client_email,
                           created_at
                    FROM contact_submissions
                    WHERE form_type IN ('agente_libre', 'contacto_directo')
                    ORDER BY created_at DESC
                    LIMIT 50
                    """
                ).fetchall()

    items = [dict(row) for row in rows]
    return {
        "items": items,
        "counts": {
            "total": counts["agente_libre"] + counts["contacto_directo"],
            "agente_libre": counts["agente_libre"],
            "contacto_directo": counts["contacto_directo"],
        },
    }


def delete_submission(reference: str) -> bool:
    with _db_lock:
        with get_db_conn() as conn:
            cursor = conn.execute(
                "DELETE FROM contact_submissions WHERE reference = %s",
                (reference,),
            )
            return cursor.rowcount > 0


class ISAPPROHandler(BaseHTTPRequestHandler):
    server_version = "ISAPPRO-Python/1.0"

    def log_message(self, format: str, *args: Any) -> None:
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
                    "database": "PostgreSQL",
                    "schema": DB_SCHEMA,
                },
            )
            return

        if path == "/api/submissions":
            query = parse_qs(parsed.query)
            req_type = query.get("type", ["all"])[0]
            if req_type not in ("all", *VALID_FORM_TYPES):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": "Parámetro 'type' inválido. Usa all, agente_libre o contacto_directo."},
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
        route_map = {
            "/api/contact/agente-libre": "agente_libre",
            "/api/contact/contacto-directo": "contacto_directo",
        }
        form_type = route_map.get(parsed.path)
        if not form_type:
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

        record, field_errors = validate_submission_payload(form_type, payload)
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
                "message": "Registro guardado correctamente en PostgreSQL.",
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
