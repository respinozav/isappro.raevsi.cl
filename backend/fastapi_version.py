"""
Versión equivalente con FastAPI + Pydantic + PostgreSQL (para despliegue con uvicorn).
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

app = FastAPI(title="ISAPPRO Contact API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "https://isappro.raevsi.cl"],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)

SLA_MAP = {
    "normal": "Menos de 24 h hábiles",
    "alta": "Menos de 4 h hábiles",
    "critica": "Menos de 1 h",
}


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


class CommercialContactIn(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=30)
    company: str = Field(..., min_length=2, max_length=140)
    service: Literal[
        "Auditoría y Cumplimiento",
        "Certificación y Aprobaciones",
        "Consultoría Operativa",
        "Integración Tecnológica",
        "Alianza Estratégica",
    ]
    team_size: Literal["1–10", "11–50", "51–250", "250+"]
    message: str = Field(..., min_length=10, max_length=2000)
    privacy_accepted: Literal[True]


class SupportTicketIn(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    client_code: str | None = Field(default=None, max_length=40)
    category: Literal[
        "Soporte técnico",
        "Validación / Trámite",
        "Facturación",
        "Consulta general",
    ]
    priority: Literal["normal", "alta", "critica"]
    subject: str = Field(..., min_length=4, max_length=160)
    description: str = Field(..., min_length=15, max_length=2500)
    contact_preference: Literal["email", "telefono"]
    phone: str | None = Field(default=None, max_length=30)


@app.post("/api/contact/commercial", status_code=201)
def create_commercial_contact(body: CommercialContactIn):
    reference = f"ISA-COM-{secrets.token_hex(3).upper()}"
    now = datetime.now(timezone.utc).isoformat()
    with get_pg_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type, full_name, email, phone, company,
                service, team_size, sla_estimate, contact_preference,
                subject, message, created_at
            ) VALUES (%s, 'commercial', %s, %s, %s, %s, %s, %s, 'Menos de 4 h hábiles', 'email', %s, %s, %s)
            """,
            (
                reference,
                body.full_name.strip(),
                body.email.lower(),
                body.phone.strip(),
                body.company.strip(),
                body.service,
                body.team_size,
                f"Cotización: {body.service} — {body.company.strip()}",
                body.message.strip(),
                now,
            ),
        )
        conn.commit()
    return {"ok": True, "reference": reference, "created_at": now}


@app.post("/api/contact/support", status_code=201)
def create_support_ticket(body: SupportTicketIn):
    if body.contact_preference == "telefono" and not (body.phone and len(body.phone.strip()) >= 7):
        raise HTTPException(status_code=422, detail="Teléfono requerido para devolución de llamada.")
    reference = f"ISA-SUP-{secrets.token_hex(3).upper()}"
    now = datetime.now(timezone.utc).isoformat()
    sla = SLA_MAP[body.priority]
    with get_pg_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type, full_name, email, phone, client_code,
                category, priority, sla_estimate, contact_preference,
                subject, message, created_at
            ) VALUES (%s, 'support', %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                reference,
                body.full_name.strip(),
                body.email.lower(),
                body.phone.strip() if body.phone else None,
                body.client_code.strip().upper() if body.client_code else None,
                body.category,
                body.priority,
                sla,
                body.contact_preference,
                body.subject.strip(),
                body.description.strip(),
                now,
            ),
        )
        conn.commit()
    return {"ok": True, "reference": reference, "sla_estimate": sla, "created_at": now}


@app.get("/api/submissions")
def get_submissions(type: Literal["all", "commercial", "support"] = Query(default="all")):
    with get_pg_connection(dict_rows=True) as conn:
        if type == "all":
            rows = conn.execute(
                "SELECT * FROM contact_submissions ORDER BY created_at DESC LIMIT 50"
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM contact_submissions WHERE form_type = %s ORDER BY created_at DESC LIMIT 50",
                (type,),
            ).fetchall()
    return {"items": [dict(r) for r in rows]}
