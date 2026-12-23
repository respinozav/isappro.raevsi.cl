"""
Versión equivalente con FastAPI + Pydantic + PostgreSQL (esquema bdisappro).
Instalación:
    pip install fastapi uvicorn pydantic[email] psycopg[binary]
Ejecución:
    uvicorn backend.fastapi_version:app --host 0.0.0.0 --port 8001 --reload
"""

from datetime import datetime, timezone
import os
from pathlib import Path
import re
import secrets
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import psycopg
from psycopg.rows import dict_row
from pydantic import BaseModel, EmailStr, Field

BASE_DIR = Path(__file__).resolve().parent


def _load_dotenv() -> None:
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


_load_dotenv()

DB_HOST = os.environ.get("DATABASE_HOST", "localhost").strip()
DB_PORT = int(os.environ.get("DATABASE_PORT", "5432") or "5432")
DB_NAME = os.environ.get("DATABASE_NAME", "postgres").strip() or "postgres"
DB_SCHEMA = os.environ.get("DATABASE_SCHEMA", "bdisappro").strip().strip("\"'") or "bdisappro"
DB_USER = os.environ.get("DATABASE_USER", "postgres").strip()
DB_PASSWORD = os.environ.get("DATABASE_PASSWORD", "")

if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", DB_SCHEMA):
    raise ValueError(f"Nombre de esquema PostgreSQL inválido: {DB_SCHEMA!r}")

app = FastAPI(title="ISAPPRO Contact API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "https://isappro.raevsi.cl"],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


def get_pg_connection(dict_rows: bool = False):
    sslmode = "prefer" if DB_HOST in ("localhost", "127.0.0.1", "::1") else "require"
    return psycopg.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        sslmode=sslmode,
        options=f'-c search_path="{DB_SCHEMA}"',
        row_factory=dict_row if dict_rows else None,
        connect_timeout=10,
    )


class DirectContactIn(BaseModel):
    client_name: str = Field(..., min_length=2, max_length=120)
    client_rut: str = Field(..., min_length=8, max_length=20)
    client_phone: str = Field(..., min_length=7, max_length=30)
    client_email: EmailStr


class FreeAgentContactIn(DirectContactIn):
    agent_name: str = Field(..., min_length=2, max_length=120)
    agent_phone: str = Field(..., min_length=7, max_length=30)
    agent_email: EmailStr


@app.post("/api/contact/agente-libre", status_code=201)
def create_free_agent(body: FreeAgentContactIn):
    reference = f"ISA-AGL-{secrets.token_hex(3).upper()}"
    now = datetime.now(timezone.utc).isoformat()
    with get_pg_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type,
                agent_name, agent_phone, agent_email,
                client_name, client_rut, client_phone, client_email,
                created_at
            ) VALUES (%s, 'agente_libre', %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                reference,
                body.agent_name.strip(),
                body.agent_phone.strip(),
                body.agent_email.lower(),
                body.client_name.strip(),
                body.client_rut.strip().upper(),
                body.client_phone.strip(),
                body.client_email.lower(),
                now,
            ),
        )
        conn.commit()
    return {"ok": True, "reference": reference, "created_at": now}


@app.post("/api/contact/contacto-directo", status_code=201)
def create_direct_contact(body: DirectContactIn):
    reference = f"ISA-DIR-{secrets.token_hex(3).upper()}"
    now = datetime.now(timezone.utc).isoformat()
    with get_pg_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type,
                client_name, client_rut, client_phone, client_email,
                created_at
            ) VALUES (%s, 'contacto_directo', %s, %s, %s, %s, %s)
            """,
            (
                reference,
                body.client_name.strip(),
                body.client_rut.strip().upper(),
                body.client_phone.strip(),
                body.client_email.lower(),
                now,
            ),
        )
        conn.commit()
    return {"ok": True, "reference": reference, "created_at": now}


@app.get("/api/submissions")
def get_submissions(type: Literal["all", "agente_libre", "contacto_directo"] = Query(default="all")):
    with get_pg_connection(dict_rows=True) as conn:
        if type == "all":
            rows = conn.execute(
                """
                SELECT reference, form_type, agent_name, agent_phone, agent_email,
                       client_name, client_rut, client_phone, client_email, created_at
                FROM contact_submissions
                WHERE form_type IN ('agente_libre', 'contacto_directo')
                ORDER BY created_at DESC LIMIT 50
                """
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT reference, form_type, agent_name, agent_phone, agent_email,
                       client_name, client_rut, client_phone, client_email, created_at
                FROM contact_submissions
                WHERE form_type = %s
                ORDER BY created_at DESC LIMIT 50
                """,
                (type,),
            ).fetchall()
    return {"items": [dict(r) for r in rows]}
