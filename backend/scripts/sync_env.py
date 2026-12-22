"""
Sincroniza variables de entorno en archivos .env durante despliegues CI/CD
sin pasar credenciales por expansión de shell.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path


def sync_env_file(env_path_str: str) -> bool:
    env_path = Path(env_path_str)
    if not env_path.exists():
        env_path.parent.mkdir(parents=True, exist_ok=True)
        env_path.write_text("", encoding="utf-8")

    var_map = {
        "DATABASE_HOST": os.environ.get("AWS_HOST_BD"),
        "DATABASE_PORT": os.environ.get("DATABASE_PORT", "5432"),
        "DATABASE_NAME": os.environ.get("DATABASE_NAME", "postgres"),
        "DATABASE_SCHEMA": os.environ.get("AWS_SCHEME_BD"),
        "DATABASE_USER": os.environ.get("AWS_USER_BD"),
        "DATABASE_PASSWORD": os.environ.get("AWS_PASSWORD_BD"),
        "PY_HOST": os.environ.get("PY_HOST", "127.0.0.1"),
        "PY_PORT": os.environ.get("PY_PORT"),
    }

    active_vars = {
        key: str(val)
        for key, val in var_map.items()
        if val is not None and str(val).strip() != ""
    }

    lines = env_path.read_text(encoding="utf-8", errors="ignore").splitlines(keepends=True)
    updated: set[str] = set()
    new_lines: list[str] = []

    for line in lines:
        stripped = line.strip()
        if "=" in line and not stripped.startswith("#"):
            key = line.split("=", 1)[0].strip()
            if key in active_vars:
                new_lines.append(f"{key}={active_vars[key]}\n")
                updated.add(key)
                continue
        new_lines.append(line)

    missing = [key for key in active_vars if key not in updated]
    if missing:
        if new_lines and not new_lines[-1].endswith("\n"):
            new_lines[-1] += "\n"
        new_lines.append("\n# Variables sincronizadas por CI/CD\n")
        for key in missing:
            new_lines.append(f"{key}={active_vars[key]}\n")

    env_path.write_text("".join(new_lines), encoding="utf-8")
    print(
        f"[sync_env] Archivo sincronizado: {env_path} "
        f"({len(updated)} actualizadas, {len(missing)} agregadas)"
    )
    return True


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Uso: python sync_env.py <ruta_al_archivo_env> [ruta2 ...]")
        sys.exit(1)

    for target in sys.argv[1:]:
        sync_env_file(target)
