"""
Versión equivalente con FastAPI + Pydantic (para despliegue con uvicorn).
Instalación:
    pip install fastapi uvicorn pydantic[email]
Ejecución:
    uvicorn backend.fastapi_version:app --host 0.0.0.0 --port 8001 --reload
"""

from datetime import datetime, timezone
from typing import Literal
import secrets
import sqlite3
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field

app = FastAPI(title="ISAPPRO Contact API", version="1.0.0")

# Configura los orígenes permitidos de tu frontend React en producción
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)

DB_PATH = Path(__file__).resolve().parent / "data" / "isappro_contacts.db"

SLA_MAP = {
    "normal": "Menos de 24 h hábiles",
    "alta": "Menos de 4 h hábiles",
    "critica": "Menos de 1 h",
}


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
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type, full_name, email, phone, company,
                service, team_size, sla_estimate, contact_preference,
                subject, message, created_at
            ) VALUES (?, 'commercial', ?, ?, ?, ?, ?, ?, 'Menos de 4 h hábiles', 'email', ?, ?, ?)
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
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO contact_submissions (
                reference, form_type, full_name, email, phone, client_code,
                category, priority, sla_estimate, contact_preference,
                subject, message, created_at
            ) VALUES (?, 'support', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        if type == "all":
            rows = conn.execute(
                "SELECT * FROM contact_submissions ORDER BY created_at DESC LIMIT 50"
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM contact_submissions WHERE form_type = ? ORDER BY created_at DESC LIMIT 50",
                (type,),
            ).fetchall()
    return {"items": [dict(r) for r in rows]}
